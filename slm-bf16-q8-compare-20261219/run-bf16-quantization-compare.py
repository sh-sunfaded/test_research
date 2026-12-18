#!/usr/bin/env python3
"""Compare official BF16 and existing Q8_0 GGUF weights on one frozen CPU setup.

Required environment:
  LLAMA_SERVER   path to the existing llama.cpp build 13470 / 775593b4b binary
  TEMPLATE_FILE  path to the existing custom Jinja template

Optional environment:
  MODEL_DIR      default: $HOME/models
  OUT            new output directory; default: a fresh mkdtemp under MODEL_DIR
  Q8_MODEL       default: $MODEL_DIR/Ministral-3-3B-Instruct-2512-Q8_0.gguf
  BF16_MODEL     default: $MODEL_DIR/Ministral-3-3B-Instruct-2512-BF16.gguf

The script sends exactly two frozen request files to each weight, once per weight.
Existing Q8_0 is verified in place. A missing BF16 file is downloaded from the
pinned revision and verified before use. It does not contact the hosted service
and does not run the 144-call benchmark.

Example:
  LLAMA_SERVER=/existing/llama-server TEMPLATE_FILE=/existing/template.jinja \
    python3 run-bf16-quantization-compare.py
"""

import contextlib
import hashlib
import json
import os
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

GGUF_REVISION = 'eb599d408350ea2bb60452cb86be7c7b2fc28227'
BF16_FILENAME = 'Ministral-3-3B-Instruct-2512-BF16.gguf'
BF16_URL = (
    'https://huggingface.co/mistralai/Ministral-3-3B-Instruct-2512-GGUF/resolve/'
    + GGUF_REVISION + '/' + BF16_FILENAME + '?download=true'
)

REQUEST_SPECS = {
    't07': {
        'filename': 'smoke-request.json',
        'sha256': '6936d501640926abbad5f621975c6db088c0d8bf4db44760572926031c057ead',
    },
    't0': {
        'filename': 'smoke-request-t0.json',
        'sha256': 'bbda79c0a6ef00f7608ef1b26a3ebf5716504be9409b52761da51cc3712b9072',
    },
}

MODEL_SPECS = {
    'q8_0': {
        'env': 'Q8_MODEL',
        'default_filename': 'Ministral-3-3B-Instruct-2512-Q8_0.gguf',
        'size': 3652204704,
        'sha256': '8c2b72eb5861304fcfd5e82f1eddd6efa4115737f4239fd216a028a8852413ef',
    },
    'bf16': {
        'env': 'BF16_MODEL',
        'default_filename': BF16_FILENAME,
        'size': 6866745504,
        'sha256': '17ef932bea952e007f9dad63151da5699132ec513d1033d618df7382e24aa3ee',
        'url': BF16_URL,
        'revision': GGUF_REVISION,
    },
}

EXPECTED_BINARY_BUILD = '13470'
EXPECTED_BINARY_COMMIT = '775593b4b'
EXPECTED_PROMPT_SHA256 = 'e02a4c7b345a66aa883f67e05af68b704ee39f941237a5145f0f3b8686abc4f7'
EXPECTED_RAW_IDS_SHA256 = '393b41f7862f3aa1298e7387311c15bd879c053b7b88c8af017ed6041cca64dd'
EXPECTED_RAW_PIECES_SHA256 = 'ea9a208a6d3fa2394a6fd4ea06a25d5b59ae2e44e48508b7533d1ca3f7e6e84c'
EXPECTED_CHAT_IDS_SHA256 = 'aebbf259435b343955b5a0b63e953b0ded7a0ad2788e59c8049837ef4c4ccd29'
EXPECTED_CHAT_PIECES_SHA256 = 'be46c775397db72867f4a7e6129df02635963b6a7bd709f17f22b53e55848ddc'
EXPECTED_TEXT_KEEP_SHA256 = 'e595bbc22ada6125238509cf91053e1c5d9e5925bf530168a0db553dae9955e1'
EXPECTED_CONTENT_SHA256 = '28fe2c7e613fccfe6c5b9070e4caab3c53cae5f10dbf3dfe44a49af21eabc40a'

SCOPE_LIMIT = (
    'Single smoke input only: two frozen requests, one generation per weight per request. '
    'BF16 versus Q8_0 isolates local GGUF weight precision on this llama.cpp CPU build; '
    'it does not reproduce the hosted FP8 weights/runtime, verify hosted token IDs, '
    'generalize to other inputs, or run the 144-call benchmark.'
)


def hj(value):
    raw = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()
    return hashlib.sha256(raw).hexdigest()


def pretty(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2) + '\n').encode()


def file_sha256(path):
    digest = hashlib.sha256()
    with Path(path).open('rb') as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def save_bytes(out, name, raw):
    (out / name).write_bytes(raw)


def save_json(out, name, value):
    save_bytes(out, name, pretty(value))


def verify_file(path, expected_size, expected_sha256):
    path = Path(path)
    if not path.is_file():
        raise RuntimeError(f'Missing file: {path}')
    actual_size = path.stat().st_size
    actual_sha256 = file_sha256(path)
    result = {
        'path': str(path),
        'expected_size': expected_size,
        'actual_size': actual_size,
        'size_matches': actual_size == expected_size,
        'expected_sha256': expected_sha256,
        'actual_sha256': actual_sha256,
        'sha256_matches': actual_sha256 == expected_sha256,
    }
    if not result['size_matches']:
        raise RuntimeError(f'Size mismatch for {path}: expected {expected_size}, got {actual_size}')
    if not result['sha256_matches']:
        raise RuntimeError(f'SHA-256 mismatch for {path}: {actual_sha256}')
    return result


def load_request(root, condition, spec):
    path = root / spec['filename']
    if not path.is_file():
        raise RuntimeError(f'Missing frozen request: {path}')
    raw = path.read_bytes()
    actual_sha256 = hashlib.sha256(raw).hexdigest()
    if actual_sha256 != spec['sha256']:
        raise RuntimeError(f'Frozen request changed for {condition}: {actual_sha256}')
    value = json.loads(raw)
    messages = value.get('messages')
    if (
        not isinstance(messages, list)
        or len(messages) != 1
        or messages[0].get('role') != 'user'
        or not isinstance(messages[0].get('content'), str)
    ):
        raise ValueError(f'{spec["filename"]} must contain exactly one user message with string content')
    content = messages[0]['content']
    if hj(content) != EXPECTED_CONTENT_SHA256:
        raise RuntimeError(f'User content changed for {condition}: {hj(content)}')
    return {
        'condition': condition,
        'path': path,
        'raw': raw,
        'value': value,
        'messages': messages,
        'content': content,
        'sha256': actual_sha256,
    }


def request_manifest(request):
    value = request['value']
    return {
        'condition': request['condition'],
        'path': str(request['path']),
        'sha256': request['sha256'],
        'messages_sha256': hj(request['messages']),
        'user_content_sha256': hj(request['content']),
        'model': value.get('model'),
        'temperature': value.get('temperature'),
        'max_tokens': value.get('max_tokens'),
        'seed': value.get('seed'),
    }


def verify_binary(path, out, run):
    path = Path(path)
    if not path.is_file():
        raise RuntimeError(f'Missing llama-server binary: {path}')
    completed = run(
        [str(path), '--version'],
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    output = (completed.stdout or '') + (completed.stderr or '')
    save_bytes(out, 'binary-version.txt', output.encode())
    if completed.returncode != 0:
        raise RuntimeError(f'llama-server --version failed with status {completed.returncode}')
    if EXPECTED_BINARY_BUILD not in output or EXPECTED_BINARY_COMMIT not in output:
        raise RuntimeError(
            'llama-server build mismatch: expected build '
            + EXPECTED_BINARY_BUILD + ' and commit ' + EXPECTED_BINARY_COMMIT
        )
    return {
        'path': str(path),
        'build': EXPECTED_BINARY_BUILD,
        'commit': EXPECTED_BINARY_COMMIT,
        'version_output': output,
    }


def ensure_model(label, path, spec, run):
    path = Path(path)
    if path.exists():
        result = verify_file(path, spec['size'], spec['sha256'])
        result['downloaded'] = False
        return result
    if label != 'bf16':
        raise RuntimeError(f'Missing existing Q8_0 file: {path}')

    part = path.with_name(path.name + '.part')
    completed = run([
        'curl', '--fail', '--location', '--retry', '3', '--continue-at', '-',
        '--output', str(part), spec['url'],
    ], check=False)
    if completed.returncode != 0:
        raise RuntimeError(f'BF16 download failed with status {completed.returncode}: {part}')
    result = verify_file(part, spec['size'], spec['sha256'])
    os.replace(part, path)
    result['path'] = str(path)
    result['downloaded'] = True
    result['url'] = spec['url']
    result['revision'] = spec['revision']
    return result


def post_raw(url, raw, timeout):
    request = Request(url, data=raw, headers={'Content-Type': 'application/json'}, method='POST')
    try:
        with urlopen(request, timeout=timeout) as response:
            return response.status, response.read()
    except HTTPError as error:
        return error.code, error.read()


def get_status(url, timeout):
    try:
        with urlopen(url, timeout=timeout) as response:
            return response.status
    except HTTPError as error:
        return error.code
    except (URLError, TimeoutError, OSError):
        return None


def call_and_save(out, name, url, raw, post, timeout):
    save_bytes(out, name + '-request.json', raw)
    status, response_raw = post(url, raw, timeout)
    save_bytes(out, name + '-response.json', response_raw)
    try:
        body = json.loads(response_raw)
    except (json.JSONDecodeError, UnicodeDecodeError):
        body = None
    return status, body, response_raw


def observation(status, body):
    if status != 200 or not isinstance(body, dict) or not isinstance(body.get('tokens'), list):
        raise RuntimeError(f'Tokenize failed with HTTP {status}: {body}')
    tokens = body['tokens']
    if tokens and isinstance(tokens[0], dict):
        ids = [token.get('id') for token in tokens]
        pieces = [token.get('piece') for token in tokens]
    else:
        ids = tokens
        pieces = None
    if not all(isinstance(token_id, int) for token_id in ids):
        raise RuntimeError('Tokenize response contains a non-integer token ID')
    result = {
        'http_status': status,
        'count': len(ids),
        'ids': ids,
        'ids_sha256': hj(ids),
    }
    if pieces is not None:
        if not all(isinstance(piece, str) for piece in pieces):
            raise RuntimeError('Tokenize response contains a non-string piece')
        result.update(pieces=pieces, pieces_sha256=hj(pieces))
    return result


def verify_tokenization(label, base_url, messages, content, out, post):
    status, body, _ = call_and_save(
        out,
        label + '-apply-template',
        base_url + '/apply-template',
        pretty({'messages': messages}),
        post,
        120,
    )
    if status != 200 or not isinstance(body, dict) or not isinstance(body.get('prompt'), str):
        raise RuntimeError(f'Apply-template failed with HTTP {status}: {body}')
    prompt = body['prompt']
    prompt_sha256 = hj(prompt)
    if prompt_sha256 != EXPECTED_PROMPT_SHA256:
        raise RuntimeError(f'Rendered prompt changed for {label}: {prompt_sha256}')

    raw_status, raw_body, _ = call_and_save(
        out,
        label + '-raw-tokenize',
        base_url + '/tokenize',
        pretty({'content': content, 'add_special': False, 'with_pieces': True}),
        post,
        120,
    )
    raw = observation(raw_status, raw_body)

    chat_status, chat_body, _ = call_and_save(
        out,
        label + '-rendered-tokenize',
        base_url + '/tokenize',
        pretty({'content': prompt, 'add_special': True, 'with_pieces': True}),
        post,
        120,
    )
    rendered = observation(chat_status, chat_body)
    text_keep = '<s>' + prompt
    checks = {
        'prompt_sha256_matches_frozen_value': prompt_sha256 == EXPECTED_PROMPT_SHA256,
        'raw_count_28': raw['count'] == 28,
        'raw_ids_sha256_matches_frozen_value': raw['ids_sha256'] == EXPECTED_RAW_IDS_SHA256,
        'raw_pieces_sha256_matches_frozen_value': raw.get('pieces_sha256') == EXPECTED_RAW_PIECES_SHA256,
        'raw_pieces_join_equals_content': ''.join(raw.get('pieces', [])) == content,
        'rendered_count_31': rendered['count'] == 31,
        'rendered_ids_sha256_matches_frozen_value': rendered['ids_sha256'] == EXPECTED_CHAT_IDS_SHA256,
        'rendered_pieces_sha256_matches_frozen_value': rendered.get('pieces_sha256') == EXPECTED_CHAT_PIECES_SHA256,
        'rendered_pieces_join_equals_bos_plus_prompt': ''.join(rendered.get('pieces', [])) == text_keep,
        'text_keep_sha256_matches_frozen_value': hj(text_keep) == EXPECTED_TEXT_KEEP_SHA256,
    }
    result = {
        'rendered_prompt': prompt,
        'rendered_prompt_sha256': prompt_sha256,
        'raw': raw,
        'rendered_add_special_true': rendered,
        'checks': checks,
    }
    save_json(out, label + '-tokenization.json', result)
    failed = [name for name, passed in checks.items() if not passed]
    if failed:
        raise RuntimeError(f'Tokenization guards failed for {label}: ' + ', '.join(failed))
    return result


def parse_answer(content):
    try:
        value = json.loads(content)
    except json.JSONDecodeError:
        return None
    if isinstance(value, dict) and isinstance(value.get('answer'), int) and not isinstance(value['answer'], bool):
        return value['answer']
    return None


def generate(label, condition, base_url, request, out, post):
    status, body, response_raw = call_and_save(
        out,
        f'{label}-{condition}',
        base_url + '/v1/chat/completions',
        request['raw'],
        post,
        3600,
    )
    if status != 200 or not isinstance(body, dict):
        raise RuntimeError(f'Generation failed for {label}/{condition} with HTTP {status}: {body}')
    try:
        choice = body['choices'][0]
        content = choice['message']['content']
        finish_reason = choice.get('finish_reason')
    except (KeyError, IndexError, TypeError) as error:
        raise RuntimeError(f'Malformed generation response for {label}/{condition}: {body}') from error
    if not isinstance(content, str):
        raise RuntimeError(f'Generation content is not a string for {label}/{condition}')
    usage = body.get('usage') if isinstance(body.get('usage'), dict) else {}
    prompt_tokens = usage.get('prompt_tokens')
    completion_tokens = usage.get('completion_tokens')
    if prompt_tokens != 31:
        raise RuntimeError(f'Generation prompt count changed for {label}/{condition}: {prompt_tokens}')
    return {
        'condition': condition,
        'http_status': status,
        'request_sha256': request['sha256'],
        'response_sha256': hashlib.sha256(response_raw).hexdigest(),
        'content': content,
        'content_sha256': hj(content),
        'answer': parse_answer(content),
        'prompt_tokens': prompt_tokens,
        'completion_tokens': completion_tokens,
        'finish_reason': finish_reason,
        'system_fingerprint': body.get('system_fingerprint'),
    }


def free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


def wait_ready(process, base_url, deps, timeout=900):
    deadline = time.monotonic() + timeout
    while True:
        returncode = process.poll()
        if returncode is not None:
            raise RuntimeError(f'llama-server exited before readiness with status {returncode}')
        if deps['get'](base_url + '/health', 5) == 200:
            return
        if time.monotonic() >= deadline:
            raise RuntimeError('llama-server readiness timeout')
        deps['sleep'](1)


@contextlib.contextmanager
def running_server(label, binary, model, template, out, deps):
    port = free_port()
    base_url = f'http://127.0.0.1:{port}'
    argv = [
        str(binary),
        '--model', str(model),
        '--gpu-layers', '0',
        '--ctx-size', '4096',
        '--host', '127.0.0.1',
        '--port', str(port),
        '--jinja',
        '--chat-template-file', str(template),
    ]
    save_json(out, label + '-server-command.json', {
        'label': label,
        'argv': argv,
        'base_url': base_url,
        'gpu_layers': 0,
        'context_size': 4096,
    })
    log_path = out / (label + '-server.log')
    with log_path.open('wb') as log:
        process = deps['popen'](argv, stdout=log, stderr=subprocess.STDOUT)
        try:
            wait_ready(process, base_url, deps)
            yield base_url
        finally:
            if process.poll() is None:
                process.terminate()
            try:
                process.wait(timeout=30)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait(timeout=10)


def create_output(root, configured):
    if not root.is_dir():
        raise RuntimeError(f'MODEL_DIR is not a directory: {root}')
    if configured is None:
        return Path(tempfile.mkdtemp(prefix='bf16-q8-compare-20261219-', dir=root))
    out = Path(configured)
    if out.exists():
        raise RuntimeError(f'Output directory already exists; refusing to overwrite: {out}')
    out.mkdir(parents=True, exist_ok=False)
    return out


def compare_results(results):
    comparisons = {}
    for condition in ['t07', 't0']:
        q8 = results['q8_0'][condition]
        bf16 = results['bf16'][condition]
        comparisons[condition] = {
            'same_content': q8['content'] == bf16['content'],
            'q8_0_content_sha256': q8['content_sha256'],
            'bf16_content_sha256': bf16['content_sha256'],
            'q8_0_answer': q8['answer'],
            'bf16_answer': bf16['answer'],
            'q8_0_prompt_tokens': q8['prompt_tokens'],
            'bf16_prompt_tokens': bf16['prompt_tokens'],
            'q8_0_completion_tokens': q8['completion_tokens'],
            'bf16_completion_tokens': bf16['completion_tokens'],
            'q8_0_finish_reason': q8['finish_reason'],
            'bf16_finish_reason': bf16['finish_reason'],
        }
    return comparisons


def main(env=None, deps=None):
    env = os.environ if env is None else env
    deps = {
        'run': subprocess.run,
        'popen': subprocess.Popen,
        'get': get_status,
        'post': post_raw,
        'sleep': time.sleep,
    } if deps is None else deps

    root = Path(env.get('MODEL_DIR', str(Path.home() / 'models')))
    binary = env.get('LLAMA_SERVER')
    template = env.get('TEMPLATE_FILE')
    if not binary or not template:
        raise RuntimeError('Set LLAMA_SERVER and TEMPLATE_FILE to the existing binary and custom template')
    model_paths = {
        label: Path(env.get(spec['env'], str(root / spec['default_filename'])))
        for label, spec in MODEL_SPECS.items()
    }
    out = create_output(root, env.get('OUT'))
    print(f'Output directory: {out}', file=sys.stderr)
    results = {}

    try:
        requests = {
            condition: load_request(root, condition, spec)
            for condition, spec in REQUEST_SPECS.items()
        }
        if requests['t07']['messages'] != requests['t0']['messages']:
            raise RuntimeError('The two frozen requests do not have identical messages')
        manifests = {condition: request_manifest(request) for condition, request in requests.items()}
        save_json(out, 'requests.json', manifests)

        binary_info = verify_binary(binary, out, deps['run'])
        template_path = Path(template)
        if not template_path.is_file():
            raise RuntimeError(f'Missing custom template: {template_path}')
        template_sha256 = file_sha256(template_path)
        save_json(out, 'preflight.json', {
            'binary': binary_info,
            'template_file': str(template_path),
            'template_sha256': template_sha256,
            'runtime': {
                'gpu_layers': 0,
                'context_size': 4096,
                'host': '127.0.0.1',
                'jinja': True,
            },
        })

        model_files = {
            label: ensure_model(label, model_paths[label], MODEL_SPECS[label], deps['run'])
            for label in ['q8_0', 'bf16']
        }
        save_json(out, 'model-files.json', model_files)

        for label in ['q8_0', 'bf16']:
            results[label] = {}
            with running_server(
                label, binary, model_paths[label], template_path, out, deps,
            ) as base_url:
                verify_tokenization(
                    label,
                    base_url,
                    requests['t07']['messages'],
                    requests['t07']['content'],
                    out,
                    deps['post'],
                )
                for condition in ['t07', 't0']:
                    results[label][condition] = generate(
                        label,
                        condition,
                        base_url,
                        requests[condition],
                        out,
                        deps['post'],
                    )

        comparisons = compare_results(results)
        all_same = all(item['same_content'] for item in comparisons.values())
        summary = {
            'experiment': 'official BF16 versus existing Q8_0 on identical llama.cpp CPU runtime',
            'output_directory': str(out),
            'runtime': {
                'binary': binary_info,
                'template_file': str(template_path),
                'template_sha256': template_sha256,
                'gpu_layers': 0,
                'context_size': 4096,
                'host': '127.0.0.1',
            },
            'model_files': model_files,
            'requests': manifests,
            'results': results,
            'comparisons': comparisons,
            'generation_call_count': sum(len(items) for items in results.values()),
            'weight_comparison_result': (
                'bf16_and_q8_match_on_both_frozen_requests'
                if all_same else
                'bf16_and_q8_differ_on_at_least_one_frozen_request'
            ),
            'hosted_runtime_comparison': 'still_unverified',
            'benchmark_144_calls': 'not_run',
            'scope_limit': SCOPE_LIMIT,
        }
        save_json(out, 'summary.json', summary)
        return summary
    except Exception as error:
        save_json(out, 'failure.json', {
            'error': type(error).__name__ + ': ' + str(error),
            'completed_results': results,
            'scope_limit': SCOPE_LIMIT,
        })
        raise


def cli():
    try:
        summary = main()
    except Exception as error:
        print(f'ERROR: {error}', file=sys.stderr)
        raise SystemExit(1) from error
    print(json.dumps(summary, ensure_ascii=False, sort_keys=True, indent=2))


if __name__ == '__main__':
    cli()

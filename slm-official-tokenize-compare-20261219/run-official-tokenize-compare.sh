#!/usr/bin/env bash
set -euo pipefail

ROOT="$HOME/models"
VENV="$HOME/.venvs/mistral-common-1.13.1"
PREV="$ROOT/tokenize-compare/summary.json"
SOURCE="$ROOT/smoke-request.json"

if [[ ! -f "$PREV" ]]; then
  printf 'Missing frozen local summary: %s\n' "$PREV" >&2
  exit 2
fi
if [[ ! -f "$SOURCE" ]]; then
  printf 'Missing source request: %s\n' "$SOURCE" >&2
  exit 2
fi

if [[ ! -x "$VENV/bin/python" ]]; then
  python3 -m venv "$VENV"
fi
"$VENV/bin/python" -m pip install 'mistral-common[hf-hub]==1.13.1'

OUT="$(mktemp -d "$ROOT/tokenize-compare-official-20261219-XXXXXX")"
export OUT PREV SOURCE
printf 'Output directory: %s\n' "$OUT"

"$VENV/bin/python" - <<'PY'
import hashlib
import importlib.metadata
import itertools
import json
import os
import platform
from pathlib import Path

from huggingface_hub import hf_hub_download
from mistral_common.protocol.instruct.messages import UserMessage
from mistral_common.protocol.instruct.request import ChatCompletionRequest
from mistral_common.tokens.tokenizers.base import SpecialTokenPolicy
from mistral_common.tokens.tokenizers.mistral import MistralTokenizer

OUT = Path(os.environ["OUT"])
PREV = Path(os.environ["PREV"])
SOURCE = Path(os.environ["SOURCE"])
HF_REPO = "mistralai/Ministral-3-3B-Instruct-2512"
HF_REVISION = "d07744a1b69c36ce86636d90ac03c7ca710d40d4"
EXPECTED_TEKKEN_SHA256 = "600bb27946565481ecf51ba8aee252e49b9a68507866080ac9c30185bb312843"
EXPECTED_SOURCE_SHA256 = "6936d501640926abbad5f621975c6db088c0d8bf4db44760572926031c057ead"
EXPECTED_PREVIOUS_SUMMARY_SHA256 = "14343edaab525640d55b0c57cf7576ab8e8eedebd87758a756825969366c7a9e"
EXPECTED_PACKAGE_VERSION = "1.13.1"


def file_sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def hj(value):
    raw = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()
    return hashlib.sha256(raw).hexdigest()


def save_json(name, value):
    raw = (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode()
    (OUT / name).write_bytes(raw)


def observation(ids, pieces, text_keep=None, text_ignore=None):
    ids = list(ids)
    pieces = list(pieces)
    result = {
        "count": len(ids),
        "ids": ids,
        "ids_sha256": hj(ids),
        "pieces": pieces,
        "pieces_sha256": hj(pieces),
        "pieces_join_equals_text_keep": None if text_keep is None else "".join(pieces) == text_keep,
    }
    if text_keep is not None:
        result.update(text_keep=text_keep, text_keep_sha256=hj(text_keep))
    if text_ignore is not None:
        result.update(text_ignore=text_ignore, text_ignore_sha256=hj(text_ignore))
    return result


def first_difference(local, official):
    missing = object()
    for index, (left, right) in enumerate(itertools.zip_longest(local, official, fillvalue=missing)):
        if left != right:
            return {
                "index": index,
                "local": None if left is missing else left,
                "official": None if right is missing else right,
            }
    return None


def compare_observation(local, official):
    local_ids = local["ids"]
    official_ids = official["ids"]
    local_pieces = local["pieces"]
    official_pieces = official["pieces"]
    return {
        "local_count": local["count"],
        "official_count": official["count"],
        "ids_equal": local_ids == official_ids,
        "pieces_equal": local_pieces == official_pieces,
        "ids_sha256_equal": local["ids_sha256"] == official["ids_sha256"],
        "pieces_sha256_equal": local["pieces_sha256"] == official["pieces_sha256"],
        "first_ids_difference": first_difference(local_ids, official_ids),
        "first_pieces_difference": first_difference(local_pieces, official_pieces),
    }


def compare_text(local, official):
    return {
        "equal": local == official,
        "local_sha256": hj(local),
        "official_sha256": hj(official),
        "local_characters": len(local),
        "official_characters": len(official),
        "first_difference": first_difference(local, official),
    }


def main():
    package_version = importlib.metadata.version("mistral-common")
    if package_version != EXPECTED_PACKAGE_VERSION:
        raise RuntimeError(f"Expected mistral-common {EXPECTED_PACKAGE_VERSION}, got {package_version}")

    source_raw = SOURCE.read_bytes()
    previous_raw = PREV.read_bytes()
    source_file_sha256 = hashlib.sha256(source_raw).hexdigest()
    previous_file_sha256 = hashlib.sha256(previous_raw).hexdigest()
    if source_file_sha256 != EXPECTED_SOURCE_SHA256:
        raise RuntimeError(f"Source request changed: {source_file_sha256}")
    if previous_file_sha256 != EXPECTED_PREVIOUS_SUMMARY_SHA256:
        raise RuntimeError(f"Frozen local summary changed: {previous_file_sha256}")

    source = json.loads(source_raw)
    previous = json.loads(previous_raw)
    messages = source["messages"]
    if len(messages) != 1 or messages[0].get("role") != "user" or not isinstance(messages[0].get("content"), str):
        raise ValueError("smoke-request.json must contain exactly one user message with string content")
    content = messages[0]["content"]
    if previous["source"]["sha256"] != source_file_sha256:
        raise RuntimeError("Frozen summary and source request do not match")
    if previous["source"]["messages_sha256"] != hj(messages):
        raise RuntimeError("Messages differ from the frozen summary")
    if previous["source"]["user_content_sha256"] != hj(content):
        raise RuntimeError("User content differs from the frozen summary")

    tokenizer_path = hf_hub_download(
        repo_id=HF_REPO,
        filename="tekken.json",
        revision=HF_REVISION,
        token=None,
        local_files_only=False,
        force_download=False,
    )
    tekken_sha256 = file_sha256(tokenizer_path)
    tokenizer_file = {
        "repo_id": HF_REPO,
        "revision": HF_REVISION,
        "filename": "tekken.json",
        "sha256": tekken_sha256,
        "expected_sha256": EXPECTED_TEKKEN_SHA256,
        "sha256_matches": tekken_sha256 == EXPECTED_TEKKEN_SHA256,
    }
    save_json("tokenizer-file.json", tokenizer_file)
    if tekken_sha256 != EXPECTED_TEKKEN_SHA256:
        raise RuntimeError(f"tekken.json SHA-256 mismatch: {tekken_sha256}")

    tokenizer = MistralTokenizer.from_file(tokenizer_path)
    raw_tokenizer = tokenizer.instruct_tokenizer.tokenizer
    version = tokenizer.version

    raw_ids = list(raw_tokenizer.encode(content, bos=False, eos=False))
    raw_pieces = [raw_tokenizer.id_to_piece(token_id) for token_id in raw_ids]
    raw_text_keep = raw_tokenizer.decode(raw_ids, special_token_policy=SpecialTokenPolicy.KEEP)
    raw = observation(raw_ids, raw_pieces, text_keep=raw_text_keep, text_ignore=raw_text_keep)

    request = ChatCompletionRequest(messages=[UserMessage(role="user", content=content)])
    tokenized = tokenizer.encode_chat_completion(request)
    chat_ids = list(tokenized.tokens)
    chat_pieces = [raw_tokenizer.id_to_piece(token_id) for token_id in chat_ids]
    chat_text_keep = tokenizer.decode(chat_ids, special_token_policy=SpecialTokenPolicy.KEEP)
    chat_text_ignore = tokenizer.decode(chat_ids, special_token_policy=SpecialTokenPolicy.IGNORE)
    chat_text_without_bos = chat_text_keep.removeprefix("<s>")
    chat = observation(chat_ids, chat_pieces, text_keep=chat_text_keep, text_ignore=chat_text_ignore)
    chat.update(
        bos_prefix_present=chat_text_keep.startswith("<s>"),
        text_without_bos=chat_text_without_bos,
        text_without_bos_sha256=hj(chat_text_without_bos),
    )

    reference = {
        "status": "ok",
        "package_version": package_version,
        "huggingface_hub_version": importlib.metadata.version("huggingface-hub"),
        "python_version": platform.python_version(),
        "raw_tokenizer_class": type(raw_tokenizer).__name__,
        "instruct_tokenizer_class": type(tokenizer.instruct_tokenizer).__name__,
        "tokenizer_version": str(getattr(version, "value", version)),
        "tokenizer_file": tokenizer_file,
        "raw": raw,
        "chat": chat,
        "scope_note": "Official mistral-common reference only; not a direct observation of the hosted Mistral runtime",
    }

    local_raw = previous["local"]["raw"]
    local_false = previous["local"]["rendered_add_special_false"]
    local_true = previous["local"]["rendered_add_special_true"]
    local_prompt = previous["local"]["rendered_prompt"]
    comparisons = {
        "raw": compare_observation(local_raw, raw),
        "rendered_add_special_false_vs_official_chat": compare_observation(local_false, chat),
        "rendered_add_special_true_vs_official_chat": compare_observation(local_true, chat),
        "local_prompt_vs_official_chat_text_without_bos": compare_text(local_prompt, chat_text_without_bos),
        "bos_plus_local_prompt_vs_official_chat_text_keep": compare_text("<s>" + local_prompt, chat_text_keep),
        "source_content_vs_official_chat_text_ignore": compare_text(content, chat_text_ignore),
        "official_raw_text_equals_source_content": raw_text_keep == content,
        "official_raw_count_equals_28": raw["count"] == 28,
        "official_chat_count_equals_31": chat["count"] == 31,
        "previous_local_true_count_equals_31": local_true["count"] == 31,
    }

    raw_comparison = comparisons["raw"]
    chat_comparison = comparisons["rendered_add_special_true_vs_official_chat"]
    if not raw_comparison["ids_equal"]:
        reference_result = "raw_token_ids_differ"
    elif not raw_comparison["pieces_equal"]:
        reference_result = "raw_ids_match_but_piece_strings_differ"
    elif not chat_comparison["ids_equal"]:
        reference_result = "chat_token_ids_differ"
    elif not chat_comparison["pieces_equal"]:
        reference_result = "chat_ids_match_but_piece_strings_differ"
    elif not comparisons["local_prompt_vs_official_chat_text_without_bos"]["equal"]:
        reference_result = "chat_ids_and_pieces_match_but_rendered_text_differs"
    else:
        reference_result = "official_reference_matches_local_raw_and_chat"

    packages = sorted(
        (
            {
                "name": distribution.metadata.get("Name", "unknown"),
                "version": distribution.version,
            }
            for distribution in importlib.metadata.distributions()
        ),
        key=lambda item: (item["name"].lower(), item["version"]),
    )
    save_json("runtime-packages.json", {"packages": packages})

    summary = {
        "source": {
            "sha256": source_file_sha256,
            "messages_sha256": hj(messages),
            "user_content": content,
            "user_content_sha256": hj(content),
        },
        "previous_local_summary": {
            "sha256": previous_file_sha256,
            "access": "read-only",
        },
        "official_reference": reference,
        "comparisons": comparisons,
        "reference_comparison_result": reference_result,
        "hosted_runtime_comparison": "still_unverified",
        "limits": [
            "No generation was performed",
            "No hosted input-token count was requested in this run",
            "Official tokenizer equality does not directly prove hosted runtime token ID equality",
            "The previous local summary was not modified",
        ],
    }
    save_json("summary.json", summary)
    print(json.dumps(summary, ensure_ascii=False, sort_keys=True, indent=2))


if __name__ == "__main__":
    main()
PY

sha256sum "$OUT"/*

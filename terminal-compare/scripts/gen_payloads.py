#!/usr/bin/env python3
# 固定ペイロード生成 (seed 固定で決定論的)。各 16 MiB。md5 は payloads/MD5SUMS に出力する。
import random, os, sys
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "payloads")
SIZE = 16 * 1024 * 1024
JP = "あいうえおかきくけこさしすせそたちつてと日本語端末描画速度比較テスト漢字かなカナ"

def write(name, chunks):
    # 16 MiB ちょうどで打ち切る (末尾の切り詰めは後処理に頼らない)
    path = os.path.join(OUT, name)
    buf = bytearray()
    for c in chunks:
        buf += c.encode("utf-8")
        if len(buf) >= SIZE:
            break
    buf = bytes(buf[:SIZE])
    with open(path, "wb") as f:
        f.write(buf)
    print(name, len(buf))

def ascii_lf():
    rng = random.Random(1)
    chars = "".join(chr(c) for c in range(0x20, 0x7f))
    while True:
        yield "".join(rng.choice(chars) for _ in range(80)) + "\n"

def sgr_jp():
    rng = random.Random(2)
    chars = "abcdefghijklmnopqrstuvwxyz0123456789"
    while True:
        s = []
        for _ in range(rng.randint(3, 8)):
            fg = rng.randint(31, 37); bg = rng.randint(40, 47)
            text = "".join(rng.choice(chars) for _ in range(rng.randint(4, 12)))
            if rng.random() < 0.4:
                text += "".join(rng.choice(JP) for _ in range(rng.randint(2, 6)))
            s.append(f"\x1b[{fg};{bg}m{text}\x1b[0m ")
        yield "".join(s) + "\n"

def fullscreen_scroll():
    # 全画面分の行を流し続ける (vtebench scrolling_fullscreen 相当: 行数が画面高を超えるスクロール)
    rng = random.Random(3)
    while True:
        line = "".join(rng.choice("abcdefghij0123456789 ") for _ in range(120))
        yield line + "\n"

def sgr_dense_sync():
    # 同期出力 2026 で囲んだ色付きフレーム (カーソルホーム + 40 行 x 120 桁)
    rng = random.Random(4)
    while True:
        f = ["\x1b[?2026h\x1b[H"]
        for _ in range(40):
            row = []
            for _ in range(12):
                row.append(f"\x1b[{rng.randint(31,36)}m" + "".join(rng.choice("#*+=-.:") for _ in range(10)))
            f.append("".join(row) + "\x1b[0m\n")
        f.append("\x1b[?2026l")
        yield "".join(f)

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    write("01-ascii-lf.bin", ascii_lf())
    write("02-sgr-jp.bin", sgr_jp())
    write("03-fullscreen-scroll.bin", fullscreen_scroll())
    write("04-sgr-dense-sync.bin", sgr_dense_sync())

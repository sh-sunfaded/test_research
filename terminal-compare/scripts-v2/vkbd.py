#!/usr/bin/env python3
# uinput で仮想キーボードを作り、キー列を入力する (IME 検証用)。
# usage: vkbd.py <step> [<step> ...]   step: text:<ascii>  key:<name>  sleep:<sec>  combo:<mod>+<name>
import os, sys, time, fcntl, struct, ctypes
EV_SYN, EV_KEY = 0, 1
UI_DEV_CREATE, UI_DEV_DESTROY = 0x5501, 0x5502
UI_SET_EVBIT, UI_SET_KEYBIT = 0x40045564, 0x40045565
UI_DEV_SETUP = 0x405c5503  # _IOW('U', 3, struct uinput_setup) sizeof=92
LETTERS = dict(zip("abcdefghijklmnopqrstuvwxyz",
  [30,48,46,32,18,33,34,35,23,36,37,38,50,49,24,25,16,19,31,20,22,47,17,45,21,44]))
DIGITS = dict(zip("1234567890", range(2, 12)))
KEYS = {"enter": 28, "esc": 1, "backspace": 14, "space": 57, "tab": 15,
        "ctrl": 29, "shift": 42, "left": 105, "right": 106, "up": 103, "down": 108,
        "minus": 12, "comma": 51, "dot": 52, "slash": 53}
KEYS.update(LETTERS); KEYS.update(DIGITS)
SPECIAL = {" ": 57, ",": 51, ".": 52, "-": 12}

def open_dev():
    fd = os.open("/dev/uinput", os.O_WRONLY | os.O_NONBLOCK)
    fcntl.ioctl(fd, UI_SET_EVBIT, EV_KEY)
    fcntl.ioctl(fd, UI_SET_EVBIT, EV_SYN)
    for code in set(KEYS.values()) | {29, 42}:
        fcntl.ioctl(fd, UI_SET_KEYBIT, code)
    name = b"bench-vkbd".ljust(80, b"\0")
    fcntl.ioctl(fd, UI_DEV_SETUP, struct.pack("HHHH80sI", 3, 0x1234, 0x5678, 1, name, 0))
    fcntl.ioctl(fd, UI_DEV_CREATE)
    time.sleep(1.0)  # compositor がデバイスを認識するまで待つ
    return fd

def emit(fd, typ, code, val):
    now = time.time(); sec = int(now); usec = int((now - sec) * 1e6)
    os.write(fd, struct.pack("llHHi", sec, usec, typ, code, val))

def tap(fd, code, hold=0.03):
    emit(fd, EV_KEY, code, 1); emit(fd, EV_SYN, 0, 0); time.sleep(hold)
    emit(fd, EV_KEY, code, 0); emit(fd, EV_SYN, 0, 0); time.sleep(0.03)

def main():
    fd = open_dev()
    try:
        for step in sys.argv[1:]:
            kind, _, arg = step.partition(":")
            if kind == "sleep": time.sleep(float(arg))
            elif kind == "key": tap(fd, KEYS[arg])
            elif kind == "combo":
                mod, key = arg.split("+")
                emit(fd, EV_KEY, KEYS[mod], 1); emit(fd, EV_SYN, 0, 0); time.sleep(0.03)
                tap(fd, KEYS[key])
                emit(fd, EV_KEY, KEYS[mod], 0); emit(fd, EV_SYN, 0, 0); time.sleep(0.05)
            elif kind == "text":
                for ch in arg:
                    if ch in SPECIAL: tap(fd, SPECIAL[ch])
                    elif ch.isalpha() and ch.lower() in LETTERS: tap(fd, LETTERS[ch.lower()])
                    elif ch.isdigit(): tap(fd, DIGITS[ch])
                    else: raise SystemExit(f"unsupported char {ch!r}")
                    time.sleep(0.08)
            else: raise SystemExit(f"bad step {step}")
    finally:
        fcntl.ioctl(fd, UI_DEV_DESTROY); os.close(fd)

if __name__ == "__main__": main()

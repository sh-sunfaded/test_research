#!/usr/bin/env python3
# v4 T2 代替トレーサ (strace 未導入・sudo 不可のため)。ptrace で -f 相当 (fork/clone を追跡) し、
# syscall の entry/exit 時刻と所要時間を strace -f -tt -T 風の行で出力する。
# usage: ptrace_trace_v4.py <out-log> -- <command...>
# 出力行: <pid> <epoch-sec.usec> <syscall>(<args>) = <ret> <dur-sec>
import ctypes, os, sys, time, struct, signal

libc = ctypes.CDLL("libc.so.6", use_errno=True)
libc.ptrace.argtypes = [ctypes.c_long, ctypes.c_int, ctypes.c_void_p, ctypes.c_void_p]
libc.ptrace.restype = ctypes.c_long

PTRACE_TRACEME, PTRACE_PEEKDATA, PTRACE_CONT, PTRACE_GETREGS = 0, 2, 7, 12
PTRACE_SYSCALL, PTRACE_SETOPTIONS, PTRACE_GETEVENTMSG = 24, 0x4200, 0x4201
OPT = 1 | 2 | 4 | 8 | 0x10  # TRACESYSGOOD|FORK|VFORK|CLONE|EXEC
EV_FORK, EV_VFORK, EV_CLONE, EV_EXEC = 1, 2, 3, 4

# x86_64 user_regs_struct: rax=10, rdi=14, rsi=13, rdx=12, orig_rax=15
class Regs(ctypes.Structure):
    _fields_ = [(n, ctypes.c_ulonglong) for n in
                "r15 r14 r13 r12 rbp rbx r11 r10 r9 r8 rax rcx rdx rsi rdi orig_rax rip cs eflags rsp ss fs_base gs_base ds es fs gs".split()]

SYS = {0: "read", 1: "write", 2: "open", 3: "close", 5: "fstat", 8: "lseek", 9: "mmap", 10: "mprotect",
       11: "munmap", 12: "brk", 16: "ioctl", 17: "pread64", 21: "access", 22: "pipe", 23: "select",
       72: "fcntl", 89: "readlink", 96: "gettimeofday", 102: "getuid", 186: "gettid", 202: "futex",
       217: "getdents64", 228: "clock_gettime", 257: "openat", 262: "newfstatat", 273: "set_robust_list",
       218: "set_tid_address", 228: "clock_gettime", 232: "epoll_wait", 233: "epoll_ctl", 281: "epoll_pwait",
       291: "epoll_create1", 307: "sendmmsg", 1020: "x"}

def read_cstr(pid, addr, maxlen=300):
    if not addr:
        return ""
    try:
        with open(f"/proc/{pid}/mem", "rb", buffering=0) as m:
            m.seek(addr)
            data = m.read(maxlen)
    except OSError:
        return "?"
    return data.split(b"\0", 1)[0].decode("utf-8", "replace")

def getregs(pid):
    r = Regs()
    libc.ptrace(PTRACE_GETREGS, pid, None, ctypes.byref(r))
    return r

def main():
    out_path = sys.argv[1]
    cmd = sys.argv[sys.argv.index("--") + 1:]
    out = open(out_path, "w", buffering=1)
    pid = os.fork()
    if pid == 0:
        libc.ptrace(PTRACE_TRACEME, 0, None, None)
        os.execvp(cmd[0], cmd)
    _, st = os.waitpid(pid, 0)
    libc.ptrace(PTRACE_SETOPTIONS, pid, None, ctypes.c_void_p(OPT))
    libc.ptrace(PTRACE_SYSCALL, pid, None, None)
    inside = {pid: False}   # pid -> currently between entry and exit
    pending = {}            # pid -> (name, args_text, t0)
    alive = {pid}
    while alive:
        try:
            wpid, st = os.waitpid(-1, 0x40000000)
        except ChildProcessError:
            break
        if wpid not in inside:
            inside[wpid] = False
            alive.add(wpid)
        if os.WIFEXITED(st) or os.WIFSIGNALED(st):
            alive.discard(wpid)
            if wpid == pid:
                break
            continue
        sig = os.WSTOPSIG(st)
        ev = st >> 16
        if ev in (EV_FORK, EV_VFORK, EV_CLONE):
            newpid = ctypes.c_ulong(0)
            libc.ptrace(PTRACE_GETEVENTMSG, wpid, None, ctypes.byref(newpid))
            inside.setdefault(newpid.value, False)
            alive.add(newpid.value)
            libc.ptrace(PTRACE_SYSCALL, wpid, None, None)
            continue
        if ev == EV_EXEC:
            libc.ptrace(PTRACE_SYSCALL, wpid, None, None)
            continue
        if sig == (signal.SIGTRAP | 0x80):  # syscall stop
            r = getregs(wpid)
            t = time.time()
            if not inside[wpid]:
                inside[wpid] = True
                nr = r.orig_rax
                name = SYS.get(nr, f"syscall{nr}")
                if name == "openat":
                    args = f'{r.rdi & 0xffffffff}, "{read_cstr(wpid, r.rsi)}"'
                elif name == "open":
                    args = f'"{read_cstr(wpid, r.rdi)}"'
                elif name == "readlink":
                    args = f'"{read_cstr(wpid, r.rdi)}"'
                elif name == "newfstatat":
                    args = f'{r.rdi & 0xffffffff}, "{read_cstr(wpid, r.rsi)}"'
                else:
                    args = f"{r.rdi & 0xffffffff}, {r.rsi:#x}"
                pending[wpid] = (name, args, t)
            else:
                inside[wpid] = False
                name, args, t0 = pending.pop(wpid, ("?", "", t))
                ret = ctypes.c_longlong(r.rax).value
                out.write(f"{wpid} {t0:.6f} {name}({args}) = {ret} <{t - t0:.6f}>\n")
            libc.ptrace(PTRACE_SYSCALL, wpid, None, None)
            continue
        # other signals: pass through
        deliver = sig if sig not in (signal.SIGTRAP, signal.SIGSTOP) else 0
        libc.ptrace(PTRACE_SYSCALL, wpid, None, deliver)
    out.close()

if __name__ == "__main__":
    main()

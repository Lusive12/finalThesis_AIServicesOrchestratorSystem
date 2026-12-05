"""gpu_preflight.py — Shared-GPU Process & Baseline Preflight Check.

Checks all processes currently using the NVIDIA GPU, captures baseline VRAM,
temperature, power, and utilization before any benchmark runs, and surfaces a
clear notice when other users/lab processes share the GPU.
"""

from __future__ import annotations

import os
import subprocess
import time
import warnings
from typing import Any, Dict, List

with warnings.catch_warnings():
    warnings.simplefilter("ignore", FutureWarning)
    try:
        import pynvml
        PYNVML_AVAILABLE = True
    except ImportError:
        pynvml = None
        PYNVML_AVAILABLE = False

DISPLAY_PROCESS_NAMES = {
    "xorg",
    "xwayland",
    "gnome-shell",
    "xdg-desktop-portal-gnome",
    "gdm-wayland-session",
    "kwin_wayland",
    "kwin_x11",
    "mutter",
}


def _get_ps_details(pid: int) -> Dict[str, str]:
    try:
        res = subprocess.run(
            ["ps", "-p", str(pid), "-o", "user=,ppid=,etime=,args="],
            capture_output=True,
            text=True,
            timeout=3,
        )
        line = res.stdout.strip()
        if not line:
            return {"user": "unknown", "ppid": "", "etime": "", "cmd": "unknown"}
        parts = line.split(None, 3)
        return {
            "user": parts[0] if len(parts) > 0 else "unknown",
            "ppid": parts[1] if len(parts) > 1 else "",
            "etime": parts[2] if len(parts) > 2 else "",
            "cmd": parts[3] if len(parts) > 3 else "",
        }
    except Exception:
        return {"user": "unknown", "ppid": "", "etime": "", "cmd": "unknown"}


def _query_pmon_types() -> Dict[int, Dict[str, str]]:
    """Parses `nvidia-smi pmon -c 1` for process type (C/G) and SM/MEM %."""
    pmap: Dict[int, Dict[str, str]] = {}
    try:
        res = subprocess.run(
            ["nvidia-smi", "pmon", "-c", "1"],
            capture_output=True,
            text=True,
            timeout=5,
        )
        for line in res.stdout.splitlines():
            s = line.strip()
            if not s or s.startswith("#"):
                continue
            cols = s.split()
            if len(cols) >= 10 and cols[1].isdigit():
                pid = int(cols[1])
                pmap[pid] = {
                    "type": cols[2],
                    "sm_pct": cols[3],
                    "mem_pct": cols[4],
                    "command": cols[-1],
                }
    except Exception:
        pass
    return pmap


def _query_compute_and_graphics_apps() -> List[Dict[str, Any]]:
    processes: Dict[int, Dict[str, Any]] = {}
    pmon = _query_pmon_types()

    for query_cmd, kind in [
        (
            ["nvidia-smi", "--query-compute-apps=pid,process_name,used_memory", "--format=csv,noheader,nounits"],
            "C",
        ),
        (
            ["nvidia-smi", "--query-graphics-apps=pid,process_name,used_memory", "--format=csv,noheader,nounits"],
            "G",
        ),
    ]:
        try:
            res = subprocess.run(query_cmd, capture_output=True, text=True, timeout=5)
            for line in res.stdout.splitlines():
                s = line.strip()
                if not s or "No running processes" in s:
                    continue
                parts = [p.strip() for p in s.split(",")]
                if len(parts) < 3 or not parts[0].isdigit():
                    continue
                pid = int(parts[0])
                proc_name = parts[1]
                try:
                    mem_mib = float(parts[2])
                except ValueError:
                    mem_mib = 0.0

                existing = processes.get(pid)
                if existing:
                    if kind not in existing["type"]:
                        existing["type"] = f"{existing['type']}+{kind}"
                    existing["vram_mib"] = max(existing["vram_mib"], mem_mib)
                    continue

                ps_info = _get_ps_details(pid)
                pmon_info = pmon.get(pid, {})
                base_name = os.path.basename(proc_name).lower()
                is_display = (kind == "G") and (base_name in DISPLAY_PROCESS_NAMES)
                processes[pid] = {
                    "pid": pid,
                    "type": pmon_info.get("type", kind),
                    "process_name": proc_name,
                    "vram_mib": round(mem_mib, 1),
                    "sm_pct": pmon_info.get("sm_pct", "-"),
                    "mem_pct": pmon_info.get("mem_pct", "-"),
                    "user": ps_info["user"],
                    "etime": ps_info["etime"],
                    "cmd": ps_info["cmd"],
                    "is_display_system": is_display,
                    "is_self": pid == os.getpid(),
                }
        except Exception:
            pass

    return sorted(processes.values(), key=lambda x: (x["is_display_system"], -x["vram_mib"], x["pid"]))


def inspect_gpu_state(device_index: int = 0) -> Dict[str, Any]:
    """Captures full GPU telemetry + active processes without allocating CUDA memory."""
    snapshot: Dict[str, Any] = {
        "timestamp": time.strftime("%Y-%m-%d %H:%M:%S %z"),
        "gpu_name": "unknown",
        "driver_version": "unknown",
        "cuda_version": "unknown",
        "nvml_used_mb": None,
        "nvml_free_mb": None,
        "nvml_total_mb": None,
        "smi_fb_used_mib": None,
        "temp_c": None,
        "power_w": None,
        "power_limit_w": None,
        "gpu_util_pct": None,
        "mem_util_pct": None,
        "processes": [],
        "external_compute_processes": [],
        "gpu_shared_with_others": False,
    }

    try:
        res = subprocess.run(
            [
                "nvidia-smi",
                "--query-gpu=name,driver_version,memory.total,memory.used,memory.free,temperature.gpu,power.draw,power.limit,utilization.gpu,utilization.memory",
                "--format=csv,noheader,nounits",
            ],
            capture_output=True,
            text=True,
            timeout=5,
        )
        line = res.stdout.strip().splitlines()[0]
        parts = [p.strip() for p in line.split(",")]
        if len(parts) >= 10:
            snapshot["gpu_name"] = parts[0]
            snapshot["driver_version"] = parts[1]
            snapshot["smi_fb_used_mib"] = float(parts[3])
            snapshot["temp_c"] = float(parts[5])
            snapshot["power_w"] = float(parts[6]) if parts[6] not in ("N/A", "[N/A]") else None
            snapshot["power_limit_w"] = float(parts[7]) if parts[7] not in ("N/A", "[N/A]") else None
            snapshot["gpu_util_pct"] = float(parts[8])
            snapshot["mem_util_pct"] = float(parts[9])
    except Exception:
        pass

    if PYNVML_AVAILABLE and pynvml is not None:
        try:
            pynvml.nvmlInit()
            handle = pynvml.nvmlDeviceGetHandleByIndex(device_index)
            mem = pynvml.nvmlDeviceGetMemoryInfo(handle)
            snapshot["nvml_used_mb"] = round(mem.used / (1024 ** 2), 2)
            snapshot["nvml_free_mb"] = round(mem.free / (1024 ** 2), 2)
            snapshot["nvml_total_mb"] = round(mem.total / (1024 ** 2), 2)
            try:
                cuda_ver = pynvml.nvmlSystemGetCudaDriverVersion_v2()
                snapshot["cuda_version"] = f"{cuda_ver // 1000}.{(cuda_ver % 1000) // 10}"
            except Exception:
                pass
            pynvml.nvmlShutdown()
        except Exception:
            pass

    procs = _query_compute_and_graphics_apps()
    external = [p for p in procs if not p["is_display_system"] and not p["is_self"]]
    snapshot["processes"] = procs
    snapshot["external_compute_processes"] = external
    snapshot["gpu_shared_with_others"] = len(external) > 0
    return snapshot


def format_preflight_markdown(snapshot: Dict[str, Any], label: str = "Pre-Benchmark") -> str:
    lines = [
        f"#### {label} GPU State (`{snapshot['timestamp']}`)",
        f"- **GPU:** `{snapshot['gpu_name']}` | Driver `{snapshot['driver_version']}` | CUDA `{snapshot['cuda_version']}`",
        (
            f"- **VRAM:** NVML Used `{snapshot['nvml_used_mb']} MB` / `{snapshot['nvml_total_mb']} MB` "
            f"(Free `{snapshot['nvml_free_mb']} MB`, `nvidia-smi` FB `{snapshot['smi_fb_used_mib']} MiB`)"
        ),
        (
            f"- **Telemetry:** Temp `{snapshot['temp_c']} C` | Power `{snapshot['power_w']} W / {snapshot['power_limit_w']} W` "
            f"| GPU Util `{snapshot['gpu_util_pct']}%` | Mem Util `{snapshot['mem_util_pct']}%`"
        ),
    ]

    if snapshot["gpu_shared_with_others"]:
        lines.append(
            f"- **Shared-GPU Alert:** **YES** — {len(snapshot['external_compute_processes'])} non-display/external process(es) active on GPU. Inform lab users before heavy runs."
        )
    else:
        lines.append("- **Shared-GPU Alert:** **CLEAN** — No external compute processes detected (only desktop display processes if any).")

    if snapshot["processes"]:
        lines.append("")
        lines.append("| PID | Type | User | VRAM (MiB) | SM% | Elapsed | Command |")
        lines.append("|---:|:---:|---|---:|---:|---|---|")
        for p in snapshot["processes"]:
            cmd_short = p["cmd"].replace("|", "\\|")
            if len(cmd_short) > 70:
                cmd_short = cmd_short[:67] + "..."
            lines.append(
                f"| `{p['pid']}` | `{p['type']}` | `{p['user']}` | {p['vram_mib']} | {p['sm_pct']} | `{p['etime']}` | `{cmd_short}` |"
            )
    else:
        lines.append("- No active GPU processes reported by `nvidia-smi`.")

    return "\n".join(lines)


def run_preflight_check(strict: bool = False, device_index: int = 0) -> Dict[str, Any]:
    """Prints a clear terminal preflight report and optionally aborts if GPU is shared."""
    snap = inspect_gpu_state(device_index=device_index)
    print("=" * 72)
    print("[GPU PREFLIGHT CHECK] Shared-GPU Activity & Baseline Verification")
    print("=" * 72)
    print(f"GPU       : {snap['gpu_name']} (Driver {snap['driver_version']}, CUDA {snap['cuda_version']})")
    print(
        f"VRAM      : NVML Used={snap['nvml_used_mb']} MB / {snap['nvml_total_mb']} MB "
        f"(Free={snap['nvml_free_mb']} MB | nvidia-smi FB={snap['smi_fb_used_mib']} MiB)"
    )
    print(
        f"Telemetry : Temp={snap['temp_c']} C | Power={snap['power_w']} W / {snap['power_limit_w']} W | "
        f"GPU Util={snap['gpu_util_pct']}% | Mem Util={snap['mem_util_pct']}%"
    )
    if snap["processes"]:
        print("\nActive GPU Processes:")
        for p in snap["processes"]:
            tag = "DISPLAY" if p["is_display_system"] else "EXTERNAL/COMPUTE"
            print(
                f"  - PID {p['pid']} [{p['type']} | {tag}] user={p['user']} "
                f"vram={p['vram_mib']} MiB sm={p['sm_pct']}% etime={p['etime']} cmd={p['cmd']}"
            )
    else:
        print("\nActive GPU Processes: None")

    if snap["gpu_shared_with_others"]:
        print("\n[!] SHARED GPU WARNING: External compute process(es) are using the GPU right now.")
        print("    -> Inform lab teammates before launching heavy AI models/benchmarks.")
        if strict:
            print("[✗] Aborting because --strict-gpu-clean was requested.")
            raise RuntimeError("GPU is currently shared with external compute processes.")
    else:
        print("\n[✓] GPU compute is clean (no external compute processes detected).")
    print("=" * 72)
    return snap


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Check shared GPU processes and baseline state")
    parser.add_argument("--strict", action="store_true", help="Exit non-zero if external compute processes exist")
    args = parser.parse_args()
    run_preflight_check(strict=args.strict)

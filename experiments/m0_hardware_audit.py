"""m0_hardware_audit.py — Milestone M0 Hardware Audit & Non-AI Baseline Benchmark.

Runs a shared-GPU preflight check first, inspects OS/board/CPU/RAM/SSD/GPU/peripherals,
and benchmarks Host RAM copy, NVMe direct I/O, PCIe H2D/D2H (pageable & pinned),
NVML idle sampling, and FastAPI gateway latency without loading any AI models.
"""

from __future__ import annotations

import argparse
import asyncio
import ctypes
import json
import os
from pathlib import Path
import platform
import shutil
import statistics
import subprocess
import sys
import time
import warnings
from typing import Any, Dict, List, Optional

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

import httpx
import numpy as np
import psutil

with warnings.catch_warnings():
    warnings.simplefilter("ignore", FutureWarning)
    import pynvml

from experiments.gpu_preflight import run_preflight_check
from experiments.runlog import Run
from src.orchestrator.main import app as fastapi_app
from src.resource_mgmt.gpu_monitor import GPUMonitor


def _read_sysfs(name: str) -> str:
    p = Path("/sys/class/dmi/id") / name
    try:
        return p.read_text(encoding="utf-8", errors="replace").strip()
    except Exception:
        return "N/A"


def _run_cmd(cmd: List[str], timeout: int = 15) -> str:
    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        return (res.stdout or res.stderr).strip()
    except Exception as exc:
        return f"error: {exc}"


def _inspect_system() -> Dict[str, Any]:
    os_pretty = "unknown"
    for line in _read_file_lines("/etc/os-release"):
        if line.startswith("PRETTY_NAME="):
            os_pretty = line.split("=", 1)[1].strip().strip('"')

    cpu_info: Dict[str, str] = {}
    for line in _run_cmd(["lscpu"]).splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            cpu_info[k.strip()] = v.strip()

    nvidia_bdf = ""
    for line in _run_cmd(["lspci"]).splitlines():
        if "nvidia" in line.lower():
            nvidia_bdf = line.split()[0]
            break

    pci_base = Path(f"/sys/bus/pci/devices/0000:{nvidia_bdf}") if nvidia_bdf else None
    pcie_cur_speed = (pci_base / "current_link_speed").read_text().strip() if pci_base and (pci_base / "current_link_speed").exists() else "N/A"
    pcie_cur_width = (pci_base / "current_link_width").read_text().strip() if pci_base and (pci_base / "current_link_width").exists() else "N/A"
    pcie_max_speed = (pci_base / "max_link_speed").read_text().strip() if pci_base and (pci_base / "max_link_speed").exists() else "N/A"
    pcie_max_width = (pci_base / "max_link_width").read_text().strip() if pci_base and (pci_base / "max_link_width").exists() else "N/A"

    disk_usage = shutil.disk_usage("/")
    vm = psutil.virtual_memory()
    sw = psutil.swap_memory()

    return {
        "hostname": platform.node(),
        "os": os_pretty,
        "kernel": platform.release(),
        "python": platform.python_version(),
        "motherboard": {
            "vendor": _read_sysfs("board_vendor"),
            "board_name": _read_sysfs("board_name"),
            "bios_version": _read_sysfs("bios_version"),
        },
        "cpu": {
            "model": cpu_info.get("Model name", "unknown"),
            "cores": int(cpu_info.get("Core(s) per socket", 0) or 0),
            "threads": int(cpu_info.get("CPU(s)", 0) or 0),
            "max_mhz": float(cpu_info.get("CPU max MHz", 0.0) or 0.0),
        },
        "ram": {
            "total_gib": round(vm.total / (1024 ** 3), 2),
            "available_gib": round(vm.available / (1024 ** 3), 2),
            "used_gib": round(vm.used / (1024 ** 3), 2),
            "swap_total_gib": round(sw.total / (1024 ** 3), 2),
        },
        "storage": {
            "root_total_gib": round(disk_usage.total / (1024 ** 3), 2),
            "root_used_gib": round(disk_usage.used / (1024 ** 3), 2),
            "root_free_gib": round(disk_usage.free / (1024 ** 3), 2),
            "lsblk": _run_cmd(["lsblk", "-d", "-o", "NAME,SIZE,TYPE,MODEL,TRAN"]),
        },
        "pcie": {
            "nvidia_bdf": nvidia_bdf,
            "current_speed": pcie_cur_speed,
            "current_width": pcie_cur_width,
            "device_max_speed": pcie_max_speed,
            "device_max_width": pcie_max_width,
        },
    }


def _read_file_lines(path: str) -> List[str]:
    try:
        return Path(path).read_text(encoding="utf-8", errors="replace").splitlines()
    except Exception:
        return []


def _bench_nvml_idle(seconds: float = 3.0, interval_ms: int = 50) -> Dict[str, Any]:
    mon = GPUMonitor(device_index=0, sample_interval_ms=interval_ms)
    samples: List[float] = []
    mon.start_sampling(callback=lambda m: samples.append(m["used_mb"]))
    cpu_pcts: List[float] = []
    t0 = time.perf_counter()
    while time.perf_counter() - t0 < seconds:
        cpu_pcts.append(psutil.cpu_percent(interval=0.25))
    peak = mon.stop_sampling()
    mem = mon.get_memory_info()
    mon.close()

    temp_c = None
    power_w = None
    gpu_util = None
    try:
        pynvml.nvmlInit()
        h = pynvml.nvmlDeviceGetHandleByIndex(0)
        temp_c = pynvml.nvmlDeviceGetTemperature(h, pynvml.NVML_TEMPERATURE_GPU)
        power_w = round(pynvml.nvmlDeviceGetPowerUsage(h) / 1000.0, 2)
        gpu_util = pynvml.nvmlDeviceGetUtilizationRates(h).gpu
        pynvml.nvmlShutdown()
    except Exception:
        pass

    return {
        "duration_s": seconds,
        "interval_ms": interval_ms,
        "sample_count": len(samples),
        "vram_min_mb": round(min(samples), 2) if samples else None,
        "vram_peak_mb": round(peak, 2),
        "vram_free_mb": mem["free_mb"],
        "vram_total_mb": mem["total_mb"],
        "temp_c": temp_c,
        "power_w": power_w,
        "gpu_util_pct": gpu_util,
        "cpu_load_avg_pct": round(statistics.mean(cpu_pcts), 1) if cpu_pcts else None,
    }


def _bench_ram_copy(size_mb: int = 512, reps: int = 5) -> Dict[str, Any]:
    count = (size_mb * 1024 * 1024) // 8
    src = np.ones((count,), dtype=np.float64)
    dst = np.empty_like(src)
    np.copyto(dst, src)
    bws = []
    for _ in range(reps):
        t0 = time.perf_counter()
        np.copyto(dst, src)
        dt = time.perf_counter() - t0
        bws.append((size_mb / 1024.0) / dt)
    return {
        "buffer_mib": size_mb,
        "reps": reps,
        "mean_gib_s": round(statistics.mean(bws), 2),
        "min_gib_s": round(min(bws), 2),
        "max_gib_s": round(max(bws), 2),
    }


def _bench_ssd_direct_io(size_mib: int = 1024) -> Dict[str, Any]:
    tmp_path = ROOT_DIR / ".m0_ssd_bench.tmp"
    result: Dict[str, Any] = {"size_mib": size_mib, "write_gb_s": None, "cold_read_gb_s": None}
    try:
        w_out = _run_cmd(
            ["dd", "if=/dev/zero", f"of={tmp_path}", "bs=1M", f"count={size_mib}", "oflag=direct", "conv=fdatasync"],
            timeout=60,
        )
        r_out = _run_cmd(
            ["dd", f"if={tmp_path}", "of=/dev/null", "bs=1M", f"count={size_mib}", "iflag=direct"],
            timeout=60,
        )
        result["write_raw"] = w_out.splitlines()[-1] if w_out else ""
        result["read_raw"] = r_out.splitlines()[-1] if r_out else ""
        for raw, key in [(result["write_raw"], "write_gb_s"), (result["read_raw"], "cold_read_gb_s")]:
            if "," in raw:
                spd = raw.split(",")[-1].strip()
                if "GB/s" in spd:
                    result[key] = float(spd.replace("GB/s", "").strip())
                elif "MB/s" in spd:
                    result[key] = round(float(spd.replace("MB/s", "").strip()) / 1000.0, 3)
    finally:
        if tmp_path.exists():
            tmp_path.unlink()
    return result


def _bench_pcie_cuda(size_mib: int = 512, reps: int = 5) -> Dict[str, Any]:
    candidates = [
        "/usr/local/cuda-13.2/lib64/libcudart.so",
        "/usr/local/cuda-13.0/lib64/libcudart.so",
        "/usr/local/cuda/lib64/libcudart.so",
        "/usr/local/lib/ollama/cuda_v13/libcudart.so.13",
        "/usr/local/lib/ollama/cuda_v12/libcudart.so.12",
    ]
    cudart = None
    loaded_path = None
    for path in candidates:
        try:
            cudart = ctypes.CDLL(path)
            loaded_path = path
            break
        except OSError:
            continue

    if not cudart:
        return {"available": False, "error": "libcudart.so not found"}

    cuda_h2d = 1
    cuda_d2h = 2
    size_bytes = size_mib * 1024 * 1024
    d_ptr = ctypes.c_void_p()
    h_pinned = ctypes.c_void_p()
    h_pageable = (ctypes.c_char * size_bytes)()

    if cudart.cudaMalloc(ctypes.byref(d_ptr), ctypes.c_size_t(size_bytes)) != 0:
        return {"available": False, "error": "cudaMalloc failed"}
    if cudart.cudaHostAlloc(ctypes.byref(h_pinned), ctypes.c_size_t(size_bytes), 0) != 0:
        cudart.cudaFree(d_ptr)
        return {"available": False, "error": "cudaHostAlloc failed"}

    try:
        ctypes.memset(h_pinned, 0xAB, size_bytes)

        def _measure(dst: Any, src: Any, kind: int) -> Dict[str, float]:
            assert cudart.cudaMemcpy(dst, src, ctypes.c_size_t(size_bytes), kind) == 0
            cudart.cudaDeviceSynchronize()
            gbs = []
            for _ in range(reps):
                t0 = time.perf_counter()
                assert cudart.cudaMemcpy(dst, src, ctypes.c_size_t(size_bytes), kind) == 0
                cudart.cudaDeviceSynchronize()
                dt = time.perf_counter() - t0
                gbs.append((size_bytes / 1e9) / dt)
            return {
                "mean_gb_s": round(statistics.mean(gbs), 2),
                "min_gb_s": round(min(gbs), 2),
                "max_gb_s": round(max(gbs), 2),
            }

        return {
            "available": True,
            "cudart_path": loaded_path,
            "buffer_mib": size_mib,
            "reps": reps,
            "pageable_h2d": _measure(d_ptr, h_pageable, cuda_h2d),
            "pageable_d2h": _measure(h_pageable, d_ptr, cuda_d2h),
            "pinned_h2d": _measure(d_ptr, h_pinned, cuda_h2d),
            "pinned_d2h": _measure(h_pinned, d_ptr, cuda_d2h),
        }
    finally:
        cudart.cudaFreeHost(h_pinned)
        cudart.cudaFree(d_ptr)


async def _bench_gateway_async() -> Dict[str, Any]:
    results: Dict[str, Any] = {}
    transport = httpx.ASGITransport(app=fastapi_app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        for ep in ["/health", "/services", "/api/services", "/api/kiosk-config"]:
            await client.get(ep)
            lat_ms = []
            last_code = None
            for _ in range(20):
                t0 = time.perf_counter()
                resp = await client.get(ep)
                lat_ms.append((time.perf_counter() - t0) * 1000.0)
                last_code = resp.status_code
            results[f"GET {ep}"] = {
                "status": last_code,
                "mean_ms": round(statistics.mean(lat_ms), 2),
                "max_ms": round(max(lat_ms), 2),
            }

        mode_lat_ms = []
        last_code = None
        for mode in ["conversation", "virtual_tryon", "standby"] * 5:
            t0 = time.perf_counter()
            resp = await client.post("/api/v1/mode/switch", json={"target_mode": mode})
            mode_lat_ms.append((time.perf_counter() - t0) * 1000.0)
            last_code = resp.status_code
        results["POST /api/v1/mode/switch"] = {
            "status": last_code,
            "mean_ms": round(statistics.mean(mode_lat_ms), 2),
            "max_ms": round(max(mode_lat_ms), 2),
        }
    return results


def _inspect_peripherals_and_software() -> Dict[str, Any]:
    browsers = {}
    for b in ["chromium-browser", "chromium", "google-chrome", "firefox", "brave-browser"]:
        path = shutil.which(b)
        if path:
            browsers[b] = path

    env = dict(os.environ)
    env.setdefault("DISPLAY", ":0")
    xrandr_out = ""
    try:
        res = subprocess.run(["xrandr", "--current"], capture_output=True, text=True, env=env, timeout=3)
        xrandr_out = "\n".join(res.stdout.splitlines()[:12])
    except Exception as exc:
        xrandr_out = f"unavailable ({exc})"

    return {
        "browsers_found": browsers,
        "chromium_installed": any(k in browsers for k in ("chromium-browser", "chromium")),
        "docker_version": _run_cmd(["docker", "--version"]),
        "v4l2_devices": _run_cmd(["v4l2-ctl", "--list-devices"]),
        "audio_capture": _run_cmd(["arecord", "-l"]),
        "audio_playback": _run_cmd(["aplay", "-l"]),
        "xrandr_head": xrandr_out,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="M0 Hardware Audit & Non-AI Baseline Benchmark")
    parser.add_argument("--strict-gpu-clean", action="store_true", help="Abort if external compute processes use the GPU")
    parser.add_argument("--skip-ssd", action="store_true", help="Skip 1 GiB NVMe direct I/O benchmark")
    parser.add_argument("--tag", default="m0", help="Run tag suffix")
    args = parser.parse_args()

    # Mandatory shared-GPU preflight BEFORE starting benchmark
    preflight = run_preflight_check(strict=args.strict_gpu_clean)

    with Run(
        "m0_hardware_audit",
        args={"strict_gpu_clean": args.strict_gpu_clean, "skip_ssd": args.skip_ssd},
        tag=args.tag,
        title="M0 Hardware Audit & Non-AI Performance Baseline",
    ) as run:
        run.log(
            f"[Preflight] GPU={preflight['gpu_name']} | NVML Used={preflight['nvml_used_mb']} MB / {preflight['nvml_total_mb']} MB | "
            f"Shared={preflight['gpu_shared_with_others']}"
        )

        sys_info = _inspect_system()
        run.log(
            f"[System] Board={sys_info['motherboard']['board_name']} (BIOS {sys_info['motherboard']['bios_version']}) | "
            f"CPU={sys_info['cpu']['model']} | RAM={sys_info['ram']['total_gib']} GiB | "
            f"Disk Free={sys_info['storage']['root_free_gib']}/{sys_info['storage']['root_total_gib']} GiB | "
            f"PCIe={sys_info['pcie']['current_speed']} x{sys_info['pcie']['current_width']}"
        )

        nvml_idle = _bench_nvml_idle(seconds=3.0, interval_ms=50)
        run.log(
            f"[NVML 3s] samples={nvml_idle['sample_count']} | min={nvml_idle['vram_min_mb']} MB | "
            f"peak={nvml_idle['vram_peak_mb']} MB | free={nvml_idle['vram_free_mb']} MB | "
            f"temp={nvml_idle['temp_c']}C | power={nvml_idle['power_w']}W | cpu_avg={nvml_idle['cpu_load_avg_pct']}%"
        )

        ram_bw = _bench_ram_copy(size_mb=512, reps=5)
        run.log(f"[RAM Copy 512MB x5] mean={ram_bw['mean_gib_s']} GiB/s (min={ram_bw['min_gib_s']}, max={ram_bw['max_gib_s']})")

        ssd_bw = {"skipped": True} if args.skip_ssd else _bench_ssd_direct_io(size_mib=1024)
        if not args.skip_ssd:
            run.log(f"[SSD Direct I/O 1GiB] write={ssd_bw['write_gb_s']} GB/s | cold_read={ssd_bw['cold_read_gb_s']} GB/s")

        pcie_bw = _bench_pcie_cuda(size_mib=512, reps=5)
        if pcie_bw.get("available"):
            run.log(
                f"[PCIe 512MiB x5] Pageable H2D={pcie_bw['pageable_h2d']['mean_gb_s']} GB/s, "
                f"D2H={pcie_bw['pageable_d2h']['mean_gb_s']} GB/s | "
                f"Pinned H2D={pcie_bw['pinned_h2d']['mean_gb_s']} GB/s, "
                f"D2H={pcie_bw['pinned_d2h']['mean_gb_s']} GB/s"
            )
        else:
            run.log(f"[PCIe Benchmark] Unavailable: {pcie_bw.get('error')}")

        gw_bench = asyncio.run(_bench_gateway_async())
        for ep, stats in gw_bench.items():
            run.log(f"[Gateway] {ep} -> HTTP {stats['status']} | mean={stats['mean_ms']} ms | max={stats['max_ms']} ms")

        periph = _inspect_peripherals_and_software()
        run.log(f"[Software] browsers={list(periph['browsers_found'].keys())} | chromium_installed={periph['chromium_installed']}")

        summary = {
            "preflight": preflight,
            "system": sys_info,
            "nvml_idle": nvml_idle,
            "ram_bandwidth": ram_bw,
            "ssd_bandwidth": ssd_bw,
            "pcie_bandwidth": pcie_bw,
            "gateway_baseline_ms": gw_bench,
            "peripherals_and_software": periph,
        }
        summary_path = run.run_dir / "summary.json"
        summary_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")

        # Structured Markdown results & insights
        perf_rows = [
            "| Subsystem | Metric | Measured Result |",
            "|---|---|---|",
            f"| **Motherboard / CPU** | Board / CPU | `{sys_info['motherboard']['board_name']}` (BIOS `{sys_info['motherboard']['bios_version']}`) / `{sys_info['cpu']['model']}` |",
            f"| **Host RAM** | Capacity / `numpy.copyto` | `{sys_info['ram']['total_gib']} GiB` (`{sys_info['ram']['available_gib']} GiB` avail) / `{ram_bw['mean_gib_s']} GiB/s` |",
            f"| **Storage (`/`)** | Free / Direct I/O 1 GiB | `{sys_info['storage']['root_free_gib']} / {sys_info['storage']['root_total_gib']} GiB` free / W `{ssd_bw.get('write_gb_s')} GB/s`, R `{ssd_bw.get('cold_read_gb_s')} GB/s` |",
            f"| **NVML Baseline (3s)** | Peak Used / Free / Temp / Power | `{nvml_idle['vram_peak_mb']} MB` / `{nvml_idle['vram_free_mb']} MB` / `{nvml_idle['temp_c']} C` / `{nvml_idle['power_w']} W` |",
        ]
        if pcie_bw.get("available"):
            perf_rows.append(
                f"| **PCIe Link ({sys_info['pcie']['current_speed']} x{sys_info['pcie']['current_width']})** | Pageable / Pinned H2D & D2H | "
                f"Pageable `{pcie_bw['pageable_h2d']['mean_gb_s']}` / `{pcie_bw['pageable_d2h']['mean_gb_s']} GB/s` \\| "
                f"Pinned `{pcie_bw['pinned_h2d']['mean_gb_s']}` / `{pcie_bw['pinned_d2h']['mean_gb_s']} GB/s` |"
            )
        for ep, st in gw_bench.items():
            perf_rows.append(f"| **Gateway (`{ep}`)** | Mean / Max ASGI Latency | `{st['mean_ms']} ms` / `{st['max_ms']} ms` (HTTP `{st['status']}`) |")
        run.add_section_md("Hardware & Non-AI Performance Summary", "\n".join(perf_rows))

        # Insights
        if sys_info["motherboard"]["board_name"] == "X300-ITX":
            run.add_insight(
                f"**Hardware Reality (`X300-ITX` vs `X600`):** Board is `ASRock X300-ITX` (`{sys_info['cpu']['model']}`), "
                f"limiting PCIe to **{sys_info['pcie']['current_speed']} x{sys_info['pcie']['current_width']}** "
                f"(measured Pinned H2D `{pcie_bw.get('pinned_h2d', {}).get('mean_gb_s')} GB/s`, vs `15.8 GB/s` PCIe 4.0 assumption)."
            )
        if pcie_bw.get("available"):
            h2d = pcie_bw["pinned_h2d"]["mean_gb_s"]
            run.add_insight(
                f"**Swap Transfer Budget:** At `{h2d} GB/s` Pinned H2D, transferring a 3.5 GB LLM takes ~`{3.5 / h2d:.2f} s` "
                f"and a 7.0 GB exclusive model takes ~`{7.0 / h2d:.2f} s` purely on PCIe DMA before runtime init."
            )
        run.add_insight(
            f"**RAM vs Disk Headroom:** Host RAM (`{sys_info['ram']['total_gib']} GiB`) needs no upgrade for Strategy C/D, "
            f"but `/` only has **`{sys_info['storage']['root_free_gib']} GiB` free**—monitor disk before downloading weights."
        )
        if preflight["gpu_shared_with_others"]:
            ext_desc = ", ".join(f"PID {p['pid']} ({p['cmd']}, {p['vram_mib']} MiB)" for p in preflight["external_compute_processes"])
            run.add_insight(
                f"**Shared-GPU Contamination Notice:** External GPU process(es) active during this run: {ext_desc}. "
                f"Baseline NVML used (`{nvml_idle['vram_peak_mb']} MB`) includes this external footprint; coordinate with lab mates before running AI model benchmarks."
            )
        if not periph["chromium_installed"]:
            run.add_insight(
                f"**Kiosk Browser Gap:** `chromium-browser` is not installed (found: `{list(periph['browsers_found'].keys())}`). "
                "Install Chromium or update `run.py kiosk` before running M4 kiosk UI tests."
            )


if __name__ == "__main__":
    main()

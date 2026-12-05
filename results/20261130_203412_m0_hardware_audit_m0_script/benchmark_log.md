# Benchmark Run Log — M0 Hardware Audit & Non-AI Performance Baseline

- **Run ID:** `20261130_203412_m0_hardware_audit_m0_script`
- **Timestamp:** `2026-11-30 20:34:12 +0700`
- **Status:** `OK` (`6.912 s`)
- **Host OS:** `Linux 7.0.0-43-generic` | **Python:** `3.12.3`
- **Git Commit:** `unknown`
- **Command:** `experiments/m0_hardware_audit.py --tag m0_script`
- **Args:** `{"strict_gpu_clean": false, "skip_ssd": false}`

### GPU Preflight Check (Before Run)

#### Pre-Run GPU State (`2026-11-30 20:34:12 +0700`)
- **GPU:** `NVIDIA GeForce RTX 5060` | Driver `595.99.02` | CUDA `13.2`
- **VRAM:** NVML Used `1048.44 MB` / `8151.0 MB` (Free `7102.56 MB`, `nvidia-smi` FB `589.0 MiB`)
- **Telemetry:** Temp `53.0 C` | Power `30.78 W / 145.0 W` | GPU Util `8.0%` | Mem Util `3.0%`
- **Shared-GPU Alert:** **YES** — 1 non-display/external process(es) active on GPU. Inform lab users before heavy runs.

| PID | Type | User | VRAM (MiB) | SM% | Elapsed | Command |
|---:|:---:|---|---:|---:|---|---|
| `921134` | `C` | `tugasak+` | 404.0 | 6 | `3-07:03:51` | `python3 /aio/ds/runner.py /aio/run/cameras.json` |

### Hardware & Non-AI Performance Summary

| Subsystem | Metric | Measured Result |
|---|---|---|
| **Motherboard / CPU** | Board / CPU | `X300-ITX` (BIOS `P1.70`) / `AMD Ryzen 5 5600 6-Core Processor` |
| **Host RAM** | Capacity / `numpy.copyto` | `31.26 GiB` (`27.11 GiB` avail) / `18.17 GiB/s` |
| **Storage (`/`)** | Free / Direct I/O 1 GiB | `50.75 / 456.99 GiB` free / W `2.7 GB/s`, R `3.1 GB/s` |
| **NVML Baseline (3s)** | Peak Used / Free / Temp / Power | `1048.44 MB` / `7102.56 MB` / `54 C` / `31.22 W` |
| **PCIe Link (8.0 GT/s PCIe x8)** | Pageable / Pinned H2D & D2H | Pageable `7.1` / `7.23 GB/s` \| Pinned `7.16` / `7.24 GB/s` |
| **Gateway (`GET /health`)** | Mean / Max ASGI Latency | `0.32 ms` / `0.42 ms` (HTTP `200`) |
| **Gateway (`GET /services`)** | Mean / Max ASGI Latency | `0.43 ms` / `0.5 ms` (HTTP `200`) |
| **Gateway (`GET /api/services`)** | Mean / Max ASGI Latency | `0.37 ms` / `1.1 ms` (HTTP `200`) |
| **Gateway (`GET /api/kiosk-config`)** | Mean / Max ASGI Latency | `0.29 ms` / `0.32 ms` (HTTP `200`) |
| **Gateway (`POST /api/v1/mode/switch`)** | Mean / Max ASGI Latency | `0.43 ms` / `0.6 ms` (HTTP `200`) |

### GPU Post-Run State (After Run)

#### Post-Run GPU State (`2026-11-30 20:34:19 +0700`)
- **GPU:** `NVIDIA GeForce RTX 5060` | Driver `595.99.02` | CUDA `13.2`
- **VRAM:** NVML Used `1165.56 MB` / `8151.0 MB` (Free `6985.44 MB`, `nvidia-smi` FB `706.0 MiB`)
- **Telemetry:** Temp `55.0 C` | Power `39.32 W / 145.0 W` | GPU Util `100.0%` | Mem Util `9.0%`
- **Shared-GPU Alert:** **YES** — 1 non-display/external process(es) active on GPU. Inform lab users before heavy runs.

| PID | Type | User | VRAM (MiB) | SM% | Elapsed | Command |
|---:|:---:|---|---:|---:|---|---|
| `921134` | `C` | `tugasak+` | 404.0 | 84 | `3-07:03:58` | `python3 /aio/ds/runner.py /aio/run/cameras.json` |
| `3251615` | `C` | `tugasak+` | 112.0 | - | `00:07` | `/home/tugasakhir/TA Rendy/.venv/bin/python experiments/m0_hardware_...` |

### Insights & Analysis

- **Hardware Reality (`X300-ITX` vs `X600`):** Board is `ASRock X300-ITX` (`AMD Ryzen 5 5600 6-Core Processor`), limiting PCIe to **8.0 GT/s PCIe x8** (measured Pinned H2D `7.16 GB/s`, vs `15.8 GB/s` PCIe 4.0 assumption).
- **Swap Transfer Budget:** At `7.16 GB/s` Pinned H2D, transferring a 3.5 GB LLM takes ~`0.49 s` and a 7.0 GB exclusive model takes ~`0.98 s` purely on PCIe DMA before runtime init.
- **RAM vs Disk Headroom:** Host RAM (`31.26 GiB`) needs no upgrade for Strategy C/D, but `/` only has **`50.75 GiB` free**—monitor disk before downloading weights.
- **Shared-GPU Contamination Notice:** External GPU process(es) active during this run: PID 921134 (python3 /aio/ds/runner.py /aio/run/cameras.json, 404.0 MiB). Baseline NVML used (`1048.44 MB`) includes this external footprint; coordinate with lab mates before running AI model benchmarks.
- **Kiosk Browser Gap:** `chromium-browser` is not installed (found: `['firefox', 'brave-browser']`). Install Chromium or update `run.py kiosk` before running M4 kiosk UI tests.

### Raw Execution Output (`run.log`)

```text
[*] Experiment run started: results/20261130_203412_m0_hardware_audit_m0_script
[Preflight] GPU=NVIDIA GeForce RTX 5060 | NVML Used=1048.44 MB / 8151.0 MB | Shared=True
[System] Board=X300-ITX (BIOS P1.70) | CPU=AMD Ryzen 5 5600 6-Core Processor | RAM=31.26 GiB | Disk Free=50.75/456.99 GiB | PCIe=8.0 GT/s PCIe x8
[NVML 3s] samples=60 | min=1048.44 MB | peak=1048.44 MB | free=7102.56 MB | temp=54C | power=31.22W | cpu_avg=1.8%
[RAM Copy 512MB x5] mean=18.17 GiB/s (min=18.08, max=18.22)
[SSD Direct I/O 1GiB] write=2.7 GB/s | cold_read=3.1 GB/s
[PCIe 512MiB x5] Pageable H2D=7.1 GB/s, D2H=7.23 GB/s | Pinned H2D=7.16 GB/s, D2H=7.24 GB/s
[Gateway] GET /health -> HTTP 200 | mean=0.32 ms | max=0.42 ms
[Gateway] GET /services -> HTTP 200 | mean=0.43 ms | max=0.5 ms
[Gateway] GET /api/services -> HTTP 200 | mean=0.37 ms | max=1.1 ms
[Gateway] GET /api/kiosk-config -> HTTP 200 | mean=0.29 ms | max=0.32 ms
[Gateway] POST /api/v1/mode/switch -> HTTP 200 | mean=0.43 ms | max=0.6 ms
[Software] browsers=['firefox', 'brave-browser'] | chromium_installed=False
[✓] Experiment run completed successfully in 6.91s
```

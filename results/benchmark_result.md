# Benchmark Results & Shared-GPU Activity Log

> Cumulative log of every hardware audit, baseline measurement, and orchestration benchmark executed in `results/`.
> Every run includes a pre-benchmark shared-GPU process check so lab teammates can be notified before heavy workloads.

---

## [2026-11-30 20:16:18 +0700] `20261130_201618_m0_hardware_audit_baseline` — M0 Hardware Audit & Baseline (Initial Manual Run)

- **Status:** `OK` | **Duration:** `0.020 s` (artifact capture after inline M0 checks) | **Pre-Run GPU Check:** `SHARED (PID 921134 python3 /aio/ds/runner.py: 404 MiB)`
- **Run Artifacts:** [`20261130_201618_m0_hardware_audit_baseline/benchmark_log.md`](file:///home/tugasakhir/TA%20Rendy/results/20261130_201618_m0_hardware_audit_baseline/benchmark_log.md) | [`summary.json`](file:///home/tugasakhir/TA%20Rendy/results/20261130_201618_m0_hardware_audit_baseline/summary.json)

### Key Insights

- **Hardware Reality (`X300-ITX` vs `X600`):** Verified `ASRock X300-ITX` + `Ryzen 5 5600` + `PCIe 3.0 x8` (`7.17 GB/s` Pinned H2D), settling the contradiction with hostname `tugasakhir-X600-ITX`.
- **RAM Already 32 GB (`31.26 GiB`) / Disk Tight (`51 GiB` free):** No RAM upgrade needed, but free disk space on `/` is tight at 89% used.
- **Shared GPU Notice:** Lab process `PID 921134` (`404 MiB`) was active during audit; `gpu_preflight.py` was added to enforce pre-benchmark checks on future runs.

---

## [2026-11-30 20:34:12 +0700] `20261130_203412_m0_hardware_audit_m0_script` — M0 Hardware Audit & Non-AI Performance Baseline

- **Status:** `OK` | **Duration:** `6.912 s` | **Pre-Run GPU Check:** `SHARED (PID 921134 (tugasak+: 404.0 MiB))`
- **Run Artifacts:** [`20261130_203412_m0_hardware_audit_m0_script/benchmark_log.md`](file:///home/tugasakhir/TA%20Rendy/results/20261130_203412_m0_hardware_audit_m0_script/benchmark_log.md) | [`meta.json`](file:///home/tugasakhir/TA%20Rendy/results/20261130_203412_m0_hardware_audit_m0_script/meta.json)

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

### Key Insights

- **Hardware Reality (`X300-ITX` vs `X600`):** Board is `ASRock X300-ITX` (`AMD Ryzen 5 5600 6-Core Processor`), limiting PCIe to **8.0 GT/s PCIe x8** (measured Pinned H2D `7.16 GB/s`, vs `15.8 GB/s` PCIe 4.0 assumption).
- **Swap Transfer Budget:** At `7.16 GB/s` Pinned H2D, transferring a 3.5 GB LLM takes ~`0.49 s` and a 7.0 GB exclusive model takes ~`0.98 s` purely on PCIe DMA before runtime init.
- **RAM vs Disk Headroom:** Host RAM (`31.26 GiB`) needs no upgrade for Strategy C/D, but `/` only has **`50.75 GiB` free**—monitor disk before downloading weights.
- **Shared-GPU Contamination Notice:** External GPU process(es) active during this run: PID 921134 (python3 /aio/ds/runner.py /aio/run/cameras.json, 404.0 MiB). Baseline NVML used (`1048.44 MB`) includes this external footprint; coordinate with lab mates before running AI model benchmarks.
- **Kiosk Browser Gap:** `chromium-browser` is not installed (found: `['firefox', 'brave-browser']`). Install Chromium or update `run.py kiosk` before running M4 kiosk UI tests.

---

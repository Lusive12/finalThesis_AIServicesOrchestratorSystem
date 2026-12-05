# Benchmark Run Log — M0 Hardware Audit & Baseline (Initial Manual Run)

- **Run ID:** `20261130_201618_m0_hardware_audit_baseline`
- **Timestamp:** `2026-11-30 20:16:18 +0700`
- **Status:** `ok` (`0.02 s` serialization; preceded by live command runs `20:12–20:15`)
- **Command:** Initial M0 inline inspection & non-AI hardware benchmark (recorded via `experiments/runlog.py`)

### GPU Preflight Check (Observed During Audit)

- **GPU:** `NVIDIA GeForce RTX 5060` (`8151 MiB`) | Driver `595.99.02` | CUDA `13.2`
- **VRAM:** NVML Used `1046.38 MB` / `8151.00 MB` (Free `7104.62 MB`, `nvidia-smi` FB `587 MiB`)
- **Telemetry:** Temp `53 C` | Power `30.93 W / 145.00 W` | GPU Util `5%` | Mem Util `2%`
- **Shared-GPU Alert:** **YES** — External process `PID 921134` (`python3 /aio/ds/runner.py /a`, `404 MiB`) active alongside desktop GUI (`Xorg` `97 MiB`, `gnome-shell` `33 MiB`, `xdg-desktop-portal-gnome` `2 MiB`).

### Hardware & Non-AI Performance Summary

| Subsystem | Metric | Measured Result |
|---|---|---|
| **Motherboard / CPU** | Board / CPU | `ASRock X300-ITX` (BIOS `P1.70`, hostname `tugasakhir-X600-ITX`) / `AMD Ryzen 5 5600 6-Core Processor` (12 threads, max `4470.51 MHz`) |
| **Host RAM** | Capacity / `numpy.copyto` (512 MB x5) | `31.26 GiB` (`27.17 GiB` avail) / mean `15.88 GiB/s` (min `13.91`, max `17.53`) |
| **Storage (`/`)** | Capacity / Direct I/O 1 GiB | `PNY CS2241 1TB SSD` (`51 / 457 GiB` free, 89% used) / W `2.5 GB/s`, Cold R `3.1 GB/s` |
| **PCIe Link (`Gen 3 x8`)** | `libcudart.so` (512 MiB x5) | Pageable H2D `7.11`, D2H `7.22 GB/s` \| Pinned H2D `7.17`, D2H `7.24 GB/s` |
| **NVML Idle (3s @ 50ms)** | 60 samples | Min/Peak `1046.38 MB`, Free `7104.62 MB` |
| **FastAPI Gateway** | In-process ASGI latency | `/health` `0.30 ms`, `/services` `0.43 ms`, `/api/services` `0.31 ms`, `/api/kiosk-config` `0.29 ms`, `mode/switch` `0.45 ms` |

### Insights & Analysis

- **Hardware Reality (`X300-ITX` vs `X600`):** Actual motherboard is `ASRock X300-ITX` (`PCIe Gen 3 x8`, `7.17 GB/s` pinned H2D), not `X600` (`PCIe 4.0 x8`, `15.8 GB/s`). Weight transfer time estimates double compared to earlier PoC assumptions (~`0.49 s` for 3.5 GB).
- **RAM vs Disk:** RAM is already `31.26 GiB` (no upgrade needed), whereas `/` only has `51 GiB` free.
- **Software Gaps:** `chromium-browser` is not installed (`firefox` & `brave-browser` exist), and `.venv` has no `torch` installed.
- **Shared GPU:** `PID 921134` (`404 MiB`) was active on the GPU; coordinate before running AI model benchmarks.

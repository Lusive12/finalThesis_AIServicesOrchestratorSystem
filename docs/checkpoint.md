# checkpoint.md — Status Pelaksanaan & Tracking Progres TA

Dokumen ini melacak status aktif tugas, checklist pekerjaan, file yang disentuh, hasil verifikasi, serta langkah berikutnya.

> **Hubungan Antar-Dokumen:**
> - Master context proyek & panduan navigasi merujuk ke [AGENT.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/AGENT.md).
> - Batasan ruang lingkup & guardrail AI di [docs/guardrail.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/guardrail.md).
> - Keputusan teknis dan arsitektur dicatat di [docs/decisions.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/decisions.md).
> - Definisi operasional, rumus, dan batas 5 metrik evaluasi di [docs/metrics.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/metrics.md).
> - Rencana milestone dan Bab IV di [docs/evaluation_plan.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/evaluation_plan.md).
> - Peta jalan riset M0–M4 di [docs/research_roadmap.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/research_roadmap.md).
> - Alur kerja dan pipeline 3 tugas besar di [docs/pipeline.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/pipeline.md).
> - Panduan manual eksekusi sistem & troubleshooting di [docs/runbook.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/runbook.md).

---

## 1. Status Kerja Aktif

- **Fase Saat Ini:** Fase 2 — Audit Fisik Hardware (M0) Berjalan, Revisi 3 Strategi GPU (`ADR-008`), & Penyatuan Core Orchestrator (M2)
- **Target Segera:** Kosongkan ruang SSD (`/` sisa ~51 GiB), siapkan venv model AI (`torch` + runtime STT/LLM/TTS), jalankan uji baseline mandiri model AI (M0/M1), lalu hubungkan strategi A–C ke adapter nyata (M2).
- **Direktori Laporan Akhir LaTeX:** `report writing/` (`main.tex`, `konten/`, `pustaka/`, `sampul/`) sesuai `ADR-009`.
- **Tanggal Diperbarui:** 5 Desember 2026

---

## 2. Milestone Tracking (M0 - M4)

| Milestone | Deskripsi | Status | Rujukan Panduan Eksekusi |
|---|---|---|---|
| **M0** | Verifikasi hardware (PCIe Gen3 x8, RAM 31.26 GiB, GPU 8GB) & kelayakan mandiri model AI | `IN_PROGRESS` | [docs/implementation/01_HARDWARE_AUDIT_M0.md](file:///home/tugasakhir/TA%20Rendy/docs/implementation/01_HARDWARE_AUDIT_M0.md) |
| **M1** | Baseline pipeline suara lokal (STT → LLM → TTS) & kontrak adapter seragam | `PLANNED` | [docs/implementation/02_MODEL_INTEGRATION_M0_M1.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/implementation/02_MODEL_INTEGRATION_M0_M1.md) |
| **M2** | Orchestrator minimal (State machine, services.yaml, REST/WebSocket API, 3 strategi GPU *apple-to-apple*) | `IN_PROGRESS` | [docs/implementation/03_ORCHESTRATOR_CORE_M2.md](file:///home/tugasakhir/TA%20Rendy/docs/implementation/03_ORCHESTRATOR_CORE_M2.md) & [04_RESOURCE_MANAGEMENT_M2.md](file:///home/tugasakhir/TA%20Rendy/docs/implementation/04_RESOURCE_MANAGEMENT_M2.md) |
| **M3** | Integrasi layanan visual & penanganan Exclusive GPU Mode (Try-on, Photobooth) | `PLANNED` | [docs/implementation/05_EXCLUSIVE_MODE_M3.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/implementation/05_EXCLUSIVE_MODE_M3.md) |
| **M4** | Kiosk Web UI (Portrait 9:16) pada Chromium Kiosk & uji benchmark 100 giliran | `IN_PROGRESS` | [docs/implementation/06_KIOSK_UI_M4.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/implementation/06_KIOSK_UI_M4.md) & [07_BENCHMARK_EVALUATION.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/implementation/07_BENCHMARK_EVALUATION.md) |

*Status yang valid: `PLANNED` | `IN_PROGRESS` | `IMPLEMENTED` | `TESTED` | `VALIDATED`*

---

## 3. Checklist Tugas Terperinci

### Tahap 1: Fondasi Dokumentasi & Standar Proyek
- [x] Sinkronisasi master context dari PoC, draft revisi, dan implementasi.
- [x] Pembuatan [docs/checkpoint.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/checkpoint.md).
- [x] Pembuatan [docs/decisions.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/decisions.md).
- [x] Pembuatan & Finalisasi [docs/metrics.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/metrics.md) menjadi 5 metrik evaluasi inti.
- [x] Restrukturisasi repositori modular (pemisahan `configs/`, `docs/`, `src/`, `results/`, `experiments/`).
- [x] Pembuatan dokumen baru: `evaluation_plan.md`, `research_roadmap.md`, `pipeline.md`, `runbook.md`, `guardrail.md`.
- [x] Pembuatan konfigurasi YAML: `configs/services.yaml`, `configs/modes.yaml`, `configs/benchmark.yaml`.
- [x] Implementasi modular `src/kiosk_ui/`, `src/orchestrator/`, `src/resource_mgmt/`.
- [x] Pembuatan harness otomatis `run.py`, `experiments/runlog.py`, `experiments/run_benchmark.py`, `experiments/gpu_preflight.py`, dan `experiments/m0_hardware_audit.py` dengan pelaporan otomatis ke `results/benchmark_result.md` & `benchmark_log.md`.
- [x] Sinkronisasi dokumen arsitektur, LaTeX Bab III, `AGENT.md`, `tech_stack.md`, `metrics.md`, `runbook.md`, dan `evaluation_plan.md` dengan temuan hardware aktual M0 (`ADR-007`: `X300-ITX`, `31.26 GiB RAM`, `PCIe 3.0 x8 @ 7.17 GB/s`).
- [x] Penghapusan Strategi *All-Resident* (`ADR-008`, hasil konsultasi pembimbing 30 Nov 2026) sehingga evaluasi difokuskan pada 3 strategi *apple-to-apple* (A: Naive Load/Unload, B: Pinned-Memory Swap, C: Prefetch), serta penetapan direktori penulisan LaTeX resmi di `report writing/` (`ADR-009`).

### Tahap 2: Audit Hardware & Baseline Uji Mandiri Model (M0)
- [x] Audit hardware inti & baseline non-AI lokal (`sysfs`, `lscpu`, `lspci`, `nvidia-smi`, `pynvml`, `dd` NVMe, `numpy` RAM copy, `libcudart` PCIe H2D/D2H, `v4l2-ctl`, `arecord`/`aplay`, `xrandr`/`xinput`) — hasil tercatat di `ADR-007` & `results/*_m0_hardware_audit_baseline/`.
- [ ] Audit hardware lengkap dengan `sudo` (`dmidecode` tipe/speed DDR4, `libinput` saat layar sentuh potret 32" terpasang) dan cek kondisi idle GPU tanpa proses eksternal (`PID 921134`).
- [x] Catat hasil audit hardware awal pada [docs/decisions.md](file:///home/tugasakhir/TA%20Rendy/docs/decisions.md) (`ADR-007`).
- [ ] Pasang `chromium-browser` (atau sesuaikan `run.py kiosk`), pasang `torch` sesuai CUDA RTX 5060 pada venv terpisah/adapter, dan pastikan ruang SSD `/` cukup (> 51 GiB tersisa saat ini).
- [ ] Uji mandiri model STT (Faster-Whisper), ukur VRAM puncak & load time.
- [ ] Uji mandiri model LLM (Qwen/Llama GGUF via llama.cpp/Ollama), ukur VRAM puncak & time-to-first-token.
- [ ] Uji mandiri model TTS (Piper TTS), ukur VRAM puncak & RTF.
- [ ] Uji coba awal model citra (Try-on Erdi & Photobooth Deva).

### Tahap 3: Implementasi & Integrasi Core Orchestrator (M2)
- [x] Buat struktur folder proyek (`src/orchestrator/`, `src/kiosk_ui/`, `src/resource_mgmt/`, `configs/`, `experiments/`).
- [x] Buat file konfigurasi layanan `configs/services.yaml` dan mode `configs/modes.yaml`.
- [x] Implementasikan State Machine Lifecycle (`STOPPED`, `STARTING`, `READY`, `STOPPING`, `ERROR`).
- [x] Implementasikan backend FastAPI dengan gateway REST/WebSocket.
- [x] Implementasikan modul sampling NVML (`pynvml`) untuk VRAM dan RAM secara terprogram.
- [ ] Verifikasi sambungan end-to-end ke service model AI aktual saat hardware lab aktif.

### Pekerjaan UI Kiosk M4
- [x] Bangun layar utama potret dengan empat pengalaman dan navigasi sentuh.
- [x] Buat antarmuka photobooth, virtual try-on, rekomendasi gaya, dan percakapan.
- [x] Sediakan facade REST untuk status, aktivasi, health, serta inference; inference dibatasi sampai layanan READY.
- [x] Tambahkan mock mode eksplisit, state loading/error, timeout sesi, upload gambar, serta kamera dengan pembersihan stream.
- [x] Dokumentasikan instalasi, mode mock, integrasi adapter, dan peluncuran Chromium kiosk di `README.md`.
- [ ] Uji visual dan sambungan terhadap layanan nyata pada mesin Linux kiosk.

---

## 4. Kendala / Blockers Saat Ini
- Ruang disk partisi `/` hanya tersisa ~`51 GiB` (`89%` terpakai); perlu dibersihkan/dipantau sebelum mengunduh seluruh bobot model AI.
- GPU lab dipakai bersama (terdeteksi `PID 921134` memakai `404 MiB` saat audit M0); wajib jalankan `python run.py gpu-check` dan koordinasi sebelum benchmark AI.
- Layar sentuh potret 32" belum terpasang ke Mini PC (saat audit terpasang monitor `LG ULTRAWIDE` landscape) dan `chromium-browser` / `torch` belum terpasang di lingkungan saat ini.
- Model Try-on video berisiko tinggi terhadap kapasitas 8 GB VRAM; fallback path terdefinisi di `configs/modes.yaml`.

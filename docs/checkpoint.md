# checkpoint.md — Status Pelaksanaan & Breakdown Task TA

Dokumen ini adalah **pusat pelacakan milestone dan task kecil** dari seluruh tahapan pengerjaan TA (8 Tahapan Bab 3.3 / Milestone M0–M4).

> **Hubungan Antar-Dokumen:**
> - Peta jalan & definisi 8 tahapan riset ada di [docs/research_roadmap.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/research_roadmap.md).
> - Rencana evaluasi & pemetaan Bab IV ada di [docs/evaluation_plan.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/evaluation_plan.md).
> - Keputusan teknis & arsitektur dicatat di [docs/decisions.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/decisions.md).
> - Definisi operasional 5 metrik evaluasi di [docs/metrics.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/metrics.md).
> - Panduan eksekusi manual & troubleshooting di [docs/runbook.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/runbook.md).
> - Batasan ruang lingkup & guardrail AI di [docs/guardrail.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/guardrail.md).

---

## 1. Status Kerja Aktif

- **Mode Kerja:** Paralel & independen (tidak menunggu tim selesai; memakai 1–2 model representatif per use case).
- **Fase Saat Ini:** Tahap 3.3.3 & 3.3.5 selesai pada level kerangka/UI; siap masuk **3.3.1 (Audit Hardware M0)**, **3.3.2 (Benchmark Mandiri Model vs Idle)**, dan **3.3.4 (Adapter Layanan AI)**.
- **Tanggal Diperbarui:** 26 November 2026

---

## 2. Ringkasan Milestone (M0–M4) & Hubungan ke 8 Tahap Bab 3.3

| Milestone | Tahapan Bab 3.3 | Status | Panduan Teknis |
|---|---|---|---|
| **M0** | 3.3.1 Verifikasi Hardware & 3.3.2 Uji Mandiri Model (vs Idle) | `PLANNED` | [01_HARDWARE_AUDIT_M0.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/implementation/01_HARDWARE_AUDIT_M0.md) |
| **M1** | 3.3.2 & 3.3.4 Baseline Adapter Model Representatif (STT/LLM/TTS) | `PLANNED` | [02_MODEL_INTEGRATION_M0_M1.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/implementation/02_MODEL_INTEGRATION_M0_M1.md) |
| **M2** | 3.3.3 Perancangan, 3.3.5 Orkestrator & Resource Mgmt, 3.3.7 Benchmark | `IN_PROGRESS` | [03_ORCHESTRATOR_CORE_M2.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/implementation/03_ORCHESTRATOR_CORE_M2.md) & [04_RESOURCE_MANAGEMENT_M2.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/implementation/04_RESOURCE_MANAGEMENT_M2.md) |
| **M3** | 3.3.4 & 3.3.5/3.3.6 Adapter Visual & Exclusive GPU Mode | `PLANNED` | [05_EXCLUSIVE_MODE_M3.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/implementation/05_EXCLUSIVE_MODE_M3.md) |
| **M4** | 3.3.6 Integrasi UI Kiosk, 3.3.7 Uji Stabilitas, 3.3.8 Analisis Bab IV | `IN_PROGRESS` | [06_KIOSK_UI_M4.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/implementation/06_KIOSK_UI_M4.md) & [07_BENCHMARK_EVALUATION.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/implementation/07_BENCHMARK_EVALUATION.md) |

*Status yang valid: `PLANNED` | `IN_PROGRESS` | `IMPLEMENTED` | `TESTED` | `VALIDATED`*

---

## 3. Breakdown Task Kecil per Tahapan (3.3.1 – 3.3.8)

### Tahap 3.3.1 — Verifikasi Hardware dan Lingkungan (M0)
- [ ] Koneksi ke Mini PC target (SSH/Tailscale atau langsung di lab).
- [ ] Cek motherboard, RAM, dan link PCIe (`dmidecode`, `lspci -vv -d 10de:`).
- [ ] Cek GPU RTX 5060, versi driver NVIDIA, dan CUDA runtime (`nvidia-smi`, `nvcc --version`).
- [ ] Catat penggunaan **VRAM & RAM saat kondisi Idle/Standby** ($V_{\text{idle}}$) menggunakan PyNVML / `nvidia-smi`.
- [ ] Verifikasi periferal fisik: layar sentuh 32" (`libinput`), kamera USB 1080p, mic array USB, speaker.
- [ ] Setup Python `.venv`, install `requirements.txt`, dan catat seluruh spesifikasi aktual ke [docs/tech_stack.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/tech_stack.md) & [docs/decisions.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/decisions.md).

### Tahap 3.3.2 — Pemilihan & Pengujian Mandiri Model AI vs Idle/Standby (M0/M1)
*(Pilih 1–2 model representatif per use case secara independen; bandingkan konsumsi GPU terhadap kondisi idle)*
- [ ] Buat sesi benchmark standalone per model (rekam VRAM sebelum load/$V_{\text{idle}}$, saat load, saat inferensi/$V_{\text{peak}}$, dan setelah unload).
- [ ] **STT:** Uji `faster-whisper-large-v3-turbo` (int8/fp16) — catat VRAM puncak, load time, dan waktu transkripsi.
- [ ] **LLM:** Uji `Qwen3 4B` (Q4 via llama.cpp/Ollama/vLLM) — catat VRAM puncak, load time, dan TTFT.
- [ ] **TTS:** Uji `Piper` (CPU) atau 1 kandidat GPU TTS — catat VRAM, RAM, dan RTF.
- [ ] **Avatar / Visual (Ria, Erdi, Deva, Gung):** Uji 1 model representatif per domain (VLM/Difusi Busana, Video Try-On, Photobooth, Avatar) — catat kelayakan muat di VRAM 8 GB.
- [ ] Verifikasi runtime mana yang mendukung **Pinned-Memory Swap (Strategi C)** secara nyata (ADR-005).
- [ ] Simpan hasil benchmark standalone ke `results/` dan perbarui estimasi di `configs/services.yaml`.

### Tahap 3.3.3 — Perancangan Arsitektur Microservices dan UI Kiosk (M2)
- [x] Rancang arsitektur modular 3 Tugas Besar (`kiosk_ui`, `orchestrator`, `resource_mgmt`).
- [x] Tetapkan kontrak API seragam layanan (`/health`, `/load`, `/unload`, `/infer`, `/metrics`) di [docs/architecture/api_contract.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/architecture/api_contract.md).
- [x] Buat file konfigurasi `configs/services.yaml`, `configs/modes.yaml`, dan `configs/benchmark.yaml`.
- [x] Rancang dan dokumentasikan diagram arsitektur & strategi GPU di `docs/architecture/` dan `assets/diagrams/`.

### Tahap 3.3.4 — Implementasi dan Kontainerisasi Layanan AI (M1/M3)
- [ ] Buat template adapter FastAPI seragam (`/health`, `/load`, `/unload`, `/infer`, `/metrics`) untuk membungkus model AI.
- [ ] Implementasikan adapter untuk pipeline suara (`speech_stt`, `speech_llm`, `speech_tts`) di port/venv terisolasi.
- [ ] Implementasikan adapter (atau container Docker + NVIDIA Container Toolkit) untuk 1–2 model visual representatif (`fashion_recommender`, `virtual_tryon`, `ai_photobooth`, `avatar_visual`).
- [ ] Verifikasi setiap adapter dapat melepaskan VRAM dengan bersih saat `/unload` atau terminasi proses dipanggil.

### Tahap 3.3.5 — Pengembangan Orkestrator & Resource Management (M2/M3)
- [x] Implementasikan `ServiceRegistry` (`src/orchestrator/registry.py`) dan `LifecycleStateMachine` (`src/orchestrator/lifecycle.py`).
- [x] Implementasikan FastAPI Gateway REST & WebSocket (`src/orchestrator/main.py`, `gateway.py`).
- [x] Implementasikan `GPUMonitor` PyNVML (`src/resource_mgmt/gpu_monitor.py`) dan `VRAMBarrier` (`vram_barrier.py`).
- [x] Buat kerangka 4 strategi GPU (`strategy_a_resident.py` s/d `strategy_d_prefetch.py`) dan `MetricsLogger`.
- [ ] Hubungkan `ModeController` dengan `VRAMBarrier` dan panggilan HTTP nyata (`/load`, `/unload`) ke adapter layanan.
- [ ] Hubungkan loop background `GPUMonitor` agar menyiarkan `TELEMETRY_UPDATE` live ke WebSocket `/ws/events`.
- [ ] Tambahkan unit/integration test untuk state machine, barrier timeout, dan skenario error/OOM.

### Tahap 3.3.6 — Integrasi Sistem & Uji Fungsional End-to-End (M3/M4)
- [x] Bangun Web UI Kiosk potret 9:16 (`src/kiosk_ui/`) dengan 4 layar mode, mode mock eksplisit, dan REST/WS facade.
- [ ] Uji sambungan end-to-end UI Kiosk $\leftrightarrow$ Gateway $\leftrightarrow$ Orchestrator $\leftrightarrow$ Adapter AI nyata.
- [ ] Uji transisi penuh antar mode (Percakapan $\rightarrow$ Rekomendasi Busana $\rightarrow$ Try-On $\rightarrow$ Photobooth $\rightarrow$ Percakapan pulih) tanpa restart kiosk.
- [ ] Uji jalur pemulihan error/timeout dan fallback jika model eksklusif gagal dimuat.
- [ ] Uji tampilan Chromium `--kiosk` langsung pada monitor sentuh potret 32 inci di Ubuntu.

### Tahap 3.3.7 — Pengujian Kinerja Komparatif 4 Strategi (M2/M4)
- [ ] Siapkan dataset/workload uji seragam di `experiments/workloads/` (rekaman suara ID/EN & gambar uji).
- [ ] Jalankan benchmark komparatif Strategi A, B, C (jika runtime mendukung), dan D ($N \ge 10$ pengulangan, pisahkan *Cold Run* vs *Warm Run*).
- [ ] Jalankan uji ketahanan **100 giliran percakapan berturut-turut** tanpa OOM (target $V_{\text{peak}} \le 7,5\text{ GB}$).
- [ ] Jalankan uji stabilitas jangka panjang (target hingga 8 jam) untuk memantau *VRAM drift* / memory leak dan suhu GPU.

### Tahap 3.3.8 — Analisis Data, Trade-off, dan Kesimpulan (Bab IV–V)
- [ ] Jalankan `experiments/calculate_stats.py` pada seluruh hasil di `results/` untuk memperoleh Mean, Median, Std Dev, Min, Max, dan p95.
- [ ] Buat grafik dan tabel perbandingan 4 strategi terhadap 5 metrik inti ($T_{\text{e2e}}$, $T_{\text{swap}}$, $T_{\text{infer}}$, $V_{\text{peak}}$, $SR$).
- [ ] Analisis trade-off latensi vs VRAM serta jelaskan keterbatasan aktual (misal jika Strategi C tidak didukung runtime tertentu).
- [ ] Susun naskah Bab IV (Hasil & Pembahasan) dan Bab V (Kesimpulan & Saran) berdasarkan bukti di `results/`.

---

## 4. Kendala / Blockers Saat Ini
- Belum ada sesi koneksi SSH langsung ke mesin Linux Lab target untuk eksekusi audit hardware nyata (`3.3.1` / `M0`).
- `ModeController` dan `WebSocket` telemetry loop di `src/orchestrator/` masih perlu disambungkan ke `VRAMBarrier` dan adapter nyata sebelum pengujian integrasi penuh (`3.3.5` / `3.3.6`).

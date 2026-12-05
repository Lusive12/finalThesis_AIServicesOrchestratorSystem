# AGENT.md — Context Hub & Policy: Smart Kiosk AI Orchestration

**Judul Tugas Akhir:** Sistem Orkestrasi Layanan AI Berbasis Microservices pada Sistem Smart Kiosk  
**Pemilik TA:** Rendy Lexxy Kurniawan (NRP 5024231007)  
**Departemen:** Teknik Komputer, FTEIC, Institut Teknologi Sepuluh Nopember (ITS)  
**Platform Target (Terverifikasi M0):** Mini PC ASRock DeskMeet X300-ITX (Ryzen 5 5600, 31,26 GiB RAM, NVMe SSD 1 TB, Ubuntu 24.04.3 LTS), 1 GPU NVIDIA RTX 5060 8 GB VRAM (`8151 MiB`, PCIe Gen 3 x8 @ ~`7,17 GB/s`).

---

## 0. Protokol Memulai Sesi Kerja (AI Agent Protocol)

1. **Hemat Konteks & Jangan Baca Semua Dokumen:** Repositori ini telah direstrukturisasi secara modular. Baca **HANYA** file yang relevan dengan tugas spesifik Anda saat ini (lihat *Peta Navigasi Dokumen* di bawah).
2. **Periksa Status Aktif Sebelum Bekerja:** Buka [docs/checkpoint.md](file:///home/tugasakhir/TA%20Rendy/docs/checkpoint.md) untuk melihat milestone berjalan, tugas aktif, dan blocker.
3. **Wajib Preflight GPU Sebelum Benchmark (GPU Bersama):** Karena PC lab digunakan bersama, **SELALU** jalankan `python run.py gpu-check` (atau `experiments/gpu_preflight.py`) sebelum menjalankan benchmark apa pun untuk memeriksa proses aktif dan memberi tahu rekan lab jika GPU sedang dipakai.
4. **Simpan Semua Hasil Benchmark ke `results/` & Markdown:** Setiap benchmark wajib dijalankan lewat `experiments/`/`run.py`, menghasilkan folder ber-timestamp di `results/`, file `benchmark_log.md` per-run, serta pembaruan kumulatif pada [results/benchmark_result.md](file:///home/tugasakhir/TA%20Rendy/results/benchmark_result.md).
5. **Patuhi Batasan:** Baca [docs/guardrail.md](file:///home/tugasakhir/TA%20Rendy/docs/guardrail.md). Jangan mengarang data benchmark, jangan memodifikasi judul, dan jangan menjalankan perintah terminal destruktif (`pkill -f`).
6. **Catat Keputusan Baru:** Setiap keputusan teknis, arsitektur, atau runtime wajib dicatat pada [docs/decisions.md](file:///home/tugasakhir/TA%20Rendy/docs/decisions.md) (format `ADR-xxx`).
7. **Perbarui Checkpoint Saat Selesai:** Selalu centang tugas selesai dan perbarui daftar langkah berikutnya di `docs/checkpoint.md`.

---

## 1. Peta Navigasi Dokumen (Zero-Context-Bloating Matrix)

| Kategori Kebutuhan Anda | Dokumen Otoritatif Tunggal yang Harus Dibaca |
|---|---|
| **Status Pekerjaan, Checklist & Blocker** | 👉 [docs/checkpoint.md](file:///home/tugasakhir/TA%20Rendy/docs/checkpoint.md) |
| **Log Keputusan Teknis & Arsitektur (ADR)** | 👉 [docs/decisions.md](file:///home/tugasakhir/TA%20Rendy/docs/decisions.md) |
| **Ringkasan Kumulatif Hasil & Insight Benchmark** | 👉 [results/benchmark_result.md](file:///home/tugasakhir/TA%20Rendy/results/benchmark_result.md) |
| **Definisi 5 Metrik Evaluasi & Rumus Matematis** | 👉 [docs/metrics.md](file:///home/tugasakhir/TA%20Rendy/docs/metrics.md) |
| **Spesifikasi Detail Hardware & Software (Tech Stack)** | 👉 [docs/tech_stack.md](file:///home/tugasakhir/TA%20Rendy/docs/tech_stack.md) |
| **Rencana Evaluasi & Pemetaan ke Bab IV Skripsi** | 👉 [docs/evaluation_plan.md](file:///home/tugasakhir/TA%20Rendy/docs/evaluation_plan.md) |
| **Peta Jalan Riset Milestone M0–M4** | 👉 [docs/research_roadmap.md](file:///home/tugasakhir/TA%20Rendy/docs/research_roadmap.md) |
| **Alur Komunikasi & Pipeline 3 Tugas Besar** | 👉 [docs/pipeline.md](file:///home/tugasakhir/TA%20Rendy/docs/pipeline.md) |
| **Panduan Menjalankan Sistem, Benchmark & Debugging** | 👉 [docs/runbook.md](file:///home/tugasakhir/TA%20Rendy/docs/runbook.md) |
| **Batasan Ruang Lingkup & Larangan Keras AI** | 👉 [docs/guardrail.md](file:///home/tugasakhir/TA%20Rendy/docs/guardrail.md) |
| **Kontrak API Seragam Microservices AI** | 👉 [docs/architecture/api_contract.md](file:///home/tugasakhir/TA%20Rendy/docs/architecture/api_contract.md) |
| **Arsitektur Umum Sistem (Formal & Analogi)** | 👉 [docs/architecture/architecture_overview.md](file:///home/tugasakhir/TA%20Rendy/docs/architecture/architecture_overview.md) |
| **Perbandingan 3 Strategi Pengelolaan GPU** | 👉 [docs/architecture/strategy_comparison.md](file:///home/tugasakhir/TA%20Rendy/docs/architecture/strategy_comparison.md) |
| **Direktori Laporan Akhir LaTeX** | 👉 [report writing/main.tex](file:///home/tugasakhir/TA%20Rendy/report%20writing/main.tex) |
| **Pedoman Penulisan Laporan & Sitasi IEEE** | 👉 [report writing/writing_guide.md](file:///home/tugasakhir/TA%20Rendy/report%20writing/writing_guide.md) |
| **Standar Visual Diagram & Ekspor PNG 300 DPI** | 👉 [report writing/diagram_guide.md](file:///home/tugasakhir/TA%20Rendy/report%20writing/diagram_guide.md) |
| **Panduan Slide Presentasi Seminar Proposal** | 👉 [report writing/ppt_guide.md](file:///home/tugasakhir/TA%20Rendy/report%20writing/ppt_guide.md) |
| **Arsip Naskah LaTeX Bab 3 (Referensi Lama)** | 👉 [docs/bab3_latex/](file:///home/tugasakhir/TA%20Rendy/docs/bab3_latex/) |
| **Panduan Implementasi Teknis Bertahap (M0–M4)** | 👉 [docs/implementation/](file:///home/tugasakhir/TA%20Rendy/docs/implementation/) |
| **Material Referensi & Analisis TA Teman** | 👉 [docs/references/](file:///home/tugasakhir/TA%20Rendy/docs/references/) |

---

## 2. Struktur Repositori Utama

```text
TA Rendy/
├── AGENT.md                  # Navigasi utama & protokol agen (file ini)
├── run.py                    # Unified CLI: gpu-check, audit-hardware, server, kiosk, benchmark
├── requirements.txt          # Dependensi Python ter-pin
├── configs/                  # services.yaml, modes.yaml, benchmark.yaml
├── docs/                     # Dokumentasi terkelompok fungsi (lihat tabel di atas)
├── src/                      # Source code 3 Tugas Besar
│   ├── kiosk_ui/             # TB 1: UI/UX Kiosk (HTML5/CSS/JS portrait 9:16)
│   ├── orchestrator/         # TB 2: FastAPI Gateway, Registry, Lifecycle State Machine
│   └── resource_mgmt/        # TB 3: 3 Strategi GPU (Naive, Pinned Swap, Prefetch), VRAM Barrier, PyNVML Sampler
├── experiments/              # Harness benchmark terotomasi, gpu_preflight.py & runlog.py
├── results/                  # Rekaman log CSV, JSONL, benchmark_log.md, dan benchmark_result.md
├── report writing/           # Naskah laporan akhir LaTeX resmi (main.tex, konten/, pustaka/, sampul/)
└── diagrams/                 # Gambar diagram PNG resolusi tinggi (300 DPI)
```

---

## 3. Prioritas Kerja Saat Ini
Untuk melihat tugas aktif dan prioritas langsung pengujian, silakan buka:  
👉 **[docs/checkpoint.md](file:///home/tugasakhir/TA%20Rendy/docs/checkpoint.md)**

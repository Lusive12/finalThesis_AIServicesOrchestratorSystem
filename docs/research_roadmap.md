# research_roadmap.md — Peta Jalan Riset, 8 Tahapan (3.3.1–3.3.8) & Milestone (M0–M4)

> **Lokasi:** `docs/research_roadmap.md`  
> **Fungsi:** Peta jalan resmi riset yang menyelaraskan **8 Tahapan Metodologi Bab 3.3 (3.3.1–3.3.8)** dengan **Milestone Eksekusi (M0–M4)**, strategi kerja paralel, dan pemetaan ke bab laporan skripsi.  
> **Kapan AI membaca:** Saat memeriksa gambaran besar tahapan proyek, menyinkronkan alur Bab III/IV, atau merencanakan milestone baru.

---

## 1. Prinsip Eksekusi Paralel (Independen Antar-TA)

1. **Tidak Saling Menunggu Tim:** Pengerjaan orkestrator, gateway, resource management, dan UI Kiosk berjalan **paralel dan independen** tanpa menunggu layanan final dari anggota tim lain (Ferdie, Gung, Ria, Erdi, Deva).
2. **1–2 Model Representatif per Use Case:** Untuk pengujian mandiri dan benchmark orkestrator, dipilih **1–2 model open-weight representatif** untuk setiap domain/use case (misalnya `faster-whisper-large-v3-turbo` untuk STT, `Qwen3 4B` untuk LLM, `Piper` untuk TTS, dst.) yang dibungkus dengan kontrak API seragam.
3. **Fokus Kontribusi:** Kontribusi utama tetap pada **orkestrasi layanan, lifecycle management, transisi mode, dan pengelolaan VRAM GPU lokal**—bukan melatih model AI dari nol.

---

## 2. Alur 8 Tahapan Penelitian (Sesuai Diagram Bab 3.3)

```mermaid
flowchart LR
    S1["3.3.1 Verifikasi Hardware & Environment"] --> S2["3.3.2 Pemilihan & Uji Mandiri Model AI<br/>(vs Idle/Standby GPU)"]
    S2 --> S3["3.3.3 Perancangan Arsitektur<br/>Microservices & UI Kiosk"]
    S3 --> S4["3.3.4 Implementasi & Kontainerisasi<br/>Layanan AI"]
    S4 --> S5["3.3.5 Pengembangan Orkestrator<br/>& Resource Management"]
    S5 --> S6["3.3.6 Integrasi Sistem & Uji<br/>Fungsional End-to-End"]
    S6 --> S7["3.3.7 Pengujian Kinerja<br/>Komparatif 4 Strategi"]
    S7 --> S8["3.3.8 Analisis Data, Trade-off,<br/>& Kesimpulan"]
```

| Tahap Bab 3.3 | Milestone | Fokus Pekerjaan Utama | Keluaran & Kriteria Lulus |
|---|---|---|---|
| **3.3.1 Verifikasi Hardware & Lingkungan** | **M0** | Audit fisik Mini PC (ASRock DeskMeet, PCIe Gen4/Gen3, RAM DDR5, GPU RTX 5060 8 GB), OS Ubuntu, driver NVIDIA, CUDA, dan periferal (layar sentuh 32", webcam, mic array, speaker). Catat baseline VRAM saat **idle/standby** ($V_{\text{idle}}$). | Inventaris hardware aktual, versi OS/driver/CUDA terverifikasi, nilai $V_{\text{idle}}$ tercatat, periferal terbaca. |
| **3.3.2 Pemilihan & Uji Mandiri Model AI** | **M0 / M1** | Pilih 1–2 model representatif per use case (STT `faster-whisper-large-v3-turbo`, LLM `Qwen3 4B`, TTS `Piper`, dll.). Jalankan sesi uji mandiri di GPU dan bandingkan penggunaan VRAM/utilisasi terhadap kondisi **idle/standby**. | Tabel baseline tiap model: $V_{\text{peak}}$ mandiri, load time, inference time, RAM host, dan kompatibilitas runtime (termasuk cek dukungan Strategi C). |
| **3.3.3 Perancangan Arsitektur Microservices & UI Kiosk** | **M2** | Rancang batas layanan modular, kontrak API seragam (`/health`, `/load`, `/unload`, `/infer`, `/metrics`), skema `configs/services.yaml` & `configs/modes.yaml`, state machine lifecycle, serta tata letak UI Web Chromium Kiosk potret 9:16. | Dokumen kontrak API, konfigurasi YAML, diagram arsitektur, dan rancangan antarmuka potret 9:16. |
| **3.3.4 Implementasi & Kontainerisasi Layanan AI** | **M1 / M3** | Bungkus 1–2 model representatif per use case ke dalam adapter layanan independen (proses Python/venv terpisah atau kontainer Docker + NVIDIA Container Toolkit) yang mengekspos kontrak API seragam. | Setiap layanan dapat di-start, di-load ke VRAM, di-inferensi, dan di-unload secara terprogram via HTTP. |
| **3.3.5 Pengembangan Orkestrator & Resource Management** | **M2 / M3** | Bangun FastAPI API Gateway (REST + WebSocket), Lifecycle State Machine, Mode Controller + VRAM Barrier (Exclusive Mode), PyNVML continuous sampler (50–100 ms), serta implementasi 4 strategi pengelolaan GPU (A: All-Resident, B: Naive, C: Pinned Swap, D: Prefetch). | Orkestrator mampu mengendalikan lifecycle & transisi mode via API; log 5 metrik terekam otomatis. |
| **3.3.6 Integrasi Sistem & Uji Fungsional End-to-End** | **M3 / M4** | Hubungkan UI Kiosk Chromium potret 9:16, Gateway, Orchestrator, Resource Management, dan seluruh layanan AI. Uji alur penuh pengguna dan transisi mode (Percakapan $\rightarrow$ Busana $\rightarrow$ Try-On $\rightarrow$ Photobooth $\rightarrow$ Percakapan pulih). | Seluruh alur end-to-end berjalan tanpa restart aplikasi kiosk dan tanpa OOM fatal. |
| **3.3.7 Pengujian Kinerja Komparatif 4 Strategi** | **M2 / M4** | Jalankan benchmark terkontrol ($N \ge 10$ per kondisi, pisahkan cold vs warm run), uji 100 giliran percakapan berturut-turut, dan uji stabilitas sesi panjang (target hingga 8 jam). | Data mentah CSV/JSONL + `meta.json` lengkap untuk 5 metrik inti ($T_{\text{e2e}}$, $T_{\text{swap}}$, $T_{\text{infer}}$, $V_{\text{peak}}$, $SR$). |
| **3.3.8 Analisis Data, Trade-off, & Kesimpulan** | **Bab IV–V** | Hitung statistik deskriptif (Mean, Median, Std Dev, Min, Max, p95), analisis trade-off VRAM vs latensi antar 4 strategi, dokumentasikan kegagalan/batasan runtime, dan susun kesimpulan. | Tabel & grafik komparatif Bab IV yang dapat ditelusuri ke `results/` serta kesimpulan Bab V berbasis bukti. |

---

## 3. Pemetaan Milestone ke Naskah Laporan Skripsi

| Milestone | Tahapan Terkait | Bahan Naskah Skripsi |
|---|---|---|
| **M0** | 3.3.1 & 3.3.2 | Bab 3.2 (Bahan & Peralatan), Bab 3.3.1–3.3.2, Bab 4.1–4.2 (Lingkungan Aktual & Baseline Model vs Idle) |
| **M1** | 3.3.2 & 3.3.4 | Bab 3.3.2 & 3.3.4 (Adapter Pipeline Suara Lokal), Bab 4.2 (Baseline Latency Suara) |
| **M2** | 3.3.3, 3.3.5, 3.3.7 | Bab 3.3.3, 3.3.5, 3.3.7 (Orkestrator, 4 Strategi GPU), Bab 4.3 (Komparasi 4 Strategi) |
| **M3** | 3.3.4, 3.3.5, 3.3.6 | Bab 3.3.6 (Exclusive GPU Mode & Barrier), Bab 4.4 (Evaluasi Transisi Mode) |
| **M4** | 3.3.6, 3.3.7, 3.3.8 | Bab 3.3.6–3.3.8 (UI Kiosk & Uji Stabilitas), Bab 4.5–4.6 (Stabilitas & Trade-off), Bab V |

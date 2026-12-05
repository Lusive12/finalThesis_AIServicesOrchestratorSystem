# results/ — Direktori Keluaran Log Benchmark, Telemetri & Insight

Direktori ini menampung seluruh berkas hasil eksperimen, audit hardware, dan pengujian benchmark dari sistem smart kiosk.

## Berkas Utama & Konvensi Direktori
```text
results/
├── benchmark_result.md                  # ★ Ringkasan kumulatif semua run + GPU preflight + insight
└── <YYYYMMDD_HHMMSS>_<jenis>_<tag>/     # Folder paket eksperimen lengkap
    ├── meta.json                        # Argumen, git commit, SHA-256 input, pre/post GPU state
    ├── run.log                          # Salinan output terminal
    ├── benchmark_log.md                 # Log Markdown lengkap khusus run ini + insight
    ├── summary.json                     # Ringkasan terstruktur (audit M0, dll.)
    └── *.csv / *.jsonl                  # Rekaman metrik tabular/event per giliran
```

## Protokol GPU Bersama & Integritas Data Bab IV
1. **Preflight GPU Bersama:** Sebelum menjalankan benchmark, sistem memeriksa proses GPU aktif (`python run.py gpu-check`) dan merekam daftar PID/user/VRAM ke `meta.json`, `benchmark_log.md`, dan `benchmark_result.md` agar rekan lab dapat diinformasikan bila GPU sedang digunakan bersama.
2. **Dilarang Menghapus Run Gagal:** Run yang mengalami error/OOM tetap disimpan untuk dianalisis sebagai batas kapasitas sistem (*system failure threshold*).
3. **Kutipan Naskah Skripsi:** Setiap angka, tabel, atau grafik yang dicantumkan pada naskah Bab IV harus merujuk langsung ke berkas hasil spesifik di direktori ini.

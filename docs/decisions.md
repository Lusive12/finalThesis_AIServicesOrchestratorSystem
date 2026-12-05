# DECISIONS.md — Log Keputusan Arsitektur dan Rekayasa

Dokumen ini mencatat keputusan-keputusan teknis penting, tanggal pengambilan keputusan, alternatif yang dipertimbangkan, alasan pemilihan, serta dampaknya terhadap sistem.

> **Hubungan Antar-Dokumen:**
> - Status progres pelaksanaan keputusan dilacak di [CHECKPOINT.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/CHECKPOINT.md).
> - Panduan realisasi implementasi teknis berada di [implementation.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/implementation.md).
> - Dampak keputusan terhadap metrik evaluasi dirujuk di [METRICS.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/METRICS.md).
> - Konteks makro dan batasan penelitian dijelaskan pada [AGENT.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/AGENT.md).

---

## Format Entri Keputusan
Setiap keputusan harus mencakup:
- **ID & Judul:** `ADR-xxx: Judul Keputusan`
- **Tanggal & Status:** Disetujui / Diusulkan / Ditinggalkan
- **Konteks & Masalah:** Masalah teknis yang dihadapi.
- **Alternatif yang Dipertimbangkan:** Pilihan lain beserta kelemahan/kelebihannya.
- **Keputusan:** Solusi yang dipilih.
- **Konsekuensi & Rationale:** Alasan ilmiah/rekayasa dan dampak lanjutan pada sistem/laporan.

---

## Log Keputusan (ADR)

### ADR-001: Pemilihan Web Application + Chromium Kiosk untuk UI Kiosk
- **Tanggal:** 30 September 2026 (Sesuai PoC rev. A)
- **Status:** `DISETUJUI`
- **Konteks & Masalah:** Antarmuka kiosk memerlukan tampilan potret fullscreen (9:16) pada layar sentuh 32 inci yang terhubung ke Ubuntu Linux, dengan kemampuan rendering cepat untuk status percakapan, video streaming, dan galeri citra.
- **Alternatif:**
  1. *Flutter Desktop (Linux):* Pernah diusulkan dalam draf awal, tetapi memiliki dependensi pustaka native Wayland/X11 yang lebih rentan konflik dengan driver grafis, integrasi WebRTC/video streaming lebih kompleks, dan fleksibilitas penyesuaian layout potret lebih rendah dibanding web modern.
  2. *Web Application (HTML/CSS/JS) via Chromium Kiosk Mode:* Stack resmi yang disepakati pada PoC.
- **Keputusan:** Menggunakan Web Application modern yang dijalankan pada Chromium fullscreen kiosk mode (`chromium-browser --kiosk`).
- **Konsekuensi:** Frontend terpisah secara bersih dari backend via REST/WebSocket, mempermudah inspeksi antarmuka dan penanganan transisi antar-layanan.

---

### ADR-002: Lingkup Orkestrasi pada Level Proses/Aplikasi (Bukan Kernel GPU)
- **Tanggal:** 29 Oktober 2026
- **Status:** `DISETUJUI`
- **Konteks & Masalah:** Mesin smart kiosk memiliki 1 GPU fisik NVIDIA RTX 5060 dengan VRAM terbatas (8 GB). Perlu penegasan batas kontribusi tugas akhir di bidang Teknik Komputer.
- **Alternatif:**
  1. *Kernel-level GPU Scheduling / GPU Virtualization (vGPU / MIG):* Membutuhkan GPU kelas data center (A100/H100) dan modifikasi driver kernel yang di luar batas realistis hardware kelas konsumen RTX 5060.
  2. *Application-level Lifecycle Orchestration:* Membangun orkestrator yang mengelola siklus hidup model (`load`, `unload`, `health`, `readiness timeout`) dan kebijakan alokasi mode eksklusif.
- **Keputusan:** Mengambil pendekatan Application-level Lifecycle & Resource-Aware Orchestration.
- **Konsekuensi:** Laporan TA tidak boleh mengklaim modifikasi driver kernel atau jaminan pemartisian keras VRAM, melainkan mengevaluasi efektivitas lifecycle management pada level aplikasi.

---

### ADR-003: Protokol Komunikasi Gateway & Orkestrator (REST + WebSocket)
- **Tanggal:** 29 Oktober 2026
- **Status:** `DISETUJUI`
- **Konteks & Masalah:** Antarmuka kiosk memerlukan permintaan aksi diskrit (seperti switch mode, aktivasi layanan) sekaligus streaming pembaruan status real-time (loading progres, VRAM live usage, token percakapan).
- **Alternatif:**
  1. *Pure REST Polling:* Membebani gateway dengan request berulang untuk memeriksa kesiapan model (`readiness`).
  2. *gRPC:* Kinerja tinggi namun membutuhkan setup tooling protobuf di sisi frontend web dan debugging network browser lebih rumit.
  3. *Kombinasi REST API + WebSocket:* REST untuk kontrol diskrit (`POST /activate`, `POST /load`), WebSocket untuk push event asinkronus (streaming status, latency logs).
- **Keputusan:** Menggunakan kombinasi FastAPI REST API dan WebSocket.
- **Konsekuensi:** UI dapat merespons perubahan status kesiapan model secara instan tanpa polling konstan.

---

### ADR-004: Penanganan Mode Eksklusif untuk Fitur Citra & Video Berat
- **Tanggal:** 29 Oktober 2026
- **Status:** `DISETUJUI`
- **Konteks & Masalah:** Fitur Try-On Video (Erdi) dan AI Photobooth (Deva) membutuhkan alokasi VRAM besar yang mendekati kapasitas maksimum 8 GB, sehingga tidak dapat berjalan bersamaan dengan pipeline percakapan.
- **Alternatif:**
  1. *Membiarkan model tetap resident:* Menyebabkan *CUDA Out of Memory* (OOM) fatal saat model kedua dipanggil.
  2. *Graceful Unload & Barrier Switch:* Orkestrator secara eksplisit memerintahkan unload seluruh model percakapan, memverifikasi pembebasan VRAM via NVML, baru memicu pemuatan model eksklusif.
- **Keputusan:** Menerapkan Exclusive GPU Mode dengan mekanisme barrier state (`STOPPING` -> verifikasi VRAM turun -> `STARTING` layanan target).
- **Konsekuensi:** Waktu perpindahan antar-mode akan bertambah sebesar durasi unload + load, yang harus dicatat dan dianalisis dalam Bab IV sebagai trade-off kestabilan.

---

### ADR-005: Validasi Mandiri Strategi C (Pinned-Memory Swap) dan D (Prefetch)
- **Tanggal:** 29 Oktober 2026
- **Status:** `DISETUJUI`
- **Konteks & Masalah:** PoC mengusulkan empat strategi (A: All-resident, B: Naive load/unload, C: Pinned-memory swap, D: Prefetch). Namun tidak semua runtime model (Ollama / llama.cpp / PyTorch) mendukung pinned host-memory swap secara out-of-the-box.
- **Alternatif:**
  1. *Mensimulasikan swap pinned memory dengan load disk dan mengklaimnya sebagai Strategi C:* Menyesatkan secara ilmiah dan melanggar integritas akademik.
  2. *Menguji kelayakan runtime pada M0, jika tidak didukung catat sebagai batasan sistem:* Hanya laporkan strategi yang implementasi fisiknya benar-benar bekerja.
- **Keputusan:** Strategi C hanya diuji jika runtime model yang dipilih secara sah menyediakan API pinned memory; jika tidak ada, dicatat secara transparan sebagai batasan runtime.
- **Konsekuensi:** Validitas ilmiah laporan Bab IV terjamin dari klaim palsu.

### ADR-006: UI Kiosk Vanilla JavaScript Terintegrasi dengan Gateway FastAPI yang Ada
- **Tanggal:** 25 November 2026
- **Status:** `DISETUJUI`
- **Konteks & Masalah:** UI M4 memerlukan navigasi empat layanan, status readiness, dan mode simulasi, sementara gateway yang sudah berjalan di repositori adalah FastAPI dan registry layanan telah memakai `configs/services.yaml`.
- **Alternatif:** Menambahkan backend Express terpisah seperti brief prototipe; mengganti gateway yang telah menjadi bagian dari kontribusi orkestrator; atau mempertahankan FastAPI dan menambahkan facade REST tipis untuk kontrak UI.
- **Keputusan:** Mempertahankan gateway FastAPI yang ada dan membangun UI dengan Vanilla JavaScript ES modules. Facade UI memetakan ID pengalaman ke layanan registry, memisahkan jawaban simulasi dari jalur inference adapter, serta menunggu `/health` READY sebelum inference pada mode nyata.
- **Konsekuensi & Rationale:** Tidak ada service backend kedua yang mengaburkan arsitektur atau mengganggu target Linux. Empat pengalaman tetap terpisah pada level adapter; konfigurasi mock dan timeout diberikan melalui environment.

---

### ADR-007: Verifikasi Hardware Aktual M0 (ASRock X300-ITX, Ryzen 5 5600, 31,26 GiB RAM, PCIe 3.0 x8)
- **Tanggal:** 30 November 2026
- **Status:** `DISETUJUI` (Temuan Empiris M0)
- **Konteks & Masalah:** Terdapat perbedaan antara `given_materials/pc-spec.txt` (`X300`) dan hostname Linux (`tugasakhir-X600-ITX`) yang membuat `docs/tech_stack.md` dan `docs/bab3_latex/perancangan_sistem.tex` berasumsi sistem berjalan pada `X600 / DDR5 / PCIe 4.0 x8 (15,8 GB/s)` dengan `16 GB RAM`.
- **Hasil Audit Fisik & Pengukuran Baseline Tanpa Model AI (30 Nov 2026):**
  - **OS & Kernel:** Ubuntu 24.04.3 LTS, Kernel `7.0.0-43-generic x86_64`, Python `3.12.3`.
  - **Motherboard & CPU:** `ASRock X300-ITX` (BIOS `P1.70`, terverifikasi via `/sys/class/dmi/id/board_name`) + `AMD Ryzen 5 5600 6-Core Processor` (12 threads, max 4,47 GHz).
  - **Host RAM:** `31,26 GiB` (`available: 27,17 GiB`, swap `8,0 GiB`); bandwidth salin memori (`numpy.copyto` 512 MB x5): rata-rata `15,88 GiB/s` (min `13,91`, max `17,53`).
  - **Storage:** `PNY CS2241 1TB SSD` (`nvme0n1`), partisi `/` berukuran `457 GiB` dengan sisa ruang kosong `51 GiB` (`89%` terpakai). Direct I/O 1 GiB: write `2,5 GB/s`, cold read `3,1 GB/s`.
  - **GPU & PCIe Link:** `NVIDIA GeForce RTX 5060` (`8151 MiB` total VRAM, driver `595.99.02`, CUDA `13.2`, power cap `145 W`). Bus terverifikasi berjalan pada **PCIe Gen 3 x8** (`8.0 GT/s`, host max Gen 3).
  - **Bandwidth PCIe H2D/D2H (`libcudart.so` 512 MiB x5, tanpa model AI):** Pageable H2D `7,11 GB/s`, Pageable D2H `7,22 GB/s`, Pinned H2D `7,17 GB/s`, Pinned D2H `7,24 GB/s`.
  - **Baseline VRAM & Proses Aktif:** NVML `used = 1046,38 MB` (`free = 7104,62 MB`); `nvidia-smi` FB usage `587 MiB` (`Xorg + gnome-shell + xdg-desktop-portal` = `132 MiB`; proses eksternal lab bersama PID `921134` `python3 /aio/ds/runner.py` = `404 MiB`), suhu idle `53 °C`, daya `30,93 W`.
  - **Periferal & Runtime Saat Audit:** Terpasang monitor `LG ULTRAWIDE` (`HDMI-0`, 2560x1080 landscape; layar sentuh potret 32" 1080x1920 belum terhubung), 2 kamera USB (`OBSBOT Meet 2` + mic USB dan `GENERAL WEBCAM`), audio output HDMI + `ALC897 Analog`. Docker `29.9.2` + runtime `nvidia` tersedia; `chromium-browser` belum terpasang (tersedia `firefox` dan `brave-browser`); `.venv` belum memasang `torch`.
- **Keputusan:** Seluruh dokumen arsitektur, perhitungan transfer Strategi B/C (~`7,17 GB/s` bukan `15,8 GB/s`), dan spesifikasi Bab III wajib diperbarui mengikuti perangkat keras aktual `ASRock X300-ITX` (`PCIe 3.0 x8`, `32 GB RAM`).
- **Konsekuensi & Rationale:** Kapasitas RAM 32 GB sudah memadai untuk eksperimen cache Strategi B/C tanpa upgrade hardware, namun bottleneck PCIe 3.0 x8 menggandakan estimasi waktu transfer bobot (~0,49 s untuk 3,5 GB) dibanding asumsi PCIe 4.0. Ruang disk `/` yang tersisa `51 GiB` juga harus dibersihkan atau dimonitor sebelum mengunduh seluruh bobot model AI.

---

### ADR-008: Penghapusan Strategi All-Resident — Evaluasi Difokuskan pada 3 Strategi Dinamis (Apple-to-Apple)
- **Tanggal:** 30 November 2026 (Hasil Konsultasi Pembimbing; diterapkan 5 Desember 2026)
- **Status:** `DISETUJUI`
- **Konteks & Masalah:** Pada rancangan awal terdapat 4 strategi pengelolaan GPU (All-Resident, Naive Load/Unload, Pinned-Memory Swap, dan Prefetch). Namun pada GPU RTX 5060 8 GB VRAM, agar seluruh model dapat dipertahankan secara bersamaan (*All-Resident*), strategi tersebut terpaksa menggunakan ukuran/kuantisasi model yang lebih kecil dibandingkan ketiga strategi dinamis lainnya. Perbedaan ukuran model ini membuat perbandingan performa (latensi, VRAM, dan kualitas) menjadi tidak *apple-to-apple*.
- **Alternatif yang Dipertimbangkan:**
  1. *Tetap mempertahankan Strategi All-Resident dengan model lebih kecil:* Mencampurkan variabel ukuran model dengan variabel strategi pengelolaan memori sehingga validitas komparasi tidak adil.
  2. *Menghapus Strategi All-Resident dan membandingkan 3 strategi dinamis dengan model identik:* Menjamin seluruh strategi diuji pada set model, bobot, dan workload yang persis sama.
- **Keputusan:** Menghapus strategi **All-Resident** dari ruang lingkup implementasi, benchmark, dan laporan TA. Evaluasi difokuskan pada **3 strategi pengelolaan memori GPU** menggunakan set model yang identik (*apple-to-apple*):
  - **Strategi A: Naive Load/Unload** *(baseline)* — muat dari disk SSD saat diperlukan dan langsung *unload* setelah inferensi.
  - **Strategi B: Pinned-Memory Swap** — simpan bobot di Host Pinned RAM dan transfer via PCIe 3.0 x8 DMA ke VRAM GPU saat diperlukan (dengan validasi dukungan runtime sesuai `ADR-005`).
  - **Strategi C: Prefetch** — pemuatan awal asinkronus model tahap berikutnya secara paralel saat model aktif menyelesaikan inferensi (*latency hiding*).
- **Konsekuensi & Rationale:** Seluruh perbandingan latensi, waktu swap, dan puncak VRAM antar-strategi menjadi valid secara eksperimental karena variabel model terkontrol tetap konstan. Dokumen perencanaan, kode `src/resource_mgmt/`, `configs/benchmark.yaml`, `experiments/run_benchmark.py`, serta naskah LaTeX di `report writing/` disinkronkan ke 3 strategi (A, B, C).

---

### ADR-009: Direktori Penulisan Laporan LaTeX Resmi di `report writing/`
- **Tanggal:** 5 Desember 2026
- **Status:** `DISETUJUI`
- **Konteks & Masalah:** Penulisan laporan tugas akhir resmi menggunakan LaTeX dipusatkan di direktori `report writing/` (berisi `main.tex`, `konten/`, `lainnya/`, `pustaka/`, `sampul/`, serta panduan penulisan `writing_guide.md`, `diagram_guide.md`, `ppt_guide.md`).
- **Keputusan:** Menetapkan `report writing/` sebagai direktori otoritatif penulisan laporan akhir LaTeX dan memperbarui tautan navigasi pada `AGENT.md` serta `docs/checkpoint.md`.
- **Konsekuensi & Rationale:** Menghindari duplikasi atau ketidaksinkronan antara draf dokumentasi `docs/` dan naskah LaTeX aktual yang akan dikompilasi untuk sidang/laporan akhir.
# 01_HARDWARE_AUDIT_M0.md — Prosedur Audit Perangkat Keras dan Periferal (Milestone M0)

> **Bagian dari:** [implementation.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/implementation.md)  
> **Tahap:** Milestone M0 (Verifikasi Lingkungan Fisik & Audit Kiosk)  
> **Target:** Mini PC ASRock DeskMeet + Layar Sentuh 32 Inci + Sensor USB

---

## 1. Tujuan Dokumen
Menyediakan instruksi langkah-demi-langkah, skrip otomatis (`experiments/m0_hardware_audit.py`), dan perintah shell untuk memverifikasi spesifikasi fisik perangkat keras kios cerdas serta baseline performa non-AI sebelum model AI dan orkestrator dijalankan. Hasil audit dicatat sebagai data empiris awal di [docs/decisions.md](file:///home/tugasakhir/TA%20Rendy/docs/decisions.md), [docs/checkpoint.md](file:///home/tugasakhir/TA%20Rendy/docs/checkpoint.md), dan [results/benchmark_result.md](file:///home/tugasakhir/TA%20Rendy/results/benchmark_result.md).

> **Eksekusi Otomatis:** Jalankan `python run.py audit-hardware` (menggunakan `experiments/m0_hardware_audit.py`) yang otomatis menjalankan preflight GPU bersama, mengukur RAM/SSD/PCIe/NVML/FastAPI, dan menyimpan hasilnya ke `results/`.

---

## 2. Prosedur Audit Perangkat Keras Utama

### 2.1 Audit Motherboard, CPU, dan PCIe Bus
Pastikan bandwidth bus PCIe mencukupi untuk transfer Host-to-Device (H2D) pada Strategi (c) dan (d):

```bash
# Periksa model motherboard & BIOS
sudo dmidecode -t baseboard | grep -E "Manufacturer|Product Name|Version"

# Periksa rincian CPU (AMD Ryzen 5)
lscpu | grep -E "Model name|Socket|Thread|Core|CPU max MHz"

# Periksa status jalur PCIe GPU NVIDIA (pastikan PCIe Gen 4 x8 atau x16)
sudo lspci -vv -s $(lspci | grep -i nvidia | head -n 1 | awk '{print $1}') | grep -E "LnkCap|LnkSta"
```

### 2.2 Audit Memori Host RAM dan Penyimpanan NVMe
```bash
# Periksa tipe RAM (DDR4 pada X300-ITX) dan kecepatan transfer
sudo dmidecode -t memory | grep -E "Size|Type:|Speed:|Manufacturer"

# Periksa kapasitas dan sisa ruang SSD NVMe
lsblk -d -o NAME,SIZE,TYPE,MODEL
df -h /
```

### 2.3 Audit GPU dan Konsumsi VRAM Baseline (Idle)
Sebelum proses AI apa pun dijalankan, ukur konsumsi VRAM dasar yang dipakai oleh window manager / X11 / GNOME:

```bash
# Tampilkan rincian GPU, driver, dan VRAM idle
nvidia-smi --query-gpu=name,driver_version,memory.total,memory.used,memory.free --format=csv

# Periksa proses apa saja yang menggunakan VRAM
nvidia-smi pmon -c 1
```
*Catatan: Nilai $V_{\text{idle}}$ ini adalah batas bawah pemakaian VRAM sistem (biasanya sekitar 200–500 MB untuk desktop Linux).*

---

## 3. Prosedur Audit Periferal Interaksi Kiosk

### 3.1 Layar Sentuh 32 Inci (Portrait 1080x1920)
Verifikasi apakah controller layar sentuh dikenali sebagai perangkat input sentuhan:

```bash
# Deteksi perangkat pointer/touch USB
lsusb
xinput list

# Uji penangkapan event koordinat sentuh layar (tekan layar untuk melihat event)
sudo evtest /dev/input/eventX  # Ganti X sesuai nomor node touch controller
```

Untuk memastikan rotasi potret pada X11 / Wayland:
```bash
# Verifikasi resolusi layar saat ini
xrandr --current

# Jika orientasi masih landscape, putar ke portrait (kanan):
xrandr --output HDMI-1 --rotate right
```

### 3.2 Kamera USB 1080p
```bash
# Deteksi perangkat video UVC
v4l2-ctl --list-devices

# Periksa format resolusi yang didukung webcam
v4l2-ctl -d /dev/video0 --list-formats-ext
```

### 3.3 Mikrofon Array USB & Speaker
```bash
# Periksa kartu suara masukan (mikrofon)
arecord -l

# Periksa kartu suara keluaran (speaker)
aplay -l

# Uji rekaman audio singkat (3 detik)
arecord -d 3 -f cd -t wav /tmp/test_mic.wav
aplay /tmp/test_mic.wav
```

---

## 4. Templat Pencatatan Hasil Audit M0

Simpan hasil pengujian ke dalam log atau masukkan ke [DECISIONS.md](file:///c:/Users/User/Documents/AntiGravity/proof-concept-smartkiosk/docs/DECISIONS.md) dengan format berikut:

```markdown
### Log Audit Hardware M0 (Terverifikasi 30 Nov 2026):
- Tanggal Audit: 2026-11-30
- Motherboard: ASRock X300-ITX (BIOS P1.70; hostname Linux `tugasakhir-X600-ITX`)
- CPU: AMD Ryzen 5 5600 6-Core Processor (6 Cores, 12 Threads, max 4470.51 MHz)
- RAM: 31,26 GiB (~32 GB; `numpy.copyto` mean 15,88 GiB/s; tipe/speed DDR4 menyusul via `sudo dmidecode`)
- Storage: PNY CS2241 1TB SSD (`/` 457 GiB, free 51 GiB; direct I/O write 2,5 GB/s, cold read 3,1 GB/s)
- GPU: NVIDIA GeForce RTX 5060 (8151 MiB VRAM)
- Driver NVIDIA: 595.99.02 | CUDA: 13.2
- PCIe Link: Gen 3 x8 (8.0 GT/s, terukur Pinned H2D 7,17 GB/s, Pinned D2H 7,24 GB/s)
- VRAM Baseline Saat Audit: NVML 1046,38 MB (termasuk Xorg/GNOME 132 MiB & proses eksternal PID 921134 404 MiB)
- Layar: Sementara LG ULTRAWIDE 2560x1080 (layar sentuh 32" 1080x1920 belum terhubung)
- Kamera: /dev/video0 OBSBOT Meet 2 (1080p@60 / 4K@30) & /dev/video2 GENERAL WEBCAM (1080p@30) OK
- Audio Mic/Speaker: OBSBOT Meet 2 USB Audio & ALC897 Analog / HDMI OK
```

---

## 5. Kriteria Keberhasilan Milestone M0
- [ ] Seluruh perintah diagnostic berjalan tanpa segmentation fault atau missing devices.
- [ ] $V_{\text{idle}}$ tercatat dan di bawah 800 MB (memberikan sisa ruang $\ge 7,2$ GB untuk orkestrator dan model AI).
- [ ] Periferal layar sentuh, kamera, mikrofon, dan speaker merespons dengan benar.

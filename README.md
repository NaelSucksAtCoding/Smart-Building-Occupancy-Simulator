# Smart Building Occupancy Simulator

Simulasi interaktif prediksi okupansi ruangan (0–3 orang) dari data multi-sensor non-intrusif, berdasarkan dataset **UCI 864 (Room Occupancy Estimation)**, beserta respons otomatis aktuator pencahayaan & HVAC dan estimasi penghematan energi.

## Fitur

- **Dua mode model**
  - **LDA** (16 sensor, dengan cahaya): akurasi 97,20%, Macro-F1 0,926
  - **SVM RBF** (12 sensor, tanpa cahaya): akurasi 89,81%, Macro-F1 0,641
- **Parameter sensor**: suhu, cahaya, suara, konsentrasi CO₂, laju CO₂ (slope), dan gerakan PIR
- **Preset cepat**: 0, 1, 2, dan 3 orang
- **Visualisasi ruangan**: lampu, AC, avatar penghuni, dan sensor IoT bereaksi terhadap hasil prediksi
- **Dashboard energi**: beban daya aktif dan persentase hemat dibanding kondisi Selalu ON (2,9 kW)

> Catatan: prediksi di halaman ini adalah **simulasi berbobot** yang dikalibrasi dari pola dataset, bukan inferensi langsung dari model yang dilatih.

## Menjalankan

Tidak perlu internet, server, Live Server, maupun instalasi apa pun.

1. Buka folder proyek di VS Code untuk mengedit.
2. Buka `index.html` di browser: klik dua kali di File Explorer, atau seret file ke jendela Chrome.
3. Setelah menyimpan perubahan di VS Code (`Ctrl + S`), tekan `F5` di browser untuk melihat hasilnya.

## Mengedit tampilan

Semua tampilan dan logika ada di `index.html`:

- **Teks & struktur**: HTML di dalam `<body>`
- **Warna, ukuran, jarak**: class Tailwind (misalnya `text-muted`, `mt-4`). Class apa pun langsung jalan, tanpa build. Warna tema (`paper`, `ink`, `muted`, `rule`, `lamp`, `cool`, `save`) didefinisikan di `tailwind.config` dan variabel CSS di `<head>`.
- **Animasi & gaya kustom**: blok `<style>` di `<head>`
- **Logika simulasi**: blok `<script>` di akhir file (`PRESETS`, `predictOccupancy`, `scenarios`)

Folder `assets/` berisi Tailwind dan font Barlow versi lokal. Isinya tidak perlu diedit.

## Struktur

```
index.html                 halaman simulator (HTML, CSS, JavaScript)
assets/js/tailwindcss.js   Tailwind CSS v3.4.17 versi browser (lokal)
assets/fonts/barlow.css    font Barlow & Barlow Semi Condensed (lisensi SIL OFL, lihat OFL-Barlow.txt)
```

## Alur branch

- `main`: versi resmi, hanya diubah lewat pull request dari `dev`
- `dev`: integrasi pengembangan
- `feature/*`: pengembangan fitur, di-merge ke `dev` lewat pull request

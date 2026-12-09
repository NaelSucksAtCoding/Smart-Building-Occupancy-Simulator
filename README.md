# Smart Building Occupancy Simulator (UAS PPD)

Aplikasi web interaktif prediksi okupansi ruangan (0–3 orang) berbasis **Machine Learning** menggunakan dataset **UCI 864 (Room Occupancy Estimation)**, terhubung dengan backend **Flask REST API** yang menjalankan model `.joblib` hasil pelatihan di Google Colab, lengkap dengan visualisasi aktuator pencahayaan & HVAC serta estimasi penghematan energi.

## Fitur

- **Inferensi Model ML Asli (Flask API + `joblib`)**
  - **LDA** (16 sensor, dengan cahaya): akurasi CV 97,20%, Macro-F1 0,926
  - **SVM RBF** (12 sensor, tanpa cahaya, `probability=True`): akurasi CV 89,81%, Macro-F1 0,641
- **Status Koneksi Live API**: badge di header menampilkan status `Model Live API (LDA/SVM)` saat terhubung ke Flask, dan otomatis fallback lokal bila server offline.
- **Preset Cepat dari Sampel Asli UCI 864**: 0, 1, 2, dan 3 orang (disepakati kedua model dengan confidence 97–100%).
- **Parameter Multi-Sensor**: suhu, cahaya, suara, CO₂, laju CO₂ (slope), dan gerakan PIR.
- **Visualisasi Ruangan & Dashboard Energi**: respons lampu, AC, avatar penghuni, dan perbandingan hemat energi vs kondisi Selalu ON (2,9 kW).

## Struktur Proyek

```text
index.html                                  Frontend simulator (HTML, Tailwind lokal, JS fetch API)
assets/                                     Tailwind CSS & font Inter versi lokal
backend/
├── app.py                                  Flask REST API (/health, /predict) + CORS
├── train_models.py                         Skrip training & export 2 model .joblib + metadata
├── requirements.txt                        Dependensi Python untuk deploy (Render/Railway/HF)
└── models/
    ├── best_occupancy_model_lda.joblib     Model LDA 16 sensor
    ├── best_occupancy_model_svm_rbf.joblib Model SVM RBF 12 sensor (probability=True)
    └── model_metadata.json                 Urutan fitur eksak sesuai FEATURE_SETS Colab UTS
colab/
└── PPD_UTS_Updated_Export.ipynb            Notebook Colab UTS yang sudah ditambah export LDA + SVM probability=True
```

## Menjalankan di Lokal

### 1. Jalankan Backend Flask API

```bash
cd backend
pip install -r requirements.txt
# Opsional: latih ulang model jika belum ada di backend/models/
python train_models.py
# Jalankan server Flask (default port 5001)
python app.py
```

### 2. Buka Frontend

Buka `index.html` di browser (klik dua kali atau jalankan `python3 -m http.server 8000`).  
Badge di header akan otomatis berubah menjadi hijau **`Model Live API (LDA)`**.

> Jika backend di-deploy ke server publik (misalnya Render / Railway / Hugging Face Spaces), cukup ubah `API_BASE_URL` di `index.html` atau buka dengan query parameter:  
> `https://<username>.github.io/Smart-Building-Occupancy-Simulator/?api=https://<url-backend-kalian>`

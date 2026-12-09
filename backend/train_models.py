"""
Melatih & mengekspor 2 model terbaik dari Colab UTS (UCI 864 Room Occupancy):
1. LDA (16 sensor, dengan cahaya) -> models/best_occupancy_model_lda.joblib
2. SVM RBF (12 sensor, tanpa cahaya, probability=True) -> models/best_occupancy_model_svm_rbf.joblib
3. Metadata urutan fitur & profil dataset -> models/model_metadata.json
"""

import json
import os
import sys
import joblib
import pandas as pd
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

TARGET = "Room_Occupancy_Count"

# Urutan fitur eksak sesuai FEATURE_SETS di PPD_UTS.ipynb (Cell 48)
COLS_TANPA_CAHAYA = [
    "S1_Temp", "S2_Temp", "S3_Temp", "S4_Temp",
    "S5_CO2", "S5_CO2_Slope",
    "S1_Sound", "S2_Sound", "S3_Sound", "S4_Sound",
    "S6_PIR", "S7_PIR",
]

COLS_DENGAN_CAHAYA = COLS_TANPA_CAHAYA + [
    "S1_Light", "S2_Light", "S3_Light", "S4_Light",
]


def load_dataset(csv_path=None):
    if csv_path and os.path.exists(csv_path):
        print(f"Memuat dataset lokal: {csv_path}")
        return pd.read_csv(csv_path)

    print("Mengunduh dataset UCI 864 via ucimlrepo...")
    from ucimlrepo import fetch_ucirepo
    ds = fetch_ucirepo(id=864)
    return pd.concat([ds.data.features, ds.data.targets], axis=1)


def main():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    models_dir = os.path.join(base_dir, "models")
    os.makedirs(models_dir, exist_ok=True)

    csv_path = sys.argv[1] if len(sys.argv) > 1 else None
    df = load_dataset(csv_path)
    y = df[TARGET].astype(int)

    # 1. LDA (16 sensor, dengan cahaya)
    print("Melatih LDA (16 sensor - dengan cahaya)...")
    pipeline_lda = make_pipeline(StandardScaler(), LinearDiscriminantAnalysis())
    pipeline_lda.fit(df[COLS_DENGAN_CAHAYA], y)
    lda_path = os.path.join(models_dir, "best_occupancy_model_lda.joblib")
    joblib.dump(pipeline_lda, lda_path)
    print(f"✓ Tersimpan: {lda_path}")

    # 2. SVM RBF (12 sensor, tanpa cahaya, probability=True untuk confidence score)
    print("Melatih SVM RBF (12 sensor - tanpa cahaya, probability=True)...")
    pipeline_svm = make_pipeline(
        StandardScaler(),
        SVC(kernel="rbf", probability=True, random_state=42),
    )
    pipeline_svm.fit(df[COLS_TANPA_CAHAYA], y)
    svm_path = os.path.join(models_dir, "best_occupancy_model_svm_rbf.joblib")
    joblib.dump(pipeline_svm, svm_path)
    print(f"✓ Tersimpan: {svm_path}")

    # 3. Simpan metadata urutan fitur & statistik median tiap kelas (untuk referensi preset)
    class_medians = {}
    for cls in [0, 1, 2, 3]:
        sub = df[y == cls]
        class_medians[str(cls)] = {
            "temp": round(float(sub[["S1_Temp", "S2_Temp", "S3_Temp", "S4_Temp"]].mean(axis=1).median()), 2),
            "light": round(float(sub[["S1_Light", "S2_Light", "S3_Light", "S4_Light"]].mean(axis=1).median()), 1),
            "sound": round(float(sub[["S1_Sound", "S2_Sound", "S3_Sound", "S4_Sound"]].mean(axis=1).median()), 2),
            "co2": round(float(sub["S5_CO2"].median()), 0),
            "slope": round(float(sub["S5_CO2_Slope"].median()), 2),
            "pir": bool(sub[["S6_PIR", "S7_PIR"]].max(axis=1).median() >= 0.5),
        }

    metadata = {
        "LDA": {
            "file": "best_occupancy_model_lda.joblib",
            "features": COLS_DENGAN_CAHAYA,
            "accuracy_cv": 97.20,
            "macro_f1_cv": 0.926,
        },
        "SVM": {
            "file": "best_occupancy_model_svm_rbf.joblib",
            "features": COLS_TANPA_CAHAYA,
            "accuracy_cv": 89.81,
            "macro_f1_cv": 0.641,
        },
        "class_medians": class_medians,
    }
    meta_path = os.path.join(models_dir, "model_metadata.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)
    print(f"✓ Metadata tersimpan: {meta_path}")
    print("\nMedian sensor per kelas di dataset UCI 864:")
    print(json.dumps(class_medians, indent=2))


if __name__ == "__main__":
    main()

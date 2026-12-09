"""
Flask REST API untuk Smart Building Occupancy Simulator (UAS PPD).
Melayani inferensi real-time dari 2 model hasil training Colab UTS:
- LDA (16 sensor, dengan cahaya)
- SVM RBF (12 sensor, tanpa cahaya, probability=True)
"""

import json
import os
import joblib
import numpy as np
import pandas as pd
from flask import Flask, jsonify, request

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "models")

with open(os.path.join(MODELS_DIR, "model_metadata.json"), "r", encoding="utf-8") as f:
    METADATA = json.load(f)

MODELS = {
    "LDA": joblib.load(os.path.join(MODELS_DIR, METADATA["LDA"]["file"])),
    "SVM": joblib.load(os.path.join(MODELS_DIR, METADATA["SVM"]["file"])),
}

app = Flask(__name__)


def allowed_origins():
    """Origin frontend yang boleh memanggil API."""
    configured = os.environ.get("CORS_ALLOWED_ORIGINS", "")
    if configured:
        return {origin.strip() for origin in configured.split(",") if origin.strip()}
    return {
        "http://127.0.0.1:8000",
        "http://localhost:8000",
        "http://127.0.0.1:5500",
        "http://localhost:5500",
    }


@app.after_request
def add_cors_headers(response):
    """Izinkan GitHub Pages production dan localhost development yang dikonfigurasi."""
    origin = request.headers.get("Origin")
    if origin and origin in allowed_origins():
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Vary"] = "Origin"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    return response


def build_feature_row(payload: dict, model_key: str) -> pd.DataFrame:
    """
    Memetakan 6 parameter slider UI (atau 16/12 sensor individual dari preset UCI 864)
    ke DataFrame dengan urutan kolom eksak sesuai FEATURE_SETS di Colab UTS.
    Untuk mode slider manual, offset relatif S1-S4 mengikuti karakteristik spasial
    sensor pada dataset UCI 864 agar input tetap berada dalam distribusi model.
    """
    temp = float(payload.get("temp", 25.3))
    light = float(payload.get("light", 0.0))
    sound = float(payload.get("sound", 0.07))
    co2 = float(payload.get("co2", 355.0))
    slope = float(payload.get("slope", 0.0))
    pir = 1 if payload.get("pir", False) else 0

    # Offset/rasio spasial S1-S4 dari statistik dataset UCI 864
    full_map = {
        "S1_Temp": float(payload.get("S1_Temp", temp + 0.00)),
        "S2_Temp": float(payload.get("S2_Temp", temp + 0.09)),
        "S3_Temp": float(payload.get("S3_Temp", temp - 0.40)),
        "S4_Temp": float(payload.get("S4_Temp", temp + 0.30)),
        "S5_CO2": float(payload.get("S5_CO2", co2)),
        "S5_CO2_Slope": float(payload.get("S5_CO2_Slope", slope)),
        "S1_Sound": float(payload.get("S1_Sound", sound * 1.15)),
        "S2_Sound": float(payload.get("S2_Sound", sound * 0.90)),
        "S3_Sound": float(payload.get("S3_Sound", sound * 1.05)),
        "S4_Sound": float(payload.get("S4_Sound", sound * 0.90)),
        "S6_PIR": int(payload.get("S6_PIR", pir)),
        "S7_PIR": int(payload.get("S7_PIR", pir)),
        "S1_Light": float(payload.get("S1_Light", light * 1.03)),
        "S2_Light": float(payload.get("S2_Light", light * 1.05)),
        "S3_Light": float(payload.get("S3_Light", light * 1.38)),
        "S4_Light": float(payload.get("S4_Light", light * 0.54)),
    }

    ordered_cols = METADATA[model_key]["features"]
    return pd.DataFrame([[full_map[c] for c in ordered_cols]], columns=ordered_cols)


def compute_top_features(X_df: pd.DataFrame, model_key: str):
    """
    Hitung kontribusi relatif tiap kelompok sensor berbasis deviasi z-score
    dari StandardScaler di dalam pipeline model (agar transparan & berbasis model).
    """
    scaler = MODELS[model_key].named_steps["standardscaler"]
    z_vals = np.abs(scaler.transform(X_df)[0])
    cols = METADATA[model_key]["features"]

    groups = {
        "Suhu": ["S1_Temp", "S2_Temp", "S3_Temp", "S4_Temp"],
        "CO₂": ["S5_CO2"],
        "Laju CO₂": ["S5_CO2_Slope"],
        "Suara": ["S1_Sound", "S2_Sound", "S3_Sound", "S4_Sound"],
        "PIR": ["S6_PIR", "S7_PIR"],
    }
    if model_key == "LDA":
        groups["Cahaya"] = ["S1_Light", "S2_Light", "S3_Light", "S4_Light"]

    col_to_z = dict(zip(cols, z_vals))
    raw_scores = {
        name: float(np.mean([col_to_z[c] for c in g_cols if c in col_to_z]))
        for name, g_cols in groups.items()
    }
    total = sum(raw_scores.values()) or 1.0
    contributions = [
        {"name": name, "val": round(val / total, 4)}
        for name, val in raw_scores.items()
    ]
    contributions.sort(key=lambda x: x["val"], reverse=True)
    return contributions[:3]


@app.route("/", methods=["GET"])
def index():
    return jsonify({
        "service": "Smart Building Occupancy ML API",
        "status": "running",
        "endpoints": {
            "health": "GET /health",
            "predict": "POST /predict",
        },
        "models": {
            k: {
                "features_count": len(METADATA[k]["features"]),
                "accuracy_cv": METADATA[k]["accuracy_cv"],
                "macro_f1_cv": METADATA[k]["macro_f1_cv"],
            }
            for k in MODELS
        },
    })


@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "models_loaded": list(MODELS.keys()),
        "features_count": {k: len(v["features"]) for k, v in METADATA.items() if k in MODELS},
    })


@app.route("/predict", methods=["POST", "OPTIONS"])
def predict():
    if request.method == "OPTIONS":
        return ("", 204)

    payload = request.get_json(silent=True) or {}
    model_key = str(payload.get("model", "LDA")).upper()
    if model_key not in MODELS:
        return jsonify({"error": f"Model '{model_key}' tidak dikenal. Pilih 'LDA' atau 'SVM'."}), 400

    try:
        X_df = build_feature_row(payload, model_key)
        model = MODELS[model_key]
        pred_class = int(model.predict(X_df)[0])
        probs = model.predict_proba(X_df)[0]
        confidence = round(float(np.max(probs)) * 100.0, 1)
        top_features = compute_top_features(X_df, model_key)

        return jsonify({
            "model": model_key,
            "count": pred_class,
            "confidence": confidence,
            "probabilities": {str(i): round(float(p), 4) for i, p in enumerate(probs)},
            "topFeatures": top_features,
            "source": "flask-ml-api",
        })
    except Exception as exc:
        return jsonify({"error": str(exc)}), 500


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5001))
    app.run(host="0.0.0.0", port=port, debug=False)

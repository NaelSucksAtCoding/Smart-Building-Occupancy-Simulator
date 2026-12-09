import math

import pytest

import app as api


@pytest.fixture()
def client():
    api.app.config.update(TESTING=True)
    return api.app.test_client()


def assert_prediction_response(response, model):
    assert response.status_code == 200
    data = response.get_json()

    assert data["model"] == model
    assert data["source"] == "flask-ml-api"
    assert data["count"] in {0, 1, 2, 3}
    assert 0.0 <= data["confidence"] <= 100.0
    assert set(data["probabilities"]) == {"0", "1", "2", "3"}
    assert math.isclose(sum(data["probabilities"].values()), 1.0, abs_tol=0.001)
    assert len(data["topFeatures"]) == 3


@pytest.mark.parametrize("model", ["LDA", "SVM"])
def test_health_reports_loaded_models_and_feature_counts(client, model):
    response = client.get("/health")

    assert response.status_code == 200
    data = response.get_json()
    assert data["status"] == "ok"
    assert set(data["models_loaded"]) == {"LDA", "SVM"}
    assert data["features_count"] == {"LDA": 16, "SVM": 12}


@pytest.mark.parametrize(
    ("model", "payload"),
    [
        (
            "LDA",
            {
                "model": "LDA",
                "temp": 25.3,
                "light": 0,
                "sound": 0.07,
                "co2": 355,
                "slope": 0,
                "pir": False,
            },
        ),
        (
            "SVM",
            {
                "model": "SVM",
                "temp": 25.3,
                "light": 0,
                "sound": 0.07,
                "co2": 355,
                "slope": 0,
                "pir": False,
            },
        ),
    ],
)
def test_predict_runs_trained_model(client, model, payload):
    assert_prediction_response(client.post("/predict", json=payload), model)


def test_predict_rejects_unknown_model(client):
    response = client.post("/predict", json={"model": "unknown"})

    assert response.status_code == 400
    assert "error" in response.get_json()


def test_predict_accepts_representative_individual_sensor_values(client):
    response = client.post(
        "/predict",
        json={
            "model": "LDA",
            "temp": 26.2,
            "light": 145,
            "sound": 0.29,
            "co2": 1050,
            "slope": 2.1,
            "pir": True,
            "S1_Temp": 26.25,
            "S2_Temp": 26.38,
            "S3_Temp": 25.94,
            "S4_Temp": 26.38,
            "S5_CO2": 1050,
            "S5_CO2_Slope": 2.12,
            "S1_Sound": 0.37,
            "S2_Sound": 0.21,
            "S3_Sound": 0.45,
            "S4_Sound": 0.11,
            "S6_PIR": 1,
            "S7_PIR": 1,
            "S1_Light": 150,
            "S2_Light": 235,
            "S3_Light": 187,
            "S4_Light": 10,
        },
    )

    assert_prediction_response(response, "LDA")


def test_cors_preflight_allows_configured_origin(client, monkeypatch):
    origin = "https://naelsucksatcoding.github.io"
    monkeypatch.setenv("CORS_ALLOWED_ORIGINS", origin)

    response = client.open("/predict", method="OPTIONS", headers={"Origin": origin})

    assert response.status_code == 204
    assert response.headers["Access-Control-Allow-Origin"] == origin
    assert "POST" in response.headers["Access-Control-Allow-Methods"]


def test_cors_preflight_rejects_unconfigured_origin(client, monkeypatch):
    monkeypatch.setenv("CORS_ALLOWED_ORIGINS", "https://naelsucksatcoding.github.io")

    response = client.open(
        "/predict",
        method="OPTIONS",
        headers={"Origin": "https://untrusted.example"},
    )

    assert response.status_code == 204
    assert "Access-Control-Allow-Origin" not in response.headers

"""Verify bundled model artifacts and Flask endpoints before deployment."""

import math

import app as api


PAYLOAD = {
    "model": "LDA",
    "temp": 25.3,
    "light": 0,
    "sound": 0.07,
    "co2": 355,
    "slope": 0,
    "pir": False,
}


def main():
    client = api.app.test_client()

    health = client.get("/health")
    assert health.status_code == 200, health.get_json()

    prediction = client.post("/predict", json=PAYLOAD)
    assert prediction.status_code == 200, prediction.get_json()
    result = prediction.get_json()
    assert result["model"] == "LDA"
    assert result["count"] in {0, 1, 2, 3}
    assert 0 <= result["confidence"] <= 100
    assert math.isclose(sum(result["probabilities"].values()), 1.0, abs_tol=0.001)

    print("Deployment check passed.")
    print(f"Models: {', '.join(health.get_json()['models_loaded'])}")
    print(f"LDA prediction: {result['count']} people ({result['confidence']}%)")


if __name__ == "__main__":
    main()

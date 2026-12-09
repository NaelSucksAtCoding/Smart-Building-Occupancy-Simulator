# Deployment Plan: GitHub Pages + Serverless ML Inference

## Status

Current app already has real ML inference in local development:

- Frontend: `index.html`
- API: `backend/app.py`
- Models:
  - `backend/models/best_occupancy_model_lda.joblib` — `StandardScaler` + LDA, 16 sensors including light
  - `backend/models/best_occupancy_model_svm_rbf.joblib` — `StandardScaler` + SVM RBF, 12 sensors without light
- Training/export: `backend/train_models.py`
- Source notebook: `colab/PPD_UTS_Updated_Export.ipynb`

Frontend sends JSON to `POST /predict`. API expands six UI controls into model feature rows when needed, runs `predict()` and `predict_proba()`, then returns occupancy count, confidence, probabilities, and sensor contribution display data. UI uses returned occupancy count for room avatars, lighting, HVAC, and energy state.

When API is offline, current frontend uses heuristic local fallback. This is not model inference. Production app must show API failure clearly and must not present fallback result as ML output.

---

## 1. Target Architecture

```text
[Browser: GitHub Pages]
  index.html + modular JavaScript
          |
          | HTTPS POST /predict (JSON), CORS
          v
[Serverless Python function]
  loads joblib models once per warm instance
  validates payload
  builds exact 12/16-feature DataFrame
  model.predict() + model.predict_proba()
          |
          v
[JSON response]
  count, confidence, probabilities, topFeatures
          |
          v
[Browser]
  renders occupancy, avatars, lamps, HVAC, energy
```

- **Frontend:** GitHub Pages. Static HTML, CSS, JavaScript.
- **Inference:** Python serverless endpoint. Recommended provider: Vercel Python Functions. Models are small: LDA about 4 KB, SVM about 189 KB.
- **Model runtime:** Python + scikit-learn. `.joblib` cannot run natively in standard browser JavaScript.
- **No model retraining in deployment.** Training remains local/Colab only.

---

## 2. Input Contract

`POST /predict`

```json
{
  "model": "LDA",
  "temp": 25.3,
  "light": 65,
  "sound": 0.14,
  "co2": 570,
  "slope": -0.4,
  "pir": false
}
```

- `model`: `LDA` or `SVM`
- `LDA`: expects 16 features, including four light readings.
- `SVM`: expects 12 features and ignores light.
- Six UI controls are expanded to individual sensor columns using documented mappings in `backend/app.py`.
- Presets may include individual sensor values from representative UCI 864 rows. Those values take priority over generated mappings.

Expected response:

```json
{
  "model": "LDA",
  "count": 1,
  "confidence": 98.4,
  "probabilities": {"0": 0.001, "1": 0.984, "2": 0.012, "3": 0.003},
  "topFeatures": [
    {"name": "Cahaya", "val": 0.48},
    {"name": "CO₂", "val": 0.31},
    {"name": "Suara", "val": 0.21}
  ],
  "source": "flask-ml-api"
}
```

`topFeatures` currently means relative input deviation after `StandardScaler`, grouped by sensor modality. It is not LDA coefficient importance or SVM feature importance.

---

## 3. Delivery Phases

### Phase 1 — Verify local real-model inference

1. Install backend dependencies:

   ```bash
   cd backend
   pip install -r requirements.txt
   python app.py
   ```

2. Check API health:

   ```bash
   curl http://127.0.0.1:5001/health
   ```

3. Test both models with known preset payloads:

   ```bash
   curl -X POST http://127.0.0.1:5001/predict \
     -H "Content-Type: application/json" \
     -d '{"model":"LDA","temp":25.3,"light":0,"sound":0.07,"co2":355,"slope":0,"pir":false}'
   ```

4. Open frontend. Confirm header badge says `Model Live API (LDA)` or `Model Live API (SVM)`, not fallback.
5. Record expected responses for four presets and both models. Use them as regression tests.

### Phase 2 — Harden API

1. Validate JSON body, `model`, numeric values, finite values, and sensor ranges.
2. Return `400` for invalid input. Never convert invalid data into a default prediction silently.
3. Keep models loaded at module scope for warm reuse.
4. Return generic safe error response for unexpected server errors; log detailed exception server-side.
5. Configure CORS for development and deployed GitHub Pages origin. Do not keep unrestricted `Access-Control-Allow-Origin: *` in production if project has known frontend origin.
6. Keep `/health` endpoint for deployment health checks.

### Phase 3 — Deploy serverless backend

Recommended: Vercel Python Functions.

1. Add Vercel configuration and serverless entrypoint that reuses prediction logic.
2. Bundle `backend/models/*.joblib` and `model_metadata.json` with function.
3. Keep only inference dependencies:

   ```text
   flask
   joblib
   numpy
   pandas
   scikit-learn
   ```

4. Deploy.
5. Test deployed endpoints:

   ```text
   GET  https://<backend-domain>/health
   POST https://<backend-domain>/predict
   ```

6. Verify cold and warm requests return valid JSON.

Alternatives: Google Cloud Functions or AWS Lambda. Use only if team needs those platforms specifically. Do not use GitHub Pages for Python model execution.

### Phase 4 — Deploy frontend

1. Publish static frontend through GitHub Pages.
2. Set production endpoint using query parameter:

   ```text
   https://<username>.github.io/<repo>/?api=https://<backend-domain>
   ```

   Later, move endpoint URL into `js/config.js`.

3. Test in incognito window.
4. In browser DevTools Network tab, verify `POST /predict` returns `200` and `source` is `flask-ml-api`.
5. Test both models, all presets, manual slider input, API outage behavior, and mobile layout.

### Phase 5 — Modularize frontend last

Do this after deployed inference passes smoke tests.

```text
frontend/
├── index.html
├── css/
│   └── styles.css
└── js/
    ├── config.js          # API URL, timeout, feature flags
    ├── state.js           # current model, PIR, presets, app state
    ├── sensors.js         # reads controls and builds payloads
    ├── api.js             # /health and /predict requests
    ├── ui.js              # labels, API badge, confidence, errors
    ├── visualization.js   # SVG room, avatars, lights, HVAC
    ├── energy.js          # power and savings display
    └── app.js             # events and startup
backend/
├── app.py                 # API entrypoint
├── validation.py          # payload validation
├── features.py            # UI-to-feature mapping
├── models/
└── requirements.txt
```

All browser JavaScript files load with `<script defer>` in dependency order. No build step required.

### Phase 6 — Backend tests and GitHub Actions

Add a small automated test suite now. Expand it after backend validation and feature mapping are separate modules. Use `pytest` and Flask test client. Tests must not retrain models or call UCI during normal test runs.

GitHub Actions workflow: `.github/workflows/backend-tests.yml`.

- Runs on pushes to `main`, `dev`, and `feature/**`.
- Runs on pull requests targeting `main` or `dev`.
- Uses Python 3.12, installs `backend/requirements-dev.txt`, then runs `pytest -q` inside `backend/`.
- GitHub Actions can test backend and model artifacts. GitHub Pages serves static frontend only; end-to-end deployed frontend/API testing needs a public backend URL after deployment.

```text
backend/
├── tests/
│   ├── conftest.py                 # app fixture and known payloads
│   ├── test_health.py              # GET /health
│   ├── test_predict.py             # valid LDA/SVM prediction responses
│   ├── test_validation.py          # bad model, missing/invalid values, range checks
│   └── test_features.py            # exact 12/16 column names, order, mappings
└── requirements-dev.txt            # pytest
```

Required test cases:

1. `GET /health` returns `200`, both models loaded, correct feature counts.
2. Valid payload for LDA returns `200`, model `LDA`, count in `0..3`, confidence in `0..100`, probabilities for all classes.
3. Valid payload for SVM returns equivalent valid response with model `SVM`.
4. Four known preset payloads produce recorded expected counts for both models. Update expected values only when model artifacts intentionally change.
5. Invalid model, malformed JSON, non-numeric input, non-finite input, and out-of-range sensor values return `400` with useful error JSON.
6. Feature mapping keeps exact metadata order: 16 columns for LDA, 12 for SVM. Preset individual sensor values override generated slider mappings.
7. API exception returns safe error response and never leaks traceback to client.
8. CORS allows deployed GitHub Pages origin and localhost development origin only.

Run before pull request and deployment:

```bash
cd backend
pytest
```

---

## 4. Team Work Split

| Area | Deliverables |
| --- | --- |
| Model/API | Input validation, feature mapping, API tests, Vercel deployment |
| Frontend integration | API client, connection/error state, payload creation, model response rendering |
| Simulation UI | Room SVG states, HVAC/light rules, energy display, responsive UI |
| QA/docs | Test matrix, regression payloads, README, architecture diagram, GitHub Pages deployment, demo evidence |

Use separate feature branches and pull requests. Each member owns code plus test evidence for assigned area.

---

## 5. Demo and Evaluation Evidence

Prepare:

1. Architecture diagram from browser through serverless API to `.joblib` models.
2. Browser Network screenshot showing successful `POST /predict` response.
3. API `/health` response screenshot.
4. LDA and SVM predictions for each preset.
5. Manual input test that changes returned model prediction and visual actuator state.
6. Intentional API outage test. UI must show an explicit unavailable/error state, not claim a heuristic result is real ML output.
7. README instructions for local backend, GitHub Pages frontend, deployed endpoint, and test payloads.

---

## 6. Guardrails

- Do not put `.joblib` in public frontend assets and claim browser inference. Standard browser JavaScript cannot load or execute scikit-learn pickle/joblib models.
- Do not expose secrets in frontend source.
- Do not expose retraining endpoints.
- Do not silently use local heuristic fallback in production ML demo.
- Do not change feature order. Order must match `model_metadata.json` and training feature lists exactly.
- Keep preprocessing/feature mapping versioned beside model artifacts.
- Pin deployed dependency versions after local verified run. Scikit-learn pickle compatibility depends on library versions.

# Smart Building ML API

Flask API for trained UCI 864 occupancy models.

## Local run

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python app.py
```

API starts on `http://127.0.0.1:5001` unless `PORT` is set.

```powershell
curl http://127.0.0.1:5001/health
```

## Tests

```powershell
python -m pip install -r requirements-dev.txt
pytest -q
```

Tests load bundled model artifacts. They do not retrain models or download UCI data.

Pre-deployment smoke check:

```powershell
python deploy-check.py
```

## Vercel deployment

1. Import same GitHub repository into Vercel.
2. Set **Root Directory** to `backend`.
3. Vercel detects Flask from `requirements.txt` and loads `app.py:app`.
4. In Vercel project environment variables, add:

   ```text
   CORS_ALLOWED_ORIGINS=https://<github-username>.github.io
   ```

   For local frontend hosting during development, use a comma-separated list:

   ```text
   CORS_ALLOWED_ORIGINS=https://<github-username>.github.io,http://127.0.0.1:8000,http://localhost:8000
   ```

5. Deploy. Confirm:

   ```text
   GET https://<backend-domain>/health
   POST https://<backend-domain>/predict
   ```

`vercel.json` excludes local environments, tests, and training-only files from function bundle.

## API

### `GET /health`

Returns API status, loaded model names, and expected feature counts.

### `POST /predict`

Example:

```json
{
  "model": "LDA",
  "temp": 25.3,
  "light": 0,
  "sound": 0.07,
  "co2": 355,
  "slope": 0,
  "pir": false
}
```

`model` accepts `LDA` or `SVM`. Response includes predicted occupancy count `0`–`3`, confidence, class probabilities, and display contribution data.

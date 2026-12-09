/*
 * Klien HTTP untuk backend model ML (Flask).
 *
 * Hanya menangani transport dan normalisasi respons; keputusan kapan
 * memanggil API ada di app.js, sedangkan tampilan di ui.js.
 */
(function (window) {
    'use strict';

    const OCC = window.OCC = window.OCC || {};

    async function requestJson(path, options = {}) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), OCC.config.apiTimeoutMs);

        try {
            const response = await fetch(OCC.config.apiBaseUrl + path, {
                cache: 'no-store',
                ...options,
                signal: controller.signal
            });
            const data = await response.json().catch(() => null);

            if (!response.ok) {
                throw new Error(data && data.error ? data.error : `HTTP ${response.status}`);
            }
            return data;
        } finally {
            clearTimeout(timer);
        }
    }

    function normalizePrediction(data) {
        const probabilities = data.probabilities
            ? Object.keys(data.probabilities)
                .map(key => ({ count: Number(key), value: Number(data.probabilities[key]) }))
                .sort((a, b) => a.count - b.count)
            : [];

        return {
            count: Math.max(0, Math.min(3, Number(data.count))),
            confidence: Number(data.confidence),
            topFeatures: Array.isArray(data.topFeatures) ? data.topFeatures : [],
            probabilities
        };
    }

    OCC.api = {
        async checkHealth() {
            const data = await requestJson('/health');
            return Boolean(data && data.status === 'ok');
        },

        async predict(payload) {
            const data = await requestJson('/predict', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            return normalizePrediction(data);
        }
    };
})(window);

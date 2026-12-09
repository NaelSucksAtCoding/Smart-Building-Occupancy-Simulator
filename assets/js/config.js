/*
 * Konfigurasi, state bersama, dan util.
 *
 * URL backend ML (Flask di Vercel) diatur di satu tempat:
 *   - default di apiBaseUrl, atau
 *   - query string: index.html?api=https://domain-backend
 *
 * Frontend tetap berjalan tanpa backend: lihat heuristic.js.
 */
(function (window) {
    'use strict';

    const OCC = window.OCC = window.OCC || {};

    const override = (new URLSearchParams(window.location.search).get('api') || '').trim();

    OCC.config = {
        apiBaseUrl: override
            ? override.replace(/\/+$/, '')
            : 'https://smart-building-wine.vercel.app',
        apiTimeoutMs: 6000
    };

    // State yang dipakai bersama oleh ui.js, api.js, dan app.js.
    OCC.state = {
        currentModel: 'LDA',
        pirActive: false,
        activePresetLevel: 0,
        apiOnline: false,
        debounceTimer: null,
        activeRequestId: 0
    };

    // Angka gaya Indonesia: koma sebagai pemisah desimal.
    OCC.format = function (value, digits) {
        return Number(value).toFixed(digits).replace('.', ',');
    };
})(window);

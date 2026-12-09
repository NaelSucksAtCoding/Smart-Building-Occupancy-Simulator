/*
 * Heuristik lokal — fallback saat API model tidak terhubung.
 *
 * Ini BUKAN model .joblib. Skor kontinu diturunkan dari pembacaan sensor,
 * lalu dipetakan ke kelas okupansi 0–3. UI menandai hasil jenis ini secara
 * eksplisit agar tidak disalahartikan sebagai keluaran model terlatih.
 */
(function (window) {
    'use strict';

    const OCC = window.OCC = window.OCC || {};

    // Ambang & pusat kelas dikalibrasi agar keempat preset UCI 864 jatuh tepat.
    const THRESHOLDS = { one: 0.09, two: 0.24, three: 0.50 };
    const CENTERS = { one: 0.165, two: 0.37 };
    const WIDTHS = { one: 0.075, two: 0.13 };

    function clamp01(value) {
        return Math.max(0, Math.min(1, value));
    }

    function scoreLda(n) {
        return n.light * 0.36 + n.co2 * 0.25 + n.slope * 0.13
            + n.sound * 0.12 + n.pir * 0.08 + n.temp * 0.06;
    }

    function scoreSvm(n) {
        return n.co2 * 0.38 + n.slope * 0.20 + n.sound * 0.19
            + n.pir * 0.13 + n.temp * 0.10;
    }

    OCC.heuristic = function (temp, light, sound, co2, slope, pir, model) {
        const n = {
            temp: clamp01((temp - 24.2) / 3.2),
            light: clamp01(light / 230),
            sound: clamp01((sound - 0.08) / 1.9),
            co2: clamp01((co2 - 400) / 950),
            slope: clamp01((slope + 0.3) / 2.8),
            pir: pir ? 1 : 0
        };

        const isLda = model === 'LDA';
        const score = isLda ? scoreLda(n) : scoreSvm(n);

        let count = 0;
        let distanceToBoundary = 0;

        if (score < THRESHOLDS.one) {
            count = 0;
            distanceToBoundary = (THRESHOLDS.one - score) / THRESHOLDS.one;
        } else if (score < THRESHOLDS.two) {
            count = 1;
            distanceToBoundary = 1 - Math.abs(score - CENTERS.one) / WIDTHS.one;
        } else if (score < THRESHOLDS.three) {
            count = 2;
            distanceToBoundary = 1 - Math.abs(score - CENTERS.two) / WIDTHS.two;
        } else {
            count = 3;
            distanceToBoundary = Math.min(1, (score - THRESHOLDS.three) / 0.20);
        }

        // Keyakinan dari akurasi dasar model + jarak ke batas kelas.
        const baseConf = isLda ? 88 : 79;
        const maxBonus = isLda ? 11.4 : 15.2;
        const confidence = Math.min(99.4, Math.max(68.0, baseConf + distanceToBoundary * maxBonus));

        const contributions = isLda
            ? [
                { name: 'Cahaya', val: n.light * 0.36 },
                { name: 'CO₂', val: n.co2 * 0.25 },
                { name: 'Laju CO₂', val: n.slope * 0.13 },
                { name: 'Suara', val: n.sound * 0.12 },
                { name: 'PIR', val: n.pir * 0.08 },
                { name: 'Suhu', val: n.temp * 0.06 }
            ]
            : [
                { name: 'CO₂', val: n.co2 * 0.38 },
                { name: 'Laju CO₂', val: n.slope * 0.20 },
                { name: 'Suara', val: n.sound * 0.19 },
                { name: 'PIR', val: n.pir * 0.13 },
                { name: 'Suhu', val: n.temp * 0.10 }
            ];

        contributions.sort((a, b) => b.val - a.val);

        return { count, confidence, topFeatures: contributions.slice(0, 3) };
    };
})(window);

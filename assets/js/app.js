/*
 * Orkestrasi aplikasi: memilih sumber prediksi (API atau heuristik),
 * mengatur debounce, dan menghubungkan kontrol ke lapisan tampilan.
 */
(function (window) {
    'use strict';

    const OCC = window.OCC;
    const state = OCC.state;
    const ui = OCC.ui;

    function buildPayload(values) {
        const payload = {
            model: state.currentModel,
            ...values,
            pir: Boolean(state.pirActive)
        };

        const preset = state.activePresetLevel !== null
            ? OCC.presets[state.activePresetLevel]
            : null;

        // Kirim pembacaan per sensor hanya saat preset aktif, agar backend
        // menerima 12/16 fitur yang lengkap.
        if (preset) {
            Object.assign(payload, preset.sensors);
        }
        return payload;
    }

    async function evaluate() {
        const requestId = ++state.activeRequestId;
        const values = ui.readValues();
        let result = null;

        if (state.apiOnline) {
            try {
                result = await OCC.api.predict(buildPayload(values));
                if (requestId !== state.activeRequestId) return; // jawaban basi
                ui.setResultSource('api');
            } catch (error) {
                if (requestId !== state.activeRequestId) return;
                state.apiOnline = false;
                ui.setApiStatus('offline', 'API offline — heuristik lokal');
                ui.showApiNotice(true);
                console.warn('Prediksi API gagal:', error);
            }
        }

        if (!result) {
            result = OCC.heuristic(
                values.temp, values.light, values.sound,
                values.co2, values.slope, state.pirActive, state.currentModel
            );
            result.probabilities = [];
            ui.setResultSource('local');
        }

        ui.renderResult(result);
        ui.updateRoomAndActuators(result.count);
    }

    function scheduleEvaluate(immediate) {
        clearTimeout(state.debounceTimer);
        if (immediate) {
            evaluate();
        } else {
            state.debounceTimer = setTimeout(evaluate, 180);
        }
    }

    async function checkApiHealth() {
        ui.setApiStatus('checking', 'Memeriksa API model…');

        try {
            state.apiOnline = await OCC.api.checkHealth();
        } catch (error) {
            state.apiOnline = false;
            console.warn('Health check API gagal:', error);
        }

        if (state.apiOnline) {
            ui.setApiStatus('live', `Model Live API (${state.currentModel})`);
            ui.showApiNotice(false);
        } else {
            ui.setApiStatus('offline', 'API offline — heuristik lokal');
            ui.showApiNotice(true);
        }
    }

    function init() {
        ui.bindControls(scheduleEvaluate);
        ui.setModelButtons();
        ui.applyPreset(0, () => {});

        checkApiHealth().then(evaluate);
    }

    window.addEventListener('DOMContentLoaded', init);
})(window);

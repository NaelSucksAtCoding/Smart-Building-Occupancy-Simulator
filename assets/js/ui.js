/*
 * Lapisan tampilan: membaca kontrol, memperbarui angka, ruangan, dan status.
 * Tidak memanggil API dan tidak menghitung prediksi.
 */
(function (window) {
    'use strict';

    const OCC = window.OCC = window.OCC || {};
    const state = OCC.state;

    const sliders = {
        temp: document.getElementById('sliderTemp'),
        light: document.getElementById('sliderLight'),
        sound: document.getElementById('sliderSound'),
        co2: document.getElementById('sliderCO2'),
        slope: document.getElementById('sliderSlope')
    };

    const valueLabels = {
        temp: document.getElementById('valTemp'),
        light: document.getElementById('valLight'),
        sound: document.getElementById('valSound'),
        co2: document.getElementById('valCO2'),
        slope: document.getElementById('valSlope')
    };

    function byId(id) {
        return document.getElementById(id);
    }

    function readValues() {
        return {
            temp: parseFloat(sliders.temp.value),
            light: parseFloat(sliders.light.value),
            sound: parseFloat(sliders.sound.value),
            co2: parseFloat(sliders.co2.value),
            slope: parseFloat(sliders.slope.value)
        };
    }

    function paintSlider(slider) {
        const pct = (slider.value - slider.min) / (slider.max - slider.min) * 100;
        slider.style.setProperty('--p', `${pct}%`);
    }

    function highlightPreset(level) {
        document.querySelectorAll('[data-preset]').forEach(button => {
            button.setAttribute('aria-pressed', String(Number(button.dataset.preset) === level));
        });
    }

    function updatePirButton() {
        byId('btnPIR').setAttribute('aria-checked', String(state.pirActive));
    }

    function setModelButtons() {
        byId('btnModelLDA').setAttribute('aria-checked', String(state.currentModel === 'LDA'));
        byId('btnModelSVM').setAttribute('aria-checked', String(state.currentModel === 'SVM'));
        sliders.light.disabled = state.currentModel === 'SVM';
        byId('lightDisabledNotice').classList.toggle('hidden', state.currentModel !== 'SVM');
    }

    function paintControls() {
        const values = readValues();

        Object.values(sliders).forEach(paintSlider);

        valueLabels.temp.textContent = `${OCC.format(values.temp, 1)} °C`;
        valueLabels.light.textContent = state.currentModel === 'LDA'
            ? `${values.light} lux`
            : 'Tidak dipakai';
        valueLabels.sound.textContent = OCC.format(values.sound, 2);
        valueLabels.co2.textContent = `${values.co2} ppm`;
        valueLabels.slope.textContent = `${values.slope > 0 ? '+' : ''}${OCC.format(values.slope, 1)}`;

        // Layar dinding dan LED sensor di dalam ruangan.
        byId('svgWallTemp').textContent = `${OCC.format(values.temp, 1)} °C`;
        byId('svgWallCO2').textContent = `CO₂ ${values.co2} ppm`;

        byId('pirLed').setAttribute('fill', state.pirActive ? '#EF4444' : '#56647A');
        byId('pirPulseRing').setAttribute('opacity', state.pirActive ? '0.6' : '0');

        const co2High = values.co2 > 1000;
        byId('co2Led').setAttribute('fill', co2High ? '#F59E0B' : '#22C55E');
        byId('co2PulseRing').setAttribute('fill', co2High ? '#F59E0B' : '#22C55E');
    }

    function setApiStatus(kind, text) {
        byId('apiStatus').dataset.state = kind;
        byId('apiStatusText').textContent = text;
    }

    function showApiNotice(show) {
        const notice = byId('apiNotice');
        notice.classList.toggle('hidden', !show);
        if (show) {
            notice.textContent = 'API model tidak terhubung. Angka di bawah berasal dari heuristik lokal, bukan prediksi model .joblib.';
        }
    }

    function setResultSource(kind) {
        byId('resultSource').textContent = kind === 'api'
            ? `Flask API · ${state.currentModel}`
            : 'Heuristik lokal';
    }

    function renderResult(result) {
        byId('valConfidence').textContent = `${OCC.format(result.confidence, 1)}%`;
        byId('barConfidence').style.width = `${Math.max(0, Math.min(100, result.confidence))}%`;

        const features = result.topFeatures || [];
        const maxValue = Math.max(...features.map(feature => Number(feature.val) || 0), 0.0001);

        byId('featureContributions').innerHTML = features.map(feature => {
            const value = Number(feature.val) || 0;
            const width = Math.round(value / maxValue * 100);
            const label = Math.round(value * 100);
            return `
                <div class="grid grid-cols-[84px_1fr_40px] items-center gap-2 text-base">
                    <span>${feature.name}</span>
                    <div class="bar"><span class="bg-muted" style="width:${width}%"></span></div>
                    <span class="num text-right text-muted">${label}%</span>
                </div>`;
        }).join('');

        const rows = result.probabilities || [];
        byId('probabilityBlock').classList.toggle('hidden', rows.length === 0);
        byId('probabilityRows').innerHTML = rows.map(row => {
            const pct = Math.max(0, Math.min(100, row.value * 100));
            return `
                <div class="grid grid-cols-[64px_1fr_52px] items-center gap-2 text-[15px]">
                    <span>${row.count} orang</span>
                    <div class="bar"><span class="bg-cool" style="width:${pct}%"></span></div>
                    <span class="num text-right text-muted">${OCC.format(pct, 1)}%</span>
                </div>`;
        }).join('');
    }

    // Tata letak ruangan, lampu, AC, dan angka aktuator untuk tiap kelas okupansi.
    const SCENARIOS = {
        0: {
            darkness: 0.45, warm: 0,
            l1Bulb: '#56647A', l1Cone: 0,
            l2Bulb: '#56647A', l2Cone: 0,
            acText: 'OFF', acLed: '#6B7789', acAirOp: 0, windSpeed: '2.5s',
            ventBadge: false,
            actLight: 'Mati', actLightSub: '',
            actAC: 'Standby', actACSub: '',
            power: 0.2
        },
        1: {
            darkness: 0.2, warm: 0.05,
            l1Bulb: '#FDE68A', l1Cone: 0.75,
            l2Bulb: '#56647A', l2Cone: 0,
            acText: '26°C', acLed: '#7CC4F5', acAirOp: 0.45, windSpeed: '2.2s',
            ventBadge: false,
            actLight: '50%', actLightSub: 'Zona meja 1',
            actAC: '26 °C', actACSub: 'Kipas pelan',
            power: 1.3
        },
        2: {
            darkness: 0.07, warm: 0.08,
            l1Bulb: '#FEF08A', l1Cone: 0.85,
            l2Bulb: '#FEF08A', l2Cone: 0.75,
            acText: '24°C', acLed: '#38BDF8', acAirOp: 0.75, windSpeed: '1.3s',
            ventBadge: false,
            actLight: '80%', actLightSub: 'Semua zona',
            actAC: '24 °C', actACSub: 'Kipas sedang',
            power: 2.0
        },
        3: {
            darkness: 0, warm: 0.11,
            l1Bulb: '#FEF9C3', l1Cone: 1.0,
            l2Bulb: '#FEF9C3', l2Cone: 1.0,
            acText: '21°C', acLed: '#0EA5E9', acAirOp: 1.0, windSpeed: '0.7s',
            ventBadge: true,
            actLight: '100%', actLightSub: 'Semua zona',
            actAC: '21 °C', actACSub: 'Kipas kencang',
            power: 2.9
        }
    };

    function updateRoomAndActuators(occupancy) {
        const avatars = ['avatar1', 'avatar2', 'avatar3'].map(byId);
        const screens = ['screen1', 'screen2', 'screen3'].map(byId);

        avatars.forEach((avatar, index) => {
            const visible = index < occupancy;
            avatar.classList.toggle('avatar-visible', visible);
            avatar.classList.toggle('avatar-hidden', !visible);
            screens[index].setAttribute('fill', visible ? '#A9D2F2' : '#2A3548');
        });

        const scenario = SCENARIOS[occupancy];

        byId('roomDarknessOverlay').setAttribute('opacity', scenario.darkness);
        byId('roomWarmOverlay').setAttribute('opacity', scenario.warm);
        byId('lamp1Bulb').setAttribute('fill', scenario.l1Bulb);
        byId('lamp2Bulb').setAttribute('fill', scenario.l2Bulb);
        byId('lamp1Cone').setAttribute('opacity', scenario.l1Cone);
        byId('lamp2Cone').setAttribute('opacity', scenario.l2Cone);

        const acTemp = byId('svgAcTemp');
        acTemp.textContent = scenario.acText;
        acTemp.setAttribute('fill', occupancy === 0 ? '#6B7789' : '#7CC4F5');
        byId('svgAcLed').setAttribute('fill', scenario.acLed);

        const airflow = byId('acAirflowGroup');
        airflow.setAttribute('opacity', scenario.acAirOp);
        airflow.style.setProperty('--wind-speed', scenario.windSpeed);

        const vent = byId('co2VentBadge');
        vent.classList.toggle('hidden', !scenario.ventBadge);
        vent.classList.toggle('inline-flex', scenario.ventBadge);

        // Hasil prediksi
        byId('predCount').textContent = occupancy;
        document.querySelectorAll('#predSeats .seat').forEach((seat, index) => {
            seat.classList.toggle('on', index < occupancy);
        });

        // Aktuator dan konsumsi daya
        byId('actLightVal').textContent = scenario.actLight;
        byId('actLightSub').textContent = scenario.actLightSub;
        byId('actLightIcon').classList.toggle('lamp-on', occupancy > 0);
        byId('actAcVal').textContent = scenario.actAC;
        byId('actAcSub').textContent = scenario.actACSub;
        byId('actAcIcon').classList.toggle('cool-on', occupancy > 0);

        byId('actPowerVal').textContent = `${OCC.format(scenario.power, 1)} kW`;

        // Penghematan dibanding selalu menyala penuh (2,9 kW).
        const maxPower = 2.9;
        const savingsPct = (maxPower - scenario.power) / maxPower * 100;
        const loadPct = scenario.power / maxPower * 100;

        const saveLabel = byId('energySavePct');
        saveLabel.textContent = `${OCC.format(savingsPct, 1)}%`;
        saveLabel.classList.toggle('text-save', savingsPct > 0);
        saveLabel.classList.toggle('text-muted', savingsPct <= 0);
        byId('powerProgressBar').style.width = `${loadPct}%`;
    }

    // ---- Interaksi kontrol ----

    function setModel(model, onChange) {
        state.currentModel = model;
        setModelButtons();
        if (state.apiOnline) {
            setApiStatus('live', `Model Live API (${model})`);
        }
        onChange(true);
    }

    function togglePIR(onChange) {
        state.pirActive = !state.pirActive;
        state.activePresetLevel = null;
        updatePirButton();
        highlightPreset(null);
        paintControls();
        onChange(true);
    }

    function applyPreset(level, onChange) {
        const preset = OCC.presets[level];

        sliders.temp.value = preset.temp;
        sliders.light.value = preset.light;
        sliders.sound.value = preset.sound;
        sliders.co2.value = preset.co2;
        sliders.slope.value = preset.slope;

        state.pirActive = preset.pir;
        state.activePresetLevel = level;

        updatePirButton();
        highlightPreset(level);
        paintControls();
        onChange(true);
    }

    function bindControls(onChange) {
        document.querySelectorAll('[data-model]').forEach(button => {
            button.addEventListener('click', () => setModel(button.dataset.model, onChange));
        });

        document.querySelectorAll('[data-preset]').forEach(button => {
            button.addEventListener('click', () => applyPreset(Number(button.dataset.preset), onChange));
        });

        byId('btnPIR').addEventListener('click', () => togglePIR(onChange));

        Object.values(sliders).forEach(slider => {
            slider.addEventListener('input', () => {
                state.activePresetLevel = null;
                highlightPreset(null);
                paintControls();
                onChange(false);
            });
        });
    }

    OCC.ui = {
        readValues,
        paintControls,
        setModelButtons,
        highlightPreset,
        updatePirButton,
        setApiStatus,
        showApiNotice,
        setResultSource,
        renderResult,
        updateRoomAndActuators,
        bindControls,
        applyPreset
    };
})(window);

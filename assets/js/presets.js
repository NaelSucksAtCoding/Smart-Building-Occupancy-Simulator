/*
 * Preset skenario dari sampel UCI 864 (Room Occupancy Estimation).
 *
 * `sensors` berisi pembacaan tiap sensor apa adanya; dikirim utuh ke API
 * supaya backend tidak perlu menebak ulang nilai per sensor.
 */
(function (window) {
    'use strict';

    const OCC = window.OCC = window.OCC || {};

    OCC.presets = {
        0: {
            temp: 25.3, light: 0, sound: 0.07, co2: 355, slope: 0.0, pir: false,
            sensors: {
                S1_Temp: 25.31, S2_Temp: 25.31, S3_Temp: 24.88, S4_Temp: 25.69,
                S5_CO2: 355, S5_CO2_Slope: 0.0,
                S1_Sound: 0.07, S2_Sound: 0.05, S3_Sound: 0.06, S4_Sound: 0.09,
                S6_PIR: 0, S7_PIR: 0,
                S1_Light: 0, S2_Light: 0, S3_Light: 0, S4_Light: 0
            }
        },
        1: {
            temp: 25.9, light: 65, sound: 0.14, co2: 570, slope: -0.4, pir: false,
            sensors: {
                S1_Temp: 25.94, S2_Temp: 25.81, S3_Temp: 25.63, S4_Temp: 26.25,
                S5_CO2: 570, S5_CO2_Slope: -0.41,
                S1_Sound: 0.30, S2_Sound: 0.10, S3_Sound: 0.10, S4_Sound: 0.08,
                S6_PIR: 0, S7_PIR: 0,
                S1_Light: 120, S2_Light: 33, S3_Light: 68, S4_Light: 43
            }
        },
        2: {
            temp: 26.0, light: 85, sound: 0.38, co2: 630, slope: 2.2, pir: false,
            sensors: {
                S1_Temp: 26.13, S2_Temp: 25.81, S3_Temp: 25.63, S4_Temp: 26.31,
                S5_CO2: 630, S5_CO2_Slope: 2.20,
                S1_Sound: 0.69, S2_Sound: 0.49, S3_Sound: 0.08, S4_Sound: 0.24,
                S6_PIR: 0, S7_PIR: 0,
                S1_Light: 118, S2_Light: 24, S3_Light: 192, S4_Light: 14
            }
        },
        3: {
            temp: 26.2, light: 145, sound: 0.29, co2: 1050, slope: 2.1, pir: true,
            sensors: {
                S1_Temp: 26.25, S2_Temp: 26.38, S3_Temp: 25.94, S4_Temp: 26.38,
                S5_CO2: 1050, S5_CO2_Slope: 2.12,
                S1_Sound: 0.37, S2_Sound: 0.21, S3_Sound: 0.45, S4_Sound: 0.11,
                S6_PIR: 1, S7_PIR: 1,
                S1_Light: 150, S2_Light: 235, S3_Light: 187, S4_Light: 10
            }
        }
    };
})(window);

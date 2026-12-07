/**
 * Explainable Anomaly Detection Engine for TrustShield IoT
 * Differentiates physical equipment stress, environmental fluctuations,
 * and sensor faults without falsely attributing everything to cyberattacks.
 */

class AnomalyDetector {
  detect(telemetry, baselineEngine, settings = {}) {
    const anomalies = [];
    const tempHighThresh = parseFloat(settings.temp_high_threshold || '45.0');
    const currMaxThresh = parseFloat(settings.current_max_threshold || '0.60');
    const vibWarnThresh = parseFloat(settings.vibration_warn_threshold || '0.45');
    const vibCritThresh = parseFloat(settings.vibration_crit_threshold || '0.85');

    // 1. Thermal Threshold & Thermal Spike Check
    const temps = [
      { name: 'DHT22 #1', val: telemetry.dht1_temp, key: 'dht1_temp' },
      { name: 'DHT22 #2', val: telemetry.dht2_temp, key: 'dht2_temp' },
      { name: 'BMP280', val: telemetry.bmp_temp, key: 'bmp_temp' }
    ];

    for (const t of temps) {
      if (t.val !== null && !isNaN(t.val)) {
        if (t.val > tempHighThresh) {
          anomalies.push({
            sensor_name: t.name,
            anomaly_type: 'THERMAL_OVERHEAT',
            severity: t.val > (tempHighThresh + 10) ? 'CRITICAL' : 'HIGH',
            evidence: `Reading ${t.val.toFixed(1)}°C exceeds industrial threshold of ${tempHighThresh}°C.`,
            recommended_action: 'Inspect thermal dissipation, check motor enclosure cooling, or shut down actuator.'
          });
        }

        const z = baselineEngine.getZScore(t.key, t.val);
        if (Math.abs(z) > 4.0) {
          anomalies.push({
            sensor_name: t.name,
            anomaly_type: 'STATISTICAL_TEMPERATURE_OUTLIER',
            severity: 'MEDIUM',
            evidence: `Statistical variance |Z| = ${Math.abs(z).toFixed(2)}σ from rolling mean (${baselineEngine.getBaseline(t.key)?.mean || 25}°C).`,
            recommended_action: 'Observe whether peer sensors corroborate this thermal trend before triggering hardware shutdown.'
          });
        }
      }
    }

    // 2. Electrical Overcurrent Check
    if (telemetry.ina_current !== null && !isNaN(telemetry.ina_current)) {
      if (telemetry.ina_current > currMaxThresh) {
        anomalies.push({
          sensor_name: 'INA219',
          anomaly_type: 'OVERCURRENT_WARNING',
          severity: telemetry.ina_current > (currMaxThresh * 1.5) ? 'CRITICAL' : 'HIGH',
          evidence: `Current draw ${telemetry.ina_current.toFixed(2)}A exceeded safe limit of ${currMaxThresh}A.`,
          recommended_action: 'Verify motor load and inspect wiring for partial short circuits or driver heat.'
        });
      }
    }

    // 3. Vibration Severity Check
    if (telemetry.mpu_vib_rms !== null && !isNaN(telemetry.mpu_vib_rms)) {
      if (telemetry.mpu_vib_rms > vibCritThresh) {
        anomalies.push({
          sensor_name: 'MPU6050',
          anomaly_type: 'VIBRATION_CRITICAL',
          severity: 'CRITICAL',
          evidence: `Mechanical vibration RMS reached ${telemetry.mpu_vib_rms.toFixed(3)}g (critical limit: ${vibCritThresh}g).`,
          recommended_action: 'Imminent mechanical imbalance or severe bearing looseness. Check structural mount immediately.'
        });
      } else if (telemetry.mpu_vib_rms > vibWarnThresh) {
        anomalies.push({
          sensor_name: 'MPU6050',
          anomaly_type: 'VIBRATION_WARNING',
          severity: 'MEDIUM',
          evidence: `Mechanical vibration RMS is ${telemetry.mpu_vib_rms.toFixed(3)}g (warning threshold: ${vibWarnThresh}g).`,
          recommended_action: 'Log mechanical wear trend and schedule motor assembly inspection.'
        });
      }
    }

    // 4. Power Supply Voltage Sag / Surge Check
    if (telemetry.ina_voltage !== null && !isNaN(telemetry.ina_voltage)) {
      if (telemetry.ina_voltage < 9.5) {
        anomalies.push({
          sensor_name: 'INA219',
          anomaly_type: 'VOLTAGE_SAG',
          severity: 'HIGH',
          evidence: `Bus rail voltage dropped to ${telemetry.ina_voltage.toFixed(2)}V (nominal 12V supply).`,
          recommended_action: 'Examine 12V power supply, battery health, or excessive instantaneous load.'
        });
      } else if (telemetry.ina_voltage > 14.5) {
        anomalies.push({
          sensor_name: 'INA219',
          anomaly_type: 'VOLTAGE_SURGE',
          severity: 'HIGH',
          evidence: `Bus rail voltage spiked to ${telemetry.ina_voltage.toFixed(2)}V (nominal 12V supply).`,
          recommended_action: 'Check voltage regulator and inductive flyback protection diodes.'
        });
      }
    }

    // 5. Sensor I2C Missing Data / Read Dropouts
    const missingSensors = [];
    if (telemetry.dht1_temp === null) missingSensors.push('DHT22 #1');
    if (telemetry.dht2_temp === null) missingSensors.push('DHT22 #2');
    if (telemetry.bmp_temp === null) missingSensors.push('BMP280');
    if (telemetry.ina_voltage === null) missingSensors.push('INA219');
    if (telemetry.mpu_ax === null) missingSensors.push('MPU6050');

    if (missingSensors.length > 0) {
      anomalies.push({
        sensor_name: missingSensors.join(', '),
        anomaly_type: 'SENSOR_OFFLINE_DROPOUT',
        severity: missingSensors.length >= 2 ? 'HIGH' : 'LOW',
        evidence: `Telemetry missing data for ${missingSensors.length} sensor(s): ${missingSensors.join(', ')}.`,
        recommended_action: 'Check I2C SDA/SCL pull-up resistors, sensor power wiring, or sensor bus lockups.'
      });
    }

    return anomalies;
  }
}

module.exports = new AnomalyDetector();

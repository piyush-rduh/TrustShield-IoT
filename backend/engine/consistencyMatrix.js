/**
 * Cross-Sensor Consistency & Electro-Mechanical Correlation Engine
 * Compares multi-modal readings across physical peers to spot deviations,
 * drift, and contradictory measurements.
 */

class ConsistencyMatrix {
  evaluate(data, settings = {}) {
    const tempDiffMax = parseFloat(settings.temp_diff_threshold || '2.5');
    const humDiffMax = parseFloat(settings.hum_diff_threshold || '8.0');

    const results = {
      temp_dht1_vs_dht2: null,
      temp_dht_vs_bmp: null,
      hum_dht1_vs_dht2: null,
      electro_mechanical: null,
      status: 'CONSISTENT',
      anomalies: []
    };

    // 1. DHT1 vs DHT2 Temperature
    if (data.dht1_temp !== null && data.dht2_temp !== null) {
      const delta = Math.abs(data.dht1_temp - data.dht2_temp);
      const consistent = delta <= tempDiffMax;
      results.temp_dht1_vs_dht2 = {
        dht1: data.dht1_temp,
        dht2: data.dht2_temp,
        delta: Number(delta.toFixed(2)),
        threshold: tempDiffMax,
        consistent
      };
      if (!consistent) {
        results.anomalies.push({
          type: 'TEMP_PEER_DIVERGENCE',
          severity: delta > tempDiffMax * 2 ? 'HIGH' : 'MEDIUM',
          message: `DHT1 (${data.dht1_temp}°C) and DHT2 (${data.dht2_temp}°C) diverge by ${delta.toFixed(1)}°C (limit: ${tempDiffMax}°C)`
        });
      }
    }

    // 2. DHT Average vs BMP280 Temperature
    const validDhts = [];
    if (data.dht1_temp !== null) validDhts.push(data.dht1_temp);
    if (data.dht2_temp !== null) validDhts.push(data.dht2_temp);

    if (validDhts.length > 0 && data.bmp_temp !== null) {
      const dhtAvg = validDhts.reduce((a, b) => a + b, 0) / validDhts.length;
      const delta = Math.abs(dhtAvg - data.bmp_temp);
      const consistent = delta <= tempDiffMax;
      results.temp_dht_vs_bmp = {
        dhtAvg: Number(dhtAvg.toFixed(2)),
        bmp: data.bmp_temp,
        delta: Number(delta.toFixed(2)),
        threshold: tempDiffMax,
        consistent
      };
      if (!consistent) {
        results.anomalies.push({
          type: 'BMP_DHT_TEMP_DIVERGENCE',
          severity: delta > tempDiffMax * 2 ? 'HIGH' : 'MEDIUM',
          message: `BMP280 (${data.bmp_temp}°C) differs from DHT average (${dhtAvg.toFixed(1)}°C) by ${delta.toFixed(1)}°C`
        });
      }
    }

    // 3. DHT1 vs DHT2 Humidity
    if (data.dht1_hum !== null && data.dht2_hum !== null) {
      const delta = Math.abs(data.dht1_hum - data.dht2_hum);
      const consistent = delta <= humDiffMax;
      results.hum_dht1_vs_dht2 = {
        dht1: data.dht1_hum,
        dht2: data.dht2_hum,
        delta: Number(delta.toFixed(2)),
        threshold: humDiffMax,
        consistent
      };
      if (!consistent) {
        results.anomalies.push({
          type: 'HUMIDITY_PEER_DIVERGENCE',
          severity: 'MEDIUM',
          message: `DHT1 humidity (${data.dht1_hum}%) and DHT2 (${data.dht2_hum}%) diverge by ${delta.toFixed(1)}% (limit: ${humDiffMax}%)`
        });
      }
    }

    // 4. Electro-Mechanical Correlation: INA219 Current vs MPU6050 Vibration RMS
    if (data.ina_current !== null && data.mpu_vib_rms !== null) {
      const current = data.ina_current;
      const vib = data.mpu_vib_rms;
      let state = 'IDLE';
      let explanation = 'System idle: nominal residual vibration and baseline quiescent current.';

      if (current > 0.08 && vib > 0.15) {
        state = 'COUPLED_RUNNING';
        explanation = 'Motor energized and mechanical vibration actively detected. Normal electro-mechanical operation.';
      } else if (current > 0.25 && vib < 0.08) {
        state = 'MOTOR_STALL_OR_JAM';
        explanation = `High electrical current draw (${current.toFixed(2)}A) with negligible vibration (${vib.toFixed(3)}g). Indicates motor rotor lock or stall.`;
        results.anomalies.push({
          type: 'MOTOR_STALL_SUSPECT',
          severity: 'HIGH',
          message: explanation
        });
      } else if (current < 0.03 && vib > 0.40) {
        state = 'EXTERNAL_VIBRATION_OR_TAMPER';
        explanation = `Significant mechanical vibration (${vib.toFixed(3)}g) detected while motor power is off (${current.toFixed(2)}A). Indicates external kinetic vibration, shock, or enclosure tampering.`;
        results.anomalies.push({
          type: 'UNCOUPLED_VIBRATION',
          severity: 'MEDIUM',
          message: explanation
        });
      }

      results.electro_mechanical = {
        current,
        vibration: vib,
        state,
        explanation
      };
    }

    if (results.anomalies.some(a => a.severity === 'CRITICAL' || a.severity === 'HIGH')) {
      results.status = 'INCONSISTENT';
    } else if (results.anomalies.length > 0) {
      results.status = 'MARGINAL';
    }

    return results;
  }
}

module.exports = new ConsistencyMatrix();

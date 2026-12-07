/**
 * SensorTrust Engine for TrustShield IoT
 * Implements the 4-state trust machine: NORMAL, SUSPECT, UNTRUSTED, REVALIDATING.
 * Calculates explainable confidence scores (0-100%) based on:
 * - Peer consensus
 * - Statistical baseline compliance
 * - Physical bounds
 * - Temporal stability (rate of change)
 */

class TrustEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.sensorStates = {
      dht1: { score: 98, state: 'NORMAL', cleanStreak: 10, reason: 'Nominal operational status' },
      dht2: { score: 98, state: 'NORMAL', cleanStreak: 10, reason: 'Nominal operational status' },
      bmp280: { score: 99, state: 'NORMAL', cleanStreak: 10, reason: 'Nominal operational status' },
      ina219: { score: 97, state: 'NORMAL', cleanStreak: 10, reason: 'Nominal operational status' },
      mpu6050: { score: 96, state: 'NORMAL', cleanStreak: 10, reason: 'Nominal operational status' }
    };
  }

  evaluate(telemetry, baselineEngine, consistencyResult) {
    const scores = {};

    // 1. Evaluate DHT22 Sensor 1
    scores.dht1 = this._evaluateDht(
      'dht1',
      telemetry.dht1_temp,
      telemetry.dht1_hum,
      telemetry.dht2_temp,
      telemetry.bmp_temp,
      baselineEngine
    );

    // 2. Evaluate DHT22 Sensor 2
    scores.dht2 = this._evaluateDht(
      'dht2',
      telemetry.dht2_temp,
      telemetry.dht2_hum,
      telemetry.dht1_temp,
      telemetry.bmp_temp,
      baselineEngine
    );

    // 3. Evaluate BMP280
    scores.bmp280 = this._evaluateBmp(
      telemetry.bmp_temp,
      telemetry.bmp_press,
      telemetry.dht1_temp,
      telemetry.dht2_temp,
      baselineEngine
    );

    // 4. Evaluate INA219
    scores.ina219 = this._evaluateIna(
      telemetry.ina_voltage,
      telemetry.ina_current,
      telemetry.ina_power,
      baselineEngine
    );

    // 5. Evaluate MPU6050
    scores.mpu6050 = this._evaluateMpu(
      telemetry.mpu_vib_rms,
      telemetry.ina_current,
      baselineEngine
    );

    // Update persistent state machine
    for (const [key, evalResult] of Object.entries(scores)) {
      this._updateStateMachine(key, evalResult);
    }

    // Calculate composite system trust score
    const sensorList = Object.values(this.sensorStates);
    const avgScore = sensorList.reduce((acc, s) => acc + s.score, 0) / sensorList.length;
    const untrustedCount = sensorList.filter(s => s.state === 'UNTRUSTED').length;
    const suspectCount = sensorList.filter(s => s.state === 'SUSPECT').length;

    let overallState = 'NORMAL';
    if (untrustedCount > 0) overallState = 'DEGRADED';
    if (untrustedCount >= 2) overallState = 'UNTRUSTED';
    else if (suspectCount >= 2 && overallState === 'NORMAL') overallState = 'WARNING';

    return {
      sensors: { ...this.sensorStates },
      overall: {
        compositeScore: Number(avgScore.toFixed(1)),
        overallState,
        untrustedCount,
        suspectCount
      }
    };
  }

  _evaluateDht(name, temp, hum, peerTemp, bmpTemp, baselineEngine) {
    if (temp === null || hum === null || isNaN(temp) || isNaN(hum)) {
      return { score: 10, state: 'UNTRUSTED', reason: `${name.toUpperCase()} missing telemetry or I2C read failure.` };
    }

    let score = 100;
    const reasons = [];

    // Physical bounds check
    if (temp < -20 || temp > 75) {
      score -= 50;
      reasons.push(`Temperature ${temp}°C violates physical operating range (-20 to 75°C).`);
    }
    if (hum < 0 || hum > 100) {
      score -= 50;
      reasons.push(`Humidity ${hum}% is physically impossible.`);
    }

    // Cross-peer consistency
    if (peerTemp !== null && !isNaN(peerTemp)) {
      const diff = Math.abs(temp - peerTemp);
      if (diff > 4.0) {
        score -= 35;
        reasons.push(`Diverges from peer DHT by ${diff.toFixed(1)}°C (threshold: 4.0°C).`);
      } else if (diff > 2.5) {
        score -= 20;
        reasons.push(`Moderate divergence from peer DHT by ${diff.toFixed(1)}°C.`);
      }
    }

    if (bmpTemp !== null && !isNaN(bmpTemp)) {
      const diffBmp = Math.abs(temp - bmpTemp);
      if (diffBmp > 4.5) {
        score -= 20;
        reasons.push(`Diverges from BMP280 temperature by ${diffBmp.toFixed(1)}°C.`);
      } else if (diffBmp > 2.5) {
        score -= 15;
        reasons.push(`Moderate divergence from BMP280 temperature by ${diffBmp.toFixed(1)}°C.`);
      }
    }

    // Statistical baseline Z-score
    const z = Math.abs(baselineEngine.getZScore(`${name}_temp`, temp));
    if (z > 3.5) {
      score -= 20;
      reasons.push(`Statistical anomaly: Z-score is ${z.toFixed(1)}σ beyond learned baseline.`);
    }

    score = Math.max(5, Math.min(100, score));
    return {
      score,
      reason: reasons.length > 0 ? reasons.join(' ') : 'Consistent with peers and operational baseline.'
    };
  }

  _evaluateBmp(temp, press, dht1Temp, dht2Temp, baselineEngine) {
    if (temp === null || press === null || isNaN(temp) || isNaN(press)) {
      return { score: 10, state: 'UNTRUSTED', reason: 'BMP280 missing telemetry or bus timeout.' };
    }

    let score = 100;
    const reasons = [];

    // Barometric pressure physical bounds (sea level ~1013, valid terrestrial atmospheric range 800 - 1100 hPa)
    if (press < 800 || press > 1150) {
      score -= 60;
      reasons.push(`Atmospheric pressure ${press.toFixed(1)} hPa out of realistic range.`);
    }

    // Cross peer with DHT temperatures
    const peerTemps = [dht1Temp, dht2Temp].filter(t => t !== null && !isNaN(t));
    if (peerTemps.length > 0) {
      const avgDht = peerTemps.reduce((a, b) => a + b, 0) / peerTemps.length;
      const diff = Math.abs(temp - avgDht);
      if (diff > 4.0) {
        score -= 25;
        reasons.push(`BMP280 temperature differs by ${diff.toFixed(1)}°C from DHT average.`);
      }
    }

    const zPress = Math.abs(baselineEngine.getZScore('bmp_press', press));
    if (zPress > 4.0) {
      score -= 20;
      reasons.push(`Barometric pressure rapid fluctuation: Z=${zPress.toFixed(1)}σ.`);
    }

    score = Math.max(5, Math.min(100, score));
    return {
      score,
      reason: reasons.length > 0 ? reasons.join(' ') : 'Accurate barometric & temperature alignment.'
    };
  }

  _evaluateIna(voltage, current, power, baselineEngine) {
    if (voltage === null || current === null || isNaN(voltage) || isNaN(current)) {
      return { score: 10, state: 'UNTRUSTED', reason: 'INA219 power monitor bus error.' };
    }

    let score = 100;
    const reasons = [];

    // Voltage sanity check (expected 11-13V rail or 5V rail)
    if (voltage < 0 || voltage > 26) {
      score -= 50;
      reasons.push(`Bus voltage ${voltage.toFixed(1)}V exceeds sensor measurement range.`);
    }

    // Overcurrent check
    if (current > 1.2) {
      score -= 35;
      reasons.push(`Motor/system overcurrent detected: ${current.toFixed(2)}A (> 1.2A limit).`);
    }

    // Physical law V * I == P check
    if (power !== null && !isNaN(power)) {
      const calculatedPower = voltage * current;
      const powerDiff = Math.abs(calculatedPower - power);
      if (powerDiff > 0.5) {
        score -= 20;
        reasons.push(`Discrepancy in power calculation (V*I=${calculatedPower.toFixed(2)}W vs reported ${power.toFixed(2)}W).`);
      }
    }

    score = Math.max(5, Math.min(100, score));
    return {
      score,
      reason: reasons.length > 0 ? reasons.join(' ') : 'Electrical telemetry stable and verified.'
    };
  }

  _evaluateMpu(vibRms, current, baselineEngine) {
    if (vibRms === null || isNaN(vibRms)) {
      return { score: 10, state: 'UNTRUSTED', reason: 'MPU6050 accelerometer bus timeout or sensor fault.' };
    }

    let score = 100;
    const reasons = [];

    if (vibRms > 1.5) {
      score -= 40;
      reasons.push(`Critical mechanical vibration intensity (${vibRms.toFixed(2)}g RMS).`);
    } else if (vibRms > 0.7) {
      score -= 20;
      reasons.push(`Elevated mechanical vibration (${vibRms.toFixed(2)}g RMS).`);
    }

    score = Math.max(5, Math.min(100, score));
    return {
      score,
      reason: reasons.length > 0 ? reasons.join(' ') : 'Kinematic motion within nominal mechanical envelope.'
    };
  }

  _updateStateMachine(sensorKey, evalResult) {
    const current = this.sensorStates[sensorKey];
    const targetScore = evalResult.score;

    // Smooth transition
    current.score = Math.round((current.score * 0.7) + (targetScore * 0.3));
    current.reason = evalResult.reason;

    // State machine logic with hysteresis
    if (current.score < 50) {
      current.state = 'UNTRUSTED';
      current.cleanStreak = 0;
    } else if (current.score < 75) {
      if (current.state === 'UNTRUSTED') {
        current.state = 'REVALIDATING';
        current.cleanStreak = 1;
      } else if (current.state !== 'REVALIDATING') {
        current.state = 'SUSPECT';
      }
    } else {
      // High score (> 75)
      if (current.state === 'UNTRUSTED' || current.state === 'SUSPECT') {
        current.state = 'REVALIDATING';
        current.cleanStreak = (current.cleanStreak || 0) + 1;
      } else if (current.state === 'REVALIDATING') {
        current.cleanStreak = (current.cleanStreak || 0) + 1;
        // Require 5 consecutive clean cycles to promote back to NORMAL
        if (current.cleanStreak >= 5) {
          current.state = 'NORMAL';
        }
      } else {
        current.state = 'NORMAL';
        current.cleanStreak = 10;
      }
    }
  }
}

module.exports = new TrustEngine();

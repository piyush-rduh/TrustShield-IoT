/**
 * Predictive Sensor Health Intelligence Engine for TrustShield IoT
 * Identifies early signs of sensor degradation using rolling EWMA baselines,
 * 3-sigma violation rates, frozen-reading detection, missing-data frequency,
 * cross-sensor peer divergence, and anomaly frequency.
 *
 * Strictly avoids predicting exact failure dates or fabricating scores without data.
 */

const MIN_SAMPLES = 8;
const WINDOW_SIZE = 40;

class PredictiveEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.sensors = {
      dht1: this._initSensorState('DHT22 #1', 'dht1_temp'),
      dht2: this._initSensorState('DHT22 #2', 'dht2_temp'),
      bmp280: this._initSensorState('BMP280', 'bmp_press'),
      ina219: this._initSensorState('INA219', 'ina_current'),
      mpu6050: this._initSensorState('MPU6050', 'mpu_vib_rms')
    };
    this.predictionHistory = [];
  }

  _initSensorState(label, primaryMetric) {
    return {
      label,
      primaryMetric,
      samples: [],
      missingCount: 0,
      totalCount: 0,
      threeSigmaViolations: 0,
      anomalyCount: 0,
      healthHistory: [],
      lastScore: null,
      lastCategory: 'INSUFFICIENT DATA',
      trend: 'STABLE'
    };
  }

  _getCategory(score) {
    if (score >= 90) return 'Healthy';
    if (score >= 70) return 'Good';
    if (score >= 50) return 'Needs Attention';
    if (score >= 30) return 'High Risk';
    return 'Critical';
  }

  evaluate(telemetry, baselineEngine, consistency, anomalies = []) {
    const now = telemetry.timestamp || Math.floor(Date.now() / 1000);
    const sensorReadings = {
      dht1: telemetry.dht1_temp,
      dht2: telemetry.dht2_temp,
      bmp280: telemetry.bmp_press,
      ina219: telemetry.ina_current,
      mpu6050: telemetry.mpu_vib_rms
    };

    const warnings = [];
    const sensorReports = {};

    for (const [key, val] of Object.entries(sensorReadings)) {
      const s = this.sensors[key];
      s.totalCount += 1;

      const isMissing = val === null || val === undefined || isNaN(val);
      if (isMissing) {
        s.missingCount += 1;
      } else {
        s.samples.push(val);
        if (s.samples.length > WINDOW_SIZE) s.samples.shift();

        const z = Math.abs(baselineEngine.getZScore(s.primaryMetric, val));
        if (z > 3.0) {
          s.threeSigmaViolations += 1;
        }
      }

      // Count anomalies attributed to this sensor
      const matchedAnoms = anomalies.filter(
        a => a.sensor_name && a.sensor_name.toLowerCase().includes(key.replace('280', '').replace('219', '').replace('6050', ''))
      );
      s.anomalyCount += matchedAnoms.length;

      const validCount = s.samples.length;
      if (validCount < MIN_SAMPLES && s.totalCount < MIN_SAMPLES) {
        sensorReports[key] = {
          sensorKey: key,
          label: s.label,
          healthScore: null,
          riskCategory: 'INSUFFICIENT DATA',
          dataSufficiency: 'INSUFFICIENT DATA',
          sampleCount: s.totalCount,
          minRequired: MIN_SAMPLES,
          trend: 'UNKNOWN',
          indicators: {
            baselineStability: null,
            crossSensorConsistency: null,
            missingDataRate: Number(((s.missingCount / s.totalCount) * 100).toFixed(1)),
            readingStability: null,
            anomalyCount: s.anomalyCount
          },
          healthHistory: s.healthHistory
        };
        continue;
      }

      // Calculate documented indicator penalties
      let score = 100;
      const observedBehaviours = [];
      const evidenceList = [];
      const hypotheses = new Set();
      const actions = new Set();

      // 1. Missing data / intermittent disconnection penalty
      const missingRate = s.missingCount / Math.max(1, s.totalCount);
      if (missingRate > 0.05) {
        const penalty = Math.min(35, Math.round(missingRate * 80));
        score -= penalty;
        observedBehaviours.push(`Intermittent data dropouts (${(missingRate * 100).toFixed(1)}% missing packets)`);
        evidenceList.push(`${s.missingCount} of ${s.totalCount} telemetry cycles missing ${s.label} readings.`);
        hypotheses.add('Loose wiring or intermittent bus connection');
        hypotheses.add('Communication problems on I2C / 1-Wire bus');
        actions.add('Inspect physical wiring, pull-up resistors, and connector seating');
      }

      // 2. Frozen / repeated readings check (last 6 samples identical)
      let isFrozen = false;
      if (s.samples.length >= 6) {
        const recent = s.samples.slice(-6);
        const allSame = recent.every(v => v === recent[0]);
        if (allSame) {
          isFrozen = true;
          score -= 22;
          observedBehaviours.push(`Frozen or repeated readings (${recent[0]} unchanged across 6 cycles)`);
          evidenceList.push(`Last 6 samples are identically ${recent[0]} with zero natural micro-variance.`);
          hypotheses.add('Sensor ageing or internal ADC latch-up');
          hypotheses.add('Communication problems causing stale buffer reads');
          actions.add('Power-cycle sensor module and verify live bus responsiveness');
        }
      }

      // 3. Baseline stability & 3-sigma violation rate
      const baseline = baselineEngine.getBaseline(s.primaryMetric);
      let baselinePenalty = 0;
      if (baseline && validCount >= 4) {
        const latestVal = s.samples[s.samples.length - 1];
        const deviation = Math.abs(latestVal - baseline.mean);
        const z = baseline.stdDev > 0 ? deviation / baseline.stdDev : 0;
        const violationRate = s.threeSigmaViolations / Math.max(1, s.totalCount);

        if (violationRate > 0.15 || z > 2.5) {
          baselinePenalty = Math.min(24, Math.round(violationRate * 40 + (z > 2.5 ? 8 : 0)));
          score -= baselinePenalty;
          observedBehaviours.push(`Increasing baseline deviation (current Z=${z.toFixed(2)}σ, 3σ violations=${s.threeSigmaViolations})`);
          evidenceList.push(`Latest reading ${latestVal} vs EWMA baseline ${baseline.ewma} (mean ${baseline.mean}, ±3σ=${(3 * baseline.stdDev).toFixed(2)}).`);
          hypotheses.add('Calibration drift');
          hypotheses.add('Environmental interference or unstable power supply');
          actions.add('Perform calibration checks against a known reference');
        }
      }

      // 4. Cross-sensor consistency (physically meaningful pairs only)
      let peerPenalty = 0;
      if ((key === 'dht1' || key === 'dht2') && consistency?.temp_dht1_vs_dht2) {
        const { dht1, dht2, delta, threshold } = consistency.temp_dht1_vs_dht2;
        if (delta > threshold * 0.7) {
          // Determine which DHT disagrees with BMP280 if BMP is available
          const bmpTemp = telemetry.bmp_temp;
          const myTemp = key === 'dht1' ? dht1 : dht2;
          const otherTemp = key === 'dht1' ? dht2 : dht1;
          const myBmpDiff = bmpTemp != null ? Math.abs(myTemp - bmpTemp) : delta;
          const otherBmpDiff = bmpTemp != null ? Math.abs(otherTemp - bmpTemp) : delta;

          if (myBmpDiff >= otherBmpDiff) {
            peerPenalty = delta > threshold ? 24 : 14;
            score -= peerPenalty;
            observedBehaviours.push(`Increasing temperature disagreement with peer DHT22 (${delta.toFixed(1)}°C delta)`);
            evidenceList.push(`${s.label}: ${myTemp}°C vs Peer: ${otherTemp}°C (BMP280 ref: ${bmpTemp ?? 'N/A'}°C, threshold: ${threshold}°C).`);
            hypotheses.add('Calibration drift');
            hypotheses.add('Moisture exposure or localized thermal interference');
            actions.add('Verify sensor placement and compare against a reference thermometer');
            actions.add('Inspect wiring and replace sensor if drift persists');
          }
        }
      }

      // 5. Anomaly frequency penalty
      if (s.anomalyCount > 0) {
        const anomPenalty = Math.min(15, s.anomalyCount * 3);
        score -= anomPenalty;
      }

      score = Math.max(0, Math.min(100, Math.round(score)));
      const category = this._getCategory(score);

      // Compute trend
      let trend = 'STABLE';
      if (s.healthHistory.length >= 4) {
        const prevAvg = s.healthHistory.slice(-4, -1).reduce((a, b) => a + b.score, 0) / 3;
        if (score < prevAvg - 3) trend = 'DETERIORATING';
        else if (score > prevAvg + 3) trend = 'IMPROVING';
      }

      s.healthHistory.push({ timestamp: now, score });
      if (s.healthHistory.length > 30) s.healthHistory.shift();
      s.lastScore = score;
      s.lastCategory = category;
      s.trend = trend;

      sensorReports[key] = {
        sensorKey: key,
        label: s.label,
        healthScore: score,
        riskCategory: category,
        dataSufficiency: validCount >= 15 ? 'SUFFICIENT' : 'MODERATE',
        sampleCount: validCount,
        minRequired: MIN_SAMPLES,
        trend,
        indicators: {
          baselineStability: Math.max(0, 100 - baselinePenalty * 3),
          crossSensorConsistency: Math.max(0, 100 - peerPenalty * 3),
          missingDataRate: Number((missingRate * 100).toFixed(1)),
          readingStability: isFrozen ? 20 : 100,
          anomalyCount: s.anomalyCount
        },
        healthHistory: [...s.healthHistory]
      };

      // Generate explainable predictive warning if health < 85 or deteriorating
      if (score < 85 || observedBehaviours.length > 0) {
        const warning = {
          id: `${key}-${now}`,
          timestamp: now,
          sensorKey: key,
          affectedSensor: s.label,
          observedBehaviour: observedBehaviours.join('; ') || 'Early health score decline observed.',
          supportingEvidence: evidenceList.join(' ') || `Health score declined to ${score}/100 over ${validCount} samples.`,
          possibleCauses: Array.from(hypotheses).length > 0
            ? Array.from(hypotheses)
            : ['Calibration drift (hypothesis)', 'Sensor ageing (hypothesis)'],
          riskAssessment: {
            healthScore: score,
            riskCategory: category,
            evidenceStrength: validCount >= 15 ? 'STRONG' : 'MODERATE',
            dataSufficiency: validCount >= 15 ? 'SUFFICIENT' : 'MODERATE'
          },
          recommendedActions: Array.from(actions).length > 0
            ? Array.from(actions)
            : ['Inspect wiring', 'Check sensor power supply', 'Perform calibration checks']
        };
        warnings.push(warning);
      }
    }

    // Store unique recent warnings in predictionHistory
    for (const w of warnings) {
      const recentSame = this.predictionHistory.find(
        p => p.sensorKey === w.sensorKey && Math.abs(p.timestamp - w.timestamp) < 10
      );
      if (!recentSame) {
        this.predictionHistory.unshift(w);
        if (this.predictionHistory.length > 40) this.predictionHistory.pop();
      }
    }

    const scoredSensors = Object.values(sensorReports).filter(r => r.healthScore !== null);
    const overallHealthScore = scoredSensors.length > 0
      ? Math.round(scoredSensors.reduce((acc, r) => acc + r.healthScore, 0) / scoredSensors.length)
      : null;

    return {
      overallHealthScore,
      overallCategory: overallHealthScore !== null ? this._getCategory(overallHealthScore) : 'INSUFFICIENT DATA',
      dataSufficiency: scoredSensors.length > 0 ? 'SUFFICIENT' : 'INSUFFICIENT DATA',
      sensors: sensorReports,
      warnings,
      predictionHistory: this.predictionHistory.slice(0, 20)
    };
  }
}

module.exports = new PredictiveEngine();

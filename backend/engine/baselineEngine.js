/**
 * Adaptive Baseline Learning Engine for TrustShield IoT
 * Learns dynamic rolling statistics (EWMA, mean, stdDev, min, max)
 * to establish normal operational envelopes for each sensor parameter.
 */

class BaselineEngine {
  constructor(alpha = 0.05, maxSamples = 100) {
    this.alpha = alpha; // EWMA smoothing factor
    this.maxSamples = maxSamples;
    this.reset();
  }

  reset() {
    this.baselines = {
      dht1_temp: { mean: 25.0, variance: 0.8, stdDev: 0.89, ewma: 25.0, samples: [], min: 20, max: 30 },
      dht1_hum: { mean: 50.0, variance: 5.0, stdDev: 2.23, ewma: 50.0, samples: [], min: 40, max: 65 },
      dht2_temp: { mean: 25.0, variance: 0.8, stdDev: 0.89, ewma: 25.0, samples: [], min: 20, max: 30 },
      dht2_hum: { mean: 50.0, variance: 5.0, stdDev: 2.23, ewma: 50.0, samples: [], min: 40, max: 65 },
      bmp_temp: { mean: 25.2, variance: 0.6, stdDev: 0.77, ewma: 25.2, samples: [], min: 20, max: 30 },
      bmp_press: { mean: 1013.25, variance: 1.5, stdDev: 1.22, ewma: 1013.25, samples: [], min: 1005, max: 1025 },
      ina_voltage: { mean: 12.0, variance: 0.05, stdDev: 0.22, ewma: 12.0, samples: [], min: 11.2, max: 12.8 },
      ina_current: { mean: 0.08, variance: 0.005, stdDev: 0.07, ewma: 0.08, samples: [], min: 0.0, max: 0.5 },
      ina_power: { mean: 0.96, variance: 0.1, stdDev: 0.31, ewma: 0.96, samples: [], min: 0.0, max: 6.0 },
      mpu_vib_rms: { mean: 0.08, variance: 0.004, stdDev: 0.063, ewma: 0.08, samples: [], min: 0.01, max: 0.35 }
    };
  }

  updateMetric(key, value) {
    if (value === null || value === undefined || isNaN(value)) return;
    const b = this.baselines[key];
    if (!b) return;

    // Track rolling window of samples
    b.samples.push(value);
    if (b.samples.length > this.maxSamples) {
      b.samples.shift();
    }

    // Update EWMA
    b.ewma = (this.alpha * value) + ((1 - this.alpha) * b.ewma);

    // Update rolling mean & stdDev
    const n = b.samples.length;
    if (n > 1) {
      const sum = b.samples.reduce((a, c) => a + c, 0);
      b.mean = sum / n;
      const squaredDiffs = b.samples.reduce((a, c) => a + Math.pow(c - b.mean, 2), 0);
      b.variance = squaredDiffs / (n - 1);
      b.stdDev = Math.max(Math.sqrt(b.variance), 0.001); // avoid div by zero
      b.min = Math.min(...b.samples);
      b.max = Math.max(...b.samples);
    }
  }

  getZScore(key, value) {
    if (value === null || value === undefined || isNaN(value)) return 0;
    const b = this.baselines[key];
    if (!b || b.stdDev === 0) return 0;
    return (value - b.mean) / b.stdDev;
  }

  getBaseline(key) {
    return this.baselines[key] || null;
  }

  getAllBaselines() {
    const summary = {};
    for (const [k, v] of Object.entries(this.baselines)) {
      summary[k] = {
        mean: Number(v.mean.toFixed(2)),
        stdDev: Number(v.stdDev.toFixed(3)),
        ewma: Number(v.ewma.toFixed(2)),
        min: Number(v.min.toFixed(2)),
        max: Number(v.max.toFixed(2)),
        sampleCount: v.samples.length
      };
    }
    return summary;
  }
}

module.exports = new BaselineEngine();

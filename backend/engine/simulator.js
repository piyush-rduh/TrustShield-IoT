const securityGuard = require('./securityGuard');

/**
 * TrustShield Hardware Simulator & Test Bench Bridge
 * Only active when simulation mode is explicitly enabled by the operator.
 * In Real Hardware Mode, this engine remains dormant.
 */

class HardwareSimulator {
  constructor() {
    this.seq = 1000;
    this.running = false;
    this.timer = null;
    this.listeners = [];

    // Realistic physical state models
    this.state = {
      baseTemp: 24.5,
      dht1Drift: 0.0,
      dht1DriftTarget: 0.0,
      dht2Drift: 0.0,
      bmpDrift: 0.0,
      baseHum: 48.0,
      basePress: 1012.8,
      motorRunning: false,
      motorDirection: 'NONE', // 'NONE' | 'FORWARD' | 'REVERSE'
      motorSpeed: 0,
      lastMotorCommand: 'NONE',
      lastMotorCommandTime: null,
      motorCurrent: 0.0,
      vibrationRms: 0.04,
      dht1Fail: false,
      dht2Fail: false,
      bmpFail: false,
      inaFail: false,
      mpuFail: false,
      frozenSensor: null,
      frozenValue: null,
      dht2DriftTarget: 0.0,
      motorStall: false
    };
  }

  start(onTelemetryCallback, intervalMs = 2000) {
    if (this.running) return;
    this.running = true;
    this.timer = setInterval(() => {
      const packet = this.generateSample();
      if (onTelemetryCallback) {
        onTelemetryCallback(packet);
      }
    }, intervalMs);
  }

  stop() {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  generateSample(options = {}) {
    this.seq += 1;
    const now = Math.floor(Date.now() / 1000);

    // Gradual realistic drift progression toward target (and smooth recovery to 0)
    if (Math.abs(this.state.dht2DriftTarget - this.state.dht2Drift) > 0.05) {
      this.state.dht2Drift += (this.state.dht2DriftTarget - this.state.dht2Drift) * 0.4;
    } else {
      this.state.dht2Drift = this.state.dht2DriftTarget;
    }
    if (Math.abs(this.state.dht1DriftTarget - this.state.dht1Drift) > 0.05) {
      this.state.dht1Drift += (this.state.dht1DriftTarget - this.state.dht1Drift) * 0.4;
    } else {
      this.state.dht1Drift = this.state.dht1DriftTarget;
    }

    // Dynamic physical jitter
    const ambientTempJitter = (Math.random() - 0.5) * 0.2;
    const humJitter = (Math.random() - 0.5) * 0.4;
    const pressJitter = (Math.random() - 0.5) * 0.15;

    // Motor electrical & mechanical physics
    let motorCurrent = 0.01 + Math.random() * 0.005; // quiescent
    let vibRms = 0.03 + Math.random() * 0.015; // baseline bench vibration
    let ax = (Math.random() - 0.5) * 0.04;
    let ay = (Math.random() - 0.5) * 0.04;
    let az = 1.0 + (Math.random() - 0.5) * 0.04; // 1g gravity

    if (this.state.motorRunning) {
      const pwmFactor = Math.max(0.3, (this.state.motorSpeed || 200) / 255);
      motorCurrent = 0.16 + 0.10 * pwmFactor + Math.random() * 0.025;
      vibRms = 0.24 + 0.14 * pwmFactor + Math.random() * 0.05;
      ax += (Math.random() - 0.5) * 0.3;
      ay += (Math.random() - 0.5) * 0.3;
      az += (Math.random() - 0.5) * 0.2;
    }

    // Apply manual injections if active
    if (this.state.motorStall) {
      motorCurrent = 0.48 + Math.random() * 0.05; // high stall current
      vibRms = 0.015 + Math.random() * 0.008; // zero rotation / minimal vibration
    }

    const simMotorStatus = this.state.motorStall
      ? 'STALLED'
      : this.state.motorRunning
        ? (this.state.motorDirection === 'REVERSE' ? 'REVERSE' : 'RUNNING')
        : 'STOPPED';

    let dht1_temp = this.state.dht1Fail ? null : Number((this.state.baseTemp + this.state.dht1Drift + ambientTempJitter).toFixed(1));
    const dht1_hum = this.state.dht1Fail ? null : Number((this.state.baseHum + humJitter).toFixed(1));

    let dht2_temp = this.state.dht2Fail ? null : Number((this.state.baseTemp + this.state.dht2Drift + ambientTempJitter + 0.1).toFixed(1));
    const dht2_hum = this.state.dht2Fail ? null : Number((this.state.baseHum + humJitter - 0.3).toFixed(1));

    if (this.state.frozenSensor === 'dht1' && dht1_temp !== null) {
      if (this.state.frozenValue === null) this.state.frozenValue = dht1_temp;
      dht1_temp = this.state.frozenValue;
    }
    if (this.state.frozenSensor === 'dht2' && dht2_temp !== null) {
      if (this.state.frozenValue === null) this.state.frozenValue = dht2_temp;
      dht2_temp = this.state.frozenValue;
    }

    const bmp_temp = this.state.bmpFail ? null : Number((this.state.baseTemp + this.state.bmpDrift + ambientTempJitter + 0.2).toFixed(1));
    const bmp_press = this.state.bmpFail ? null : Number((this.state.basePress + pressJitter).toFixed(1));

    const ina_voltage = this.state.inaFail ? null : Number((12.1 + (Math.random() - 0.5) * 0.08).toFixed(2));
    const ina_current = this.state.inaFail ? null : Number(motorCurrent.toFixed(2));
    const ina_power = this.state.inaFail ? null : Number((ina_voltage * ina_current).toFixed(2));

    const mpu_ax = this.state.mpuFail ? null : Number(ax.toFixed(3));
    const mpu_ay = this.state.mpuFail ? null : Number(ay.toFixed(3));
    const mpu_az = this.state.mpuFail ? null : Number(az.toFixed(3));
    const mpu_gx = this.state.mpuFail ? null : Number(((Math.random() - 0.5) * 2.0).toFixed(2));
    const mpu_gy = this.state.mpuFail ? null : Number(((Math.random() - 0.5) * 2.0).toFixed(2));
    const mpu_gz = this.state.mpuFail ? null : Number(((Math.random() - 0.5) * 2.0).toFixed(2));
    const mpu_vib_rms = this.state.mpuFail ? null : Number(vibRms.toFixed(3));

    const packet = {
      device_id: 'ESP32_TRUSTSHIELD_01',
      seq: options.seqOverride !== undefined ? options.seqOverride : this.seq,
      timestamp: options.timestampOverride !== undefined ? options.timestampOverride : now,
      source: 'simulator',
      dht1_temp,
      dht1_hum,
      dht2_temp,
      dht2_hum,
      bmp_temp,
      bmp_press,
      ina_voltage,
      ina_current,
      ina_power,
      mpu_ax,
      mpu_ay,
      mpu_az,
      mpu_gx,
      mpu_gy,
      mpu_gz,
      mpu_vib_rms,
      wifi_rssi: -58 + Math.floor((Math.random() - 0.5) * 6),
      heap_free: 218400 + Math.floor((Math.random() - 0.5) * 1200),
      loop_time_ms: 14 + Math.floor(Math.random() * 4),
      motor_status: simMotorStatus,
      motor_direction: this.state.motorRunning || this.state.motorStall ? this.state.motorDirection : 'NONE',
      motor_pwm: this.state.motorRunning || this.state.motorStall ? (this.state.motorSpeed || 200) : 0,
      last_motor_command: this.state.lastMotorCommand,
      last_motor_command_time: this.state.lastMotorCommandTime
    };

    // Calculate valid HMAC signature using standard key
    const secretKey = 'TrustShield_Secret_Key_2026';
    if (options.tamperSignature) {
      packet.signature = 'tampered_bad_signature_00000000000000000000000000000000';
    } else {
      packet.signature = securityGuard.computeHmac(packet, secretKey);
    }

    return packet;
  }

  // Fault Injection helpers for Demo Mode verification
  injectDhtDrift(deltaDegrees = 3.2, target = 'dht2') {
    if (target === 'dht1') {
      this.state.dht1DriftTarget = deltaDegrees;
      this.state.dht1Drift = deltaDegrees;
    } else {
      this.state.dht2DriftTarget = deltaDegrees;
    }
  }

  injectSuspiciousReading() {
    this.state.dht2DriftTarget = 2.9;
  }

  injectSevereAnomaly() {
    this.state.dht1DriftTarget = 24.0;
    this.state.dht1Drift = 24.0; // triggers thermal overheat
    this.state.motorStall = true;
    this.state.motorDirection = 'FORWARD';
    this.state.motorSpeed = this.state.motorSpeed || 220;
    this.state.lastMotorCommand = 'SIMULATED SEVERE ANOMALY';
    this.state.lastMotorCommandTime = Date.now();
  }

  injectFrozenSensor(sensor = 'dht2') {
    this.state.frozenSensor = sensor;
    this.state.frozenValue = null;
  }

  injectMotorStall(stall = true) {
    this.state.motorStall = stall;
    if (stall) {
      if (this.state.motorDirection === 'NONE') {
        this.state.motorDirection = 'FORWARD';
      }
      if (!this.state.motorSpeed) {
        this.state.motorSpeed = 200;
      }
      this.state.lastMotorCommand = 'START (STALL FAULT)';
      this.state.lastMotorCommandTime = Date.now();
    } else if (!this.state.motorRunning) {
      this.state.motorDirection = 'NONE';
      this.state.motorSpeed = 0;
    }
  }

  setMotorCommand(action, speed = 200) {
    const act = String(action || '').toUpperCase();
    const clampedSpeed = Math.max(0, Math.min(255, Number(speed) || 200));
    this.state.lastMotorCommand = act;
    this.state.lastMotorCommandTime = Date.now();

    if (act === 'STOP' || act === 'OFF') {
      this.state.motorRunning = false;
      this.state.motorDirection = 'NONE';
      this.state.motorSpeed = 0;
      this.state.motorStall = false;
    } else if (act === 'REVERSE') {
      this.state.motorRunning = true;
      this.state.motorDirection = 'REVERSE';
      this.state.motorSpeed = clampedSpeed;
    } else if (act === 'START' || act === 'RUN' || act === 'FORWARD') {
      this.state.motorRunning = true;
      this.state.motorDirection = 'FORWARD';
      this.state.motorSpeed = clampedSpeed;
    }
  }

  injectSensorOffline(sensor, offline = true) {
    if (sensor === 'dht1') this.state.dht1Fail = offline;
    if (sensor === 'dht2') this.state.dht2Fail = offline;
    if (sensor === 'bmp') this.state.bmpFail = offline;
    if (sensor === 'ina') this.state.inaFail = offline;
    if (sensor === 'mpu') this.state.mpuFail = offline;
  }

  triggerRecovery() {
    // Gradually return drifted readings to baseline while clearing sensor faults & stall
    this.state.dht1DriftTarget = 0.0;
    this.state.dht2DriftTarget = 0.0;
    this.state.bmpDrift = 0.0;
    this.state.motorStall = false;
    if (!this.state.motorRunning) {
      this.state.motorDirection = 'NONE';
      this.state.motorSpeed = 0;
    }
    this.state.dht1Fail = false;
    this.state.dht2Fail = false;
    this.state.bmpFail = false;
    this.state.inaFail = false;
    this.state.mpuFail = false;
    this.state.frozenSensor = null;
    this.state.frozenValue = null;
  }

  resetInjections() {
    this.state.dht1Drift = 0.0;
    this.state.dht1DriftTarget = 0.0;
    this.state.dht2Drift = 0.0;
    this.state.dht2DriftTarget = 0.0;
    this.state.bmpDrift = 0.0;
    this.state.motorStall = false;
    this.state.motorRunning = false;
    this.state.motorDirection = 'NONE';
    this.state.motorSpeed = 0;
    this.state.lastMotorCommand = 'NONE';
    this.state.lastMotorCommandTime = null;
    this.state.dht1Fail = false;
    this.state.dht2Fail = false;
    this.state.bmpFail = false;
    this.state.inaFail = false;
    this.state.mpuFail = false;
    this.state.frozenSensor = null;
    this.state.frozenValue = null;
  }
}

module.exports = new HardwareSimulator();

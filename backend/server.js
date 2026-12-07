const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');
const cors = require('cors');
const path = require('path');

const {
  db,
  insertTelemetry,
  insertTrustScore,
  insertAnomaly,
  insertSecurityEvent,
  insertDeviceHealth,
  insertMaintenanceLog,
  getSetting,
  getAllSettings,
  updateSetting
} = require('./db');

const baselineEngine = require('./engine/baselineEngine');
const consistencyMatrix = require('./engine/consistencyMatrix');
const trustEngine = require('./engine/trustEngine');
const anomalyDetector = require('./engine/anomalyDetector');
const securityGuard = require('./engine/securityGuard');
const simulator = require('./engine/simulator');
const predictiveEngine = require('./engine/predictiveEngine');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const PORT = process.env.PORT || 3001;

// In-memory state tracking (strictly isolated by active mode)
let latestTelemetry = null;
let latestTrust = null;
let latestConsistency = null;
let latestPredictive = null;
let latestAnomalies = [];
let lastPacketTime = 0;
let realHardwareOnline = false;
let hardwareConnectState = 'WAITING FOR DEVICE'; // WAITING FOR DEVICE | CONNECTING | CONNECTED | DEVICE OFFLINE
let demoRunning = false;
let hardwareMotorCommand = {
  action: 'NONE',
  direction: 'NONE',
  speed: 0,
  timestamp: null
};

function getActiveSource() {
  return getSetting('simulation_mode') === 'true' ? 'simulator' : 'hardware';
}

securityGuard.setActiveSource(getActiveSource());

function resetInMemoryEngines() {
  latestTelemetry = null;
  latestTrust = null;
  latestConsistency = null;
  latestPredictive = null;
  latestAnomalies = [];
  lastPacketTime = 0;
  realHardwareOnline = false;
  predictiveEngine.reset();
  trustEngine.reset();
  baselineEngine.reset();
  securityGuard.setActiveSource(getActiveSource());
}

function buildMotorAndOutputs(telemetry, trust, consistency, anomalies = [], simMode = false, isOnline = false) {
  if (simMode) {
    const simState = simulator.state;
    const stallDetected = Boolean(simState.motorStall || consistency?.electro_mechanical?.state === 'MOTOR_STALL_OR_JAM');
    const motorStatus = !isOnline
      ? 'STOPPED'
      : stallDetected
        ? 'STALLED'
        : simState.motorRunning
          ? (simState.motorDirection === 'REVERSE' ? 'REVERSE' : 'RUNNING')
          : 'STOPPED';

    const hasCritical = anomalies.some(a => a.severity === 'CRITICAL') ||
      (telemetry?.dht1_temp != null && telemetry.dht1_temp > 45) ||
      (telemetry?.dht2_temp != null && telemetry.dht2_temp > 45);
    const hasMissing = Boolean(
      isOnline && telemetry && (
        telemetry.dht1_temp === null ||
        telemetry.dht2_temp === null ||
        telemetry.bmp_temp === null ||
        telemetry.ina_voltage === null ||
        telemetry.mpu_ax === null
      )
    );
    const hasUntrusted = (trust?.overall?.untrustedCount ?? 0) > 0;
    const hasSuspect = (trust?.overall?.suspectCount ?? 0) > 0 ||
      trust?.overall?.overallState === 'WARNING' ||
      trust?.overall?.overallState === 'DEGRADED' ||
      consistency?.status === 'MARGINAL' ||
      Object.values(trust?.sensors || {}).some(s => s.state === 'REVALIDATING');

    let condition = 'NORMAL';
    let greenLed = 'ON';
    let yellowLed = 'OFF';
    let redLed = 'OFF';
    let buzzer = 'INACTIVE';

    if (!isOnline) {
      condition = 'OFFLINE';
      greenLed = 'OFF';
      yellowLed = 'OFF';
      redLed = 'ON';
      buzzer = 'ACTIVE';
    } else if (hasCritical || stallDetected) {
      condition = 'SEVERE';
      greenLed = 'OFF';
      yellowLed = 'OFF';
      redLed = 'ON';
      buzzer = 'ACTIVE';
    } else if (hasUntrusted || hasMissing) {
      condition = 'SENSOR FAULT';
      greenLed = 'OFF';
      yellowLed = 'OFF';
      redLed = 'ON';
      buzzer = 'ACTIVE';
    } else if (hasSuspect) {
      condition = 'SUSPICIOUS';
      greenLed = 'OFF';
      yellowLed = 'ON';
      redLed = 'OFF';
      buzzer = 'INACTIVE';
    }

    const motorHealth = stallDetected || anomalies.some(a => (a.sensor_name === 'INA219' || a.sensor_name === 'MPU6050') && a.severity === 'CRITICAL')
      ? 'CRITICAL'
      : anomalies.some(a => a.sensor_name === 'INA219' || a.sensor_name === 'MPU6050' || a.anomaly_type === 'MOTOR_STALL_SUSPECT')
        ? 'WARNING'
        : 'NORMAL';

    return {
      motor: {
        status: motorStatus,
        commandedState: simState.lastMotorCommand || 'NONE',
        confirmedState: motorStatus,
        rotationConfirmed: true,
        confirmationMessage: 'SIMULATED — Virtual electro-mechanical bench model',
        direction: isOnline ? (simState.motorRunning || simState.motorStall ? simState.motorDirection : 'NONE') : 'NONE',
        speed: isOnline && (simState.motorRunning || simState.motorStall) ? (simState.motorSpeed || 200) : 0,
        current: isOnline ? (telemetry?.ina_current ?? null) : null,
        voltage: isOnline ? (telemetry?.ina_voltage ?? null) : null,
        power: isOnline ? (telemetry?.ina_power ?? null) : null,
        vibrationRms: isOnline ? (telemetry?.mpu_vib_rms ?? null) : null,
        health: motorHealth,
        stallDetected,
        stallReason: stallDetected ? 'High current with low vibration — possible motor stall.' : null,
        lastCommand: simState.lastMotorCommand || 'NONE',
        lastCommandTime: simState.lastMotorCommandTime,
        lastUpdateTime: isOnline && telemetry?.timestamp ? telemetry.timestamp * 1000 : null,
        source: 'SIMULATOR',
        isSimulated: true
      },
      hardwareOutputs: {
        source: 'SIMULATED',
        reported: true,
        condition,
        greenLed,
        yellowLed,
        redLed,
        buzzer
      }
    };
  }

  // Live Hardware Mode: Never infer rotation or physical LED/buzzer state without hardware feedback
  const stallDetected = Boolean(isOnline && consistency?.electro_mechanical?.state === 'MOTOR_STALL_OR_JAM');
  const hasEncoderConfirmation = Boolean(isOnline && telemetry && telemetry.motor_confirmed_running === true);
  const cmdAction = hardwareMotorCommand.action || 'NONE';
  const isCommandedActive = ['START', 'RUN', 'FORWARD', 'REVERSE'].includes(cmdAction);

  let motorStatus = 'UNKNOWN';
  if (hasEncoderConfirmation) {
    motorStatus = telemetry.motor_direction === 'REVERSE' ? 'REVERSE' : 'RUNNING';
  } else if (stallDetected) {
    motorStatus = 'STALLED';
  } else if (cmdAction === 'STOP' || cmdAction === 'OFF') {
    motorStatus = 'STOPPED';
  }

  const motorHealth = stallDetected || anomalies.some(a => (a.sensor_name === 'INA219' || a.sensor_name === 'MPU6050') && a.severity === 'CRITICAL')
    ? 'CRITICAL'
    : anomalies.some(a => a.sensor_name === 'INA219' || a.sensor_name === 'MPU6050' || a.anomaly_type === 'MOTOR_STALL_SUSPECT')
      ? 'WARNING'
      : 'NORMAL';

  const hasOutputsReported = Boolean(
    isOnline &&
    telemetry &&
    (telemetry.led_green !== undefined ||
      telemetry.led_yellow !== undefined ||
      telemetry.led_red !== undefined ||
      telemetry.buzzer_active !== undefined)
  );

  return {
    motor: {
      status: motorStatus,
      commandedState: cmdAction,
      confirmedState: hasEncoderConfirmation ? motorStatus : 'UNCONFIRMED',
      rotationConfirmed: hasEncoderConfirmation,
      confirmationMessage: isCommandedActive && !hasEncoderConfirmation
        ? 'COMMAND SENT — PHYSICAL ROTATION UNCONFIRMED'
        : (!hasEncoderConfirmation ? 'No encoder/tachometer feedback — INA219 & MPU6050 provide supporting diagnostics only.' : null),
      direction: hardwareMotorCommand.direction || 'NONE',
      speed: isCommandedActive ? hardwareMotorCommand.speed : 0,
      current: isOnline ? (telemetry?.ina_current ?? null) : null,
      voltage: isOnline ? (telemetry?.ina_voltage ?? null) : null,
      power: isOnline ? (telemetry?.ina_power ?? null) : null,
      vibrationRms: isOnline ? (telemetry?.mpu_vib_rms ?? null) : null,
      health: motorHealth,
      stallDetected,
      stallReason: stallDetected ? 'High current with low vibration — possible motor stall.' : null,
      lastCommand: cmdAction,
      lastCommandTime: hardwareMotorCommand.timestamp,
      lastUpdateTime: isOnline && telemetry?.timestamp ? telemetry.timestamp * 1000 : null,
      source: 'HARDWARE',
      isSimulated: false
    },
    hardwareOutputs: {
      source: 'HARDWARE',
      reported: hasOutputsReported,
      condition: hasOutputsReported ? 'REPORTED' : 'NOT REPORTED',
      greenLed: hasOutputsReported && telemetry.led_green !== undefined ? (telemetry.led_green ? 'ON' : 'OFF') : 'NOT REPORTED',
      yellowLed: hasOutputsReported && telemetry.led_yellow !== undefined ? (telemetry.led_yellow ? 'ON' : 'OFF') : 'NOT REPORTED',
      redLed: hasOutputsReported && telemetry.led_red !== undefined ? (telemetry.led_red ? 'ON' : 'OFF') : 'NOT REPORTED',
      buzzer: hasOutputsReported && telemetry.buzzer_active !== undefined ? (telemetry.buzzer_active ? 'ACTIVE' : 'INACTIVE') : 'NOT REPORTED'
    }
  };
}

// Broadcast helper for WebSockets
function broadcast(type, payload) {
  const msg = JSON.stringify({ type, timestamp: Date.now(), data: payload });
  wss.clients.forEach(client => {
    if (client.readyState === 1) { // OPEN
      client.send(msg);
    }
  });
}

// Liveness watchdog: Check ESP32 heartbeat every 3 seconds
setInterval(() => {
  const simMode = getSetting('simulation_mode') === 'true';
  const now = Date.now();
  const secondsSincePacket = Math.floor((now - lastPacketTime) / 1000);

  if (!simMode) {
    const wasOnline = realHardwareOnline;
    realHardwareOnline = lastPacketTime > 0 && secondsSincePacket <= 10;
    if (wasOnline !== realHardwareOnline) {
      broadcast('DEVICE_STATUS_CHANGED', {
        online: realHardwareOnline,
        secondsSincePacket,
        source: 'hardware'
      });
    }
  }
}, 3000);

/**
 * Core Telemetry Processor
 */
function processIncomingTelemetry(packet, clientIp = '127.0.0.1') {
  const settings = getAllSettings();
  const secretKey = settings.device_secret || 'TrustShield_Secret_Key_2026';
  const expectedDevice = settings.expected_device_id || 'ESP32_TRUSTSHIELD_01';

  // Ignore simulated packets if not in Demo Mode, and ignore hardware packets if in Demo Mode
  const pktSource = packet.source || (packet.isSimulated ? 'simulator' : 'hardware');
  const activeSource = getActiveSource();
  if (pktSource !== activeSource) {
    return { verified: false, ignored: true, errors: [] };
  }

  // 1. Cybersecurity validation
  const secValidation = securityGuard.validateTelemetry(packet, secretKey, expectedDevice);

  for (const secEvt of secValidation.events) {
    insertSecurityEvent.run({
      timestamp: packet.timestamp || Math.floor(Date.now() / 1000),
      event_type: secEvt.event_type,
      severity: secEvt.severity,
      details: secEvt.details,
      client_ip: clientIp,
      seq_num: secEvt.seq_num,
      source: pktSource
    });
    broadcast('SECURITY_ALERT', secEvt);
  }

  const verified = secValidation.valid ? 1 : 0;

  // 2. Insert into SQLite telemetry table
  const nowSec = Math.floor(Date.now() / 1000);
  const pktTimestamp = packet.timestamp || nowSec;

  try {
    insertTelemetry.run({
      timestamp: pktTimestamp,
      seq: packet.seq || 0,
      device_id: packet.device_id || expectedDevice,
      source: packet.source || (packet.isSimulated ? 'simulator' : 'hardware'),
      dht1_temp: packet.dht1_temp !== undefined ? packet.dht1_temp : null,
      dht1_hum: packet.dht1_hum !== undefined ? packet.dht1_hum : null,
      dht2_temp: packet.dht2_temp !== undefined ? packet.dht2_temp : null,
      dht2_hum: packet.dht2_hum !== undefined ? packet.dht2_hum : null,
      bmp_temp: packet.bmp_temp !== undefined ? packet.bmp_temp : null,
      bmp_press: packet.bmp_press !== undefined ? packet.bmp_press : null,
      ina_voltage: packet.ina_voltage !== undefined ? packet.ina_voltage : null,
      ina_current: packet.ina_current !== undefined ? packet.ina_current : null,
      ina_power: packet.ina_power !== undefined ? packet.ina_power : null,
      mpu_ax: packet.mpu_ax !== undefined ? packet.mpu_ax : null,
      mpu_ay: packet.mpu_ay !== undefined ? packet.mpu_ay : null,
      mpu_az: packet.mpu_az !== undefined ? packet.mpu_az : null,
      mpu_gx: packet.mpu_gx !== undefined ? packet.mpu_gx : null,
      mpu_gy: packet.mpu_gy !== undefined ? packet.mpu_gy : null,
      mpu_gz: packet.mpu_gz !== undefined ? packet.mpu_gz : null,
      mpu_vib_rms: packet.mpu_vib_rms !== undefined ? packet.mpu_vib_rms : null,
      verified,
      raw_payload: JSON.stringify(packet)
    });
  } catch (err) {
    console.error('Failed to insert telemetry to SQLite:', err.message);
  }

  // If rejected by security checks, we do NOT train the baseline on untrusted data
  if (!verified) {
    return { verified: false, errors: secValidation.events };
  }

  // 3. Update Adaptive Baselines
  if (packet.dht1_temp !== null) baselineEngine.updateMetric('dht1_temp', packet.dht1_temp);
  if (packet.dht1_hum !== null) baselineEngine.updateMetric('dht1_hum', packet.dht1_hum);
  if (packet.dht2_temp !== null) baselineEngine.updateMetric('dht2_temp', packet.dht2_temp);
  if (packet.dht2_hum !== null) baselineEngine.updateMetric('dht2_hum', packet.dht2_hum);
  if (packet.bmp_temp !== null) baselineEngine.updateMetric('bmp_temp', packet.bmp_temp);
  if (packet.bmp_press !== null) baselineEngine.updateMetric('bmp_press', packet.bmp_press);
  if (packet.ina_voltage !== null) baselineEngine.updateMetric('ina_voltage', packet.ina_voltage);
  if (packet.ina_current !== null) baselineEngine.updateMetric('ina_current', packet.ina_current);
  if (packet.ina_power !== null) baselineEngine.updateMetric('ina_power', packet.ina_power);
  if (packet.mpu_vib_rms !== null) baselineEngine.updateMetric('mpu_vib_rms', packet.mpu_vib_rms);

  // 4. Cross-Sensor Consistency Checks
  const consistency = consistencyMatrix.evaluate(packet, settings);
  latestConsistency = consistency;

  // 5. SensorTrust Evaluation
  const trust = trustEngine.evaluate(packet, baselineEngine, consistency);
  latestTrust = trust;

  // Persist sensor trust states
  for (const [sensorKey, sensorData] of Object.entries(trust.sensors)) {
    insertTrustScore.run({
      timestamp: pktTimestamp,
      sensor_name: sensorKey,
      trust_score: sensorData.score,
      trust_state: sensorData.state,
      peer_deviation: null,
      reason: sensorData.reason,
      source: pktSource
    });
  }

  // 6. Anomaly Detection
  const anomalies = anomalyDetector.detect(packet, baselineEngine, settings);
  if (consistency.anomalies && consistency.anomalies.length > 0) {
    for (const ca of consistency.anomalies) {
      anomalies.push({
        sensor_name: 'Cross-Sensor',
        anomaly_type: ca.type,
        severity: ca.severity,
        evidence: ca.message,
        recommended_action: 'Investigate sensor mounting or calibration discrepancy.'
      });
    }
  }

  for (const anom of anomalies) {
    insertAnomaly.run({
      timestamp: pktTimestamp,
      sensor_name: anom.sensor_name,
      anomaly_type: anom.anomaly_type,
      severity: anom.severity,
      evidence: anom.evidence,
      recommended_action: anom.recommended_action,
      source: pktSource
    });
    broadcast('ANOMALY_DETECTED', anom);
  }

  // 6.5 Predictive Sensor Health Intelligence
  const predictive = predictiveEngine.evaluate(
    { ...packet, timestamp: pktTimestamp },
    baselineEngine,
    consistency,
    anomalies
  );
  latestPredictive = predictive;

  // 7. Device Health Record
  const healthStatus = trust.overall.untrustedCount > 1 ? 'DEGRADED' : 'ONLINE';
  insertDeviceHealth.run({
    timestamp: pktTimestamp,
    device_id: packet.device_id || expectedDevice,
    status: healthStatus,
    rssi: packet.wifi_rssi || -60,
    heap_free: packet.heap_free || 220000,
    i2c_errors: packet.i2c_errors || 0,
    loop_time_ms: packet.loop_time_ms || 12,
    dht1_online: packet.dht1_temp !== null ? 1 : 0,
    dht2_online: packet.dht2_temp !== null ? 1 : 0,
    bmp_online: packet.bmp_temp !== null ? 1 : 0,
    ina_online: packet.ina_voltage !== null ? 1 : 0,
    mpu_online: packet.mpu_ax !== null ? 1 : 0,
    oled_online: 1,
    source: pktSource
  });

  latestTelemetry = {
    ...packet,
    timestamp: pktTimestamp,
    receivedAt: Date.now(),
    verified: true
  };
  lastPacketTime = Date.now();
  if (pktSource === 'hardware') {
    realHardwareOnline = true;
    hardwareConnectState = 'CONNECTED';
  }

  const simMode = pktSource === 'simulator';
  latestAnomalies = anomalies;
  const motorAndOutputs = buildMotorAndOutputs(latestTelemetry, trust, consistency, anomalies, simMode, true);

  // Broadcast to WebSockets
  broadcast('TELEMETRY_UPDATE', {
    telemetry: latestTelemetry,
    trust,
    consistency,
    baselines: baselineEngine.getAllBaselines(),
    anomalies,
    predictive,
    motor: motorAndOutputs.motor,
    hardwareOutputs: motorAndOutputs.hardwareOutputs
  });

  return { verified: true, anomaliesCount: anomalies.length };
}

// Simulator hook (runs only when Demo Mode is active AND demoRunning is true)
function startSimulatorLoop() {
  demoRunning = true;
  simulator.start((simPacket) => {
    if (getSetting('simulation_mode') === 'true' && demoRunning) {
      processIncomingTelemetry(simPacket, '127.0.0.1 (Demo Simulator)');
    }
  }, 2000);
}

if (getSetting('simulation_mode') === 'true') {
  startSimulatorLoop();
}

/* ========================================================
   REST API Endpoints
   ======================================================== */

// Telemetry Ingestion API (called by ESP32 or test client)
app.post('/api/telemetry', (req, res) => {
  const packet = req.body;
  if (!packet || typeof packet !== 'object') {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }

  const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  const result = processIncomingTelemetry(packet, clientIp);

  if (!result.verified) {
    return res.status(401).json({
      status: 'REJECTED_SECURITY',
      errors: result.errors
    });
  }

  res.json({
    status: 'ACCEPTED',
    seq: packet.seq,
    anomalies: result.anomaliesCount
  });
});

// Live Status & Latest Telemetry
app.get('/api/telemetry/live', (req, res) => {
  const simMode = getSetting('simulation_mode') === 'true';
  const now = Date.now();
  const secondsSincePacket = lastPacketTime > 0 ? Math.floor((now - lastPacketTime) / 1000) : 9999;
  const isOnline = simMode
    ? (demoRunning && lastPacketTime > 0)
    : (lastPacketTime > 0 && secondsSincePacket <= 10);

  const connectionState = simMode
    ? (demoRunning ? 'DEMO ACTIVE' : 'DEMO STOPPED')
    : isOnline
      ? 'CONNECTED'
      : hardwareConnectState;

  const motorAndOutputs = buildMotorAndOutputs(
    isOnline ? latestTelemetry : null,
    latestTrust,
    latestConsistency,
    latestAnomalies,
    simMode,
    isOnline
  );

  res.json({
    online: isOnline,
    simulationMode: simMode,
    demoRunning,
    connectionState,
    secondsSinceLastPacket: secondsSincePacket,
    latestTelemetry: isOnline ? latestTelemetry : null,
    trust: latestTrust,
    consistency: latestConsistency,
    baselines: baselineEngine.getAllBaselines(),
    predictive: latestPredictive,
    motor: motorAndOutputs.motor,
    hardwareOutputs: motorAndOutputs.hardwareOutputs
  });
});

// Historical Telemetry Query (strictly isolated by active mode)
app.get('/api/telemetry/history', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit || '100', 10), 500);
  const src = getActiveSource();
  const rows = db.prepare(`
    SELECT * FROM telemetry
    WHERE source = ?
    ORDER BY timestamp DESC
    LIMIT ?
  `).all(src, limit);

  res.json(rows.reverse());
});

// Sensor Trust Scores & Transition History
app.get('/api/trust', (req, res) => {
  res.json({
    trust: latestTrust,
    consistency: latestConsistency,
    baselines: baselineEngine.getAllBaselines()
  });
});

app.get('/api/trust/history', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit || '60', 10), 200);
  const src = getActiveSource();
  const rows = db.prepare(`
    SELECT * FROM sensor_trust
    WHERE source = ?
    ORDER BY timestamp DESC, id DESC
    LIMIT ?
  `).all(src, limit);
  res.json(rows);
});

app.post('/api/trust/:sensor/ack', (req, res) => {
  const sensor = req.params.sensor;
  const src = getActiveSource();
  if (trustEngine.sensorStates && trustEngine.sensorStates[sensor]) {
    trustEngine.sensorStates[sensor].state = 'REVALIDATING';
    trustEngine.sensorStates[sensor].cleanStreak = 0;
    trustEngine.sensorStates[sensor].reason = 'Operator acknowledged alert; sensor placed into REVALIDATING verification cycle.';
    insertTrustScore.run({
      timestamp: Math.floor(Date.now() / 1000),
      sensor_name: sensor,
      trust_score: trustEngine.sensorStates[sensor].score,
      trust_state: 'REVALIDATING',
      peer_deviation: null,
      reason: trustEngine.sensorStates[sensor].reason,
      source: src
    });
    return res.json({ success: true, sensor, state: trustEngine.sensorStates[sensor] });
  }
  res.status(404).json({ error: 'Unknown sensor key' });
});

// Predictive Health Endpoint
app.get('/api/predictive', (req, res) => {
  res.json(latestPredictive || {
    overallHealthScore: null,
    overallCategory: 'INSUFFICIENT DATA',
    dataSufficiency: 'INSUFFICIENT DATA',
    sensors: predictiveEngine.sensors,
    warnings: [],
    predictionHistory: []
  });
});

// Anomalies (strictly isolated by active mode)
app.get('/api/anomalies', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit || '50', 10), 200);
  const src = getActiveSource();
  const rows = db.prepare(`
    SELECT * FROM anomalies
    WHERE source = ?
    ORDER BY timestamp DESC
    LIMIT ?
  `).all(src, limit);
  res.json(rows);
});

// Acknowledge anomaly
app.post('/api/anomalies/:id/ack', (req, res) => {
  const id = parseInt(req.params.id, 10);
  db.prepare('UPDATE anomalies SET acknowledged = 1 WHERE id = ?').run(id);
  res.json({ success: true, id });
});

// Security Events (strictly isolated by active mode)
app.get('/api/security/events', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit || '50', 10), 200);
  const src = getActiveSource();
  const rows = db.prepare(`
    SELECT * FROM security_events
    WHERE source = ?
    ORDER BY timestamp DESC
    LIMIT ?
  `).all(src, limit);
  res.json(rows);
});

// Device Health & Historical Diagnostics (strictly isolated by active mode)
app.get('/api/health', (req, res) => {
  const simMode = getSetting('simulation_mode') === 'true';
  const src = getActiveSource();
  const now = Date.now();
  const secondsSincePacket = lastPacketTime > 0 ? Math.floor((now - lastPacketTime) / 1000) : 9999;
  const isOnline = simMode
    ? (demoRunning && lastPacketTime > 0)
    : (lastPacketTime > 0 && secondsSincePacket <= 10);

  const latestHealth = db.prepare(`
    SELECT * FROM device_health
    WHERE source = ?
    ORDER BY timestamp DESC, id DESC
    LIMIT 1
  `).get(src);

  const healthHistory = db.prepare(`
    SELECT * FROM device_health
    WHERE source = ?
    ORDER BY timestamp DESC, id DESC
    LIMIT 30
  `).all(src).reverse();

  res.json({
    online: isOnline,
    source: src,
    connectionState: simMode ? (demoRunning ? 'DEMO ACTIVE' : 'DEMO STOPPED') : (isOnline ? 'CONNECTED' : hardwareConnectState),
    secondsSinceLastPacket: secondsSincePacket,
    latestHealth: isOnline ? (latestHealth || null) : null,
    healthHistory
  });
});

// Settings Read/Write
app.get('/api/settings', (req, res) => {
  res.json(getAllSettings());
});

app.post('/api/settings', (req, res) => {
  const updates = req.body;
  if (!updates || typeof updates !== 'object') {
    return res.status(400).json({ error: 'Invalid settings body' });
  }

  const prevSimMode = getSetting('simulation_mode');

  for (const [k, v] of Object.entries(updates)) {
    updateSetting(k, v);
  }

  // Handle strict mode switching isolation
  if (updates.simulation_mode !== undefined && String(updates.simulation_mode) !== prevSimMode) {
    resetInMemoryEngines();
    if (String(updates.simulation_mode) === 'true') {
      simulator.resetInjections();
      startSimulatorLoop();
    } else {
      demoRunning = false;
      simulator.stop();
      hardwareConnectState = 'CONNECTING';
    }
  }

  // Audit log the setting update
  insertSecurityEvent.run({
    timestamp: Math.floor(Date.now() / 1000),
    event_type: 'AUDIT',
    severity: 'INFO',
    details: `System settings updated: ${Object.keys(updates).join(', ')}`,
    client_ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress,
    seq_num: 0,
    source: getActiveSource()
  });

  res.json({ success: true, settings: getAllSettings() });
});

// Live Hardware Connection Control
app.post('/api/device/connection', (req, res) => {
  const { action } = req.body || {};
  if (action === 'CONNECT') {
    hardwareConnectState = realHardwareOnline ? 'CONNECTED' : 'CONNECTING';
  } else if (action === 'DISCONNECT') {
    realHardwareOnline = false;
    lastPacketTime = 0;
    latestTelemetry = null;
    hardwareConnectState = 'DEVICE OFFLINE';
  }
  res.json({ connectionState: hardwareConnectState, online: realHardwareOnline });
});

// Demo Mode Simulation Controls (Start / Stop / Reset)
app.post('/api/demo/control', (req, res) => {
  const { action } = req.body || {};
  if (action === 'START') {
    updateSetting('simulation_mode', 'true');
    startSimulatorLoop();
  } else if (action === 'STOP') {
    demoRunning = false;
    simulator.stop();
  } else if (action === 'RESET') {
    simulator.resetInjections();
    resetInMemoryEngines();
    for (const tbl of ['telemetry', 'sensor_trust', 'anomalies', 'security_events', 'device_health']) {
      db.prepare(`DELETE FROM ${tbl} WHERE source = 'simulator'`).run();
    }
    if (getSetting('simulation_mode') === 'true') {
      startSimulatorLoop();
    }
  }
  res.json({ demoRunning, action });
});

// Maintenance Logs (Acknowledge, Inspect, Notes, Replacement)
app.get('/api/maintenance', (req, res) => {
  const rows = db.prepare(`
    SELECT * FROM maintenance_logs
    ORDER BY timestamp DESC, id DESC
    LIMIT 100
  `).all();
  res.json(rows);
});

app.post('/api/maintenance', (req, res) => {
  const { sensor_name, action_type, notes, related_warning } = req.body || {};
  if (!sensor_name || !action_type || !notes) {
    return res.status(400).json({ error: 'sensor_name, action_type, and notes are required' });
  }
  const info = insertMaintenanceLog.run({
    timestamp: Math.floor(Date.now() / 1000),
    sensor_name,
    action_type,
    status: action_type === 'INSPECTION_COMPLETED' || action_type === 'SENSOR_REPLACED' ? 'RESOLVED' : 'OPEN',
    notes,
    related_warning: related_warning || null
  });
  res.json({ success: true, id: info.lastInsertRowid });
});

app.post('/api/maintenance/:id/resolve', (req, res) => {
  const id = parseInt(req.params.id, 10);
  db.prepare(`UPDATE maintenance_logs SET status = 'RESOLVED' WHERE id = ?`).run(id);
  res.json({ success: true, id });
});

// Motor Safety Interlock & Actuator Control
app.post('/api/device/motor', (req, res) => {
  const { action, speed, safetyConfirmationCode } = req.body;
  const armed = getSetting('motor_safety_armed') === 'true';

  // Strict Hardware Safety Requirement:
  // "Motor control must remain disabled until the wiring, power supply,
  // driver limits, and safety checks are verified. Never start the motor automatically."
  if (!armed) {
    insertSecurityEvent.run({
      timestamp: Math.floor(Date.now() / 1000),
      event_type: 'SAFETY_INTERLOCK_PREVENTED_OPERATION',
      severity: 'HIGH',
      details: 'Motor activation attempt blocked. Hardware Safety Interlock is NOT ARMED.',
      client_ip: req.socket.remoteAddress,
      seq_num: 0,
      source: getActiveSource()
    });
    return res.status(403).json({
      error: 'Hardware Safety Interlock Active',
      message: 'Motor control is locked. You must verify motor 12V wiring, L293D driver thermal limits, and toggle Armed Verification in Settings.'
    });
  }

  if (safetyConfirmationCode !== 'SAFETY_OVERRIDE_ARMED') {
    return res.status(400).json({
      error: 'Invalid Safety Confirmation Code',
      message: 'Operator confirmation code "SAFETY_OVERRIDE_ARMED" is mandatory to energize GA12-N20 actuator.'
    });
  }

  // Audit log legitimate motor activation
  const isSim = getSetting('simulation_mode') === 'true';
  const normAction = String(action || '').toUpperCase();
  const cmdSpeed = normAction === 'STOP' || normAction === 'OFF' ? 0 : (Number(speed) || 200);
  const cmdDirection = normAction === 'REVERSE' ? 'REVERSE' : (normAction === 'STOP' || normAction === 'OFF' ? 'NONE' : 'FORWARD');

  insertSecurityEvent.run({
    timestamp: Math.floor(Date.now() / 1000),
    event_type: 'AUDIT',
    severity: 'INFO',
    details: `[${isSim ? 'SIMULATOR' : 'HARDWARE'}] Motor command dispatched: action=${normAction}, direction=${cmdDirection}, speed=${cmdSpeed}`,
    client_ip: req.socket.remoteAddress,
    seq_num: 0,
    source: getActiveSource()
  });

  if (isSim) {
    // Demo Mode: modify simulator state ONLY, NEVER dispatch to physical ESP32 hardware
    simulator.setMotorCommand(normAction, cmdSpeed);
    return res.json({
      status: 'COMMAND_DISPATCHED',
      target: 'SIMULATOR',
      action: normAction,
      direction: cmdDirection,
      speed: cmdSpeed
    });
  }

  // Live Hardware Mode: record commanded state & broadcast to physical ESP32 client
  hardwareMotorCommand = {
    action: normAction,
    direction: cmdDirection,
    speed: cmdSpeed,
    timestamp: Date.now()
  };

  broadcast('DEVICE_COMMAND', {
    target: 'MOTOR',
    action: normAction,
    direction: cmdDirection,
    speed: cmdSpeed,
    timestamp: Date.now()
  });

  res.json({
    status: 'COMMAND_DISPATCHED',
    target: 'HARDWARE',
    action: normAction,
    direction: cmdDirection,
    speed: cmdSpeed
  });
});

// Test Bench Fault Injections (Demo Mode only)
app.post('/api/simulator/inject', (req, res) => {
  if (getSetting('simulation_mode') !== 'true') {
    return res.status(400).json({ error: 'Fault injection is only permitted in Demo Mode.' });
  }
  const { type, param } = req.body;

  if (type === 'TEMP_DRIFT' || type === 'DRIFT_DHT2_DEMO') {
    simulator.injectDhtDrift(parseFloat(param || 3.6), 'dht2');
  } else if (type === 'SUSPICIOUS_READING') {
    simulator.injectSuspiciousReading();
  } else if (type === 'SEVERE_ANOMALY') {
    simulator.injectSevereAnomaly();
  } else if (type === 'FROZEN_SENSOR') {
    simulator.injectFrozenSensor(param || 'dht2');
  } else if (type === 'SENSOR_RECOVERY') {
    simulator.triggerRecovery();
  } else if (type === 'MOTOR_STALL') {
    simulator.injectMotorStall(param !== false);
  } else if (type === 'SENSOR_OFFLINE') {
    simulator.injectSensorOffline(param || 'dht2', true);
  } else if (type === 'REPLAY_ATTACK') {
    const replayPkt = simulator.generateSample({ seqOverride: Math.max(1, securityGuard.lastKnownSeq - 5) });
    processIncomingTelemetry(replayPkt, 'DemoBench-ReplayInjector');
  } else if (type === 'TAMPER_HMAC') {
    const tamperPkt = simulator.generateSample({ tamperSignature: true });
    processIncomingTelemetry(tamperPkt, 'DemoBench-HmacTamperInjector');
  } else if (type === 'RESET') {
    simulator.resetInjections();
  }

  res.json({ status: 'INJECTED', type, param });
});

// CSV Export for History & Reports
app.get('/api/reports/export.csv', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit || '1000', 10), 5000);
  const rows = db.prepare(`
    SELECT
      id,
      datetime(timestamp, 'unixepoch', 'localtime') as formatted_time,
      seq,
      device_id,
      source,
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
      mpu_vib_rms,
      verified
    FROM telemetry
    ORDER BY timestamp DESC
    LIMIT ?
  `).all(limit);

  if (rows.length === 0) {
    return res.status(404).send('No telemetry records found to export.');
  }

  const headers = Object.keys(rows[0]).join(',');
  const csvLines = rows.map(r => Object.values(r).map(v => v === null ? '' : `"${v}"`).join(','));
  const csv = [headers, ...csvLines].join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="trustshield_telemetry_export.csv"');
  res.send(csv);
});

// Start Express Server
server.listen(PORT, () => {
  console.log(`[TrustShield IoT] Backend API & WebSocket running on http://localhost:${PORT}`);
  console.log(`[TrustShield IoT] SQLite database: ${path.resolve(__dirname, 'trustshield.db')}`);
});

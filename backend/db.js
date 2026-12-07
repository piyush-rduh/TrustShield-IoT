const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.resolve(__dirname, 'trustshield.db');
const db = new Database(dbPath);

// Enable WAL mode for concurrency and durability
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS telemetry (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp INTEGER NOT NULL,
    seq INTEGER NOT NULL,
    device_id TEXT NOT NULL,
    source TEXT NOT NULL, -- 'hardware' or 'simulator'
    dht1_temp REAL,
    dht1_hum REAL,
    dht2_temp REAL,
    dht2_hum REAL,
    bmp_temp REAL,
    bmp_press REAL,
    ina_voltage REAL,
    ina_current REAL,
    ina_power REAL,
    mpu_ax REAL,
    mpu_ay REAL,
    mpu_az REAL,
    mpu_gx REAL,
    mpu_gy REAL,
    mpu_gz REAL,
    mpu_vib_rms REAL,
    verified INTEGER DEFAULT 1,
    raw_payload TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_telemetry_timestamp ON telemetry(timestamp);
  CREATE INDEX IF NOT EXISTS idx_telemetry_seq ON telemetry(seq);

  CREATE TABLE IF NOT EXISTS sensor_trust (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp INTEGER NOT NULL,
    sensor_name TEXT NOT NULL,
    trust_score REAL NOT NULL, -- 0 to 100
    trust_state TEXT NOT NULL, -- NORMAL, SUSPECT, UNTRUSTED, REVALIDATING
    peer_deviation REAL,
    reason TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_sensor_trust_timestamp ON sensor_trust(timestamp);

  CREATE TABLE IF NOT EXISTS anomalies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp INTEGER NOT NULL,
    sensor_name TEXT NOT NULL,
    anomaly_type TEXT NOT NULL,
    severity TEXT NOT NULL, -- CRITICAL, HIGH, MEDIUM, LOW
    evidence TEXT NOT NULL,
    recommended_action TEXT NOT NULL,
    acknowledged INTEGER DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS idx_anomalies_timestamp ON anomalies(timestamp);

  CREATE TABLE IF NOT EXISTS security_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp INTEGER NOT NULL,
    event_type TEXT NOT NULL, -- REPLAY_ATTACK, HMAC_FAILURE, TIMESTAMP_SKEW, UNAUTHENTICATED, AUDIT
    severity TEXT NOT NULL, -- CRITICAL, HIGH, MEDIUM, INFO
    details TEXT NOT NULL,
    client_ip TEXT,
    seq_num INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_security_events_timestamp ON security_events(timestamp);

  CREATE TABLE IF NOT EXISTS device_health (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp INTEGER NOT NULL,
    device_id TEXT NOT NULL,
    status TEXT NOT NULL, -- ONLINE, DEGRADED, OFFLINE
    rssi INTEGER,
    heap_free INTEGER,
    i2c_errors INTEGER DEFAULT 0,
    loop_time_ms INTEGER,
    dht1_online INTEGER DEFAULT 1,
    dht2_online INTEGER DEFAULT 1,
    bmp_online INTEGER DEFAULT 1,
    ina_online INTEGER DEFAULT 1,
    mpu_online INTEGER DEFAULT 1,
    oled_online INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS maintenance_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp INTEGER NOT NULL,
    sensor_name TEXT NOT NULL,
    action_type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'OPEN',
    notes TEXT NOT NULL,
    related_warning TEXT
  );
`);

// Safe migration: ensure 'source' column exists on event/health tables for strict Live vs Demo isolation
for (const table of ['sensor_trust', 'anomalies', 'security_events', 'device_health']) {
  try {
    db.exec(`ALTER TABLE ${table} ADD COLUMN source TEXT DEFAULT 'hardware'`);
  } catch (_) {
    // Column already exists
  }
}

// Seed default settings if empty
const defaultSettings = {
  device_secret: 'TrustShield_Secret_Key_2026',
  expected_device_id: 'ESP32_TRUSTSHIELD_01',
  temp_high_threshold: '45.0',
  temp_diff_threshold: '2.5',
  hum_diff_threshold: '8.0',
  current_max_threshold: '0.60', // Amps
  vibration_warn_threshold: '0.45', // g RMS
  vibration_crit_threshold: '0.85', // g RMS
  baseline_learning_rate: '0.05',
  baseline_window_size: '50',
  motor_safety_armed: 'false',
  simulation_mode: 'false' // Real hardware by default
};

const insertSetting = db.prepare(`
  INSERT OR IGNORE INTO settings (key, value) VALUES (@key, @value)
`);

for (const [key, value] of Object.entries(defaultSettings)) {
  insertSetting.run({ key, value });
}

module.exports = {
  db,
  insertTelemetry: db.prepare(`
    INSERT INTO telemetry (
      timestamp, seq, device_id, source,
      dht1_temp, dht1_hum, dht2_temp, dht2_hum,
      bmp_temp, bmp_press,
      ina_voltage, ina_current, ina_power,
      mpu_ax, mpu_ay, mpu_az, mpu_gx, mpu_gy, mpu_gz, mpu_vib_rms,
      verified, raw_payload
    ) VALUES (
      @timestamp, @seq, @device_id, @source,
      @dht1_temp, @dht1_hum, @dht2_temp, @dht2_hum,
      @bmp_temp, @bmp_press,
      @ina_voltage, @ina_current, @ina_power,
      @mpu_ax, @mpu_ay, @mpu_az, @mpu_gx, @mpu_gy, @mpu_gz, @mpu_vib_rms,
      @verified, @raw_payload
    )
  `),

  insertTrustScore: db.prepare(`
    INSERT INTO sensor_trust (timestamp, sensor_name, trust_score, trust_state, peer_deviation, reason, source)
    VALUES (@timestamp, @sensor_name, @trust_score, @trust_state, @peer_deviation, @reason, @source)
  `),

  insertAnomaly: db.prepare(`
    INSERT INTO anomalies (timestamp, sensor_name, anomaly_type, severity, evidence, recommended_action, source)
    VALUES (@timestamp, @sensor_name, @anomaly_type, @severity, @evidence, @recommended_action, @source)
  `),

  insertSecurityEvent: db.prepare(`
    INSERT INTO security_events (timestamp, event_type, severity, details, client_ip, seq_num, source)
    VALUES (@timestamp, @event_type, @severity, @details, @client_ip, @seq_num, @source)
  `),

  insertDeviceHealth: db.prepare(`
    INSERT INTO device_health (
      timestamp, device_id, status, rssi, heap_free, i2c_errors, loop_time_ms,
      dht1_online, dht2_online, bmp_online, ina_online, mpu_online, oled_online, source
    ) VALUES (
      @timestamp, @device_id, @status, @rssi, @heap_free, @i2c_errors, @loop_time_ms,
      @dht1_online, @dht2_online, @bmp_online, @ina_online, @mpu_online, @oled_online, @source
    )
  `),

  insertMaintenanceLog: db.prepare(`
    INSERT INTO maintenance_logs (timestamp, sensor_name, action_type, status, notes, related_warning)
    VALUES (@timestamp, @sensor_name, @action_type, @status, @notes, @related_warning)
  `),

  getSetting: (key) => {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
    return row ? row.value : null;
  },

  getAllSettings: () => {
    const rows = db.prepare('SELECT key, value FROM settings').all();
    const map = {};
    rows.forEach(r => { map[r.key] = r.value; });
    return map;
  },

  updateSetting: (key, value) => {
    return db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, String(value));
  }
};

export interface TelemetryData {
  id?: number;
  timestamp: number;
  seq: number;
  device_id: string;
  source: 'hardware' | 'simulator';
  dht1_temp: number | null;
  dht1_hum: number | null;
  dht2_temp: number | null;
  dht2_hum: number | null;
  bmp_temp: number | null;
  bmp_press: number | null;
  ina_voltage: number | null;
  ina_current: number | null;
  ina_power: number | null;
  mpu_ax: number | null;
  mpu_ay: number | null;
  mpu_az: number | null;
  mpu_gx: number | null;
  mpu_gy: number | null;
  mpu_gz: number | null;
  mpu_vib_rms: number | null;
  wifi_rssi?: number;
  heap_free?: number;
  loop_time_ms?: number;
  verified?: number;
  signature?: string;
  receivedAt?: number;
}

export type TrustState = 'NORMAL' | 'SUSPECT' | 'UNTRUSTED' | 'REVALIDATING';

export interface SensorTrustInfo {
  score: number;
  state: TrustState;
  reason: string;
  cleanStreak?: number;
}

export interface TrustReport {
  sensors: {
    dht1: SensorTrustInfo;
    dht2: SensorTrustInfo;
    bmp280: SensorTrustInfo;
    ina219: SensorTrustInfo;
    mpu6050: SensorTrustInfo;
  };
  overall: {
    compositeScore: number;
    overallState: 'NORMAL' | 'WARNING' | 'DEGRADED' | 'UNTRUSTED';
    untrustedCount: number;
    suspectCount: number;
  };
}

export interface ConsistencyEvaluation {
  temp_dht1_vs_dht2: {
    dht1: number;
    dht2: number;
    delta: number;
    threshold: number;
    consistent: boolean;
  } | null;
  temp_dht_vs_bmp: {
    dhtAvg: number;
    bmp: number;
    delta: number;
    threshold: number;
    consistent: boolean;
  } | null;
  hum_dht1_vs_dht2: {
    dht1: number;
    dht2: number;
    delta: number;
    threshold: number;
    consistent: boolean;
  } | null;
  electro_mechanical: {
    current: number;
    vibration: number;
    state: string;
    explanation: string;
  } | null;
  status: 'CONSISTENT' | 'MARGINAL' | 'INCONSISTENT';
  anomalies: Array<{
    type: string;
    severity: string;
    message: string;
  }>;
}

export interface AnomalyItem {
  id: number;
  timestamp: number;
  sensor_name: string;
  anomaly_type: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  evidence: string;
  recommended_action: string;
  acknowledged: number;
}

export interface SecurityEvent {
  id: number;
  timestamp: number;
  event_type: 'REPLAY_ATTACK_DETECTED' | 'HMAC_SIGNATURE_MISMATCH' | 'TIMESTAMP_SKEW_EXCEEDED' | 'UNAUTHORIZED_DEVICE' | 'SAFETY_INTERLOCK_PREVENTED_OPERATION' | 'AUDIT';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'INFO';
  details: string;
  client_ip: string;
  seq_num: number;
}

export interface DeviceHealth {
  id?: number;
  timestamp?: number;
  device_id: string;
  status: 'ONLINE' | 'DEGRADED' | 'OFFLINE';
  rssi: number;
  heap_free: number;
  i2c_errors: number;
  loop_time_ms: number;
  dht1_online: number;
  dht2_online: number;
  bmp_online: number;
  ina_online: number;
  mpu_online: number;
  oled_online: number;
}

export interface TrustHistoryItem {
  id: number;
  timestamp: number;
  sensor_name: string;
  trust_score: number;
  trust_state: TrustState;
  peer_deviation: number | null;
  reason: string;
}

export interface PredictiveSensorReport {
  sensorKey: string;
  label: string;
  healthScore: number | null;
  riskCategory: 'Healthy' | 'Good' | 'Needs Attention' | 'High Risk' | 'Critical' | 'INSUFFICIENT DATA';
  dataSufficiency: 'SUFFICIENT' | 'MODERATE' | 'INSUFFICIENT DATA';
  sampleCount: number;
  minRequired: number;
  trend: 'IMPROVING' | 'STABLE' | 'DETERIORATING' | 'UNKNOWN';
  indicators: {
    baselineStability: number | null;
    crossSensorConsistency: number | null;
    missingDataRate: number;
    readingStability: number | null;
    anomalyCount: number;
  };
  healthHistory: Array<{ timestamp: number; score: number }>;
}

export interface PredictiveWarning {
  id: string;
  timestamp: number;
  sensorKey: string;
  affectedSensor: string;
  observedBehaviour: string;
  supportingEvidence: string;
  possibleCauses: string[];
  riskAssessment: {
    healthScore: number;
    riskCategory: string;
    evidenceStrength: string;
    dataSufficiency: string;
  };
  recommendedActions: string[];
}

export interface PredictiveReport {
  overallHealthScore: number | null;
  overallCategory: string;
  dataSufficiency: string;
  sensors: Record<string, PredictiveSensorReport>;
  warnings: PredictiveWarning[];
  predictionHistory: PredictiveWarning[];
}

export interface MaintenanceLog {
  id: number;
  timestamp: number;
  sensor_name: string;
  action_type: string;
  status: 'OPEN' | 'RESOLVED';
  notes: string;
  related_warning: string | null;
}

export interface BaselineMetric {
  mean: number;
  stdDev: number;
  ewma: number;
  min: number;
  max: number;
  sampleCount: number;
}

export interface SystemSettings {
  device_secret: string;
  expected_device_id: string;
  temp_high_threshold: string;
  temp_diff_threshold: string;
  hum_diff_threshold: string;
  current_max_threshold: string;
  vibration_warn_threshold: string;
  vibration_crit_threshold: string;
  baseline_learning_rate: string;
  baseline_window_size: string;
  motor_safety_armed: string;
  simulation_mode: string;
}

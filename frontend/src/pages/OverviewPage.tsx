import React, { useState } from 'react';
import {
  AlertTriangle,
  HeartPulse,
  ShieldCheck,
  Cpu,
  ArrowRight,
  Play,
  Square,
  RotateCcw,
  Wifi,
  FlaskConical
} from 'lucide-react';
import {
  TelemetryData,
  TrustReport,
  AnomalyItem,
  PredictiveReport,
  MotorMonitoringData,
  HardwareOutputsData
} from '../types';
import { TrustStateBadge } from '../components/TrustStateBadge';
import { InteractiveLineChart } from '../components/InteractiveLineChart';
import { MotorMonitoringCard } from '../components/MotorMonitoringCard';
import { HardwareOutputsCard } from '../components/HardwareOutputsCard';
import { PageId } from '../components/Sidebar';

interface Props {
  online: boolean;
  simulationMode: boolean;
  demoRunning: boolean;
  connectionState: string;
  telemetry: TelemetryData | null;
  history: TelemetryData[];
  trust: TrustReport | null;
  anomalies: AnomalyItem[];
  predictive: PredictiveReport | null;
  motor: MotorMonitoringData | null;
  hardwareOutputs: HardwareOutputsData | null;
  buzzerMuted: boolean;
  onToggleBuzzerMute: () => void;
  secondsSinceLastPacket: number;
  onNavigate: (page: PageId) => void;
  onDemoControl: (action: 'START' | 'STOP' | 'RESET') => void;
  onDeviceConnection: (action: 'CONNECT' | 'DISCONNECT') => void;
}

export const OverviewPage: React.FC<Props> = ({
  online,
  simulationMode,
  demoRunning,
  connectionState,
  telemetry,
  history,
  trust,
  anomalies,
  predictive,
  motor,
  hardwareOutputs,
  buzzerMuted,
  onToggleBuzzerMute,
  secondsSinceLastPacket,
  onNavigate,
  onDemoControl,
  onDeviceConnection
}) => {
  const [demoScenarioMsg, setDemoScenarioMsg] = useState<string | null>(null);

  const triggerDemoScenario = async (type: string, label: string, param?: unknown) => {
    setDemoScenarioMsg(null);
    try {
      const res = await fetch('http://localhost:3001/api/simulator/inject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, param })
      });
      if (res.ok) {
        setDemoScenarioMsg(`Scenario triggered: ${label}`);
      }
    } catch (err: any) {
      setDemoScenarioMsg(`Failed to trigger scenario: ${err.message}`);
    }
  };
  const sensorAvailability = [
    telemetry?.dht1_temp != null,
    telemetry?.dht2_temp != null,
    telemetry?.bmp_press != null,
    telemetry?.ina_voltage != null,
    telemetry?.mpu_ax != null
  ].filter(Boolean).length;

  const activeAnomalies = anomalies.filter(a => !a.acknowledged);
  const predictiveWarnings = predictive?.warnings ?? [];

  const lastCommText = telemetry?.timestamp
    ? new Date(telemetry.timestamp * 1000).toLocaleTimeString()
    : 'No telemetry received';

  return (
    <div className="space-y-5">
      {/* Operating Mode & Device Connection Bar */}
      {simulationMode ? (
        <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-3.5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs text-blue-900">
              <span className="font-semibold">DEMO MODE ACTIVE — SIMULATED DATA:</span>{' '}
              All sensor, motor, LED, and buzzer states below come exclusively from the virtual bench simulator. Physical ESP32 hardware is isolated and never energized by simulated faults.
            </div>
            <div className="flex items-center space-x-2 shrink-0 text-xs">
              <button
                onClick={() => onDemoControl(demoRunning ? 'STOP' : 'START')}
                className="px-2.5 py-1.5 rounded-md bg-white border border-blue-300 text-blue-800 hover:bg-blue-100 font-medium flex items-center space-x-1"
              >
                {demoRunning ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{demoRunning ? 'Stop Simulation' : 'Start Simulation'}</span>
              </button>
              <button
                onClick={() => onDemoControl('RESET')}
                className="px-2.5 py-1.5 rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium flex items-center space-x-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-blue-200/80 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="font-mono font-semibold text-blue-900 inline-flex items-center mr-1">
              <FlaskConical className="w-3.5 h-3.5 mr-1" />
              DEMO SCENARIOS:
            </span>
            <button
              onClick={() => triggerDemoScenario('DRIFT_DHT2_DEMO', 'Sensor Drift (SUSPECT)')}
              className="px-2 py-1 rounded bg-white border border-amber-300 text-amber-800 hover:bg-amber-50 font-medium"
            >
              Trigger Drift
            </button>
            <button
              onClick={() => triggerDemoScenario('SENSOR_OFFLINE', 'Disconnect DHT22 #2 (UNTRUSTED)', 'dht2')}
              className="px-2 py-1 rounded bg-white border border-rose-300 text-rose-800 hover:bg-rose-50 font-medium"
            >
              Simulate Disconnect
            </button>
            <button
              onClick={() => triggerDemoScenario('SEVERE_ANOMALY', 'Severe Anomaly (Overheat + Stall)')}
              className="px-2 py-1 rounded bg-white border border-rose-400 text-rose-900 hover:bg-rose-100 font-semibold"
            >
              Severe Anomaly
            </button>
            <button
              onClick={() => triggerDemoScenario('MOTOR_STALL', 'Motor Stall', true)}
              className="px-2 py-1 rounded bg-white border border-rose-300 text-rose-800 hover:bg-rose-50 font-medium"
            >
              Simulate Motor Stall
            </button>
            <button
              onClick={() => triggerDemoScenario('SENSOR_RECOVERY', 'Recovery (REVALIDATING -> NORMAL)')}
              className="px-2 py-1 rounded bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-50 font-medium"
            >
              Simulate Recovery
            </button>
            <button
              onClick={() => triggerDemoScenario('RESET', 'Normal Baseline')}
              className="px-2 py-1 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 font-medium"
            >
              Normal Condition
            </button>
            {demoScenarioMsg && (
              <span className="ml-auto font-mono text-blue-800 font-medium">{demoScenarioMsg}</span>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center space-x-3 text-xs">
            <div className={`p-2 rounded-md ${online ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
              <Wifi className="w-4 h-4" />
            </div>
            <div>
              <div className="font-semibold text-slate-900">
                ESP32 TrustShield — {online ? 'CONNECTED' : connectionState}
              </div>
              <div className="text-slate-500">
                Last telemetry: {lastCommText}
                {!online && secondsSinceLastPacket < 9999 ? ` (${secondsSinceLastPacket}s ago)` : ''}
              </div>
            </div>
          </div>
          <div className="flex items-center space-x-2 text-xs">
            <button
              onClick={() => onDeviceConnection('CONNECT')}
              className="px-3 py-1.5 rounded-md bg-slate-900 text-white hover:bg-slate-800 font-medium"
            >
              Connect
            </button>
            <button
              onClick={() => onDeviceConnection('DISCONNECT')}
              className="px-3 py-1.5 rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium"
            >
              Disconnect
            </button>
          </div>
        </div>
      )}

      {/* 4 Essential Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>ESP32 & Sensors</span>
            <Cpu className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-lg font-semibold text-slate-900">
            {online ? `${sensorAvailability} / 5 Available` : 'DEVICE OFFLINE'}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {simulationMode ? 'Simulated Bench' : 'Physical Hardware'}
          </div>
        </div>

        <div
          onClick={() => onNavigate('sensor-truth')}
          className="bg-white border border-slate-200 rounded-lg p-4 cursor-pointer hover:border-slate-300 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>SensorTrust State</span>
            <ShieldCheck className="w-4 h-4 text-slate-400" />
          </div>
          <div className="flex items-center space-x-2">
            {online && trust ? (
              <>
                <TrustStateBadge state={trust.overall.overallState} size="sm" />
                <span className="text-base font-semibold text-slate-900 font-mono">
                  {trust.overall.compositeScore}%
                </span>
              </>
            ) : (
              <span className="text-lg font-semibold text-slate-400">NO DATA</span>
            )}
          </div>
          <div className="text-xs text-slate-500 mt-1 flex items-center">
            <span>View trust details</span>
            <ArrowRight className="w-3 h-3 ml-1" />
          </div>
        </div>

        <div
          onClick={() => onNavigate('predictive')}
          className="bg-white border border-slate-200 rounded-lg p-4 cursor-pointer hover:border-slate-300 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Predictive Health</span>
            <HeartPulse className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-lg font-semibold text-slate-900">
            {online && predictive?.overallHealthScore != null
              ? `${predictive.overallHealthScore}/100 (${predictive.overallCategory})`
              : 'INSUFFICIENT DATA'}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {predictiveWarnings.length} active warning(s)
          </div>
        </div>

        <div
          onClick={() => onNavigate('anomalies')}
          className="bg-white border border-slate-200 rounded-lg p-4 cursor-pointer hover:border-slate-300 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Active Alerts</span>
            <AlertTriangle className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-lg font-semibold text-slate-900">
            {activeAnomalies.length} Unacknowledged
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {anomalies.length} total recorded
          </div>
        </div>
      </div>

      {/* Essential Readings Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-xs text-slate-500">Temperature</div>
          <div className="text-xl font-semibold text-slate-900 font-mono mt-1">
            {online && telemetry?.dht1_temp != null ? `${telemetry.dht1_temp} °C` : (online ? 'SENSOR FAULT' : '—')}
          </div>
          <div className={`text-[11px] mt-0.5 ${online && telemetry?.dht2_temp == null ? 'text-rose-600 font-semibold' : 'text-slate-400'}`}>
            Peer: {online ? (telemetry?.dht2_temp != null ? `${telemetry.dht2_temp} °C` : 'OFFLINE / FAULT') : 'NO DATA'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-xs text-slate-500">Humidity</div>
          <div className="text-xl font-semibold text-slate-900 font-mono mt-1">
            {online && telemetry?.dht1_hum != null ? `${telemetry.dht1_hum} %` : (online ? 'SENSOR FAULT' : '—')}
          </div>
          <div className={`text-[11px] mt-0.5 ${online && telemetry?.dht2_hum == null ? 'text-rose-600 font-semibold' : 'text-slate-400'}`}>
            Peer: {online ? (telemetry?.dht2_hum != null ? `${telemetry.dht2_hum} %` : 'OFFLINE / FAULT') : 'NO DATA'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-xs text-slate-500">Pressure</div>
          <div className="text-xl font-semibold text-slate-900 font-mono mt-1">
            {online && telemetry?.bmp_press != null ? `${telemetry.bmp_press} hPa` : '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">BMP280 (0x76)</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-xs text-slate-500">Power (INA219)</div>
          <div className="text-xl font-semibold text-slate-900 font-mono mt-1">
            {online && telemetry?.ina_power != null ? `${telemetry.ina_power} W` : '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {online && telemetry?.ina_voltage != null
              ? `${telemetry.ina_voltage}V · ${telemetry.ina_current ?? 0}A`
              : 'NO DATA'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-xs text-slate-500">Vibration RMS</div>
          <div className="text-xl font-semibold text-slate-900 font-mono mt-1">
            {online && telemetry?.mpu_vib_rms != null ? `${telemetry.mpu_vib_rms} g` : '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">MPU6050 (0x68)</div>
        </div>
      </div>

      {/* Live Motor Monitoring & Hardware Outputs Status */}
      <MotorMonitoringCard
        motor={motor}
        telemetry={telemetry}
        simulationMode={simulationMode}
        online={online}
        compact={true}
        onNavigateToDetails={() => onNavigate('powershield')}
      />

      <HardwareOutputsCard
        outputs={hardwareOutputs}
        simulationMode={simulationMode}
        buzzerMuted={buzzerMuted}
        onToggleBuzzerMute={onToggleBuzzerMute}
      />

      {/* Two Clean Historical Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h3 className="text-xs font-semibold text-slate-700 mb-3">
            Temperature History (DHT22 #1 vs DHT22 #2)
          </h3>
          <InteractiveLineChart
            data={history
              .filter(h => h.dht1_temp != null || h.dht2_temp != null)
              .map(h => ({
                label: new Date(h.timestamp * 1000).toLocaleTimeString(),
                value: h.dht1_temp ?? 0,
                secondaryValue: h.dht2_temp ?? 0
              }))}
            primaryLabel="DHT22 #1 (°C)"
            primaryColor="#2563eb"
            secondaryLabel="DHT22 #2 (°C)"
            secondaryColor="#d97706"
            unit="°C"
            secondaryUnit="°C"
            height={175}
            emptyMessage="No historical temperature data in current mode."
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h3 className="text-xs font-semibold text-slate-700 mb-3">
            Power & Vibration Trend (INA219 Current vs MPU6050 RMS)
          </h3>
          <InteractiveLineChart
            data={history
              .filter(h => h.ina_current != null || h.mpu_vib_rms != null)
              .map(h => ({
                label: new Date(h.timestamp * 1000).toLocaleTimeString(),
                value: h.ina_current ?? 0,
                secondaryValue: h.mpu_vib_rms ?? 0
              }))}
            primaryLabel="Current (A)"
            primaryColor="#059669"
            secondaryLabel="Vibration (g)"
            secondaryColor="#dc2626"
            unit="A"
            secondaryUnit="g"
            height={175}
            emptyMessage="No historical power/vibration data in current mode."
          />
        </div>
      </div>

      {/* Predictive Warnings & Recent Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-slate-800">Predictive Health Warnings</h3>
            <button onClick={() => onNavigate('predictive')} className="text-xs text-blue-600 hover:text-blue-800 font-medium">
              Open Predictive Health
            </button>
          </div>
          {predictiveWarnings.length === 0 ? (
            <div className="text-xs text-slate-400 py-5 text-center bg-slate-50 rounded border border-slate-100">
              {online ? 'No early degradation warnings detected.' : 'Awaiting sufficient telemetry history.'}
            </div>
          ) : (
            <div className="space-y-2">
              {predictiveWarnings.slice(0, 3).map(w => (
                <div key={w.id} className="p-3 rounded border border-amber-200 bg-amber-50/50 text-xs">
                  <div className="flex items-center justify-between font-semibold text-slate-900 mb-1">
                    <span>{w.affectedSensor} — {w.riskAssessment.riskCategory}</span>
                    <span className="font-mono text-amber-800">Score: {w.riskAssessment.healthScore}/100</span>
                  </div>
                  <p className="text-slate-600">{w.observedBehaviour}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-slate-800">Recent Alerts</h3>
            <button onClick={() => onNavigate('anomalies')} className="text-xs text-blue-600 hover:text-blue-800 font-medium">
              View All ({anomalies.length})
            </button>
          </div>
          {anomalies.length === 0 ? (
            <div className="text-xs text-slate-400 py-5 text-center bg-slate-50 rounded border border-slate-100">
              No anomalies recorded in current mode.
            </div>
          ) : (
            <div className="space-y-2">
              {anomalies.slice(0, 3).map(a => (
                <div key={a.id} className="p-3 rounded border border-slate-200 bg-slate-50 text-xs">
                  <div className="flex items-center justify-between font-semibold text-slate-900 mb-1">
                    <span>{a.sensor_name} — {a.anomaly_type}</span>
                    <span className="font-mono text-[11px] text-slate-600">{a.severity}</span>
                  </div>
                  <p className="text-slate-600 truncate">{a.evidence}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

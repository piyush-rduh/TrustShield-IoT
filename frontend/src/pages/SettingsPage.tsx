import React, { useState, useEffect } from 'react';
import {
  Settings,
  Save,
  ShieldCheck,
  AlertTriangle,
  Key,
  Sliders,
  Beaker,
  RefreshCw,
  Lock,
  Unlock,
  CheckCircle2
} from 'lucide-react';
import { SystemSettings, SecurityEvent, TelemetryData } from '../types';

interface Props {
  settings: SystemSettings | null;
  onRefreshSettings: () => void;
  simulationMode: boolean;
  demoRunning: boolean;
  online: boolean;
  telemetry: TelemetryData | null;
  securityEvents: SecurityEvent[];
  onDemoControl: (action: 'START' | 'STOP' | 'RESET') => void;
}

export const SettingsPage: React.FC<Props> = ({
  settings,
  onRefreshSettings,
  simulationMode,
  demoRunning,
  online,
  telemetry,
  securityEvents,
  onDemoControl
}) => {
  const [formData, setFormData] = useState<Partial<SystemSettings>>({});
  const [savedStatus, setSavedStatus] = useState<string | null>(null);
  const [injectStatus, setInjectStatus] = useState<string | null>(null);

  useEffect(() => {
    if (settings) {
      setFormData(settings);
    }
  }, [settings]);

  const handleChange = (key: keyof SystemSettings, val: string) => {
    setFormData(prev => ({ ...prev, [key]: val }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedStatus(null);

    try {
      const res = await fetch('http://localhost:3001/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        setSavedStatus('Settings successfully saved and audit logged.');
        onRefreshSettings();
      }
    } catch (err: any) {
      setSavedStatus(`Error saving settings: ${err.message}`);
    }
  };

  const handleInject = async (type: string, param?: any) => {
    setInjectStatus(null);
    try {
      const res = await fetch('http://localhost:3001/api/simulator/inject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, param })
      });
      const data = await res.json();
      setInjectStatus(`Triggered test injection: ${type}`);
    } catch (err: any) {
      setInjectStatus(`Injection error: ${err.message}`);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Info Card */}
      <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <Settings className="w-5 h-5 text-slate-700" />
              <h2 className="text-sm font-bold text-slate-800 font-sans">
                System Thresholds, Baseline Parameters & Safety Interlock
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl">
              Configure physical equipment alert limits, peer sensor divergence thresholds,
              HMAC cryptographic secret keys, and actuator safety arming policies.
            </p>
          </div>

          {savedStatus && (
            <div className="flex items-center text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded font-mono">
              <CheckCircle2 className="w-4 h-4 mr-1 text-emerald-600" />
              {savedStatus}
            </div>
          )}
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        {/* Section 1: Physical Thresholds */}
        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
          <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center space-x-2">
            <Sliders className="w-4 h-4 text-blue-600" />
            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
              1. Physical Alert Thresholds & Peer Consistency Tolerances
            </h3>
          </div>

          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 font-mono mb-1">
                HIGH TEMPERATURE LIMIT (°C)
              </label>
              <input
                type="number"
                step="0.5"
                value={formData.temp_high_threshold ?? '45.0'}
                onChange={e => handleChange('temp_high_threshold', e.target.value)}
                className="w-full text-xs font-mono px-3 py-1.5 border border-slate-300 rounded focus:border-slate-500 focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-400">Triggers THERMAL_OVERHEAT anomaly</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 font-mono mb-1">
                PEER TEMP DIVERGENCE LIMIT (°C)
              </label>
              <input
                type="number"
                step="0.1"
                value={formData.temp_diff_threshold ?? '2.5'}
                onChange={e => handleChange('temp_diff_threshold', e.target.value)}
                className="w-full text-xs font-mono px-3 py-1.5 border border-slate-300 rounded focus:border-slate-500 focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-400">Max allowable delta between DHT1, DHT2, BMP</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 font-mono mb-1">
                PEER HUMIDITY DIVERGENCE LIMIT (%)
              </label>
              <input
                type="number"
                step="0.5"
                value={formData.hum_diff_threshold ?? '8.0'}
                onChange={e => handleChange('hum_diff_threshold', e.target.value)}
                className="w-full text-xs font-mono px-3 py-1.5 border border-slate-300 rounded focus:border-slate-500 focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-400">Max allowable delta between DHT1 & DHT2</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 font-mono mb-1">
                MOTOR MAX CURRENT LIMIT (A)
              </label>
              <input
                type="number"
                step="0.05"
                value={formData.current_max_threshold ?? '0.60'}
                onChange={e => handleChange('current_max_threshold', e.target.value)}
                className="w-full text-xs font-mono px-3 py-1.5 border border-slate-300 rounded focus:border-slate-500 focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-400">Triggers OVERCURRENT_WARNING on INA219</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 font-mono mb-1">
                VIBRATION WARNING LIMIT (g RMS)
              </label>
              <input
                type="number"
                step="0.05"
                value={formData.vibration_warn_threshold ?? '0.45'}
                onChange={e => handleChange('vibration_warn_threshold', e.target.value)}
                className="w-full text-xs font-mono px-3 py-1.5 border border-slate-300 rounded focus:border-slate-500 focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-400">Elevated kinematic vibration threshold</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 font-mono mb-1">
                VIBRATION CRITICAL LIMIT (g RMS)
              </label>
              <input
                type="number"
                step="0.05"
                value={formData.vibration_crit_threshold ?? '0.85'}
                onChange={e => handleChange('vibration_crit_threshold', e.target.value)}
                className="w-full text-xs font-mono px-3 py-1.5 border border-slate-300 rounded focus:border-slate-500 focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-400">Critical structural vibration alarm</span>
            </div>
          </div>
        </div>

        {/* Section 2: Cybersecurity & Cryptography */}
        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
          <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center space-x-2">
            <Key className="w-4 h-4 text-emerald-600" />
            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
              2. Cryptographic Secret Keys & Identity Verification
            </h3>
          </div>

          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 font-mono mb-1">
                DEVICE HMAC SECRET KEY
              </label>
              <input
                type="password"
                value={formData.device_secret ?? 'TrustShield_Secret_Key_2026'}
                onChange={e => handleChange('device_secret', e.target.value)}
                className="w-full text-xs font-mono px-3 py-1.5 border border-slate-300 rounded focus:border-slate-500 focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-400">Must match `HMAC_KEY` in ESP32 firmware</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 font-mono mb-1">
                EXPECTED DEVICE IDENTIFIER
              </label>
              <input
                type="text"
                value={formData.expected_device_id ?? 'ESP32_TRUSTSHIELD_01'}
                onChange={e => handleChange('expected_device_id', e.target.value)}
                className="w-full text-xs font-mono px-3 py-1.5 border border-slate-300 rounded focus:border-slate-500 focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-400">Rejects packets from unknown or spoofed device IDs</span>
            </div>
          </div>
        </div>

        {/* Section 3: GA12-N20 Motor Safety Interlock */}
        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
          <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center space-x-2">
            <Lock className="w-4 h-4 text-amber-600" />
            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
              3. GA12-N20 Actuator Hardware Safety Interlock
            </h3>
          </div>

          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded">
              <div>
                <span className="font-semibold text-xs text-slate-900 block font-sans">
                  ARM MOTOR HARDWARE SAFETY INTERLOCK
                </span>
                <p className="text-[11px] text-slate-500">
                  When locked (disabled), any motor start commands sent via API or WebSockets will be strictly rejected.
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleChange('motor_safety_armed', formData.motor_safety_armed === 'true' ? 'false' : 'true')}
                className={`px-3 py-1.5 rounded font-mono text-xs font-bold border transition-colors ${
                  formData.motor_safety_armed === 'true'
                    ? 'bg-amber-50 text-amber-700 border-amber-300'
                    : 'bg-slate-200 text-slate-700 border-slate-300'
                }`}
              >
                {formData.motor_safety_armed === 'true' ? 'ARMED (ENABLED)' : 'LOCKED (DISABLED)'}
              </button>
            </div>
          </div>
        </div>

        {/* Save Changes Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            className="bg-slate-900 hover:bg-slate-800 text-white font-mono text-xs font-semibold px-5 py-2 rounded flex items-center space-x-1.5 shadow-xs"
          >
            <Save className="w-4 h-4" />
            <span>SAVE CONFIGURATION</span>
          </button>
        </div>
      </form>

      {/* Section 4: Demo Mode Simulation & Fault Injection Controls */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden mt-6">
        <div className="p-3 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center space-x-2">
            <Beaker className="w-4 h-4 text-blue-600" />
            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
              4. Demo Mode Simulation & Scenario Controls
            </h3>
          </div>
          <span className={`text-[11px] font-mono px-2 py-0.5 rounded border ${
            simulationMode
              ? 'text-blue-700 bg-blue-50 border-blue-200'
              : 'text-slate-500 bg-slate-100 border-slate-200'
          }`}>
            {simulationMode ? (demoRunning ? 'DEMO RUNNING' : 'DEMO STOPPED') : 'DISABLED IN LIVE HARDWARE MODE'}
          </span>
        </div>

        <div className="p-4 space-y-3">
          {!simulationMode && (
            <div className="text-xs bg-slate-50 border border-slate-200 text-slate-600 p-2.5 rounded">
              Switch to <strong>Demo Mode</strong> in the header to run simulated scenarios. Live Hardware Mode never accepts simulated injections.
            </div>
          )}

          {injectStatus && (
            <div className="text-xs font-mono p-2 bg-blue-50 text-blue-800 rounded border border-blue-200">
              {injectStatus}
            </div>
          )}

          {/* Start / Stop / Reset */}
          <div className="flex flex-wrap gap-2 pb-2 border-b border-slate-100 text-xs">
            <button
              type="button"
              disabled={!simulationMode}
              onClick={() => onDemoControl('START')}
              className="px-3 py-1.5 rounded bg-slate-900 disabled:bg-slate-200 disabled:text-slate-400 text-white font-medium"
            >
              Start Simulation
            </button>
            <button
              type="button"
              disabled={!simulationMode}
              onClick={() => onDemoControl('STOP')}
              className="px-3 py-1.5 rounded border border-slate-300 disabled:opacity-50 bg-white text-slate-700 font-medium"
            >
              Stop Simulation
            </button>
            <button
              type="button"
              disabled={!simulationMode}
              onClick={() => onDemoControl('RESET')}
              className="px-3 py-1.5 rounded border border-slate-300 disabled:opacity-50 bg-white text-slate-700 font-medium"
            >
              Reset Simulation
            </button>
          </div>

          {/* All 9 Demo Scenario Triggers */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            {[
              { label: 'Trigger Sensor Drift', sub: 'DHT22 #2 gradual drift', type: 'DRIFT_DHT2_DEMO' },
              { label: 'Trigger Suspicious Reading', sub: 'Moderate outlier', type: 'SUSPICIOUS_READING' },
              { label: 'Trigger Severe Anomaly', sub: 'Overheat + stall', type: 'SEVERE_ANOMALY' },
              { label: 'Simulate Disconnection', sub: 'DHT22 #2 offline', type: 'SENSOR_OFFLINE', param: 'dht2' },
              { label: 'Simulate Frozen Sensor', sub: 'Repeated identical values', type: 'FROZEN_SENSOR', param: 'dht2' },
              { label: 'Simulate Motor Stall', sub: 'High current / 0 vib', type: 'MOTOR_STALL', param: true },
              { label: 'Simulate Recovery', sub: 'Restore clean cycles', type: 'SENSOR_RECOVERY' },
              { label: 'Inject Replay Attack', sub: 'Old sequence number', type: 'REPLAY_ATTACK' },
              { label: 'Inject HMAC Tamper', sub: 'Invalid signature', type: 'TAMPER_HMAC' },
              { label: 'Reset Faults', sub: 'Clear active faults', type: 'RESET' }
            ].map((btn, idx) => (
              <button
                key={idx}
                type="button"
                disabled={!simulationMode}
                onClick={() => handleInject(btn.type, btn.param)}
                className="p-2.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed text-left text-xs font-mono"
              >
                <span className="font-semibold text-slate-800 block">{btn.label}</span>
                <span className="text-[10px] text-slate-500">{btn.sub}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Section 5: Cybersecurity & Integrity Status */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden mt-6">
        <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Lock className="w-4 h-4 text-slate-700" />
            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
              5. Cybersecurity & Telemetry Integrity Status
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            {online && !simulationMode && telemetry?.verified ? 'HARDWARE VERIFIED' : 'AWAITING HARDWARE VERIFICATION'}
          </span>
        </div>
        <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="bg-slate-50 border border-slate-200 rounded p-3">
            <div className="text-slate-500 font-medium">HMAC-SHA256 & Anti-Replay</div>
            <div className="font-mono font-bold text-slate-900 mt-1">
              {online && !simulationMode && telemetry?.verified ? 'VERIFIED' : 'BACKEND IMPLEMENTED / HW PENDING'}
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded p-3">
            <div className="text-slate-500 font-medium">Monotonic 64-bit Sequence</div>
            <div className="font-mono font-bold text-slate-900 mt-1">
              {online && telemetry?.seq ? `Seq #${telemetry.seq}` : 'NO PACKETS'}
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded p-3">
            <div className="text-slate-500 font-medium">Invalid Packet / Security Events</div>
            <div className="font-mono font-bold text-slate-900 mt-1">
              {securityEvents.length} logged
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  Zap,
  Activity,
  Power,
  RotateCw,
  RotateCcw,
  ShieldAlert,
  Info,
  Play
} from 'lucide-react';
import {
  TelemetryData,
  ConsistencyEvaluation,
  SystemSettings,
  SecurityEvent,
  MotorMonitoringData,
  HardwareOutputsData
} from '../types';
import { Sparkline } from '../components/Sparkline';
import { InteractiveLineChart } from '../components/InteractiveLineChart';
import { MotorMonitoringCard } from '../components/MotorMonitoringCard';
import { HardwareOutputsCard } from '../components/HardwareOutputsCard';

interface Props {
  telemetry: TelemetryData | null;
  history: TelemetryData[];
  consistency: ConsistencyEvaluation | null;
  settings: SystemSettings | null;
  securityEvents: SecurityEvent[];
  motor: MotorMonitoringData | null;
  hardwareOutputs: HardwareOutputsData | null;
  buzzerMuted: boolean;
  onToggleBuzzerMute: () => void;
  online: boolean;
  simulationMode: boolean;
  onRefreshSettings: () => void;
}

export const PowerShieldPage: React.FC<Props> = ({
  telemetry,
  history,
  consistency,
  settings,
  securityEvents,
  motor,
  hardwareOutputs,
  buzzerMuted,
  onToggleBuzzerMute,
  online,
  simulationMode,
  onRefreshSettings
}) => {
  const [motorSpeed, setMotorSpeed] = useState(180);
  const [safetyCode, setSafetyCode] = useState('');
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const armed = settings?.motor_safety_armed === 'true';

  const voltHist = history.filter(h => h.ina_voltage != null).map(h => h.ina_voltage as number);
  const currHist = history.filter(h => h.ina_current != null).map(h => h.ina_current as number);
  const powerHist = history.filter(h => h.ina_power != null).map(h => h.ina_power as number);
  const vibHist = history.filter(h => h.mpu_vib_rms != null).map(h => h.mpu_vib_rms as number);

  const handleMotorCommand = async (action: 'START' | 'STOP' | 'FORWARD' | 'REVERSE') => {
    setActionStatus(null);
    setActionError(null);

    try {
      const res = await fetch('http://localhost:3001/api/device/motor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          speed: action === 'STOP' ? 0 : motorSpeed,
          safetyConfirmationCode: safetyCode
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setActionError(data.message || data.error || 'Failed to dispatch motor command');
        onRefreshSettings();
      } else {
        const targetLabel = data.target === 'SIMULATOR' ? 'Simulator Bench (virtual only)' : 'ESP32 Hardware Controller';
        setActionStatus(`Motor command "${action}" (${data.direction ?? action}, PWM ${data.speed ?? 0}) dispatched to ${targetLabel}.`);
        onRefreshSettings();
      }
    } catch (err: any) {
      setActionError(`Network connection error: ${err.message}`);
    }
  };

  const electroMech = consistency?.electro_mechanical;
  const isStalled = Boolean(motor?.stallDetected || electroMech?.state === 'MOTOR_STALL_OR_JAM');
  const isTamper = electroMech?.state === 'EXTERNAL_VIBRATION_OR_TAMPER';
  const motorStatusLabel = motor?.status ?? (simulationMode ? 'STOPPED' : 'UNKNOWN');

  return (
    <div className="space-y-4">
      {/* Header Info */}
      <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <Zap className="w-5 h-5 text-amber-500" />
              <h2 className="text-sm font-bold text-slate-800 font-sans">
                PowerShield™ Electro-Mechanical Correlation & Motor Diagnostics
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl">
              Cross-analyzes INA219 electrical load dynamics against MPU6050 mechanical vibration kinematics.
              Differentiates normal rotational work from rotor stalls, bearing friction, or external structural shock.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="text-slate-400">MOTOR STATUS:</span>
            <span className={`px-2.5 py-1 rounded font-bold border ${
              motorStatusLabel === 'RUNNING'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : motorStatusLabel === 'REVERSE' || motorStatusLabel === 'SIMULATED'
                  ? 'bg-blue-50 text-blue-800 border-blue-300'
                  : motorStatusLabel === 'STALLED' || motorStatusLabel === 'FAULT'
                    ? 'bg-rose-50 text-rose-800 border-rose-300'
                    : 'bg-slate-100 text-slate-700 border-slate-300'
            }`}>
              {motorStatusLabel}
            </span>
            <span className={`px-2 py-1 rounded font-bold border text-[10px] ${
              simulationMode
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-slate-50 text-slate-700 border-slate-300'
            }`}>
              {simulationMode ? 'SIMULATED' : 'HARDWARE'}
            </span>
            <span className="text-slate-400 ml-1">CORRELATION:</span>
            <span className="px-2.5 py-1 rounded font-bold border bg-slate-900 text-white">
              {electroMech?.state ?? 'IDLE'}
            </span>
            {simulationMode && (
              <button
                onClick={() => {
                  fetch('http://localhost:3001/api/simulator/inject', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ type: 'MOTOR_STALL', param: !isStalled })
                  });
                }}
                className={`px-2.5 py-1 rounded font-sans font-medium text-xs ${
                  isStalled
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-rose-600 hover:bg-rose-700 text-white'
                }`}
              >
                {isStalled ? 'Clear Stall Demo' : 'Simulate Motor Stall'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Dedicated Live Motor Monitoring Card */}
      <MotorMonitoringCard
        motor={motor}
        telemetry={telemetry}
        simulationMode={simulationMode}
        online={online}
        compact={false}
      />

      {/* Hardware / Simulated Outputs Status Card */}
      <HardwareOutputsCard
        outputs={hardwareOutputs}
        simulationMode={simulationMode}
        buzzerMuted={buzzerMuted}
        onToggleBuzzerMute={onToggleBuzzerMute}
      />

      {/* Electro-Mechanical Correlation Diagnosis Card */}
      <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
        <div className="flex items-start space-x-3">
          <div className="p-2 bg-amber-50 text-amber-700 rounded border border-amber-200">
            <Activity className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <h3 className="text-xs font-semibold text-slate-800 uppercase tracking-wider font-mono mb-1">
              Live Coupling Analysis: INA219 Current vs MPU6050 Vibration RMS
            </h3>
            <p className="text-xs text-slate-700">
              {electroMech?.explanation ?? 'Monitoring power consumption and kinetic vibration.'}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 pt-3 border-t border-slate-100 text-xs font-mono">
              <div>
                <span className="text-slate-400">CURRENT DRAW ({simulationMode ? 'SIM' : 'INA219'}):</span>
                <div className="text-base font-bold text-slate-800">
                  {online && telemetry?.ina_current != null ? `${telemetry.ina_current.toFixed(2)} A` : '--'}
                </div>
              </div>
              <div>
                <span className="text-slate-400">VIBRATION RMS ({simulationMode ? 'SIM' : 'MPU6050'}):</span>
                <div className="text-base font-bold text-slate-800">
                  {online && telemetry?.mpu_vib_rms != null ? `${telemetry.mpu_vib_rms.toFixed(3)} g` : '--'}
                </div>
              </div>
              <div>
                <span className="text-slate-400">ELECTRICAL POWER:</span>
                <div className="text-base font-bold text-slate-800">
                  {online && telemetry?.ina_power != null ? `${telemetry.ina_power.toFixed(2)} W` : '--'}
                </div>
              </div>
              <div>
                <span className="text-slate-400">BUS VOLTAGE:</span>
                <div className="text-base font-bold text-slate-800">
                  {online && telemetry?.ina_voltage != null ? `${telemetry.ina_voltage.toFixed(2)} V` : '--'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Historical Correlation Graph: Current vs Vibration RMS */}
      <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
          <div>
            <h3 className="text-xs font-semibold text-slate-800 uppercase tracking-wider font-mono">
              Historical Correlation: INA219 Current vs MPU6050 Vibration RMS
            </h3>
            <p className="text-[11px] text-slate-500">
              High current with near-zero vibration indicates rotor stall/jam; high vibration with idle current indicates structural tampering.
            </p>
          </div>
          <div className="flex items-center space-x-2 text-[10px] font-mono">
            <span className={`px-2 py-0.5 rounded border ${
              isStalled
                ? 'bg-rose-50 text-rose-700 border-rose-200 font-bold'
                : 'bg-slate-50 text-slate-600 border-slate-200'
            }`}>
              STALL/JAM: {isStalled ? 'DETECTED' : 'NONE'}
            </span>
            <span className={`px-2 py-0.5 rounded border ${
              isTamper
                ? 'bg-amber-50 text-amber-700 border-amber-200 font-bold'
                : 'bg-slate-50 text-slate-600 border-slate-200'
            }`}>
              TAMPERING: {isTamper ? 'SUSPECTED' : 'NONE'}
            </span>
          </div>
        </div>
        <InteractiveLineChart
          data={history
            .filter(h => h.ina_current !== null || h.mpu_vib_rms !== null)
            .map(h => ({
              label: new Date(h.timestamp * 1000).toLocaleTimeString(),
              value: h.ina_current ?? 0,
              secondaryValue: h.mpu_vib_rms ?? 0
            }))}
          primaryLabel="Current (A)"
          primaryColor="#d97706"
          secondaryLabel="Vibration RMS (g)"
          secondaryColor="#dc2626"
          unit="A"
          secondaryUnit="g"
          height={190}
          emptyMessage="Awaiting INA219 & MPU6050 telemetry for historical correlation..."
        />
      </div>

      {/* Synchronized Sparkline Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded p-3 shadow-xs">
          <div className="flex justify-between items-center text-xs mb-2">
            <span className="font-semibold text-slate-700 font-sans">
              Electrical Current Profile (INA219)
            </span>
            <span className="font-mono text-slate-500">Ampere</span>
          </div>
          <Sparkline data={currHist} strokeColor="#d97706" height={70} unit="A" />
        </div>

        <div className="bg-white border border-slate-200 rounded p-3 shadow-xs">
          <div className="flex justify-between items-center text-xs mb-2">
            <span className="font-semibold text-slate-700 font-sans">
              Mechanical Vibration Profile (MPU6050)
            </span>
            <span className="font-mono text-slate-500">g RMS</span>
          </div>
          <Sparkline data={vibHist} strokeColor="#dc2626" height={70} unit="g" />
        </div>

        <div className="bg-white border border-slate-200 rounded p-3 shadow-xs">
          <div className="flex justify-between items-center text-xs mb-2">
            <span className="font-semibold text-slate-700 font-sans">
              DC Bus Voltage Stability (INA219)
            </span>
            <span className="font-mono text-slate-500">Volts</span>
          </div>
          <Sparkline data={voltHist} strokeColor="#2563eb" height={70} unit="V" />
        </div>

        <div className="bg-white border border-slate-200 rounded p-3 shadow-xs">
          <div className="flex justify-between items-center text-xs mb-2">
            <span className="font-semibold text-slate-700 font-sans">
              Total Real Power Consumption (INA219)
            </span>
            <span className="font-mono text-slate-500">Watts</span>
          </div>
          <Sparkline data={powerHist} strokeColor="#7c3aed" height={70} unit="W" />
        </div>
      </div>

      {/* GA12-N20 Motor Safety Interlock & Actuator Control */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShieldAlert className="w-4 h-4 text-amber-600" />
            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
              GA12-N20 12V Motor Actuator Safety Interlock
            </h3>
          </div>
          <span className={`px-2 py-0.5 rounded text-xs font-mono font-semibold border ${
            armed
              ? 'bg-amber-50 text-amber-700 border-amber-300'
              : 'bg-rose-50 text-rose-700 border-rose-200'
          }`}>
            {armed ? 'SAFETY ARMED' : 'LOCKED BY SAFETY INTERLOCK'}
          </span>
        </div>

        <div className="p-4 space-y-3">
          <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded p-3">
            <div className="flex items-start space-x-2">
              <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-slate-800">
                  Hardware Interlock Safety Requirements ({simulationMode ? 'Demo Mode — Virtual Simulator Only' : 'Live Hardware Mode — ESP32 Interlock Active'}):
                </p>
                <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                  <li>Never start the motor automatically on system boot or when switching modes.</li>
                  <li>Verify 12V external power supply wiring, common ground, and L293D thermal limits before arming in Settings.</li>
                  <li>{simulationMode
                    ? 'In Demo Mode, commands modify ONLY simulator state and NEVER energize physical ESP32 motor pins.'
                    : 'In Live Hardware Mode, both Settings arming and confirmation code SAFETY_OVERRIDE_ARMED are strictly enforced.'}</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-50 border border-slate-200 rounded p-2.5 text-xs font-mono">
            <div>
              <span className="text-[10px] text-slate-400 block">CURRENT MOTOR STATE</span>
              <span className="font-bold text-slate-900">{motorStatusLabel} ({motor?.direction ?? 'NONE'})</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">LAST MOTOR COMMAND</span>
              <span className="font-bold text-slate-900">{motor?.lastCommand ?? 'NONE'}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">COMMAND TARGET</span>
              <span className={`font-bold ${simulationMode ? 'text-blue-700' : 'text-emerald-700'}`}>
                {simulationMode ? 'SIMULATOR ONLY (SAFE)' : 'PHYSICAL ESP32 HARDWARE'}
              </span>
            </div>
          </div>

          {actionError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs p-2.5 rounded font-mono">
              ⚠️ {actionError}
            </div>
          )}

          {actionStatus && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs p-2.5 rounded font-mono">
              ✓ {actionStatus}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 font-mono mb-1">
                PWM SPEED CONTROL (0 - 255)
              </label>
              <div className="flex items-center space-x-2">
                <input
                  type="range"
                  min="50"
                  max="255"
                  value={motorSpeed}
                  onChange={e => setMotorSpeed(parseInt(e.target.value, 10))}
                  className="w-full accent-slate-900"
                />
                <span className="font-mono text-xs font-bold text-slate-800 w-10">
                  {motorSpeed}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 font-mono mb-1">
                OPERATOR CONFIRMATION CODE
              </label>
              <input
                type="text"
                placeholder='Enter "SAFETY_OVERRIDE_ARMED"'
                value={safetyCode}
                onChange={e => setSafetyCode(e.target.value)}
                className="w-full text-xs font-mono px-2.5 py-1.5 border border-slate-300 rounded focus:outline-hidden focus:border-slate-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <button
              onClick={() => handleMotorCommand('START')}
              title={armed ? 'Start motor (Forward)' : 'Interlock locked: click to view safety rejection or arm in Settings'}
              className={`font-mono text-xs font-semibold py-2 px-3 rounded flex items-center justify-center space-x-1.5 ${
                armed
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-200 hover:bg-slate-300 text-slate-600'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>START</span>
            </button>

            <button
              onClick={() => handleMotorCommand('FORWARD')}
              title={armed ? 'Run motor forward' : 'Interlock locked: click to view safety rejection or arm in Settings'}
              className={`font-mono text-xs font-semibold py-2 px-3 rounded flex items-center justify-center space-x-1.5 ${
                armed
                  ? 'bg-slate-900 hover:bg-slate-800 text-white'
                  : 'bg-slate-200 hover:bg-slate-300 text-slate-600'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>FORWARD</span>
            </button>

            <button
              onClick={() => handleMotorCommand('REVERSE')}
              title={armed ? 'Run motor in reverse' : 'Interlock locked: click to view safety rejection or arm in Settings'}
              className={`font-mono text-xs font-semibold py-2 px-3 rounded flex items-center justify-center space-x-1.5 ${
                armed
                  ? 'bg-blue-600 hover:bg-blue-700 text-white'
                  : 'bg-slate-200 hover:bg-slate-300 text-slate-600'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>REVERSE</span>
            </button>

            <button
              onClick={() => handleMotorCommand('STOP')}
              className="bg-rose-600 hover:bg-rose-700 text-white font-mono text-xs font-semibold py-2 px-3 rounded flex items-center justify-center space-x-1.5"
            >
              <Power className="w-3.5 h-3.5" />
              <span>STOP</span>
            </button>
          </div>

          {/* Motor Activation & Interlock History */}
          <div className="pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 mb-2">
              <span className="font-semibold text-slate-700 uppercase">Motor Activation & Interlock History</span>
              <span>SAFETY_OVERRIDE_ARMED: {safetyCode === 'SAFETY_OVERRIDE_ARMED' ? 'ENTERED' : 'NOT ENTERED'}</span>
            </div>
            {(() => {
              const motorEvents = securityEvents.filter(
                e =>
                  e.event_type === 'SAFETY_INTERLOCK_PREVENTED_OPERATION' ||
                  e.details.toLowerCase().includes('motor')
              );
              if (motorEvents.length === 0) {
                return (
                  <div className="text-[11px] font-mono text-slate-400 bg-slate-50 border border-slate-100 rounded p-2.5">
                    No motor activation attempts recorded. Actuator remains disabled by default.
                  </div>
                );
              }
              return (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {motorEvents.slice(0, 8).map(ev => (
                    <div key={ev.id} className="text-[11px] font-mono bg-slate-50 border border-slate-200 rounded p-2 flex justify-between gap-2">
                      <span className="text-slate-700 truncate">{ev.details}</span>
                      <span className="text-slate-400 shrink-0">{new Date(ev.timestamp * 1000).toLocaleTimeString()}</span>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
};

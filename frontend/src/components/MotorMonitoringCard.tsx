import React from 'react';
import { Cog, AlertTriangle, ArrowRight, Activity, Zap, Gauge, Clock, ShieldAlert } from 'lucide-react';
import { MotorMonitoringData, MotorStatusType, TelemetryData } from '../types';

interface Props {
  motor: MotorMonitoringData | null;
  telemetry: TelemetryData | null;
  simulationMode: boolean;
  online: boolean;
  compact?: boolean;
  onNavigateToDetails?: () => void;
}

function getStatusBadgeStyle(status: MotorStatusType): { badge: string; dot: string } {
  switch (status) {
    case 'RUNNING':
      return {
        badge: 'bg-emerald-50 text-emerald-800 border-emerald-300',
        dot: 'bg-emerald-500'
      };
    case 'REVERSE':
    case 'SIMULATED':
      return {
        badge: 'bg-blue-50 text-blue-800 border-blue-300',
        dot: 'bg-blue-500'
      };
    case 'STALLED':
    case 'FAULT':
      return {
        badge: 'bg-rose-50 text-rose-800 border-rose-300',
        dot: 'bg-rose-600 animate-pulse'
      };
    case 'STOPPED':
    case 'UNKNOWN':
    default:
      return {
        badge: 'bg-slate-100 text-slate-700 border-slate-300',
        dot: 'bg-slate-400'
      };
  }
}

function getHealthBadgeStyle(health: 'NORMAL' | 'WARNING' | 'CRITICAL'): string {
  if (health === 'CRITICAL') return 'bg-rose-50 text-rose-800 border-rose-300';
  if (health === 'WARNING') return 'bg-amber-50 text-amber-800 border-amber-300';
  return 'bg-emerald-50 text-emerald-800 border-emerald-300';
}

export const MotorMonitoringCard: React.FC<Props> = ({
  motor,
  telemetry,
  simulationMode,
  online,
  compact = false,
  onNavigateToDetails
}) => {
  const effectiveStatus: MotorStatusType = motor?.status ?? (simulationMode ? 'STOPPED' : 'UNKNOWN');
  const statusStyles = getStatusBadgeStyle(effectiveStatus);

  const currentVal = motor?.current ?? (online ? telemetry?.ina_current ?? null : null);
  const voltageVal = motor?.voltage ?? (online ? telemetry?.ina_voltage ?? null : null);
  const powerVal = motor?.power ?? (online ? telemetry?.ina_power ?? null : null);
  const vibVal = motor?.vibrationRms ?? (online ? telemetry?.mpu_vib_rms ?? null : null);
  const direction = motor?.direction ?? 'NONE';
  const health = motor?.health ?? 'NORMAL';
  const sourceLabel = motor?.source ?? (simulationMode ? 'SIMULATOR' : 'HARDWARE');
  const isSimulated = motor?.isSimulated ?? simulationMode;
  const stallDetected = Boolean(motor?.stallDetected);
  const lastUpdateStr = motor?.lastUpdateTime
    ? new Date(motor.lastUpdateTime).toLocaleTimeString()
    : online && telemetry?.timestamp
      ? new Date(telemetry.timestamp * 1000).toLocaleTimeString()
      : 'No telemetry';

  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <Cog className={`w-4 h-4 ${effectiveStatus === 'RUNNING' || effectiveStatus === 'REVERSE' ? 'text-emerald-600 animate-spin' : effectiveStatus === 'STALLED' ? 'text-rose-600' : 'text-slate-700'}`} />
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono">
            MOTOR MONITORING
          </h3>
          {isSimulated && (
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
              SIMULATED
            </span>
          )}
        </div>

        <div className="flex items-center space-x-2">
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-mono font-bold border ${statusStyles.badge}`}>
            <span className={`w-2 h-2 rounded-full mr-1.5 ${statusStyles.dot}`} />
            {effectiveStatus}
          </span>
          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
            sourceLabel === 'SIMULATOR'
              ? 'bg-blue-50 text-blue-700 border-blue-200'
              : 'bg-slate-100 text-slate-700 border-slate-300'
          }`}>
            Source: {sourceLabel}
          </span>
          {onNavigateToDetails && (
            <button
              onClick={onNavigateToDetails}
              className="text-xs text-blue-600 hover:text-blue-800 font-medium inline-flex items-center ml-1"
            >
              <span>Details</span>
              <ArrowRight className="w-3 h-3 ml-0.5" />
            </button>
          )}
        </div>
      </div>

      {/* Warning / Unconfirmed Rotation Banners */}
      <div className="p-4 space-y-3">
        {stallDetected && (
          <div className="bg-rose-50 border border-rose-300 text-rose-900 rounded-md p-3 flex items-start space-x-2.5 text-xs">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold font-mono uppercase">MOTOR STALL WARNING — {isSimulated ? 'SIMULATED' : 'HARDWARE'}</div>
              <p className="mt-0.5 font-medium">
                {motor?.stallReason || 'High current with low vibration — possible motor stall.'}
              </p>
            </div>
          </div>
        )}

        {!isSimulated && motor?.confirmationMessage && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-md p-2.5 flex items-start space-x-2 text-xs">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-mono font-bold text-[11px]">{motor.confirmationMessage}</div>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Commanded state: <strong>{motor.commandedState}</strong> · Physical rotation is not confirmed without an encoder or tachometer. INA219 current and MPU6050 vibration are supporting diagnostics only.
              </p>
            </div>
          </div>
        )}

        {/* Primary Metrics Grid */}
        <div className={`grid grid-cols-2 ${compact ? 'sm:grid-cols-3 lg:grid-cols-6' : 'sm:grid-cols-3 lg:grid-cols-4'} gap-3 text-xs`}>
          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <div className="text-[10px] font-mono text-slate-500 uppercase">Status</div>
            <div className="font-mono font-bold text-slate-900 mt-0.5">{effectiveStatus}</div>
            {isSimulated && <div className="text-[10px] text-blue-600 font-mono">SIMULATED</div>}
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <div className="text-[10px] font-mono text-slate-500 uppercase">Direction</div>
            <div className={`font-mono font-bold mt-0.5 ${
              direction === 'REVERSE' ? 'text-blue-700' : direction === 'FORWARD' ? 'text-emerald-700' : 'text-slate-700'
            }`}>
              {direction}
            </div>
            {motor?.speed != null && motor.speed > 0 && (
              <div className="text-[10px] text-slate-500 font-mono">PWM: {motor.speed}/255</div>
            )}
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <div className="text-[10px] font-mono text-slate-500 uppercase flex items-center space-x-1">
              <Zap className="w-3 h-3 text-amber-500" />
              <span>Current</span>
            </div>
            <div className="font-mono font-bold text-slate-900 mt-0.5">
              {currentVal != null ? `${currentVal.toFixed(2)} A` : '—'}
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              {voltageVal != null ? `${voltageVal.toFixed(2)} V` : 'Voltage N/A'}
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <div className="text-[10px] font-mono text-slate-500 uppercase">Power</div>
            <div className="font-mono font-bold text-slate-900 mt-0.5">
              {powerVal != null ? `${powerVal.toFixed(2)} W` : '—'}
            </div>
            <div className="text-[10px] text-slate-400 font-mono">INA219</div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <div className="text-[10px] font-mono text-slate-500 uppercase flex items-center space-x-1">
              <Activity className="w-3 h-3 text-rose-500" />
              <span>Vibration</span>
            </div>
            <div className="font-mono font-bold text-slate-900 mt-0.5">
              {vibVal != null ? `${vibVal.toFixed(3)} g` : '—'}
            </div>
            <div className="text-[10px] text-slate-400 font-mono">MPU6050 RMS</div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <div className="text-[10px] font-mono text-slate-500 uppercase flex items-center space-x-1">
              <Gauge className="w-3 h-3 text-slate-500" />
              <span>Health</span>
            </div>
            <div className="mt-1">
              <span className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold border ${getHealthBadgeStyle(health)}`}>
                {health}
              </span>
            </div>
          </div>
        </div>

        {/* Detailed Metadata Row */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-[11px] font-mono text-slate-600">
          <div>
            <span className="text-slate-400">STALL DETECTION: </span>
            <span className={`font-bold ${stallDetected ? 'text-rose-700' : 'text-emerald-700'}`}>
              {stallDetected ? 'STALL DETECTED' : 'NONE'}
            </span>
          </div>
          <div>
            <span className="text-slate-400">PWM / SPEED: </span>
            <span className="font-semibold text-slate-800">
              {motor?.speed != null ? `${motor.speed} / 255` : 'N/A'}
            </span>
          </div>
          <div>
            <span className="text-slate-400">LAST COMMAND: </span>
            <span className="font-semibold text-slate-800">{motor?.lastCommand ?? 'NONE'}</span>
          </div>
          <div className="flex items-center space-x-1">
            <Clock className="w-3 h-3 text-slate-400" />
            <span className="text-slate-400">UPDATED: </span>
            <span className="font-semibold text-slate-800">{lastUpdateStr}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

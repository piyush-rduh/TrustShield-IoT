import React from 'react';
import { Shield, Cpu, FlaskConical } from 'lucide-react';
import { TelemetryData } from '../types';

interface Props {
  online: boolean;
  simulationMode: boolean;
  connectionState: string;
  latestTelemetry: TelemetryData | null;
  onToggleSimMode: (enable: boolean) => void;
  secondsSinceLastPacket: number;
}

export const Header: React.FC<Props> = ({
  online,
  simulationMode,
  connectionState,
  latestTelemetry,
  onToggleSimMode,
  secondsSinceLastPacket
}) => {
  const statusBadge = simulationMode
    ? {
        dot: online ? 'bg-blue-500' : 'bg-slate-400',
        pill: 'bg-blue-50 text-blue-800 border-blue-200',
        text: online ? 'DEMO MODE (SIMULATED)' : 'DEMO MODE (STOPPED)'
      }
    : online
      ? {
          dot: 'bg-emerald-500',
          pill: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          text: 'ESP32 CONNECTED'
        }
      : {
          dot: 'bg-slate-400',
          pill: 'bg-slate-100 text-slate-700 border-slate-200',
          text: connectionState || (secondsSinceLastPacket < 9999 ? 'DEVICE OFFLINE' : 'WAITING FOR DEVICE')
        };

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30 px-5 py-3">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        {/* Left: Branding */}
        <div className="flex items-center space-x-3">
          <div className="p-1.5 bg-slate-900 text-white rounded-md">
            <Shield className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-slate-900 tracking-tight text-sm">
                TrustShield IoT
              </span>
              <span className="text-[11px] text-slate-500 border-l border-slate-200 pl-2">
                Sensor Trust & Predictive Health
              </span>
            </div>
          </div>
        </div>

        {/* Center: Clean Status Pill */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className={`flex items-center px-2.5 py-1 rounded-md border font-medium ${statusBadge.pill}`}>
            <span className={`w-2 h-2 rounded-full mr-2 ${statusBadge.dot}`} />
            <span>{statusBadge.text}</span>
          </div>

          {online && latestTelemetry && (
            <div className="hidden lg:flex items-center space-x-2 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-md font-mono text-[11px] text-slate-600">
              <span>{latestTelemetry.device_id}</span>
              <span className="text-slate-300">|</span>
              <span>Seq #{latestTelemetry.seq}</span>
            </div>
          )}
        </div>

        {/* Right: Mode Selector (Live Hardware vs Demo Mode) */}
        <div className="flex items-center bg-slate-100 p-0.5 rounded-md border border-slate-200 text-xs">
          <button
            onClick={() => onToggleSimMode(false)}
            className={`px-3 py-1 rounded transition-colors font-medium flex items-center space-x-1.5 ${
              !simulationMode
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            title="Switch to Live Hardware Mode for physical ESP32 telemetry"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>Live Hardware</span>
          </button>
          <button
            onClick={() => onToggleSimMode(true)}
            className={`px-3 py-1 rounded transition-colors font-medium flex items-center space-x-1.5 ${
              simulationMode
                ? 'bg-white text-blue-700 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            title="Switch to Demo Mode with independent simulated data"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Demo Mode</span>
          </button>
        </div>
      </div>
    </header>
  );
};

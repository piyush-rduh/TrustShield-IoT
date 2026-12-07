import React from 'react';
import { Lightbulb, Volume2, VolumeX, AlertOctagon, Radio } from 'lucide-react';
import { HardwareOutputsData, OutputStateValue, BuzzerStateValue } from '../types';

interface Props {
  outputs: HardwareOutputsData | null;
  simulationMode: boolean;
  buzzerMuted?: boolean;
  onToggleBuzzerMute?: () => void;
}

function getLedVisual(color: 'green' | 'yellow' | 'red', state: OutputStateValue) {
  if (state === 'NOT REPORTED') {
    return {
      circle: 'bg-slate-200 border-slate-300',
      badge: 'bg-slate-100 text-slate-600 border-slate-200',
      label: 'NOT REPORTED'
    };
  }
  const isOn = state === 'ON';
  if (!isOn) {
    return {
      circle: 'bg-slate-200 border-slate-300',
      badge: 'bg-slate-100 text-slate-500 border-slate-200',
      label: 'OFF'
    };
  }
  if (color === 'green') {
    return {
      circle: 'bg-emerald-500 border-emerald-600 shadow-[0_0_8px_rgba(16,185,129,0.75)]',
      badge: 'bg-emerald-50 text-emerald-800 border-emerald-300',
      label: 'ON'
    };
  }
  if (color === 'yellow') {
    return {
      circle: 'bg-amber-400 border-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.75)]',
      badge: 'bg-amber-50 text-amber-800 border-amber-300',
      label: 'ON'
    };
  }
  return {
    circle: 'bg-rose-600 border-rose-700 shadow-[0_0_10px_rgba(225,29,72,0.85)] animate-pulse',
    badge: 'bg-rose-50 text-rose-800 border-rose-300',
    label: 'ON'
  };
}

function getBuzzerVisual(state: BuzzerStateValue) {
  if (state === 'NOT REPORTED') {
    return {
      box: 'bg-slate-50 border-slate-200 text-slate-600',
      badge: 'bg-slate-100 text-slate-600 border-slate-200',
      label: 'NOT REPORTED'
    };
  }
  if (state === 'ACTIVE') {
    return {
      box: 'bg-rose-50 border-rose-300 text-rose-900',
      badge: 'bg-rose-600 text-white border-rose-700 animate-pulse',
      label: 'ACTIVE'
    };
  }
  return {
    box: 'bg-slate-50 border-slate-200 text-slate-700',
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
    label: 'INACTIVE'
  };
}

export const HardwareOutputsCard: React.FC<Props> = ({
  outputs,
  simulationMode,
  buzzerMuted = false,
  onToggleBuzzerMute
}) => {
  const sourceLabel = outputs?.source ?? (simulationMode ? 'SIMULATED' : 'HARDWARE');
  const isSim = sourceLabel === 'SIMULATED';

  const greenState: OutputStateValue = outputs?.greenLed ?? (simulationMode ? 'OFF' : 'NOT REPORTED');
  const yellowState: OutputStateValue = outputs?.yellowLed ?? (simulationMode ? 'OFF' : 'NOT REPORTED');
  const redState: OutputStateValue = outputs?.redLed ?? (simulationMode ? 'OFF' : 'NOT REPORTED');
  const buzzerState: BuzzerStateValue = outputs?.buzzer ?? (simulationMode ? 'INACTIVE' : 'NOT REPORTED');

  const greenUi = getLedVisual('green', greenState);
  const yellowUi = getLedVisual('yellow', yellowState);
  const redUi = getLedVisual('red', redState);
  const buzzerUi = getBuzzerVisual(buzzerState);

  const isSimAlertActive = isSim && (redState === 'ON' || buzzerState === 'ACTIVE');

  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <Lightbulb className="w-4 h-4 text-amber-500" />
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono">
            {isSim ? 'SIMULATED LED & BUZZER OUTPUTS' : 'PHYSICAL ESP32 LED / BUZZER OUTPUTS'}
          </h3>
        </div>

        <div className="flex items-center space-x-2 text-xs font-mono">
          {isSim && outputs?.condition && (
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
              outputs.condition === 'NORMAL'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : outputs.condition === 'SUSPICIOUS'
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : 'bg-rose-50 text-rose-700 border-rose-300'
            }`}>
              STATE: {outputs.condition}
            </span>
          )}
          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
            isSim
              ? 'bg-blue-50 text-blue-700 border-blue-200'
              : 'bg-slate-100 text-slate-700 border-slate-300'
          }`}>
            SOURCE: {sourceLabel}
          </span>
          {isSim && onToggleBuzzerMute && (
            <button
              type="button"
              onClick={onToggleBuzzerMute}
              className="px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[10px] inline-flex items-center space-x-1"
              title={buzzerMuted ? 'Unmute Demo Mode audible alert' : 'Mute Demo Mode audible alert'}
            >
              {buzzerMuted ? <VolumeX className="w-3 h-3 text-slate-400" /> : <Volume2 className="w-3 h-3 text-blue-600" />}
              <span>{buzzerMuted ? 'MUTED' : 'AUDIO ON'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-4 space-y-3">
        {isSimAlertActive && (
          <div className="bg-rose-50 border border-rose-300 text-rose-900 rounded-md p-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center space-x-2">
              <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="font-mono font-bold">
                SIMULATED RED LED / BUZZER ACTIVE — Fault alert triggered in Demo Mode (Physical ESP32 hardware outputs NOT energized)
              </span>
            </div>
          </div>
        )}

        {!isSim && !outputs?.reported && (
          <div className="bg-slate-50 border border-slate-200 text-slate-600 rounded-md p-2.5 flex items-center space-x-2 text-[11px]">
            <Radio className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>
              <strong>PHYSICAL ESP32 LED / BUZZER:</strong> Current ESP32 firmware does not transmit GPIO output states in telemetry packets. Displaying <strong>NOT REPORTED</strong> rather than inferring from sensor anomalies.
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
          {/* Green LED */}
          <div className="bg-slate-50 border border-slate-200 rounded p-3 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <span className={`w-3.5 h-3.5 rounded-full border ${greenUi.circle}`} />
              <div>
                <div className="text-[10px] text-slate-500 font-semibold">GREEN LED</div>
                <div className="text-[10px] text-slate-400">GPIO 26</div>
              </div>
            </div>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${greenUi.badge}`}>
              {greenUi.label}
            </span>
          </div>

          {/* Yellow LED */}
          <div className="bg-slate-50 border border-slate-200 rounded p-3 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <span className={`w-3.5 h-3.5 rounded-full border ${yellowUi.circle}`} />
              <div>
                <div className="text-[10px] text-slate-500 font-semibold">YELLOW LED</div>
                <div className="text-[10px] text-slate-400">GPIO 27</div>
              </div>
            </div>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${yellowUi.badge}`}>
              {yellowUi.label}
            </span>
          </div>

          {/* Red LED */}
          <div className="bg-slate-50 border border-slate-200 rounded p-3 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <span className={`w-3.5 h-3.5 rounded-full border ${redUi.circle}`} />
              <div>
                <div className="text-[10px] text-slate-500 font-semibold">RED LED</div>
                <div className="text-[10px] text-slate-400">GPIO 33</div>
              </div>
            </div>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${redUi.badge}`}>
              {redUi.label}
            </span>
          </div>

          {/* Buzzer */}
          <div className={`border rounded p-3 flex items-center justify-between ${buzzerUi.box}`}>
            <div className="flex items-center space-x-2">
              <Volume2 className={`w-4 h-4 ${buzzerState === 'ACTIVE' ? 'text-rose-600 animate-bounce' : 'text-slate-400'}`} />
              <div>
                <div className="text-[10px] font-semibold">BUZZER</div>
                <div className="text-[10px] opacity-70">GPIO 25</div>
              </div>
            </div>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${buzzerUi.badge}`}>
              {buzzerUi.label}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

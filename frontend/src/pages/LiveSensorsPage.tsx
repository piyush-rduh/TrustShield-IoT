import React, { useState } from 'react';
import {
  Thermometer,
  Droplets,
  Gauge,
  Zap,
  Activity,
  Play,
  Pause
} from 'lucide-react';
import { TelemetryData } from '../types';
import { Sparkline } from '../components/Sparkline';

interface Props {
  telemetry: TelemetryData | null;
  history: TelemetryData[];
  online: boolean;
  simulationMode: boolean;
}

export const LiveSensorsPage: React.FC<Props> = ({
  telemetry,
  history,
  online,
  simulationMode
}) => {
  const [isPaused, setIsPaused] = useState(false);
  const [frozenSnapshot, setFrozenSnapshot] = useState<{
    telemetry: TelemetryData | null;
    history: TelemetryData[];
  } | null>(null);

  const togglePause = () => {
    if (!isPaused) {
      setFrozenSnapshot({ telemetry, history });
      setIsPaused(true);
    } else {
      setFrozenSnapshot(null);
      setIsPaused(false);
    }
  };

  const activeTelemetry = isPaused && frozenSnapshot ? frozenSnapshot.telemetry : telemetry;
  const activeHistory = isPaused && frozenSnapshot ? frozenSnapshot.history : history;

  // Sparkline data extractions (filter out nulls so disconnected sensors don't plot fake zeros)
  const dht1TempHist = activeHistory.filter(h => h.dht1_temp != null).map(h => h.dht1_temp as number);
  const dht1HumHist = activeHistory.filter(h => h.dht1_hum != null).map(h => h.dht1_hum as number);
  const dht2TempHist = activeHistory.filter(h => h.dht2_temp != null).map(h => h.dht2_temp as number);
  const dht2HumHist = activeHistory.filter(h => h.dht2_hum != null).map(h => h.dht2_hum as number);
  const bmpTempHist = activeHistory.filter(h => h.bmp_temp != null).map(h => h.bmp_temp as number);
  const bmpPressHist = activeHistory.filter(h => h.bmp_press != null).map(h => h.bmp_press as number);
  const voltHist = activeHistory.filter(h => h.ina_voltage != null).map(h => h.ina_voltage as number);
  const currHist = activeHistory.filter(h => h.ina_current != null).map(h => h.ina_current as number);
  const powerHist = activeHistory.filter(h => h.ina_power != null).map(h => h.ina_power as number);
  const vibHist = activeHistory.filter(h => h.mpu_vib_rms != null).map(h => h.mpu_vib_rms as number);

  return (
    <div className="space-y-4">
      {/* Top Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-white border border-slate-200 rounded p-3 shadow-xs">
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-sm font-bold text-slate-800 font-sans">
              {simulationMode ? 'Simulated Sensor Telemetry' : 'Live Physical Sensor Telemetry'}
            </h2>
            {simulationMode && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-bold">
                SIMULATED
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 font-medium">
            {simulationMode
              ? 'Virtual bench simulator stream sampled every 2000ms (isolated from hardware)'
              : 'Direct I2C and 1-Wire ESP32 hardware readings'}
          </p>
        </div>

        <div className="flex items-center space-x-2 text-xs">
          <button
            onClick={togglePause}
            className={`px-3 py-1.5 rounded font-mono font-medium flex items-center space-x-1 border ${
              isPaused
                ? 'bg-amber-50 text-amber-700 border-amber-300'
                : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
            }`}
          >
            {isPaused ? <Play className="w-3.5 h-3.5 mr-1" /> : <Pause className="w-3.5 h-3.5 mr-1" />}
            <span>{isPaused ? 'RESUME STREAM' : 'PAUSE STREAM'}</span>
          </button>

          <span className="text-slate-400">|</span>
          <span className="font-mono text-slate-500">
            Buffer: {activeHistory.length} samples
          </span>
        </div>
      </div>

      {/* Grid of Sensor Modules */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Module 1: DHT22 #1 */}
        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
          <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <Thermometer className="w-4 h-4 text-blue-600" />
              <span className="font-semibold text-xs text-slate-800">
                DHT22 #1 — Ambient Temperature & Humidity
              </span>
            </div>
            <span className="text-[10px] font-mono bg-slate-200 px-1.5 py-0.5 rounded text-slate-700">
              GPIO 4 (1-Wire)
            </span>
          </div>

          <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="border border-slate-100 p-2.5 rounded bg-slate-50/50">
              <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
                <span>TEMPERATURE</span>
                <span className="font-mono text-[10px] text-slate-400">Target: 20-30°C</span>
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900 mb-2">
                {activeTelemetry?.dht1_temp != null ? `${activeTelemetry.dht1_temp}°C` : (
                  <span className="text-rose-500 text-sm">{online ? 'SENSOR FAULT / OFFLINE' : 'AWAITING DATA'}</span>
                )}
              </div>
              <Sparkline data={dht1TempHist} strokeColor="#2563eb" unit="°C" />
            </div>

            <div className="border border-slate-100 p-2.5 rounded bg-slate-50/50">
              <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
                <span>HUMIDITY</span>
                <span className="font-mono text-[10px] text-slate-400">Target: 30-70%</span>
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900 mb-2">
                {activeTelemetry?.dht1_hum != null ? `${activeTelemetry.dht1_hum}%` : (
                  <span className="text-rose-500 text-sm">{online ? 'SENSOR FAULT / OFFLINE' : 'AWAITING DATA'}</span>
                )}
              </div>
              <Sparkline data={dht1HumHist} strokeColor="#0891b2" unit="%" />
            </div>
          </div>
        </div>

        {/* Module 2: DHT22 #2 (Peer Sensor) */}
        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
          <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <Droplets className="w-4 h-4 text-emerald-600" />
              <span className="font-semibold text-xs text-slate-800">
                DHT22 #2 — Redundant Peer Sensor
              </span>
            </div>
            <span className="text-[10px] font-mono bg-slate-200 px-1.5 py-0.5 rounded text-slate-700">
              GPIO 5 (1-Wire)
            </span>
          </div>

          <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="border border-slate-100 p-2.5 rounded bg-slate-50/50">
              <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
                <span>TEMPERATURE (PEER)</span>
                <span className="font-mono text-[10px] text-slate-400">Target: 20-30°C</span>
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900 mb-2">
                {activeTelemetry?.dht2_temp != null ? `${activeTelemetry.dht2_temp}°C` : (
                  <span className="text-rose-500 text-sm">{online ? 'SENSOR FAULT / OFFLINE' : 'AWAITING DATA'}</span>
                )}
              </div>
              <Sparkline data={dht2TempHist} strokeColor="#059669" unit="°C" />
            </div>

            <div className="border border-slate-100 p-2.5 rounded bg-slate-50/50">
              <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
                <span>HUMIDITY (PEER)</span>
                <span className="font-mono text-[10px] text-slate-400">Target: 30-70%</span>
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900 mb-2">
                {activeTelemetry?.dht2_hum != null ? `${activeTelemetry.dht2_hum}%` : (
                  <span className="text-rose-500 text-sm">{online ? 'SENSOR FAULT / OFFLINE' : 'AWAITING DATA'}</span>
                )}
              </div>
              <Sparkline data={dht2HumHist} strokeColor="#0d9488" unit="%" />
            </div>
          </div>
        </div>

        {/* Module 3: BMP280 Barometric & Thermal */}
        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
          <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <Gauge className="w-4 h-4 text-purple-600" />
              <span className="font-semibold text-xs text-slate-800">
                BMP280 — Atmospheric Pressure & Temperature
              </span>
            </div>
            <span className="text-[10px] font-mono bg-slate-200 px-1.5 py-0.5 rounded text-slate-700">
              I2C (0x76 / 0x77)
            </span>
          </div>

          <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="border border-slate-100 p-2.5 rounded bg-slate-50/50">
              <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
                <span>PRESSURE</span>
                <span className="font-mono text-[10px] text-slate-400">Nominal: ~1013 hPa</span>
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900 mb-2">
                {activeTelemetry?.bmp_press != null ? `${activeTelemetry.bmp_press} hPa` : (
                  <span className="text-rose-500 text-sm">{online ? 'SENSOR FAULT / OFFLINE' : 'AWAITING DATA'}</span>
                )}
              </div>
              <Sparkline data={bmpPressHist} strokeColor="#9333ea" unit=" hPa" />
            </div>

            <div className="border border-slate-100 p-2.5 rounded bg-slate-50/50">
              <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
                <span>BMP TEMPERATURE</span>
                <span className="font-mono text-[10px] text-slate-400">Cross-Check Ref</span>
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900 mb-2">
                {activeTelemetry?.bmp_temp != null ? `${activeTelemetry.bmp_temp}°C` : (
                  <span className="text-rose-500 text-sm">{online ? 'SENSOR FAULT / OFFLINE' : 'AWAITING DATA'}</span>
                )}
              </div>
              <Sparkline data={bmpTempHist} strokeColor="#7c3aed" unit="°C" />
            </div>
          </div>
        </div>

        {/* Module 4: INA219 Voltage, Current & Power */}
        <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
          <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <Zap className="w-4 h-4 text-amber-600" />
              <span className="font-semibold text-xs text-slate-800">
                INA219 — High-Side DC Power & Motor Monitor
              </span>
            </div>
            <span className="text-[10px] font-mono bg-slate-200 px-1.5 py-0.5 rounded text-slate-700">
              I2C (0x40)
            </span>
          </div>

          <div className="p-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="border border-slate-100 p-2 rounded bg-slate-50/50">
              <div className="text-[11px] text-slate-500 font-medium">BUS VOLTAGE</div>
              <div className="text-xl font-bold font-mono text-slate-900 my-1">
                {activeTelemetry?.ina_voltage != null ? `${activeTelemetry.ina_voltage}V` : '--'}
              </div>
              <Sparkline data={voltHist} strokeColor="#d97706" height={42} unit="V" />
            </div>

            <div className="border border-slate-100 p-2 rounded bg-slate-50/50">
              <div className="text-[11px] text-slate-500 font-medium">CURRENT</div>
              <div className="text-xl font-bold font-mono text-slate-900 my-1">
                {activeTelemetry?.ina_current != null ? `${activeTelemetry.ina_current}A` : '--'}
              </div>
              <Sparkline data={currHist} strokeColor="#ea580c" height={42} unit="A" />
            </div>

            <div className="border border-slate-100 p-2 rounded bg-slate-50/50">
              <div className="text-[11px] text-slate-500 font-medium">POWER DRAW</div>
              <div className="text-xl font-bold font-mono text-slate-900 my-1">
                {activeTelemetry?.ina_power != null ? `${activeTelemetry.ina_power}W` : '--'}
              </div>
              <Sparkline data={powerHist} strokeColor="#b45309" height={42} unit="W" />
            </div>
          </div>
        </div>
      </div>

      {/* Module 5: MPU6050 3-Axis Accel & Vibration RMS */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
        <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <Activity className="w-4 h-4 text-rose-600" />
            <span className="font-semibold text-xs text-slate-800">
              MPU6050 — 6-DoF Kinematics & Mechanical Vibration RMS
            </span>
          </div>
          <span className="text-[10px] font-mono bg-slate-200 px-1.5 py-0.5 rounded text-slate-700">
            I2C (0x68)
          </span>
        </div>

        <div className="p-3 grid grid-cols-1 md:grid-cols-4 gap-3">
          {/* Vibration RMS */}
          <div className="border border-slate-100 p-2.5 rounded bg-slate-50/50 md:col-span-2">
            <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
              <span>MECHANICAL VIBRATION INDEX (RMS)</span>
              <span className="font-mono text-[10px] text-slate-400">Limit: &lt; 0.45g</span>
            </div>
            <div className="text-3xl font-bold font-mono text-slate-900 mb-2">
              {activeTelemetry?.mpu_vib_rms != null ? `${activeTelemetry.mpu_vib_rms} g` : (
                <span className="text-rose-500 text-sm">{online ? 'SENSOR FAULT / OFFLINE' : 'AWAITING DATA'}</span>
              )}
            </div>
            <Sparkline data={vibHist} strokeColor="#dc2626" unit="g" />
          </div>

          {/* 3-Axis Acceleration */}
          <div className="border border-slate-100 p-2.5 rounded bg-slate-50/50">
            <div className="text-xs text-slate-500 font-medium mb-2">3-AXIS ACCELERATION</div>
            <div className="space-y-1.5 text-xs font-mono">
              <div className="flex justify-between items-center bg-white px-2 py-1 rounded border border-slate-100">
                <span className="text-slate-500 font-bold">X-Axis:</span>
                <span className="font-semibold text-slate-800">{activeTelemetry?.mpu_ax ?? '--'} g</span>
              </div>
              <div className="flex justify-between items-center bg-white px-2 py-1 rounded border border-slate-100">
                <span className="text-slate-500 font-bold">Y-Axis:</span>
                <span className="font-semibold text-slate-800">{activeTelemetry?.mpu_ay ?? '--'} g</span>
              </div>
              <div className="flex justify-between items-center bg-white px-2 py-1 rounded border border-slate-100">
                <span className="text-slate-500 font-bold">Z-Axis:</span>
                <span className="font-semibold text-slate-800">{activeTelemetry?.mpu_az ?? '--'} g</span>
              </div>
            </div>
          </div>

          {/* Gyroscope Rates */}
          <div className="border border-slate-100 p-2.5 rounded bg-slate-50/50">
            <div className="text-xs text-slate-500 font-medium mb-2">GYROSCOPE ANGULAR RATE</div>
            <div className="space-y-1.5 text-xs font-mono">
              <div className="flex justify-between items-center bg-white px-2 py-1 rounded border border-slate-100">
                <span className="text-slate-500 font-bold">GX:</span>
                <span className="font-semibold text-slate-800">{activeTelemetry?.mpu_gx ?? '--'} °/s</span>
              </div>
              <div className="flex justify-between items-center bg-white px-2 py-1 rounded border border-slate-100">
                <span className="text-slate-500 font-bold">GY:</span>
                <span className="font-semibold text-slate-800">{activeTelemetry?.mpu_gy ?? '--'} °/s</span>
              </div>
              <div className="flex justify-between items-center bg-white px-2 py-1 rounded border border-slate-100">
                <span className="text-slate-500 font-bold">GZ:</span>
                <span className="font-semibold text-slate-800">{activeTelemetry?.mpu_gz ?? '--'} °/s</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

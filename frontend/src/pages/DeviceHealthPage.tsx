import React from 'react';
import {
  Cpu,
  Wifi,
  HardDrive,
  Clock,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Activity,
  Server
} from 'lucide-react';
import { DeviceHealth, TelemetryData } from '../types';
import { InteractiveLineChart } from '../components/InteractiveLineChart';

interface Props {
  health: DeviceHealth | null;
  healthHistory: DeviceHealth[];
  online: boolean;
  simulationMode: boolean;
  telemetry: TelemetryData | null;
  secondsSinceLastPacket: number;
}

export const DeviceHealthPage: React.FC<Props> = ({
  health,
  healthHistory,
  online,
  simulationMode,
  telemetry,
  secondsSinceLastPacket
}) => {
  const rssi = online ? (telemetry?.wifi_rssi ?? health?.rssi ?? null) : null;
  let signalQuality = 'OFFLINE';
  let signalBarColor = 'bg-slate-300';
  if (rssi !== null) {
    signalQuality = 'EXCELLENT';
    signalBarColor = 'bg-emerald-500';
    if (rssi < -75) {
      signalQuality = 'WEAK';
      signalBarColor = 'bg-rose-500';
    } else if (rssi < -65) {
      signalQuality = 'FAIR';
      signalBarColor = 'bg-amber-500';
    }
  }

  const freeHeap = online ? (telemetry?.heap_free ?? health?.heap_free ?? null) : null;
  const loopTime = online ? (telemetry?.loop_time_ms ?? health?.loop_time_ms ?? null) : null;

  const sensorStates = [
    { name: 'DHT22 #1', pin: 'GPIO 4', online: Boolean(online && telemetry?.dht1_temp !== null), desc: 'One-Wire Ambient Temp & Humidity' },
    { name: 'DHT22 #2', pin: 'GPIO 16', online: Boolean(online && telemetry?.dht2_temp !== null), desc: 'One-Wire Redundant Peer Temp' },
    { name: 'BMP280', pin: 'I2C (0x76)', online: Boolean(online && telemetry?.bmp_temp !== null), desc: 'Barometric Atmospheric Pressure' },
    { name: 'INA219', pin: 'I2C (0x40)', online: Boolean(online && telemetry?.ina_voltage !== null), desc: 'Bus Voltage, Current & Power (Path pending)' },
    { name: 'MPU6050', pin: 'I2C (0x68)', online: Boolean(online && telemetry?.mpu_ax !== null), desc: '6-DoF Kinematics & Vibration RMS' },
    { name: 'SH1106 OLED', pin: 'I2C (0x3C)', online: online, desc: '128x64 Industrial Monochromatic Display' },
    { name: 'Status LEDs', pin: 'Planned (TBD)', online: false, desc: 'Tri-color Trust State Indicators (Planned)' },
    { name: 'Piezo Buzzer', pin: 'Planned (TBD)', online: false, desc: 'Audio Annunciator (Planned)' },
    { name: 'L293D / DC Motor', pin: 'Planned (TBD)', online: false, desc: '12V DC Motor Driver Actuator (Unconfirmed)' }
  ];

  return (
    <div className="space-y-4">
      {/* Overview Banner */}
      <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <Cpu className="w-5 h-5 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-800 font-sans">
                ESP32 Hardware Diagnostics & Bus Health
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl">
              Monitors low-level microcontroller health, WiFi RSSI signal strength, free SRAM heap,
              firmware loop latency, and I2C/One-Wire communication errors.
            </p>
          </div>

          <div className="flex items-center space-x-2 font-mono text-xs">
            <span className="text-slate-500">LAST HEARTBEAT:</span>
            <span className="font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded border border-slate-200">
              {secondsSinceLastPacket < 9999 ? `${secondsSinceLastPacket}s ago` : 'NO DATA'}
            </span>
          </div>
        </div>
      </div>

      {/* Diagnostics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Device Status */}
        <div className="bg-white border border-slate-200 rounded p-3.5 shadow-xs">
          <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
            <span className="font-medium">CONTROLLER STATUS</span>
            <Server className="w-4 h-4 text-slate-400" />
          </div>
          <div className="flex items-center space-x-2 my-1">
            <span className={`w-3 h-3 rounded-full ${online ? 'bg-emerald-500' : 'bg-rose-500'}`} />
            <span className="text-base font-bold font-mono text-slate-900">
              {online ? (simulationMode ? 'SIMULATED BENCH' : 'ONLINE (VERIFIED)') : 'OFFLINE'}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 font-mono">
            Target: ESP32-WROOM-32
          </div>
        </div>

        {/* WiFi Signal RSSI */}
        <div className="bg-white border border-slate-200 rounded p-3.5 shadow-xs">
          <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
            <span className="font-medium">WIFI RSSI SIGNAL</span>
            <Wifi className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-bold font-mono text-slate-900 my-1">
            {rssi !== null ? `${rssi} dBm` : '—'}
          </div>
          <div className="flex items-center space-x-2 text-[11px] font-mono">
            <span className={`w-2 h-2 rounded-full ${signalBarColor}`} />
            <span className="text-slate-600 font-semibold">{signalQuality}</span>
          </div>
        </div>

        {/* Free Heap Memory */}
        <div className="bg-white border border-slate-200 rounded p-3.5 shadow-xs">
          <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
            <span className="font-medium">ESP32 SRAM FREE HEAP</span>
            <HardDrive className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-bold font-mono text-slate-900 my-1">
            {freeHeap !== null ? `${(freeHeap / 1024).toFixed(1)} KB` : '—'}
          </div>
          <div className="text-[11px] text-slate-500 font-mono">
            Total SRAM: ~320 KB {freeHeap !== null ? '(Healthy)' : '(Awaiting device)'}
          </div>
        </div>

        {/* Firmware Loop Latency */}
        <div className="bg-white border border-slate-200 rounded p-3.5 shadow-xs">
          <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
            <span className="font-medium">MAIN LOOP EXEC TIME</span>
            <Activity className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-bold font-mono text-slate-900 my-1">
            {loopTime !== null ? `${loopTime} ms` : '—'}
          </div>
          <div className="text-[11px] text-slate-500 font-mono">
            Uptime Packets: #{telemetry?.seq ?? 0} | Interval: 2000 ms
          </div>
        </div>
      </div>

      {/* Historical Diagnostic Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
          <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono mb-2">
            Wi-Fi RSSI & Loop Latency History
          </h3>
          <InteractiveLineChart
            data={healthHistory.map(h => ({
              label: h.timestamp ? new Date(h.timestamp * 1000).toLocaleTimeString() : '—',
              value: h.rssi ?? 0,
              secondaryValue: h.loop_time_ms ?? 0
            }))}
            primaryLabel="Wi-Fi RSSI (dBm)"
            primaryColor="#2563eb"
            secondaryLabel="Loop Time (ms)"
            secondaryColor="#d97706"
            unit=" dBm"
            secondaryUnit=" ms"
            height={170}
            emptyMessage="Awaiting device health history..."
          />
        </div>

        <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
          <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono mb-2">
            ESP32 Free SRAM Heap History (KB)
          </h3>
          <InteractiveLineChart
            data={healthHistory.map(h => ({
              label: h.timestamp ? new Date(h.timestamp * 1000).toLocaleTimeString() : '—',
              value: Number(((h.heap_free ?? 0) / 1024).toFixed(1))
            }))}
            primaryLabel="Free Heap (KB)"
            primaryColor="#059669"
            unit=" KB"
            height={170}
            emptyMessage="Awaiting SRAM heap history..."
          />
        </div>
      </div>

      {/* Sensor Subsystem Diagnostic Roster */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
          <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
            Hardware Bus Wiring & Peripheral Connectivity Roster
          </h3>
          <span className="text-[11px] text-slate-500 font-mono">
            ESP32 Pins: GPIO 4, 16, 18, 19, 21, 22, 23, 25, 26, 27
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left industrial-table font-mono text-xs">
            <thead>
              <tr>
                <th>PERIPHERAL / SENSOR</th>
                <th>PHYSICAL PIN / BUS</th>
                <th>STATUS</th>
                <th>HARDWARE ROLE & PROTOCOL</th>
              </tr>
            </thead>
            <tbody>
              {sensorStates.map(s => (
                <tr key={s.name}>
                  <td className="font-bold text-slate-900">{s.name}</td>
                  <td className="text-slate-600">{s.pin}</td>
                  <td>
                    {s.online ? (
                      <span className="inline-flex items-center text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-bold text-[10px]">
                        <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" /> READY
                      </span>
                    ) : (
                      <span className="inline-flex items-center text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 font-bold text-[10px]">
                        <XCircle className="w-3 h-3 mr-1 text-rose-600" /> OFFLINE / BUS ERROR
                      </span>
                    )}
                  </td>
                  <td className="font-sans text-xs text-slate-600">{s.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

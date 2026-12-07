import React from 'react';
import {
  Cpu,
  Thermometer,
  Gauge,
  Monitor,
  Zap,
  Activity,
  Lightbulb,
  Volume2,
  Cog,
  ArrowRight,
  Layers
} from 'lucide-react';
import {
  TelemetryData,
  TrustReport,
  DeviceHealth,
  MotorMonitoringData,
  HardwareOutputsData
} from '../types';
import { InteractiveLineChart } from '../components/InteractiveLineChart';
import { MotorMonitoringCard } from '../components/MotorMonitoringCard';
import { HardwareOutputsCard } from '../components/HardwareOutputsCard';
import { PageId } from '../components/Sidebar';

interface Props {
  online: boolean;
  simulationMode: boolean;
  telemetry: TelemetryData | null;
  trust: TrustReport | null;
  health: DeviceHealth | null;
  healthHistory: DeviceHealth[];
  motor: MotorMonitoringData | null;
  hardwareOutputs: HardwareOutputsData | null;
  buzzerMuted: boolean;
  onToggleBuzzerMute: () => void;
  secondsSinceLastPacket: number;
  onNavigate?: (page: PageId) => void;
}

export const HardwareArchitecturePage: React.FC<Props> = ({
  online,
  simulationMode,
  telemetry,
  trust,
  health,
  healthHistory,
  motor,
  hardwareOutputs,
  buzzerMuted,
  onToggleBuzzerMute,
  secondsSinceLastPacket,
  onNavigate
}) => {
  const lastUpdateStr = telemetry?.timestamp
    ? new Date(telemetry.timestamp * 1000).toLocaleTimeString()
    : 'No hardware packet received';

  const hardwareStatusTable = [
    { component: 'ESP32 Dev Module', status: 'Connected', stage: 'INTEGRATED', bus: 'Wi-Fi / I2C / 1-Wire', note: 'Main controller transmitting live telemetry over Wi-Fi' },
    { component: 'DHT22 × 2', status: 'Connected', stage: 'INTEGRATED', bus: 'GPIO 4, 5 (1-Wire)', note: 'Dual redundant sensors connected for cross-sensor consensus' },
    { component: 'BMP280', status: 'Connected', stage: 'INTEGRATED', bus: 'I2C (0x76 / 0x77)', note: 'Barometric pressure & reference temperature active' },
    { component: 'SH1106 OLED', status: 'Connected', stage: 'INTEGRATED', bus: 'I2C (0x3C)', note: '128×64 local diagnostic display active' },
    { component: 'INA219', status: 'Optional / Bus sense', stage: 'DETECTED', bus: 'I2C (0x40)', note: 'Bus voltage, current & power monitoring' },
    { component: 'MPU6050', status: 'Connected', stage: 'INTEGRATED', bus: 'I2C (0x68)', note: '6-DoF accel/gyro & vibration RMS active' },
    { component: 'LEDs × 3', status: 'GPIO Mapped', stage: 'TESTED', bus: 'GPIO 26 (G), 27 (Y), 33 (R)', note: 'Local trust & fault status LEDs (firmware reporting optional)' },
    { component: 'Piezo Buzzer', status: 'GPIO Mapped', stage: 'TESTED', bus: 'GPIO 25 (Tone)', note: 'Audio alert output (firmware reporting optional)' },
    { component: 'Motor Driver + DC Motor', status: 'Safety Interlocked', stage: 'TESTED', bus: 'GPIO 19 (IN1), 23 (IN2)', note: 'Electromechanical actuator guarded by safety interlock; rotation unconfirmed without encoder' }
  ];

  const componentCards = [
    {
      name: 'ESP32 Dev Module',
      icon: <Cpu className="w-4 h-4 text-blue-600" />,
      status: 'Selected',
      connection: '— (Main Controller)',
      measurements: 'Wi-Fi RSSI, Free SRAM Heap, Loop Latency, System Uptime',
      health: online ? (simulationMode ? 'SIMULATED' : 'ONLINE') : 'AWAITING HARDWARE',
      liveValue: online && telemetry ? `${telemetry.heap_free ?? '—'} B free | ${telemetry.wifi_rssi ?? '—'} dBm` : '—'
    },
    {
      name: 'DHT22 × 2',
      icon: <Thermometer className="w-4 h-4 text-emerald-600" />,
      status: 'Connected',
      connection: 'GPIO 4, 16 (1-Wire)',
      measurements: 'Ambient Temperature (°C), Relative Humidity (%) × 2 Peers',
      health: online && telemetry && telemetry.dht1_temp != null ? (trust?.sensors?.dht1?.state ?? 'ONLINE') : 'AWAITING DATA',
      liveValue: online && telemetry && telemetry.dht1_temp != null
        ? `#1: ${telemetry.dht1_temp}°C / ${telemetry.dht1_hum ?? '--'}% | #2: ${telemetry.dht2_temp ?? '--'}°C / ${telemetry.dht2_hum ?? '--'}%`
        : '—'
    },
    {
      name: 'BMP280',
      icon: <Gauge className="w-4 h-4 text-indigo-600" />,
      status: 'Tested',
      connection: 'I2C (0x76)',
      measurements: 'Atmospheric Pressure (hPa), Reference Temperature (°C)',
      health: online && telemetry && telemetry.bmp_press != null ? (trust?.sensors?.bmp280?.state ?? 'ONLINE') : 'TESTED (OFFLINE)',
      liveValue: online && telemetry && telemetry.bmp_press != null ? `${telemetry.bmp_press} hPa | ${telemetry.bmp_temp ?? '--'}°C` : '—'
    },
    {
      name: 'SH1106 OLED',
      icon: <Monitor className="w-4 h-4 text-slate-700" />,
      status: 'Detected and tested',
      connection: 'I2C (0x3C)',
      measurements: 'Local 128×64 status display (trust state, IP, alerts)',
      health: online ? 'ACTIVE' : 'TESTED (OFFLINE)',
      liveValue: online ? 'Displaying local telemetry' : 'Standby'
    },
    {
      name: 'INA219',
      icon: <Zap className="w-4 h-4 text-amber-600" />,
      status: 'Detected; full measurement path pending',
      connection: 'I2C (0x40)',
      measurements: 'Bus Voltage (V), Load Current (A), Power (W)',
      health: online && telemetry && telemetry.ina_voltage != null ? (trust?.sensors?.ina219?.state ?? 'ONLINE') : 'PATH PENDING',
      liveValue: online && telemetry && telemetry.ina_voltage != null
        ? `${telemetry.ina_voltage}V | ${telemetry.ina_current ?? '--'}A | ${telemetry.ina_power ?? '--'}W`
        : '—'
    },
    {
      name: 'MPU6050',
      icon: <Activity className="w-4 h-4 text-purple-600" />,
      status: 'Tested; readings working',
      connection: 'I2C (0x68)',
      measurements: 'Accel X/Y/Z (g), Gyro X/Y/Z (°/s), Vibration RMS (g)',
      health: online && telemetry && telemetry.mpu_ax != null ? (trust?.sensors?.mpu6050?.state ?? 'ONLINE') : 'TESTED (OFFLINE)',
      liveValue: online && telemetry && telemetry.mpu_vib_rms != null ? `${telemetry.mpu_vib_rms} g RMS` : '—'
    },
    {
      name: 'LEDs × 3',
      icon: <Lightbulb className="w-4 h-4 text-amber-500" />,
      status: simulationMode ? 'Simulated Active' : (hardwareOutputs?.reported ? 'Reported' : 'GPIO 26 / 27 / 33'),
      connection: 'GPIO 26 (G), 27 (Y), 33 (R)',
      measurements: 'Visual status indication (Normal / Suspect / Untrusted)',
      health: simulationMode ? (hardwareOutputs?.condition ?? 'SIMULATED') : (hardwareOutputs?.reported ? 'REPORTED' : 'NOT REPORTED'),
      liveValue: `G:${hardwareOutputs?.greenLed ?? 'N/R'} · Y:${hardwareOutputs?.yellowLed ?? 'N/R'} · R:${hardwareOutputs?.redLed ?? 'N/R'}`
    },
    {
      name: 'Piezo Buzzer',
      icon: <Volume2 className="w-4 h-4 text-rose-500" />,
      status: simulationMode ? 'Simulated Active' : (hardwareOutputs?.reported ? 'Reported' : 'GPIO 25 (Tone)'),
      connection: 'GPIO 25',
      measurements: 'Audio alerts for critical anomalies & tamper events',
      health: simulationMode ? (hardwareOutputs?.buzzer ?? 'INACTIVE') : (hardwareOutputs?.reported ? 'REPORTED' : 'NOT REPORTED'),
      liveValue: `Buzzer: ${hardwareOutputs?.buzzer ?? 'NOT REPORTED'}`
    },
    {
      name: 'Motor Driver + DC Motor',
      icon: <Cog className="w-4 h-4 text-slate-600" />,
      status: motor?.status ?? (simulationMode ? 'STOPPED' : 'UNKNOWN'),
      connection: 'GPIO 19 (IN1), GPIO 23 (IN2)',
      measurements: 'Electromechanical response (interlock-guarded)',
      health: motor?.health ?? 'NORMAL',
      liveValue: motor?.confirmationMessage || `Dir: ${motor?.direction ?? 'NONE'} | Cmd: ${motor?.lastCommand ?? 'NONE'}`
    }
  ];

  const getTierBadge = (stage: string) => {
    const styles: Record<string, string> = {
      SELECTED: 'bg-slate-100 text-slate-700 border-slate-300',
      PLANNED: 'bg-slate-100 text-slate-600 border-slate-200',
      DETECTED: 'bg-amber-50 text-amber-700 border-amber-200',
      TESTED: 'bg-blue-50 text-blue-700 border-blue-200',
      INTEGRATED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      OPERATIONAL: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      'NOT COMMISSIONED': 'bg-rose-50 text-rose-700 border-rose-200'
    };
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${styles[stage] || styles.PLANNED}`}>
        {stage}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <Layers className="w-5 h-5 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-800 font-sans">
                Hardware Status & System Architecture
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-3xl">
              End-to-end hardware topology, commissioning matrix, and individual component monitoring.
              Clearly separates individually tested bench modules from fully integrated paths and planned actuators.
            </p>
          </div>
          <div className="text-xs font-mono bg-slate-50 border border-slate-200 px-3 py-1.5 rounded text-slate-600">
            Last Telemetry: <strong className="text-slate-800">{lastUpdateStr}</strong>
          </div>
        </div>
      </div>

      {/* Live Hardware / Simulated Outputs & Motor Diagnostics */}
      <HardwareOutputsCard
        outputs={hardwareOutputs}
        simulationMode={simulationMode}
        buzzerMuted={buzzerMuted}
        onToggleBuzzerMute={onToggleBuzzerMute}
      />

      <MotorMonitoringCard
        motor={motor}
        telemetry={telemetry}
        simulationMode={simulationMode}
        online={online}
        compact={false}
        onNavigateToDetails={onNavigate ? () => onNavigate('powershield') : undefined}
      />

      {/* Visual Architecture Diagram */}
      <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
        <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono mb-3">
          System Architecture & Signal Flow
        </h3>

        {/* Main Telemetry Pipeline */}
        <div className="bg-slate-50 border border-slate-200 rounded p-4 space-y-4">
          <div>
            <div className="text-[10px] font-mono text-slate-500 uppercase mb-2 font-semibold">
              Primary Sensing & Trust Pipeline
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <div className="px-3 py-2 bg-slate-900 text-white rounded font-bold shadow-xs">
                ESP32 Dev Module
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="px-3 py-2 bg-white border border-blue-300 text-blue-900 rounded font-semibold shadow-xs">
                Sensors (DHT22×2, BMP280, INA219, MPU6050)
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="px-3 py-2 bg-white border border-emerald-300 text-emerald-900 rounded font-semibold shadow-xs">
                SensorTrust Engine
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="px-3 py-2 bg-white border border-amber-300 text-amber-900 rounded font-semibold shadow-xs">
                Anomaly Detection
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="px-3 py-2 bg-blue-600 text-white rounded font-bold shadow-xs">
                Dashboard
              </div>
            </div>
          </div>

          {/* Actuator & Alert Branches */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-slate-200">
            <div className="bg-white border border-slate-200 rounded p-3">
              <div className="text-[10px] font-mono text-slate-500 uppercase mb-2 font-semibold">
                Electromechanical Response Path (Safety Interlocked)
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="px-2.5 py-1 bg-slate-800 text-white rounded font-semibold">ESP32</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-800 rounded">
                  L293D Driver
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="px-2.5 py-1 bg-slate-100 border border-slate-300 text-slate-700 rounded">
                  DC Motor (Unconfirmed)
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded p-3">
              <div className="text-[10px] font-mono text-slate-500 uppercase mb-2 font-semibold">
                Local Display & Alert Annunciation
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="px-2.5 py-1 bg-slate-800 text-white rounded font-semibold">ESP32</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="px-2.5 py-1 bg-slate-100 border border-slate-300 text-slate-700 rounded">
                  LEDs × 3 + Piezo Buzzer (Planned)
                </span>
                <span className="text-slate-300">|</span>
                <span className="px-2.5 py-1 bg-blue-50 border border-blue-200 text-blue-800 rounded">
                  SH1106 OLED (0x3C)
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Hardware Commissioning Status Table */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
            Hardware Commissioning & Integration Matrix
          </h3>
          <div className="flex flex-wrap gap-2 text-[10px] font-mono">
            <span className="text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
              Individually Tested: 3
            </span>
            <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              Connected / Core: 2
            </span>
            <span className="text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
              Planned / Pending: 5
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-mono text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2.5">Component</th>
                <th className="px-4 py-2.5">Initial / Current Status</th>
                <th className="px-4 py-2.5">Integration Stage</th>
                <th className="px-4 py-2.5">Bus / Pin</th>
                <th className="px-4 py-2.5">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hardwareStatusTable.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{row.component}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-800">{row.status}</td>
                  <td className="px-4 py-2.5">{getTierBadge(row.stage)}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-600">{row.bus}</td>
                  <td className="px-4 py-2.5 text-slate-500">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ESP32 Device Diagnostics & I2C Roster (Part 10) */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-800 uppercase tracking-wider font-mono">
            ESP32 Diagnostics & I2C Device Roster
          </h3>
          <span className="text-xs font-mono text-slate-500">
            Last Communication: {secondsSinceLastPacket < 9999 ? `${secondsSinceLastPacket}s ago` : 'NO DATA'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs font-mono">
          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <div className="text-[10px] text-slate-400">WIFI RSSI</div>
            <div className="font-bold text-slate-900 mt-0.5">
              {online && (telemetry?.wifi_rssi ?? health?.rssi) != null ? `${telemetry?.wifi_rssi ?? health?.rssi} dBm` : '—'}
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <div className="text-[10px] text-slate-400">FREE SRAM HEAP</div>
            <div className="font-bold text-slate-900 mt-0.5">
              {online && (telemetry?.heap_free ?? health?.heap_free) != null ? `${(((telemetry?.heap_free ?? health?.heap_free) || 0) / 1024).toFixed(1)} KB` : '—'}
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <div className="text-[10px] text-slate-400">LOOP LATENCY</div>
            <div className="font-bold text-slate-900 mt-0.5">
              {online && (telemetry?.loop_time_ms ?? health?.loop_time_ms) != null ? `${telemetry?.loop_time_ms ?? health?.loop_time_ms} ms` : '—'}
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
            <div className="text-[10px] text-slate-400">UPTIME PACKETS</div>
            <div className="font-bold text-slate-900 mt-0.5">
              {online && telemetry?.seq != null ? `#${telemetry.seq}` : '—'}
            </div>
          </div>
          <div className="col-span-2 bg-slate-50 border border-slate-200 rounded p-2.5">
            <div className="text-[10px] text-slate-400">I2C DEVICE ROSTER</div>
            <div className="font-semibold text-slate-800 mt-0.5">
              0x3C (OLED) · 0x40 (INA219) · 0x68 (MPU6050) · 0x76 (BMP280)
            </div>
          </div>
        </div>

        <InteractiveLineChart
          data={healthHistory.map(h => ({
            label: h.timestamp ? new Date(h.timestamp * 1000).toLocaleTimeString() : '—',
            value: h.rssi ?? 0,
            secondaryValue: h.loop_time_ms ?? 0
          }))}
          primaryLabel="Wi-Fi RSSI (dBm)"
          primaryColor="#2563eb"
          secondaryLabel="Loop Latency (ms)"
          secondaryColor="#d97706"
          unit=" dBm"
          secondaryUnit=" ms"
          height={160}
          emptyMessage="Awaiting ESP32 health history..."
        />
      </div>

      {/* Individual Component Monitoring Cards (All 9 Components) */}
      <div>
        <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono mb-2.5">
          Individual Hardware Component Monitors (9 Modules)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {componentCards.map((comp, idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded p-3.5 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center space-x-2">
                    <div className="p-1.5 bg-slate-100 rounded">{comp.icon}</div>
                    <div>
                      <div className="font-bold text-xs text-slate-900">{comp.name}</div>
                      <div className="text-[10px] font-mono text-slate-500">{comp.connection}</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                    {comp.health}
                  </span>
                </div>

                <div className="text-[11px] text-slate-600 mb-2">
                  <span className="font-semibold text-slate-700">Status:</span> {comp.status}
                </div>
                <div className="text-[11px] text-slate-500 mb-2">
                  <span className="font-semibold text-slate-700">Provides:</span> {comp.measurements}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 text-[10px] font-mono flex items-center justify-between text-slate-500">
                <span className="truncate max-w-[180px]" title={comp.liveValue}>
                  {comp.liveValue}
                </span>
                <span className="shrink-0">{online ? lastUpdateStr : 'No live packet'}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

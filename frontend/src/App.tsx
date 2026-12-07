import React, { useState, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { Sidebar, PageId } from './components/Sidebar';
import { OverviewPage } from './pages/OverviewPage';
import { HardwareArchitecturePage } from './pages/HardwareArchitecturePage';
import { LiveSensorsPage } from './pages/LiveSensorsPage';
import { SensorTruthPage } from './pages/SensorTruthPage';
import { PredictiveHealthPage } from './pages/PredictiveHealthPage';
import { PowerShieldPage } from './pages/PowerShieldPage';
import { AnomalyDetectionPage } from './pages/AnomalyDetectionPage';
import { HistoryReportsPage } from './pages/HistoryReportsPage';
import { SettingsPage } from './pages/SettingsPage';

import {
  TelemetryData,
  TrustReport,
  ConsistencyEvaluation,
  AnomalyItem,
  SecurityEvent,
  DeviceHealth,
  BaselineMetric,
  SystemSettings,
  TrustHistoryItem,
  PredictiveReport,
  MaintenanceLog,
  MotorMonitoringData,
  HardwareOutputsData
} from './types';
import { playSimulatedBuzzerAlert } from './utils/demoAudio';

const API_BASE = 'http://localhost:3001/api';
const WS_URL = 'ws://localhost:3001/ws';

export function App() {
  const [activePage, setActivePage] = useState<PageId>('overview');
  const [online, setOnline] = useState<boolean>(false);
  const [simulationMode, setSimulationMode] = useState<boolean>(false);
  const [demoRunning, setDemoRunning] = useState<boolean>(false);
  const [connectionState, setConnectionState] = useState<string>('WAITING FOR DEVICE');
  const [secondsSinceLastPacket, setSecondsSinceLastPacket] = useState<number>(0);

  const [telemetry, setTelemetry] = useState<TelemetryData | null>(null);
  const [history, setHistory] = useState<TelemetryData[]>([]);
  const [trust, setTrust] = useState<TrustReport | null>(null);
  const [consistency, setConsistency] = useState<ConsistencyEvaluation | null>(null);
  const [baselines, setBaselines] = useState<Record<string, BaselineMetric> | null>(null);
  const [predictive, setPredictive] = useState<PredictiveReport | null>(null);
  const [anomalies, setAnomalies] = useState<AnomalyItem[]>([]);
  const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>([]);
  const [health, setHealth] = useState<DeviceHealth | null>(null);
  const [healthHistory, setHealthHistory] = useState<DeviceHealth[]>([]);
  const [trustHistory, setTrustHistory] = useState<TrustHistoryItem[]>([]);
  const [maintenanceLogs, setMaintenanceLogs] = useState<MaintenanceLog[]>([]);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [motor, setMotor] = useState<MotorMonitoringData | null>(null);
  const [hardwareOutputs, setHardwareOutputs] = useState<HardwareOutputsData | null>(null);
  const [buzzerMuted, setBuzzerMuted] = useState<boolean>(false);

  const wsRef = useRef<WebSocket | null>(null);
  const simModeRef = useRef<boolean>(false);
  const buzzerMutedRef = useRef<boolean>(false);
  const lastBuzzerBeepRef = useRef<number>(0);

  useEffect(() => {
    simModeRef.current = simulationMode;
  }, [simulationMode]);

  useEffect(() => {
    buzzerMutedRef.current = buzzerMuted;
  }, [buzzerMuted]);

  // Initial data bootstrap
  const fetchAllInitialData = async () => {
    try {
      const [liveRes, histRes, anomRes, secRes, healthRes, settRes, trustHistRes, maintRes] = await Promise.all([
        fetch(`${API_BASE}/telemetry/live`),
        fetch(`${API_BASE}/telemetry/history?limit=60`),
        fetch(`${API_BASE}/anomalies`),
        fetch(`${API_BASE}/security/events`),
        fetch(`${API_BASE}/health`),
        fetch(`${API_BASE}/settings`),
        fetch(`${API_BASE}/trust/history?limit=60`),
        fetch(`${API_BASE}/maintenance`)
      ]);

      if (liveRes.ok) {
        const live = await liveRes.json();
        setOnline(live.online);
        setSimulationMode(live.simulationMode);
        simModeRef.current = Boolean(live.simulationMode);
        setDemoRunning(Boolean(live.demoRunning));
        setConnectionState(live.connectionState || 'WAITING FOR DEVICE');
        setSecondsSinceLastPacket(live.secondsSinceLastPacket ?? 0);
        setTelemetry(live.latestTelemetry ?? null);
        setTrust(live.trust ?? null);
        setConsistency(live.consistency ?? null);
        setBaselines(live.baselines ?? null);
        setPredictive(live.predictive ?? null);
        setMotor(live.motor ?? null);
        setHardwareOutputs(live.hardwareOutputs ?? null);
      }

      if (histRes.ok) {
        const hist = await histRes.json();
        setHistory(hist);
      }

      if (anomRes.ok) {
        const anom = await anomRes.json();
        setAnomalies(anom);
      }

      if (secRes.ok) {
        const sec = await secRes.json();
        setSecurityEvents(sec);
      }

      if (healthRes.ok) {
        const h = await healthRes.json();
        setHealth(h.latestHealth ?? null);
        setHealthHistory(Array.isArray(h.healthHistory) ? h.healthHistory : []);
      }

      if (settRes.ok) {
        const s = await settRes.json();
        setSettings(s);
        setSimulationMode(s.simulation_mode === 'true');
      }

      if (trustHistRes.ok) {
        const th = await trustHistRes.json();
        setTrustHistory(th);
      }

      if (maintRes.ok) {
        const ml = await maintRes.json();
        setMaintenanceLogs(ml);
      }
    } catch (err) {
      console.error('Failed to fetch initial telemetry data:', err);
    }
  };

  useEffect(() => {
    fetchAllInitialData();

    // Establish WebSocket connection
    let ws: WebSocket;
    let reconnectTimer: any;

    const connectWs = () => {
      ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('[TrustShield] Connected to Live WebSocket Stream');
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'TELEMETRY_UPDATE') {
            const {
              telemetry: t,
              trust: tr,
              consistency: c,
              baselines: b,
              anomalies: a,
              predictive: p,
              motor: m,
              hardwareOutputs: ho
            } = msg.data;

            // Strict Live Hardware vs Demo Mode isolation
            const expectedSource = simModeRef.current ? 'simulator' : 'hardware';
            if (t?.source && t.source !== expectedSource) {
              return;
            }

            setTelemetry(t);
            setOnline(true);
            setSecondsSinceLastPacket(0);
            if (tr) setTrust(tr);
            if (c) setConsistency(c);
            if (b) setBaselines(b);
            if (p) setPredictive(p);
            if (m) setMotor(m);
            if (ho) {
              setHardwareOutputs(ho);
              if (
                simModeRef.current &&
                ho.source === 'SIMULATED' &&
                ho.buzzer === 'ACTIVE' &&
                !buzzerMutedRef.current
              ) {
                const nowMs = Date.now();
                if (nowMs - lastBuzzerBeepRef.current >= 4000) {
                  lastBuzzerBeepRef.current = nowMs;
                  playSimulatedBuzzerAlert(
                    ho.condition === 'SEVERE' || ho.condition === 'SENSOR FAULT' ? 'CRITICAL' : 'WARNING'
                  );
                }
              }
            }

            // Append to rolling history
            setHistory(prev => {
              const updated = [...prev, t];
              return updated.slice(-60); // keep last 60 samples
            });

            if (a && a.length > 0) {
              setAnomalies(prev => [...a, ...prev].slice(0, 50));
            }
          } else if (msg.type === 'ANOMALY_DETECTED') {
            setAnomalies(prev => [msg.data, ...prev].slice(0, 50));
          } else if (msg.type === 'SECURITY_ALERT') {
            setSecurityEvents(prev => [msg.data, ...prev].slice(0, 50));
          } else if (msg.type === 'DEVICE_STATUS_CHANGED') {
            if (!simModeRef.current) {
              setOnline(msg.data.online);
              setSecondsSinceLastPacket(msg.data.secondsSincePacket);
              if (!msg.data.online) {
                setTelemetry(null);
              }
            }
          }
        } catch (e) {
          console.error('Error parsing WS message:', e);
        }
      };

      ws.onclose = () => {
        console.log('[TrustShield] WebSocket closed. Reconnecting in 3s...');
        reconnectTimer = setTimeout(connectWs, 3000);
      };

      ws.onerror = (err) => {
        console.error('WebSocket encountered error:', err);
        ws.close();
      };
    };

    connectWs();

    // Periodic heartbeat poll
    const pollInterval = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE}/telemetry/live`);
        if (res.ok) {
          const live = await res.json();
          setOnline(live.online);
          setSecondsSinceLastPacket(live.secondsSinceLastPacket ?? 0);
          setSimulationMode(live.simulationMode);
          simModeRef.current = Boolean(live.simulationMode);
          setDemoRunning(Boolean(live.demoRunning));
          setConnectionState(live.connectionState || 'WAITING FOR DEVICE');
          if (!live.online) {
            setTelemetry(null);
          }
          if (live.motor) setMotor(live.motor);
          if (live.hardwareOutputs) setHardwareOutputs(live.hardwareOutputs);
        }
      } catch (e) {
        setOnline(false);
      }
    }, 4000);

    return () => {
      clearInterval(pollInterval);
      clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, []);

  const handleToggleSimMode = async (enable: boolean) => {
    try {
      // Clear current dashboard data immediately so Live and Demo never mix
      simModeRef.current = enable;
      setTelemetry(null);
      setHistory([]);
      setTrust(null);
      setConsistency(null);
      setPredictive(null);
      setAnomalies([]);
      setSecurityEvents([]);
      setHealth(null);
      setHealthHistory([]);
      setTrustHistory([]);
      setMotor(null);
      setHardwareOutputs(null);
      setOnline(false);

      const res = await fetch(`${API_BASE}/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ simulation_mode: String(enable) })
      });
      if (res.ok) {
        setSimulationMode(enable);
        setDemoRunning(enable);
        setConnectionState(enable ? 'DEMO ACTIVE' : 'CONNECTING');
        fetchAllInitialData();
      }
    } catch (err) {
      console.error('Failed to toggle simulation mode:', err);
    }
  };

  const handleDemoControl = async (action: 'START' | 'STOP' | 'RESET') => {
    try {
      const res = await fetch(`${API_BASE}/demo/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });
      if (res.ok) {
        const data = await res.json();
        setDemoRunning(Boolean(data.demoRunning));
        if (action === 'RESET') {
          setTelemetry(null);
          setHistory([]);
          setTrust(null);
          setConsistency(null);
          setPredictive(null);
          setAnomalies([]);
          setSecurityEvents([]);
          setTrustHistory([]);
          setMotor(null);
          setHardwareOutputs(null);
        }
        fetchAllInitialData();
      }
    } catch (err) {
      console.error('Failed to control demo simulation:', err);
    }
  };

  const handleDeviceConnection = async (action: 'CONNECT' | 'DISCONNECT') => {
    try {
      const res = await fetch(`${API_BASE}/device/connection`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });
      if (res.ok) {
        const data = await res.json();
        setConnectionState(data.connectionState);
        setOnline(Boolean(data.online));
        if (action === 'DISCONNECT') {
          setTelemetry(null);
        }
      }
    } catch (err) {
      console.error('Failed to update device connection:', err);
    }
  };

  const handleAcknowledgeAnomaly = async (id: number) => {
    try {
      const res = await fetch(`${API_BASE}/anomalies/${id}/ack`, { method: 'POST' });
      if (res.ok) {
        setAnomalies(prev => prev.map(a => a.id === id ? { ...a, acknowledged: 1 } : a));
      }
    } catch (err) {
      console.error('Failed to acknowledge anomaly:', err);
    }
  };

  const activeAnomaliesCount = anomalies.filter(a => !a.acknowledged).length;
  const predictiveWarningsCount = predictive?.warnings?.length ?? 0;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900">
      <Header
        online={online}
        simulationMode={simulationMode}
        connectionState={connectionState}
        latestTelemetry={telemetry}
        onToggleSimMode={handleToggleSimMode}
        secondsSinceLastPacket={secondsSinceLastPacket}
      />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          activePage={activePage}
          onSelectPage={setActivePage}
          activeAnomaliesCount={activeAnomaliesCount}
          predictiveWarningsCount={predictiveWarningsCount}
          simulationMode={simulationMode}
        />

        <main className="flex-1 overflow-y-auto p-4 md:p-6 max-w-7xl">
          {activePage === 'overview' && (
            <OverviewPage
              online={online}
              simulationMode={simulationMode}
              demoRunning={demoRunning}
              connectionState={connectionState}
              telemetry={telemetry}
              history={history}
              trust={trust}
              anomalies={anomalies}
              predictive={predictive}
              motor={motor}
              hardwareOutputs={hardwareOutputs}
              buzzerMuted={buzzerMuted}
              onToggleBuzzerMute={() => setBuzzerMuted(prev => !prev)}
              secondsSinceLastPacket={secondsSinceLastPacket}
              onNavigate={setActivePage}
              onDemoControl={handleDemoControl}
              onDeviceConnection={handleDeviceConnection}
            />
          )}

          {activePage === 'hardware' && (
            <HardwareArchitecturePage
              online={online}
              simulationMode={simulationMode}
              telemetry={telemetry}
              trust={trust}
              health={health}
              healthHistory={healthHistory}
              motor={motor}
              hardwareOutputs={hardwareOutputs}
              buzzerMuted={buzzerMuted}
              onToggleBuzzerMute={() => setBuzzerMuted(prev => !prev)}
              secondsSinceLastPacket={secondsSinceLastPacket}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'live-sensors' && (
            <LiveSensorsPage
              telemetry={telemetry}
              history={history}
              online={online}
              simulationMode={simulationMode}
            />
          )}

          {activePage === 'sensor-truth' && (
            <SensorTruthPage
              trust={trust}
              consistency={consistency}
              baselines={baselines}
              history={history}
              trustHistory={trustHistory}
              settings={settings}
              predictive={predictive}
              simulationMode={simulationMode}
              onRefreshTrust={fetchAllInitialData}
            />
          )}

          {activePage === 'predictive' && (
            <PredictiveHealthPage
              predictive={predictive}
              simulationMode={simulationMode}
              online={online}
              onTriggerDemoDrift={() => {
                fetch(`${API_BASE}/simulator/inject`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ type: 'DRIFT_DHT2_DEMO' })
                });
              }}
            />
          )}

          {activePage === 'powershield' && (
            <PowerShieldPage
              telemetry={telemetry}
              history={history}
              consistency={consistency}
              settings={settings}
              securityEvents={securityEvents}
              motor={motor}
              hardwareOutputs={hardwareOutputs}
              buzzerMuted={buzzerMuted}
              onToggleBuzzerMute={() => setBuzzerMuted(prev => !prev)}
              online={online}
              simulationMode={simulationMode}
              onRefreshSettings={fetchAllInitialData}
            />
          )}

          {activePage === 'anomalies' && (
            <AnomalyDetectionPage
              anomalies={anomalies}
              onAcknowledge={handleAcknowledgeAnomaly}
            />
          )}

          {activePage === 'reports' && (
            <HistoryReportsPage
              history={history}
              anomalies={anomalies}
              securityEvents={securityEvents}
              trustHistory={trustHistory}
              predictive={predictive}
              maintenanceLogs={maintenanceLogs}
              onRefreshHistory={fetchAllInitialData}
            />
          )}

          {activePage === 'settings' && (
            <SettingsPage
              settings={settings}
              onRefreshSettings={fetchAllInitialData}
              simulationMode={simulationMode}
              demoRunning={demoRunning}
              online={online}
              telemetry={telemetry}
              securityEvents={securityEvents}
              onDemoControl={handleDemoControl}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;

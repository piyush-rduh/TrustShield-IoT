import React, { useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  GitCompare,
  TrendingUp,
  RotateCcw,
  History,
  HeartPulse
} from 'lucide-react';
import {
  TrustReport,
  ConsistencyEvaluation,
  BaselineMetric,
  TelemetryData,
  TrustHistoryItem,
  SystemSettings,
  PredictiveReport
} from '../types';
import { TrustStateBadge } from '../components/TrustStateBadge';
import { InteractiveLineChart, ChartPoint } from '../components/InteractiveLineChart';

interface Props {
  trust: TrustReport | null;
  consistency: ConsistencyEvaluation | null;
  baselines: Record<string, BaselineMetric> | null;
  history: TelemetryData[];
  trustHistory: TrustHistoryItem[];
  settings: SystemSettings | null;
  predictive: PredictiveReport | null;
  simulationMode: boolean;
  onRefreshTrust: () => void;
}

export const SensorTruthPage: React.FC<Props> = ({
  trust,
  consistency,
  baselines,
  history,
  trustHistory,
  settings,
  predictive,
  simulationMode,
  onRefreshTrust
}) => {
  const [selectedMetric, setSelectedMetric] = useState<keyof TelemetryData>('dht1_temp');
  const [ackMsg, setAckMsg] = useState<string | null>(null);
  const [demoActionMsg, setDemoActionMsg] = useState<string | null>(null);

  const alpha = parseFloat(settings?.baseline_learning_rate || '0.05');

  const handleDemoInject = async (type: string, label: string, param?: unknown) => {
    setDemoActionMsg(null);
    try {
      const res = await fetch('http://localhost:3001/api/simulator/inject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, param })
      });
      if (res.ok) {
        setDemoActionMsg(`Simulated fault action dispatched: ${label}`);
      }
    } catch (err: any) {
      setDemoActionMsg(`Error dispatching simulation: ${err.message}`);
    }
  };

  const handleAcknowledgeSensor = async (sensorKey: string) => {
    setAckMsg(null);
    try {
      const res = await fetch(`http://localhost:3001/api/trust/${sensorKey}/ack`, {
        method: 'POST'
      });
      if (res.ok) {
        setAckMsg(`Sensor "${sensorKey.toUpperCase()}" acknowledged and placed into REVALIDATING state.`);
        onRefreshTrust();
      }
    } catch (err: any) {
      setAckMsg(`Error acknowledging sensor: ${err.message}`);
    }
  };
  const sensorEntries = [
    { key: 'dht1', label: 'DHT22 #1 (Ambient Temp & Humidity)', data: trust?.sensors?.dht1 },
    { key: 'dht2', label: 'DHT22 #2 (Redundant Peer)', data: trust?.sensors?.dht2 },
    { key: 'bmp280', label: 'BMP280 (Pressure & Temperature Reference)', data: trust?.sensors?.bmp280 },
    { key: 'ina219', label: 'INA219 (DC Bus Voltage & Current)', data: trust?.sensors?.ina219 },
    { key: 'mpu6050', label: 'MPU6050 (Vibration RMS & 6-DoF Motion)', data: trust?.sensors?.mpu6050 }
  ];

  return (
    <div className="space-y-4">
      {/* Header Overview Card */}
      <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-800 font-sans">
                SensorTruth™ Trust & Consistency Engine
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl">
              Implements 4-state hysteresis verification (NORMAL, SUSPECT, UNTRUSTED, REVALIDATING)
              combining statistical variance, peer consensus, and physical laws to prevent false alarms and spoofing.
            </p>
          </div>

          <div className="flex items-center space-x-3 bg-slate-50 border border-slate-200 p-2.5 rounded font-mono text-xs">
            <div>
              <div className="text-[10px] text-slate-400">COMPOSITE SCORE</div>
              <div className="text-xl font-bold text-slate-800">
                {trust?.overall?.compositeScore != null ? `${trust.overall.compositeScore}%` : '—'}
              </div>
            </div>
            <div className="border-l border-slate-200 pl-3">
              <div className="text-[10px] text-slate-400">STATE</div>
              {trust?.overall?.overallState ? (
                <TrustStateBadge state={trust.overall.overallState} />
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded border border-slate-200 bg-slate-100 text-slate-500 font-mono text-xs">
                  AWAITING DATA
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 4 Trust States Reference Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="bg-emerald-50/60 border border-emerald-200 rounded p-2.5 text-xs">
          <div className="font-mono font-bold text-emerald-800 mb-0.5">1. NORMAL</div>
          <p className="text-[11px] text-emerald-700">Sensors behaving within expected parameters and peer consensus.</p>
        </div>
        <div className="bg-amber-50/60 border border-amber-200 rounded p-2.5 text-xs">
          <div className="font-mono font-bold text-amber-800 mb-0.5">2. SUSPECT</div>
          <p className="text-[11px] text-amber-700">Unusual readings, Z-score outliers, or peer inconsistencies detected.</p>
        </div>
        <div className="bg-rose-50/60 border border-rose-200 rounded p-2.5 text-xs">
          <div className="font-mono font-bold text-rose-800 mb-0.5">3. UNTRUSTED</div>
          <p className="text-[11px] text-rose-700">Sensor reliability compromised; excluded from consensus control.</p>
        </div>
        <div className="bg-blue-50/60 border border-blue-200 rounded p-2.5 text-xs">
          <div className="font-mono font-bold text-blue-800 mb-0.5">4. REVALIDATING</div>
          <p className="text-[11px] text-blue-700">Sensor undergoing 5-cycle clean verification before promotion.</p>
        </div>
      </div>

      {ackMsg && (
        <div className="bg-blue-50 border border-blue-200 text-blue-800 px-3 py-2 rounded text-xs font-mono">
          {ackMsg}
        </div>
      )}

      {/* Predictive Health Linkage Banner */}
      {predictive && predictive.warnings.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded p-3 text-xs text-amber-900">
          <div className="font-semibold mb-1">
            Linked Predictive Health Warnings ({predictive.warnings.length})
          </div>
          <div className="space-y-1">
            {predictive.warnings.map(w => (
              <div key={w.id} className="flex justify-between gap-2">
                <span>
                  <strong>{w.affectedSensor}:</strong> {w.observedBehaviour}
                </span>
                <span className="font-mono shrink-0">
                  Health: {w.riskAssessment.healthScore}/100 ({w.riskAssessment.riskCategory})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {simulationMode && (
        <div className="bg-blue-50/60 border border-blue-200 rounded p-3 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-blue-900">Demo Mode — Trust Transition Controls (SIMULATED):</span>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => handleDemoInject('DRIFT_DHT2_DEMO', 'Trigger Drift (SUSPECT)')}
                className="px-2.5 py-1 rounded bg-white border border-amber-300 text-amber-800 hover:bg-amber-50 font-medium"
              >
                Trigger Drift (SUSPECT)
              </button>
              <button
                onClick={() => handleDemoInject('SENSOR_OFFLINE', 'Simulate Disconnect (UNTRUSTED)', 'dht2')}
                className="px-2.5 py-1 rounded bg-white border border-rose-300 text-rose-800 hover:bg-rose-50 font-medium"
              >
                Simulate Disconnect (UNTRUSTED)
              </button>
              <button
                onClick={() => handleDemoInject('SEVERE_ANOMALY', 'Severe Anomaly (CRITICAL)')}
                className="px-2.5 py-1 rounded bg-white border border-rose-400 text-rose-900 hover:bg-rose-100 font-medium"
              >
                Severe Anomaly
              </button>
              <button
                onClick={() => handleDemoInject('SENSOR_RECOVERY', 'Simulate Recovery (REVALIDATING -> NORMAL)')}
                className="px-2.5 py-1 rounded bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-50 font-medium"
              >
                Simulate Recovery (REVALIDATING → NORMAL)
              </button>
              <button
                onClick={() => handleDemoInject('RESET', 'Reset Faults')}
                className="px-2.5 py-1 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 font-medium"
              >
                Reset Faults
              </button>
            </div>
          </div>
          {demoActionMsg && (
            <div className="font-mono text-[11px] text-blue-800">{demoActionMsg}</div>
          )}
        </div>
      )}

      {/* Sensor Trust Evaluation Table */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
          <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
            Individual Sensor Trust Scores & Diagnostic Rationale
          </h3>
          <span className="text-[11px] text-slate-500 font-mono">
            Hysteresis Window: 5 consecutive clean cycles
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {sensorEntries.map(s => {
            const hasData = Boolean(s.data);
            const score = s.data?.score ?? null;
            const state = s.data?.state ?? null;
            const cleanStreak = s.data?.cleanStreak ?? 0;
            const reason = s.data?.reason ?? 'Awaiting validated telemetry packet from active source.';
            const predSensor = predictive?.sensors?.[s.key];
            const linkedWarnings = (predictive?.warnings ?? []).filter(w => w.sensorKey === s.key);

            return (
              <div key={s.key} className="p-3.5 hover:bg-slate-50/50 transition-colors space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-xs text-slate-900 font-sans">
                      {s.label}
                    </span>
                    {state ? (
                      <TrustStateBadge state={state} size="sm" />
                    ) : (
                      <span className="px-2 py-0.5 rounded border border-slate-200 bg-slate-100 text-slate-500 font-mono text-[11px]">
                        AWAITING DATA
                      </span>
                    )}
                    {predSensor && predSensor.healthScore !== null && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-700 font-mono text-[10px]">
                        <HeartPulse className="w-3 h-3 mr-1 text-slate-500" />
                        Health: {predSensor.healthScore}/100 ({predSensor.riskCategory})
                      </span>
                    )}
                  </div>

                  <div className="flex items-center space-x-3 font-mono text-xs">
                    <span className="text-slate-400">CONFIDENCE:</span>
                    <div className="w-24 bg-slate-200 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          score == null
                            ? 'bg-slate-300'
                            : score >= 80
                              ? 'bg-emerald-500'
                              : score >= 50
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                        }`}
                        style={{ width: `${score ?? 0}%` }}
                      />
                    </div>
                    <span className="font-bold text-slate-800 w-10 text-right">
                      {score != null ? `${score}%` : '—'}
                    </span>
                    <button
                      onClick={() => handleAcknowledgeSensor(s.key)}
                      disabled={!hasData}
                      className="px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed text-[10px] font-semibold text-slate-700 flex items-center space-x-1"
                      title="Acknowledge alert and place sensor into REVALIDATING verification"
                    >
                      <RotateCcw className="w-3 h-3 mr-1" />
                      <span>Revalidate</span>
                    </button>
                  </div>
                </div>

                {state === 'REVALIDATING' && (
                  <div className="bg-blue-50/70 border border-blue-200 rounded p-2 flex items-center justify-between gap-3 text-[11px] font-mono text-blue-900">
                    <span>RECOVERY PROGRESS: {Math.min(5, cleanStreak)} / 5 clean verification cycles</span>
                    <div className="w-32 bg-blue-200 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 transition-all"
                        style={{ width: `${Math.min(100, (cleanStreak / 5) * 100)}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="text-xs text-slate-600 flex items-start space-x-1.5">
                  <span className="font-mono text-[10px] text-slate-400 uppercase shrink-0 mt-0.5">
                    EXPLANATION:
                  </span>
                  <p className="text-xs font-sans text-slate-700">{reason}</p>
                </div>

                {linkedWarnings.length > 0 && (
                  <div className="text-[11px] bg-amber-50 border border-amber-200 text-amber-900 rounded px-2.5 py-1.5">
                    <strong>Linked Predictive Warning:</strong> {linkedWarnings[0].observedBehaviour}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Cross-Sensor Consistency Checks */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <GitCompare className="w-4 h-4 text-blue-600" />
            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
              Cross-Sensor Peer Consistency Matrix
            </h3>
          </div>
          <span className={`px-2 py-0.5 rounded text-xs font-mono font-semibold border ${
            consistency?.status === 'CONSISTENT'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-amber-50 text-amber-700 border-amber-200'
          }`}>
            STATUS: {consistency?.status ?? 'CONSISTENT'}
          </span>
        </div>

        <div className="p-3 grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Check 1: DHT1 vs DHT2 Temperature */}
          <div className="border border-slate-200 rounded p-3 bg-slate-50/50 flex flex-col justify-between text-xs">
            <div>
              <div className="flex justify-between items-center mb-1 text-slate-500 font-medium">
                <span>DHT1 vs DHT2 Temperature</span>
                {consistency?.temp_dht1_vs_dht2?.consistent ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                )}
              </div>
              <div className="font-mono text-xs space-y-1 my-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">DHT1:</span>
                  <span className="font-semibold text-slate-700">
                    {consistency?.temp_dht1_vs_dht2?.dht1 ?? '--'} °C
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">DHT2:</span>
                  <span className="font-semibold text-slate-700">
                    {consistency?.temp_dht1_vs_dht2?.dht2 ?? '--'} °C
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1">
                  <span className="text-slate-500 font-bold">Delta:</span>
                  <span className="font-mono font-bold text-slate-900">
                    {consistency?.temp_dht1_vs_dht2?.delta ?? 0} °C (max {consistency?.temp_dht1_vs_dht2?.threshold ?? 2.5}°C)
                  </span>
                </div>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              {consistency?.temp_dht1_vs_dht2?.consistent
                ? 'Peer sensors agree within thermal spatial gradient tolerance.'
                : 'Thermal discrepancy detected between peer sensors.'}
            </p>
          </div>

          {/* Check 2: DHT Average vs BMP280 */}
          <div className="border border-slate-200 rounded p-3 bg-slate-50/50 flex flex-col justify-between text-xs">
            <div>
              <div className="flex justify-between items-center mb-1 text-slate-500 font-medium">
                <span>DHT Avg vs BMP280 Temp</span>
                {consistency?.temp_dht_vs_bmp?.consistent ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                )}
              </div>
              <div className="font-mono text-xs space-y-1 my-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">DHT Avg:</span>
                  <span className="font-semibold text-slate-700">
                    {consistency?.temp_dht_vs_bmp?.dhtAvg ?? '--'} °C
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">BMP280:</span>
                  <span className="font-semibold text-slate-700">
                    {consistency?.temp_dht_vs_bmp?.bmp ?? '--'} °C
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1">
                  <span className="text-slate-500 font-bold">Delta:</span>
                  <span className="font-mono font-bold text-slate-900">
                    {consistency?.temp_dht_vs_bmp?.delta ?? 0} °C (max {consistency?.temp_dht_vs_bmp?.threshold ?? 2.5}°C)
                  </span>
                </div>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              {consistency?.temp_dht_vs_bmp?.consistent
                ? 'BMP280 internal temperature aligns with DHT readings.'
                : 'Divergence indicates sensor self-heating or calibration drift.'}
            </p>
          </div>

          {/* Check 3: DHT1 vs DHT2 Humidity */}
          <div className="border border-slate-200 rounded p-3 bg-slate-50/50 flex flex-col justify-between text-xs">
            <div>
              <div className="flex justify-between items-center mb-1 text-slate-500 font-medium">
                <span>DHT1 vs DHT2 Humidity</span>
                {consistency?.hum_dht1_vs_dht2?.consistent ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                )}
              </div>
              <div className="font-mono text-xs space-y-1 my-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">DHT1:</span>
                  <span className="font-semibold text-slate-700">
                    {consistency?.hum_dht1_vs_dht2?.dht1 ?? '--'} %
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">DHT2:</span>
                  <span className="font-semibold text-slate-700">
                    {consistency?.hum_dht1_vs_dht2?.dht2 ?? '--'} %
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1">
                  <span className="text-slate-500 font-bold">Delta:</span>
                  <span className="font-mono font-bold text-slate-900">
                    {consistency?.hum_dht1_vs_dht2?.delta ?? 0} % (max {consistency?.hum_dht1_vs_dht2?.threshold ?? 8.0}%)
                  </span>
                </div>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              {consistency?.hum_dht1_vs_dht2?.consistent
                ? 'Relative humidity consensus maintained across sensors.'
                : 'Relative humidity sensor element divergence detected.'}
            </p>
          </div>
        </div>
      </div>

      {/* Adaptive Baseline Learning Interactive Chart & Envelope Table */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center space-x-2">
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
              Adaptive Baseline Learning (Rolling EWMA & ±3σ Envelope)
            </h3>
          </div>
          <div className="flex items-center space-x-2 text-[11px] font-mono">
            <span className="text-slate-500">α = {alpha}</span>
            <select
              value={String(selectedMetric)}
              onChange={e => setSelectedMetric(e.target.value as keyof TelemetryData)}
              className="border border-slate-300 rounded px-2 py-1 bg-white text-slate-700 text-xs font-mono"
            >
              <option value="dht1_temp">DHT1 Temperature (°C)</option>
              <option value="dht1_hum">DHT1 Humidity (%)</option>
              <option value="bmp_press">BMP280 Pressure (hPa)</option>
              <option value="ina_current">INA219 Current (A)</option>
              <option value="mpu_vib_rms">MPU6050 Vibration RMS (g)</option>
            </select>
          </div>
        </div>

        <div className="p-4">
          {(() => {
            const metricKey = String(selectedMetric);
            const metricBaseline = baselines?.[metricKey];
            const validHistory = history.filter(h => h[selectedMetric] !== null && h[selectedMetric] !== undefined);
            let rollingEwma = validHistory.length > 0 ? Number(validHistory[0][selectedMetric]) : 0;
            const stdDev = metricBaseline?.stdDev ?? 0.5;
            const upperOffset = 3 * stdDev;

            const chartData: ChartPoint[] = validHistory.map(h => {
              const val = Number(h[selectedMetric]);
              rollingEwma = alpha * val + (1 - alpha) * rollingEwma;
              return {
                label: new Date(h.timestamp * 1000).toLocaleTimeString(),
                value: val,
                baseline: rollingEwma,
                upperBound: (metricBaseline?.mean ?? rollingEwma) + upperOffset,
                lowerBound: (metricBaseline?.mean ?? rollingEwma) - upperOffset
              };
            });

            const deviations = metricBaseline
              ? validHistory.filter(h => Math.abs(Number(h[selectedMetric]) - metricBaseline.mean) > 3 * Math.max(metricBaseline.stdDev, 0.001))
              : [];

            return (
              <div className="space-y-3">
                <InteractiveLineChart
                  data={chartData}
                  primaryLabel={metricKey.toUpperCase()}
                  showBounds={true}
                  height={210}
                  emptyMessage="Awaiting telemetry history to plot EWMA baseline and ±3σ bounds..."
                />
                {metricBaseline && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs font-mono">
                    <div className="bg-slate-50 border border-slate-200 rounded p-2">
                      <span className="text-[10px] text-slate-400 block">MEAN (μ)</span>
                      <span className="font-bold text-slate-800">{metricBaseline.mean}</span>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2">
                      <span className="text-[10px] text-slate-400 block">STD DEV (σ)</span>
                      <span className="font-bold text-slate-800">±{metricBaseline.stdDev}</span>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2">
                      <span className="text-[10px] text-slate-400 block">EWMA (α={alpha})</span>
                      <span className="font-bold text-emerald-700">{metricBaseline.ewma}</span>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2">
                      <span className="text-[10px] text-slate-400 block">±3σ BOUNDS</span>
                      <span className="font-bold text-slate-800">
                        {(metricBaseline.mean - 3 * metricBaseline.stdDev).toFixed(2)} to {(metricBaseline.mean + 3 * metricBaseline.stdDev).toFixed(2)}
                      </span>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded p-2">
                      <span className="text-[10px] text-slate-400 block">&gt;3σ DEVIATIONS</span>
                      <span className={`font-bold ${deviations.length > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                        {deviations.length} pts
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {baselines && (
          <div className="overflow-x-auto border-t border-slate-200">
            <table className="w-full text-left industrial-table font-mono text-xs">
              <thead>
                <tr>
                  <th>METRIC</th>
                  <th>LEARNED MEAN</th>
                  <th>STD DEV (σ)</th>
                  <th>EWMA</th>
                  <th>-3σ LOWER</th>
                  <th>+3σ UPPER</th>
                  <th>SAMPLES</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(baselines).map(([metric, b]) => (
                  <tr key={metric}>
                    <td className="font-semibold text-slate-900">{metric.toUpperCase()}</td>
                    <td>{b.mean}</td>
                    <td>±{b.stdDev}</td>
                    <td className="text-blue-600 font-medium">{b.ewma}</td>
                    <td className="text-slate-500">{(b.mean - 3 * b.stdDev).toFixed(2)}</td>
                    <td className="text-slate-500">{(b.mean + 3 * b.stdDev).toFixed(2)}</td>
                    <td className="text-slate-400">{b.sampleCount} pts</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Trust Transition History */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <History className="w-4 h-4 text-slate-600" />
            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
              Trust Transition History
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            Showing latest {Math.min(trustHistory.length, 15)} events
          </span>
        </div>
        {trustHistory.length === 0 ? (
          <div className="p-6 text-center text-xs font-mono text-slate-400">
            No trust state transitions recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[11px] text-slate-500">
                <tr>
                  <th className="px-3 py-2">TIME</th>
                  <th className="px-3 py-2">SENSOR</th>
                  <th className="px-3 py-2">STATE</th>
                  <th className="px-3 py-2">SCORE</th>
                  <th className="px-3 py-2">REASON</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {trustHistory.slice(0, 15).map(item => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                      {new Date(item.timestamp * 1000).toLocaleTimeString()}
                    </td>
                    <td className="px-3 py-2 font-bold text-slate-800">{item.sensor_name.toUpperCase()}</td>
                    <td className="px-3 py-2">
                      <TrustStateBadge state={item.trust_state} size="sm" />
                    </td>
                    <td className="px-3 py-2 text-slate-700">{item.trust_score}%</td>
                    <td className="px-3 py-2 font-sans text-slate-600">{item.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

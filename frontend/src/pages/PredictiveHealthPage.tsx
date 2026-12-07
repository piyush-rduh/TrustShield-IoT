import React, { useState } from 'react';
import {
  HeartPulse,
  AlertTriangle,
  TrendingDown,
  TrendingUp,
  Minus,
  CheckCircle2,
  Wrench,
  FlaskConical,
  Info
} from 'lucide-react';
import { PredictiveReport, PredictiveSensorReport } from '../types';
import { InteractiveLineChart } from '../components/InteractiveLineChart';

interface Props {
  predictive: PredictiveReport | null;
  simulationMode: boolean;
  online: boolean;
  onTriggerDemoDrift?: () => void;
}

export const PredictiveHealthPage: React.FC<Props> = ({
  predictive,
  simulationMode,
  online,
  onTriggerDemoDrift
}) => {
  const [selectedSensorKey, setSelectedSensorKey] = useState<string>('dht2');
  const [showDemoExample, setShowDemoExample] = useState<boolean>(false);

  const sensorsMap = predictive?.sensors ?? {};
  const sensorList: PredictiveSensorReport[] = Object.values(sensorsMap);
  const warnings = predictive?.warnings ?? [];
  const predictionHistory = predictive?.predictionHistory ?? [];

  const getCategoryStyle = (cat: string) => {
    switch (cat) {
      case 'Healthy':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Good':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Needs Attention':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'High Risk':
        return 'bg-orange-50 text-orange-800 border-orange-200';
      case 'Critical':
        return 'bg-rose-50 text-rose-800 border-rose-200';
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  const getTrendIcon = (trend: string) => {
    if (trend === 'DETERIORATING') return <TrendingDown className="w-3.5 h-3.5 text-rose-600" />;
    if (trend === 'IMPROVING') return <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />;
    return <Minus className="w-3.5 h-3.5 text-slate-400" />;
  };

  const sensorsNeedingAttention = sensorList.filter(
    s => s.healthScore !== null && s.healthScore < 90
  );

  const riskCounts = {
    Healthy: sensorList.filter(s => s.riskCategory === 'Healthy').length,
    Good: sensorList.filter(s => s.riskCategory === 'Good').length,
    'Needs Attention': sensorList.filter(s => s.riskCategory === 'Needs Attention').length,
    'High Risk / Critical': sensorList.filter(s => s.riskCategory === 'High Risk' || s.riskCategory === 'Critical').length,
    'Insufficient Data': sensorList.filter(s => s.riskCategory === 'INSUFFICIENT DATA').length
  };

  const selectedSensor = sensorsMap[selectedSensorKey] || sensorList[0] || null;

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <HeartPulse className="w-5 h-5 text-slate-800" />
            <h2 className="text-sm font-semibold text-slate-900">
              Predictive Sensor Health Intelligence
            </h2>
            {simulationMode && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
                SIMULATED
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Analyses rolling EWMA baselines, ±3σ violations, frozen readings, dropouts, and peer divergence
            to detect early sensor degradation. Does not predict exact failure dates without sufficient validated history.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <div className="bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2 text-right">
            <div className="text-[10px] font-mono text-slate-500 uppercase">Overall Health</div>
            <div className="text-lg font-bold text-slate-900 font-mono">
              {online && predictive?.overallHealthScore != null
                ? `${predictive.overallHealthScore}/100`
                : 'INSUFFICIENT DATA'}
            </div>
            <div className="text-[11px] text-slate-600">
              {online ? (predictive?.overallCategory ?? 'INSUFFICIENT DATA') : 'Awaiting Telemetry'}
            </div>
          </div>

          {simulationMode && (
            <button
              onClick={() => {
                setShowDemoExample(true);
                if (onTriggerDemoDrift) onTriggerDemoDrift();
              }}
              className="px-3 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center space-x-1.5"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Run DHT22 #2 Drift Demo</span>
            </button>
          )}
        </div>
      </div>

      {/* Simulated Example Demonstration (Part 5.6) */}
      {simulationMode && showDemoExample && (
        <div className="bg-blue-50/60 border border-blue-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-xs font-semibold text-blue-900">
              <FlaskConical className="w-4 h-4 text-blue-700" />
              <span>SIMULATED EXAMPLE — Early Calibration Drift Demonstration (DHT22 #1 vs DHT22 #2)</span>
            </div>
            <button
              onClick={() => setShowDemoExample(false)}
              className="text-xs text-blue-700 hover:underline"
            >
              Dismiss
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="bg-white border border-blue-200 rounded p-3">
              <div className="flex justify-between font-semibold text-slate-900 mb-1">
                <span>DHT22 #1 (SIMULATED)</span>
                <span className="font-mono text-emerald-700">Health Score: 96 / 100 (Healthy)</span>
              </div>
              <p className="text-slate-600">Stable temperature, consistent EWMA baseline, within peer consensus.</p>
            </div>
            <div className="bg-white border border-amber-300 rounded p-3">
              <div className="flex justify-between font-semibold text-slate-900 mb-1">
                <span>DHT22 #2 (SIMULATED)</span>
                <span className="font-mono text-amber-700">Health Score: 72 / 100 (Good / Watch)</span>
              </div>
              <p className="text-slate-600">Increasing temperature deviation, repeated baseline violations, possible calibration drift.</p>
            </div>
          </div>
          <div className="bg-white border border-blue-200 rounded p-3 text-xs text-slate-700">
            <strong>Explainable Assessment (SIMULATED):</strong> “Possible sensor degradation detected in DHT22 #2. Its temperature readings are increasingly inconsistent with its historical baseline and peer sensor. Possible causes include calibration drift, environmental interference or a connection issue. Physical inspection and reference-temperature verification are recommended.”
          </div>
        </div>
      )}

      {/* Individual Sensor Health Cards */}
      <div>
        <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2.5">
          Individual Sensor Health Scores (0–100)
        </h3>
        {sensorList.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-6 text-center text-xs text-slate-500">
            INSUFFICIENT DATA — Connect ESP32 hardware or start Demo Mode to collect at least 8 samples per sensor.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {sensorList.map(s => (
              <div
                key={s.sensorKey}
                onClick={() => setSelectedSensorKey(s.sensorKey)}
                className={`bg-white border rounded-lg p-3.5 cursor-pointer transition-colors ${
                  selectedSensorKey === s.sensorKey
                    ? 'border-slate-900 ring-1 ring-slate-900'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-900">{s.label}</span>
                  {getTrendIcon(s.trend)}
                </div>
                <div className="text-2xl font-bold font-mono text-slate-900">
                  {s.healthScore !== null ? s.healthScore : '—'}
                </div>
                <div className="mt-1.5">
                  <span className={`inline-block text-[10px] font-mono px-2 py-0.5 rounded border font-semibold ${getCategoryStyle(s.riskCategory)}`}>
                    {s.riskCategory}
                  </span>
                </div>
                <div className="mt-2.5 pt-2 border-t border-slate-100 text-[10px] font-mono text-slate-500 flex justify-between">
                  <span>Samples: {s.sampleCount}</span>
                  <span>{s.trend}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Health Trend Graph & Risk Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-slate-800">
              Health Score Trend — {selectedSensor?.label ?? 'Sensor'}
            </h3>
            <span className="text-[11px] font-mono text-slate-500">
              Data Sufficiency: {selectedSensor?.dataSufficiency ?? 'INSUFFICIENT DATA'}
            </span>
          </div>
          <InteractiveLineChart
            data={(selectedSensor?.healthHistory ?? []).map(h => ({
              label: new Date(h.timestamp * 1000).toLocaleTimeString(),
              value: h.score
            }))}
            primaryLabel="Health Score"
            primaryColor="#059669"
            height={175}
            emptyMessage="INSUFFICIENT DATA — At least 2 health evaluation cycles needed to plot trend."
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <h3 className="text-xs font-semibold text-slate-800">Risk Distribution & Attention</h3>
          <div className="space-y-2 text-xs">
            {Object.entries(riskCounts).map(([label, count]) => (
              <div key={label} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
                <span className="text-slate-600">{label}</span>
                <span className="font-mono font-semibold text-slate-900">{count}</span>
              </div>
            ))}
          </div>
          <div className="pt-2 border-t border-slate-200">
            <div className="text-[11px] font-semibold text-slate-700 mb-1">Sensors Requiring Attention</div>
            {sensorsNeedingAttention.length === 0 ? (
              <div className="text-xs text-slate-500 flex items-center space-x-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>None currently flagged</span>
              </div>
            ) : (
              <div className="space-y-1">
                {sensorsNeedingAttention.map(s => (
                  <div key={s.sensorKey} className="text-xs text-amber-800 bg-amber-50 px-2 py-1 rounded border border-amber-200 flex justify-between">
                    <span>{s.label}</span>
                    <span className="font-mono font-semibold">{s.healthScore}/100</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Explainable Degradation Warnings */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <h3 className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
              Explainable Degradation Warnings ({warnings.length})
            </h3>
          </div>
          <span className="text-[11px] text-slate-500">
            Possible causes are listed as hypotheses, not confirmed diagnoses
          </span>
        </div>

        {warnings.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            {online
              ? 'No early sensor degradation warnings currently active.'
              : 'INSUFFICIENT DATA — Waiting for sufficient historical sensor data.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {warnings.map(w => (
              <div key={w.id} className="p-4 space-y-3 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="font-semibold text-sm text-slate-900">
                    Affected Sensor: {w.affectedSensor}
                  </div>
                  <div className="flex items-center space-x-2 font-mono text-[11px]">
                    <span className={`px-2 py-0.5 rounded border font-semibold ${getCategoryStyle(w.riskAssessment.riskCategory)}`}>
                      {w.riskAssessment.riskCategory} ({w.riskAssessment.healthScore}/100)
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                      Evidence: {w.riskAssessment.evidenceStrength}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                      Data: {w.riskAssessment.dataSufficiency}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="bg-slate-50 border border-slate-200 rounded p-3">
                    <div className="font-semibold text-slate-700 mb-1">Observed Behaviour</div>
                    <p className="text-slate-600">{w.observedBehaviour}</p>
                    <div className="font-semibold text-slate-700 mt-2 mb-1">Supporting Evidence</div>
                    <p className="text-slate-600 font-mono text-[11px]">{w.supportingEvidence}</p>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded p-3">
                    <div className="font-semibold text-slate-700 mb-1 flex items-center space-x-1">
                      <Info className="w-3.5 h-3.5 text-slate-500" />
                      <span>Possible Causes (Hypotheses)</span>
                    </div>
                    <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                      {w.possibleCauses.map((c, idx) => (
                        <li key={idx}>{c}</li>
                      ))}
                    </ul>
                    <div className="font-semibold text-slate-700 mt-2 mb-1 flex items-center space-x-1">
                      <Wrench className="w-3.5 h-3.5 text-slate-500" />
                      <span>Recommended Maintenance Actions</span>
                    </div>
                    <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                      {w.recommendedActions.map((a, idx) => (
                        <li key={idx}>{a}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Prediction History */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
          <h3 className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
            Prediction History ({predictionHistory.length})
          </h3>
        </div>
        {predictionHistory.length === 0 ? (
          <div className="p-5 text-center text-xs text-slate-400">
            No predictive warnings logged yet in this session.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-mono text-slate-500">
                <tr>
                  <th className="px-4 py-2">TIME</th>
                  <th className="px-4 py-2">SENSOR</th>
                  <th className="px-4 py-2">SCORE</th>
                  <th className="px-4 py-2">RISK CATEGORY</th>
                  <th className="px-4 py-2">OBSERVED BEHAVIOUR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {predictionHistory.map(p => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-mono text-slate-500 whitespace-nowrap">
                      {new Date(p.timestamp * 1000).toLocaleTimeString()}
                    </td>
                    <td className="px-4 py-2 font-semibold text-slate-900">{p.affectedSensor}</td>
                    <td className="px-4 py-2 font-mono">{p.riskAssessment.healthScore}/100</td>
                    <td className="px-4 py-2">
                      <span className={`px-2 py-0.5 rounded border text-[10px] font-mono ${getCategoryStyle(p.riskAssessment.riskCategory)}`}>
                        {p.riskAssessment.riskCategory}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-slate-600">{p.observedBehaviour}</td>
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

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle,
  Filter,
  Info,
  Clock,
  Wrench,
  Search
} from 'lucide-react';
import { AnomalyItem } from '../types';

interface Props {
  anomalies: AnomalyItem[];
  onAcknowledge: (id: number) => void;
}

export const AnomalyDetectionPage: React.FC<Props> = ({
  anomalies,
  onAcknowledge
}) => {
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const filtered = anomalies.filter(a => {
    if (severityFilter !== 'ALL' && a.severity !== severityFilter) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        a.sensor_name.toLowerCase().includes(term) ||
        a.anomaly_type.toLowerCase().includes(term) ||
        a.evidence.toLowerCase().includes(term)
      );
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Overview Banner */}
      <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
              <h2 className="text-sm font-bold text-slate-800 font-sans">
                Explainable Physical & Sensor Anomaly Detection
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl">
              Identifies hardware wear, environmental spikes, and mechanical stall conditions with
              transparent mathematical evidence (Z-score and threshold deltas). Physical anomalies
              are not falsely attributed to cyberattacks.
            </p>
          </div>

          <div className="flex items-center space-x-2 text-xs font-mono">
            <span className="text-slate-500">TOTAL RECORDED:</span>
            <span className="font-bold text-slate-800 bg-slate-100 px-2 py-1 rounded border border-slate-200">
              {anomalies.length}
            </span>
          </div>
        </div>
      </div>

      {/* Anomaly Classification Taxonomy */}
      <div className="bg-white border border-slate-200 rounded p-3 shadow-xs">
        <div className="text-[10px] font-mono font-semibold text-slate-500 uppercase mb-2">
          Explainable Anomaly Differentiation Categories (Active detections: {anomalies.length})
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px]">
          {[
            { name: 'Physical Sensor Drift', desc: 'Gradual calibration offset vs peer' },
            { name: 'Sensor Wear / Degradation', desc: 'Increased variance or sluggish response' },
            { name: 'Environmental Anomalies', desc: 'Real ambient thermal/pressure spike' },
            { name: 'Possible Cyber Anomalies', desc: 'Payload tampering or replay injection' },
            { name: 'Communication Failures', desc: 'I2C NACK, 1-Wire timeout, Wi-Fi drop' },
            { name: 'Abnormal Vibration Patterns', desc: 'MPU6050 RMS shock or stall coupling' }
          ].map((cat, i) => (
            <div key={i} className="bg-slate-50 border border-slate-200 rounded p-2">
              <div className="font-semibold text-slate-800">{cat.name}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">{cat.desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded p-3 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-center space-x-2">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <span className="font-semibold text-slate-600">SEVERITY:</span>
          {['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map(sev => (
            <button
              key={sev}
              onClick={() => setSeverityFilter(sev)}
              className={`px-2.5 py-1 rounded font-mono font-medium transition-colors ${
                severityFilter === sev
                  ? 'bg-slate-900 text-white font-bold'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            placeholder="Search anomalies..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="pl-8 pr-3 py-1.5 border border-slate-300 rounded font-sans text-xs w-full sm:w-64 focus:outline-hidden focus:border-slate-500"
          />
        </div>
      </div>

      {/* Anomalies List */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded p-8 text-center text-xs font-mono text-slate-400">
            No anomalies matching your filter criteria.
          </div>
        ) : (
          filtered.map(anom => {
            const timeStr = new Date(anom.timestamp * 1000).toLocaleString();
            let sevBadge = 'bg-slate-100 text-slate-700 border-slate-200';
            if (anom.severity === 'CRITICAL') sevBadge = 'bg-rose-50 text-rose-700 border-rose-300 font-bold';
            else if (anom.severity === 'HIGH') sevBadge = 'bg-amber-50 text-amber-700 border-amber-300 font-bold';
            else if (anom.severity === 'MEDIUM') sevBadge = 'bg-yellow-50 text-yellow-700 border-yellow-300';

            return (
              <div
                key={anom.id}
                className={`bg-white border rounded p-3.5 shadow-xs transition-colors ${
                  anom.acknowledged ? 'border-slate-200 opacity-75' : 'border-slate-300'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
                  <div className="flex items-center space-x-2">
                    <span className={`px-2 py-0.5 rounded font-mono text-[11px] border ${sevBadge}`}>
                      {anom.severity}
                    </span>
                    <span className="font-bold text-xs text-slate-900 font-mono">
                      {anom.anomaly_type}
                    </span>
                    <span className="text-xs text-slate-500">|</span>
                    <span className="text-xs font-medium text-slate-700 font-sans">
                      Target: {anom.sensor_name}
                    </span>
                  </div>

                  <div className="flex items-center space-x-3 text-xs font-mono text-slate-500">
                    <span className="flex items-center">
                      <Clock className="w-3 h-3 mr-1 text-slate-400" />
                      {timeStr}
                    </span>
                    {!anom.acknowledged ? (
                      <button
                        onClick={() => onAcknowledge(anom.id)}
                        className="px-2 py-0.5 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-mono font-medium"
                      >
                        Acknowledge
                      </button>
                    ) : (
                      <span className="text-emerald-600 text-[11px] font-mono flex items-center">
                        <CheckCircle className="w-3 h-3 mr-1" /> Ack'd
                      </span>
                    )}
                  </div>
                </div>

                {/* Evidence and Recommended Action */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100">
                  <div className="bg-slate-50 p-2 rounded border border-slate-100">
                    <span className="font-mono text-[10px] text-slate-400 uppercase font-semibold block mb-0.5">
                      MATHEMATICAL & SENSOR EVIDENCE
                    </span>
                    <p className="text-slate-800 font-mono text-[11px]">{anom.evidence}</p>
                  </div>

                  <div className="bg-slate-50 p-2 rounded border border-slate-100">
                    <span className="font-mono text-[10px] text-slate-400 uppercase font-semibold block mb-0.5">
                      RECOMMENDED OPERATOR ACTION
                    </span>
                    <p className="text-slate-700 font-sans text-xs">{anom.recommended_action}</p>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

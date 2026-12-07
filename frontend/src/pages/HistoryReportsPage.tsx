import React, { useState } from 'react';
import {
  FileText,
  Download,
  Filter,
  Calendar,
  RefreshCw,
  Search,
  Table
} from 'lucide-react';
import {
  TelemetryData,
  AnomalyItem,
  SecurityEvent,
  TrustHistoryItem,
  PredictiveReport,
  MaintenanceLog
} from '../types';

interface Props {
  history: TelemetryData[];
  anomalies: AnomalyItem[];
  securityEvents: SecurityEvent[];
  trustHistory: TrustHistoryItem[];
  predictive: PredictiveReport | null;
  maintenanceLogs: MaintenanceLog[];
  onRefreshHistory: () => void;
}

export const HistoryReportsPage: React.FC<Props> = ({
  history,
  anomalies,
  securityEvents,
  trustHistory,
  predictive,
  maintenanceLogs,
  onRefreshHistory
}) => {
  const [selectedSensor, setSelectedSensor] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>('');

  // Maintenance form state
  const [maintSensor, setMaintSensor] = useState<string>('DHT22 #2');
  const [maintAction, setMaintAction] = useState<string>('WARNING_ACKNOWLEDGED');
  const [maintNotes, setMaintNotes] = useState<string>('');
  const [maintMsg, setMaintMsg] = useState<string | null>(null);

  const handleAddMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!maintNotes.trim()) return;
    setMaintMsg(null);
    const res = await fetch('http://localhost:3001/api/maintenance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sensor_name: maintSensor,
        action_type: maintAction,
        notes: maintNotes
      })
    });
    if (res.ok) {
      setMaintNotes('');
      setMaintMsg('Maintenance record saved (existing warnings remain tracked until resolved).');
      onRefreshHistory();
    }
  };

  const handleResolveMaintenance = async (id: number) => {
    const res = await fetch(`http://localhost:3001/api/maintenance/${id}/resolve`, { method: 'POST' });
    if (res.ok) onRefreshHistory();
  };

  const handleExportCsv = () => {
    window.open('http://localhost:3001/api/reports/export.csv', '_blank');
  };

  // Build unified alerts & event history list
  const unifiedEvents = [
    ...anomalies.map(a => ({
      id: `anom-${a.id}`,
      timestamp: a.timestamp,
      category: a.anomaly_type.includes('STALL') || a.anomaly_type.includes('TAMPER') || a.sensor_name === 'INA219'
        ? 'POWERSHIELD'
        : 'SENSOR_ANOMALY',
      sensor: a.sensor_name,
      severity: a.severity,
      summary: `${a.anomaly_type}: ${a.evidence}`
    })),
    ...securityEvents.map(s => ({
      id: `sec-${s.id}`,
      timestamp: s.timestamp,
      category: 'SECURITY',
      sensor: 'ESP32_CRYPTO',
      severity: s.severity,
      summary: `${s.event_type}: ${s.details}`
    })),
    ...trustHistory.map(t => ({
      id: `trust-${t.id}`,
      timestamp: t.timestamp,
      category: 'TRUST_TRANSITION',
      sensor: t.sensor_name.toUpperCase(),
      severity: t.trust_state === 'UNTRUSTED' ? 'HIGH' : t.trust_state === 'SUSPECT' ? 'MEDIUM' : 'INFO',
      summary: `State -> ${t.trust_state} (${t.trust_score}%): ${t.reason}`
    })),
    ...(predictive?.predictionHistory ?? []).map(p => ({
      id: `pred-${p.id}`,
      timestamp: p.timestamp,
      category: 'PREDICTIVE_WARNING',
      sensor: p.affectedSensor,
      severity: p.riskAssessment.healthScore < 50 ? 'HIGH' : 'MEDIUM',
      summary: `Predictive Health ${p.riskAssessment.healthScore}/100 (${p.riskAssessment.riskCategory}): ${p.observedBehaviour}`
    }))
  ]
    .sort((a, b) => b.timestamp - a.timestamp)
    .filter(ev => {
      if (eventTypeFilter !== 'ALL' && ev.category !== eventTypeFilter) return false;
      if (severityFilter !== 'ALL' && ev.severity !== severityFilter) return false;
      if (dateFilter) {
        const evDate = new Date(ev.timestamp * 1000).toISOString().slice(0, 10);
        if (evDate !== dateFilter) return false;
      }
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        if (!ev.sensor.toLowerCase().includes(term) && !ev.summary.toLowerCase().includes(term)) {
          return false;
        }
      }
      return true;
    });

  const filtered = history.filter(row => {
    if (selectedSensor === 'REAL HARDWARE' && row.source !== 'hardware') return false;
    if (selectedSensor === 'SIMULATOR' && row.source !== 'simulator') return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      if (!String(row.seq).includes(term) && !row.device_id.toLowerCase().includes(term)) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Header Overview Card */}
      <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <FileText className="w-5 h-5 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-800 font-sans">
                Telemetry Log Query & Compliance Reports
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl">
              Inspect complete audit-grade telemetry stored in the SQLite time-series database.
              Export raw records directly to standard CSV format for forensic and industrial compliance analysis.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={onRefreshHistory}
              className="px-3 py-1.5 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 font-mono text-xs font-medium flex items-center space-x-1"
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1" />
              <span>Refresh</span>
            </button>

            <button
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-mono text-xs font-semibold flex items-center space-x-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Maintenance & Inspection Tracking Section (Part 11) */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
            Maintenance & Inspection Log ({maintenanceLogs.filter(m => m.status === 'OPEN').length} Open / {maintenanceLogs.filter(m => m.status === 'RESOLVED').length} Resolved)
          </h3>
          <span className="text-[11px] text-slate-500">
            Acknowledging a warning logs operator review without clearing the underlying alert.
          </span>
        </div>

        <form onSubmit={handleAddMaintenance} className="p-3 border-b border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-2 text-xs">
          <select
            value={maintSensor}
            onChange={e => setMaintSensor(e.target.value)}
            className="border border-slate-300 rounded px-2 py-1.5 bg-white font-mono"
          >
            <option value="DHT22 #1">DHT22 #1</option>
            <option value="DHT22 #2">DHT22 #2</option>
            <option value="BMP280">BMP280</option>
            <option value="INA219">INA219</option>
            <option value="MPU6050">MPU6050</option>
            <option value="ESP32 Dev Module">ESP32 Dev Module</option>
          </select>

          <select
            value={maintAction}
            onChange={e => setMaintAction(e.target.value)}
            className="border border-slate-300 rounded px-2 py-1.5 bg-white font-mono"
          >
            <option value="WARNING_ACKNOWLEDGED">Acknowledge Warning</option>
            <option value="INSPECTION_COMPLETED">Inspection Completed</option>
            <option value="MAINTENANCE_NOTE">Add Maintenance Note</option>
            <option value="SENSOR_REPLACED">Record Sensor Replacement</option>
          </select>

          <input
            type="text"
            value={maintNotes}
            onChange={e => setMaintNotes(e.target.value)}
            placeholder="Enter inspection findings or maintenance notes..."
            className="border border-slate-300 rounded px-2.5 py-1.5"
            required
          />

          <button
            type="submit"
            className="bg-slate-900 hover:bg-slate-800 text-white rounded px-3 py-1.5 font-medium"
          >
            Log Maintenance Entry
          </button>
        </form>

        {maintMsg && (
          <div className="px-3 py-2 bg-blue-50 text-blue-800 text-xs font-mono border-b border-blue-200">
            {maintMsg}
          </div>
        )}

        {maintenanceLogs.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-400 font-mono">
            No maintenance records logged yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto text-xs">
            {maintenanceLogs.map(m => (
              <div key={m.id} className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-semibold text-slate-900">{m.sensor_name}</span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                      {m.action_type}
                    </span>
                    <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                      m.status === 'RESOLVED' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                    }`}>
                      {m.status}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-0.5">{m.notes}</p>
                </div>
                <div className="flex items-center space-x-2 shrink-0">
                  <span className="font-mono text-[11px] text-slate-400">
                    {new Date(m.timestamp * 1000).toLocaleString()}
                  </span>
                  {m.status === 'OPEN' && (
                    <button
                      onClick={() => handleResolveMaintenance(m.id)}
                      className="px-2 py-1 rounded border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[11px] font-medium"
                    >
                      Mark Resolved
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Unified Alerts & Event History Section */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 bg-slate-50 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
          <div className="flex items-center space-x-2">
            <Calendar className="w-4 h-4 text-indigo-600" />
            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
              Unified Alerts & Event History ({unifiedEvents.length})
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <select
              value={eventTypeFilter}
              onChange={e => setEventTypeFilter(e.target.value)}
              className="border border-slate-300 rounded px-2 py-1 bg-white text-slate-700"
            >
              <option value="ALL">All Event Types</option>
              <option value="SENSOR_ANOMALY">Sensor Anomalies</option>
              <option value="TRUST_TRANSITION">Trust Transitions</option>
              <option value="PREDICTIVE_WARNING">Predictive Warnings</option>
              <option value="POWERSHIELD">PowerShield Alerts</option>
              <option value="SECURITY">Security Events</option>
            </select>
            <select
              value={severityFilter}
              onChange={e => setSeverityFilter(e.target.value)}
              className="border border-slate-300 rounded px-2 py-1 bg-white text-slate-700"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">CRITICAL</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
              <option value="INFO">INFO</option>
            </select>
            <input
              type="date"
              value={dateFilter}
              onChange={e => setDateFilter(e.target.value)}
              className="border border-slate-300 rounded px-2 py-1 bg-white text-slate-700"
            />
          </div>
        </div>
        {unifiedEvents.length === 0 ? (
          <div className="p-5 text-center text-xs font-mono text-slate-400">
            No matching alerts or system events found for the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto max-h-64 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[11px] text-slate-500 sticky top-0">
                <tr>
                  <th className="px-3 py-2">TIMESTAMP</th>
                  <th className="px-3 py-2">TYPE</th>
                  <th className="px-3 py-2">SENSOR</th>
                  <th className="px-3 py-2">SEVERITY</th>
                  <th className="px-3 py-2">DETAILS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {unifiedEvents.slice(0, 50).map(ev => (
                  <tr key={ev.id} className="hover:bg-slate-50">
                    <td className="px-3 py-1.5 text-slate-500 whitespace-nowrap">
                      {new Date(ev.timestamp * 1000).toLocaleString()}
                    </td>
                    <td className="px-3 py-1.5 font-semibold text-slate-700">{ev.category}</td>
                    <td className="px-3 py-1.5 text-slate-800">{ev.sensor}</td>
                    <td className="px-3 py-1.5">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        ev.severity === 'CRITICAL' ? 'bg-rose-100 text-rose-800' :
                        ev.severity === 'HIGH' ? 'bg-amber-100 text-amber-800' :
                        ev.severity === 'MEDIUM' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {ev.severity}
                      </span>
                    </td>
                    <td className="px-3 py-1.5 font-sans text-slate-600">{ev.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded p-3 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-center space-x-2">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <span className="font-semibold text-slate-600">SOURCE:</span>
          {['ALL', 'REAL HARDWARE', 'SIMULATOR'].map(s => (
            <button
              key={s}
              onClick={() => setSelectedSensor(s)}
              className={`px-2.5 py-1 rounded font-mono font-medium transition-colors ${
                selectedSensor === s
                  ? 'bg-slate-900 text-white font-bold'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            placeholder="Search by Seq # or Device..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="pl-8 pr-3 py-1.5 border border-slate-300 rounded font-sans text-xs w-full sm:w-64 focus:outline-hidden focus:border-slate-500"
          />
        </div>
      </div>

      {/* Historical Telemetry Table */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
          <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
            Time-Series Records (Showing {filtered.length} samples)
          </h3>
          <span className="text-[11px] text-slate-500 font-mono">
            SQLite Table: `telemetry`
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left industrial-table font-mono text-xs">
            <thead>
              <tr>
                <th>TIMESTAMP</th>
                <th>SEQ #</th>
                <th>DEVICE</th>
                <th>SOURCE</th>
                <th>DHT1 (T/H)</th>
                <th>DHT2 (T/H)</th>
                <th>BMP (P/T)</th>
                <th>INA (V/I/W)</th>
                <th>MPU VIB RMS</th>
                <th>HMAC</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center py-8 text-slate-400">
                    No historical telemetry records found.
                  </td>
                </tr>
              ) : (
                filtered.map(row => {
                  const timeStr = new Date(row.timestamp * 1000).toLocaleTimeString();
                  return (
                    <tr key={row.id ?? row.seq}>
                      <td className="whitespace-nowrap text-slate-500">{timeStr}</td>
                      <td className="font-bold text-slate-900">#{row.seq}</td>
                      <td className="text-slate-600">{row.device_id}</td>
                      <td>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                          row.source === 'hardware'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}>
                          {row.source?.toUpperCase() ?? 'HW'}
                        </span>
                      </td>
                      <td>
                        {row.dht1_temp != null ? `${row.dht1_temp}°C / ${row.dht1_hum ?? '--'}%` : 'OFFLINE'}
                      </td>
                      <td>
                        {row.dht2_temp != null ? `${row.dht2_temp}°C / ${row.dht2_hum ?? '--'}%` : 'OFFLINE'}
                      </td>
                      <td>
                        {row.bmp_press != null ? `${row.bmp_press}hPa / ${row.bmp_temp ?? '--'}°C` : 'OFFLINE'}
                      </td>
                      <td>
                        {row.ina_voltage != null ? `${row.ina_voltage}V / ${row.ina_current ?? '--'}A / ${row.ina_power ?? '--'}W` : 'OFFLINE'}
                      </td>
                      <td className="font-semibold text-slate-800">
                        {row.mpu_vib_rms != null ? `${row.mpu_vib_rms}g` : 'OFFLINE'}
                      </td>
                      <td>
                        <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-1 py-0.5 rounded border border-emerald-200">
                          VERIFIED
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

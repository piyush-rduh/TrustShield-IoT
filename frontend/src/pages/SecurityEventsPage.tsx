import React, { useState } from 'react';
import {
  Lock,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  AlertOctagon,
  Clock,
  Terminal,
  Filter
} from 'lucide-react';
import { SecurityEvent, TelemetryData } from '../types';

interface Props {
  events: SecurityEvent[];
  online: boolean;
  simulationMode: boolean;
  telemetry: TelemetryData | null;
}

export const SecurityEventsPage: React.FC<Props> = ({
  events,
  online,
  simulationMode,
  telemetry
}) => {
  const [filterType, setFilterType] = useState<string>('ALL');

  const hardwareVerified = Boolean(online && !simulationMode && telemetry?.verified);
  const simVerified = Boolean(online && simulationMode && telemetry?.verified);

  const securityMatrix = [
    {
      capability: 'HMAC-SHA256 Packet Authentication',
      status: hardwareVerified ? 'IMPLEMENTED' : 'PENDING',
      detail: hardwareVerified
        ? 'Live ESP32 HMAC-SHA256 signature verified.'
        : 'Backend verification implemented; awaiting live signed ESP32 hardware packets.'
    },
    {
      capability: 'Monotonic 64-bit Sequence Numbers',
      status: 'IMPLEMENTED',
      detail: telemetry?.seq ? `Latest verified seq #${telemetry.seq}` : 'Backend monotonic counter active.'
    },
    {
      capability: 'Anti-Replay Protection',
      status: 'IMPLEMENTED',
      detail: 'Duplicate and backward sequence numbers automatically rejected.'
    },
    {
      capability: 'Packet Verification Status',
      status: hardwareVerified ? 'IMPLEMENTED' : simVerified ? 'PENDING' : 'PENDING',
      detail: hardwareVerified
        ? 'Hardware telemetry cryptographically verified.'
        : simVerified
          ? 'Simulator test bench active; physical hardware verification pending.'
          : 'No live hardware packet verified yet.'
    },
    {
      capability: 'Invalid Packet Events',
      status: 'IMPLEMENTED',
      detail: `${events.filter(e => e.event_type === 'HMAC_SIGNATURE_MISMATCH' || e.event_type === 'REPLAY_ATTACK_DETECTED').length} invalid packet event(s) logged.`
    },
    {
      capability: 'Communication Integrity',
      status: hardwareVerified ? 'IMPLEMENTED' : 'PENDING',
      detail: hardwareVerified ? 'Payload integrity verified end-to-end.' : 'Pending physical ESP32 Wi-Fi link.'
    },
    {
      capability: 'Device Authentication',
      status: hardwareVerified ? 'IMPLEMENTED' : 'NOT CONFIGURED',
      detail: hardwareVerified
        ? `Authenticated device_id: ${telemetry?.device_id}`
        : 'Hardware device secret provisioning pending physical ESP32 connection.'
    }
  ];

  const filtered = events.filter(e => {
    if (filterType === 'ALL') return true;
    if (filterType === 'REPLAY') return e.event_type === 'REPLAY_ATTACK_DETECTED';
    if (filterType === 'HMAC') return e.event_type === 'HMAC_SIGNATURE_MISMATCH';
    if (filterType === 'AUDIT') return e.event_type === 'AUDIT';
    return true;
  });

  const replayCount = events.filter(e => e.event_type === 'REPLAY_ATTACK_DETECTED').length;
  const hmacCount = events.filter(e => e.event_type === 'HMAC_SIGNATURE_MISMATCH').length;
  const auditCount = events.filter(e => e.event_type === 'AUDIT').length;

  return (
    <div className="space-y-4">
      {/* Overview Banner */}
      <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <Lock className="w-5 h-5 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-800 font-sans">
                Cybersecurity & Telemetry Integrity Audit
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl">
              Provides real-time packet cryptographic verification (HMAC-SHA256), sequence counter
              replay defense, timestamp freshness validation, and privileged operation access control.
            </p>
          </div>

          <div className="flex items-center space-x-3 text-xs font-mono">
            <div className="p-2 bg-slate-50 rounded border border-slate-200 text-center">
              <span className="text-[10px] text-slate-400 block">REPLAY DEFENSE</span>
              <span className="font-bold text-slate-800">ACTIVE</span>
            </div>
            <div className="p-2 bg-slate-50 rounded border border-slate-200 text-center">
              <span className="text-[10px] text-slate-400 block">HMAC INTEGRITY</span>
              <span className={`font-bold ${hardwareVerified ? 'text-emerald-600' : 'text-amber-600'}`}>
                {hardwareVerified ? 'VERIFIED' : 'PENDING HW'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Security Implementation & Verification Status Matrix */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-mono">
            Cryptographic & Integrity Implementation Matrix
          </h3>
          <span className="text-[11px] font-mono text-slate-500">
            Status reflects actual firmware/backend state
          </span>
        </div>
        <div className="divide-y divide-slate-100">
          {securityMatrix.map((item, idx) => (
            <div key={idx} className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs">
              <div>
                <div className="font-semibold text-slate-800">{item.capability}</div>
                <div className="text-[11px] text-slate-500">{item.detail}</div>
              </div>
              <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border self-start sm:self-center ${
                item.status === 'IMPLEMENTED'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : item.status === 'PENDING'
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}>
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Security Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded p-3 shadow-xs">
          <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
            <span className="font-medium">REPLAY ATTACK ATTEMPTS</span>
            <AlertOctagon className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900">{replayCount}</div>
          <p className="text-[11px] text-slate-500 mt-1">
            Packets with duplicate or backward sequence numbers rejected.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded p-3 shadow-xs">
          <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
            <span className="font-medium">HMAC SIGNATURE FAILURES</span>
            <ShieldAlert className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900">{hmacCount}</div>
          <p className="text-[11px] text-slate-500 mt-1">
            Packets with tampered sensor payloads or invalid secret key.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded p-3 shadow-xs">
          <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
            <span className="font-medium">PRIVILEGED AUDIT ACTIONS</span>
            <Terminal className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900">{auditCount}</div>
          <p className="text-[11px] text-slate-500 mt-1">
            Authorized setting updates and motor actuator control dispatches.
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="bg-white border border-slate-200 rounded p-3 shadow-xs flex items-center justify-between text-xs">
        <div className="flex items-center space-x-2">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <span className="font-semibold text-slate-600">FILTER:</span>
          {[
            { id: 'ALL', label: 'All Events' },
            { id: 'REPLAY', label: `Replay Attacks (${replayCount})` },
            { id: 'HMAC', label: `HMAC Tampering (${hmacCount})` },
            { id: 'AUDIT', label: `Audit Log (${auditCount})` }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setFilterType(tab.id)}
              className={`px-2.5 py-1 rounded font-mono font-medium transition-colors ${
                filterType === tab.id
                  ? 'bg-slate-900 text-white font-bold'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-xs text-slate-400 font-mono">
          Showing {filtered.length} of {events.length} records
        </span>
      </div>

      {/* Events Table */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left industrial-table font-mono text-xs">
            <thead>
              <tr>
                <th>TIMESTAMP</th>
                <th>EVENT TYPE</th>
                <th>SEVERITY</th>
                <th>SEQUENCE #</th>
                <th>CLIENT SOURCE</th>
                <th>SECURITY DETAILS</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-slate-400">
                    No security events recorded in this category.
                  </td>
                </tr>
              ) : (
                filtered.map(evt => {
                  const timeStr = new Date(evt.timestamp * 1000).toLocaleString();
                  let sevClass = 'bg-slate-100 text-slate-700 border-slate-200';
                  if (evt.severity === 'CRITICAL') sevClass = 'bg-rose-50 text-rose-700 border-rose-300 font-bold';
                  else if (evt.severity === 'HIGH') sevClass = 'bg-amber-50 text-amber-700 border-amber-300 font-bold';
                  else if (evt.severity === 'INFO') sevClass = 'bg-blue-50 text-blue-700 border-blue-200';

                  return (
                    <tr key={evt.id}>
                      <td className="whitespace-nowrap text-slate-500">{timeStr}</td>
                      <td className="font-bold text-slate-900">{evt.event_type}</td>
                      <td>
                        <span className={`px-2 py-0.5 rounded text-[10px] border ${sevClass}`}>
                          {evt.severity}
                        </span>
                      </td>
                      <td className="text-slate-600">{evt.seq_num ? `#${evt.seq_num}` : '--'}</td>
                      <td className="text-slate-500">{evt.client_ip || '127.0.0.1'}</td>
                      <td className="font-sans text-xs text-slate-700 max-w-md">{evt.details}</td>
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

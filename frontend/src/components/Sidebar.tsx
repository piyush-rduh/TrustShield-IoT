import React from 'react';
import {
  LayoutDashboard,
  Activity,
  ShieldCheck,
  HeartPulse,
  Zap,
  AlertTriangle,
  Cpu,
  History,
  Settings
} from 'lucide-react';

export type PageId =
  | 'overview'
  | 'live-sensors'
  | 'sensor-truth'
  | 'predictive'
  | 'powershield'
  | 'anomalies'
  | 'hardware'
  | 'reports'
  | 'settings';

interface Props {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  activeAnomaliesCount?: number;
  predictiveWarningsCount?: number;
  simulationMode?: boolean;
}

export const Sidebar: React.FC<Props> = ({
  activePage,
  onSelectPage,
  activeAnomaliesCount = 0,
  predictiveWarningsCount = 0,
  simulationMode = false
}) => {
  const navItems: Array<{
    id: PageId;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    badgeColor?: string;
  }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'live-sensors', label: 'Live Sensors', icon: <Activity className="w-4 h-4" /> },
    { id: 'sensor-truth', label: 'SensorTrust', icon: <ShieldCheck className="w-4 h-4" /> },
    {
      id: 'predictive',
      label: 'Predictive Health',
      icon: <HeartPulse className="w-4 h-4" />,
      badge: predictiveWarningsCount,
      badgeColor: 'bg-amber-100 text-amber-800'
    },
    { id: 'powershield', label: 'PowerShield', icon: <Zap className="w-4 h-4" /> },
    {
      id: 'anomalies',
      label: 'Anomaly Detection',
      icon: <AlertTriangle className="w-4 h-4" />,
      badge: activeAnomaliesCount,
      badgeColor: 'bg-rose-100 text-rose-800'
    },
    { id: 'hardware', label: 'Hardware', icon: <Cpu className="w-4 h-4" /> },
    { id: 'reports', label: 'Event History', icon: <History className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings & Safety', icon: <Settings className="w-4 h-4" /> }
  ];

  return (
    <aside className="w-56 bg-white border-r border-slate-200 flex flex-col shrink-0 select-none">
      <div className="px-4 py-3 border-b border-slate-100">
        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
          Navigation
        </span>
      </div>

      <nav className="p-2.5 space-y-1 flex-1 overflow-y-auto">
        {navItems.map(item => {
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectPage(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition-colors text-left ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <span className={isActive ? 'text-white' : 'text-slate-500'}>
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </div>
              {item.badge && item.badge > 0 ? (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full font-semibold ${
                    isActive ? 'bg-white/20 text-white' : item.badgeColor
                  }`}
                >
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 bg-slate-50 text-[11px] text-slate-500">
        <div className="flex justify-between items-center">
          <span>Active Mode</span>
          <span className={`font-semibold ${simulationMode ? 'text-blue-700' : 'text-emerald-700'}`}>
            {simulationMode ? 'DEMO MODE' : 'LIVE HARDWARE'}
          </span>
        </div>
      </div>
    </aside>
  );
};

import React, { useState } from 'react';

export interface ChartPoint {
  label: string;
  value: number;
  secondaryValue?: number;
  baseline?: number;
  upperBound?: number;
  lowerBound?: number;
}

interface Props {
  data: ChartPoint[];
  height?: number;
  primaryLabel: string;
  primaryColor?: string;
  secondaryLabel?: string;
  secondaryColor?: string;
  baselineLabel?: string;
  unit?: string;
  secondaryUnit?: string;
  showBounds?: boolean;
  emptyMessage?: string;
}

export const InteractiveLineChart: React.FC<Props> = ({
  data,
  height = 200,
  primaryLabel,
  primaryColor = '#2563eb',
  secondaryLabel,
  secondaryColor = '#f59e0b',
  baselineLabel = 'EWMA Baseline',
  unit = '',
  secondaryUnit = '',
  showBounds = false,
  emptyMessage = 'Awaiting telemetry samples for interactive chart...'
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data || data.length < 2) {
    return (
      <div
        className="flex items-center justify-center text-xs text-slate-400 bg-slate-50 border border-slate-200 rounded font-mono"
        style={{ height }}
      >
        {emptyMessage}
      </div>
    );
  }

  const width = 680;
  const padL = 44;
  const padR = 16;
  const padT = 14;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const allValues: number[] = [];
  for (const pt of data) {
    if (pt.value !== null && !isNaN(pt.value)) allValues.push(pt.value);
    if (pt.secondaryValue !== undefined && !isNaN(pt.secondaryValue)) allValues.push(pt.secondaryValue);
    if (pt.baseline !== undefined && !isNaN(pt.baseline)) allValues.push(pt.baseline);
    if (showBounds && pt.upperBound !== undefined && !isNaN(pt.upperBound)) allValues.push(pt.upperBound);
    if (showBounds && pt.lowerBound !== undefined && !isNaN(pt.lowerBound)) allValues.push(pt.lowerBound);
  }

  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const margin = (rawMax - rawMin) * 0.1 || 1;
  const minVal = rawMin - margin;
  const maxVal = rawMax + margin;
  const range = maxVal - minVal || 1;

  const getX = (idx: number) => padL + (idx / (data.length - 1)) * plotW;
  const getY = (val: number) => padT + plotH - ((val - minVal) / range) * plotH;

  const primaryPoints = data.map((d, i) => `${getX(i).toFixed(1)},${getY(d.value).toFixed(1)}`).join(' ');

  const hasSecondary = secondaryLabel && data.some(d => d.secondaryValue !== undefined);
  const secondaryPoints = hasSecondary
    ? data.map((d, i) => `${getX(i).toFixed(1)},${getY(d.secondaryValue ?? d.value).toFixed(1)}`).join(' ')
    : '';

  const hasBaseline = data.some(d => d.baseline !== undefined);
  const baselinePoints = hasBaseline
    ? data.map((d, i) => `${getX(i).toFixed(1)},${getY(d.baseline ?? d.value).toFixed(1)}`).join(' ')
    : '';

  const hasBounds = showBounds && data.some(d => d.upperBound !== undefined && d.lowerBound !== undefined);
  const bandPoints = hasBounds
    ? [
        ...data.map((d, i) => `${getX(i).toFixed(1)},${getY(d.upperBound ?? d.value).toFixed(1)}`),
        ...data
          .slice()
          .reverse()
          .map((d, idx) => {
            const origIdx = data.length - 1 - idx;
            return `${getX(origIdx).toFixed(1)},${getY(d.lowerBound ?? d.value).toFixed(1)}`;
          })
      ].join(' ')
    : '';

  const hovered = hoverIdx !== null ? data[hoverIdx] : null;
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(t => minVal + t * range);

  return (
    <div className="relative select-none">
      {/* Legend & Hover Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11px] font-mono">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center space-x-1.5">
            <span className="w-2.5 h-0.5 inline-block" style={{ backgroundColor: primaryColor }} />
            <span className="text-slate-700 font-semibold">{primaryLabel}</span>
          </span>
          {hasBaseline && (
            <span className="flex items-center space-x-1.5">
              <span className="w-2.5 h-0.5 inline-block border-t border-dashed border-emerald-600" />
              <span className="text-emerald-700">{baselineLabel}</span>
            </span>
          )}
          {hasBounds && (
            <span className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2 inline-block bg-emerald-100 border border-emerald-300 rounded-xs" />
              <span className="text-slate-500">±3σ Envelope</span>
            </span>
          )}
          {hasSecondary && (
            <span className="flex items-center space-x-1.5">
              <span className="w-2.5 h-0.5 inline-block" style={{ backgroundColor: secondaryColor }} />
              <span className="text-slate-700 font-semibold">{secondaryLabel}</span>
            </span>
          )}
        </div>

        {hovered && (
          <div className="bg-slate-900 text-white px-2 py-0.5 rounded text-[10px] flex items-center space-x-2">
            <span className="text-slate-400">{hovered.label}</span>
            <span>
              {primaryLabel}: <strong>{hovered.value.toFixed(2)}{unit}</strong>
            </span>
            {hovered.secondaryValue !== undefined && secondaryLabel && (
              <span className="text-amber-300">
                {secondaryLabel}: <strong>{hovered.secondaryValue.toFixed(2)}{secondaryUnit}</strong>
              </span>
            )}
            {hovered.baseline !== undefined && (
              <span className="text-emerald-300">
                EWMA: <strong>{hovered.baseline.toFixed(2)}{unit}</strong>
              </span>
            )}
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible bg-slate-50/40 border border-slate-100 rounded"
        style={{ height }}
        onMouseLeave={() => setHoverIdx(null)}
      >
        {/* Horizontal gridlines & Y ticks */}
        {yTicks.map((val, idx) => {
          const y = getY(val);
          return (
            <g key={idx}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#e2e8f0" strokeDasharray="2 2" strokeWidth="1" />
              <text x={padL - 6} y={y + 3} textAnchor="end" className="fill-slate-400 text-[9px] font-mono">
                {val.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* 3-sigma shaded band */}
        {hasBounds && <polygon points={bandPoints} fill="rgba(16, 185, 129, 0.12)" />}

        {/* Baseline dashed line */}
        {hasBaseline && (
          <polyline
            fill="none"
            stroke="#059669"
            strokeWidth="1.5"
            strokeDasharray="4 3"
            points={baselinePoints}
          />
        )}

        {/* Secondary line */}
        {hasSecondary && (
          <polyline
            fill="none"
            stroke={secondaryColor}
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={secondaryPoints}
          />
        )}

        {/* Primary line */}
        <polyline
          fill="none"
          stroke={primaryColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={primaryPoints}
        />

        {/* Hover crosshair */}
        {hoverIdx !== null && (
          <g>
            <line
              x1={getX(hoverIdx)}
              y1={padT}
              x2={getX(hoverIdx)}
              y2={height - padB}
              stroke="#94a3b8"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <circle
              cx={getX(hoverIdx)}
              cy={getY(data[hoverIdx].value)}
              r="4"
              fill={primaryColor}
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            {hasSecondary && data[hoverIdx].secondaryValue !== undefined && (
              <circle
                cx={getX(hoverIdx)}
                cy={getY(data[hoverIdx].secondaryValue!)}
                r="4"
                fill={secondaryColor}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            )}
          </g>
        )}

        {/* X-axis first, middle, last labels */}
        {[0, Math.floor(data.length / 2), data.length - 1].map(idx => (
          <text
            key={idx}
            x={getX(idx)}
            y={height - 8}
            textAnchor={idx === 0 ? 'start' : idx === data.length - 1 ? 'end' : 'middle'}
            className="fill-slate-400 text-[9px] font-mono"
          >
            {data[idx]?.label}
          </text>
        ))}

        {/* Invisible hover hit columns */}
        {data.map((_, i) => {
          const colW = plotW / Math.max(1, data.length - 1);
          return (
            <rect
              key={i}
              x={getX(i) - colW / 2}
              y={padT}
              width={colW}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(i)}
            />
          );
        })}
      </svg>
    </div>
  );
};

import React from 'react';

interface Props {
  data: number[];
  width?: number;
  height?: number;
  strokeColor?: string;
  fillColor?: string;
  unit?: string;
  showMinMax?: boolean;
}

export const Sparkline: React.FC<Props> = ({
  data,
  width = 240,
  height = 56,
  strokeColor = '#3b82f6',
  fillColor = 'rgba(59, 130, 246, 0.08)',
  unit = '',
  showMinMax = true
}) => {
  if (!data || data.length < 2) {
    return (
      <div
        className="flex items-center justify-center text-xs text-slate-400 bg-slate-50 border border-slate-200 rounded font-mono"
        style={{ width: '100%', height }}
      >
        Awaiting telemetry history...
      </div>
    );
  }

  const valid = data.filter(v => v !== null && !isNaN(v));
  if (valid.length < 2) {
    return <div className="text-xs text-slate-400">Insufficient data points</div>;
  }

  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const range = max === min ? 1 : max - min;
  const padding = 6;
  const graphH = height - (padding * 2);

  // Compute SVG points
  const points = valid.map((val, idx) => {
    const x = padding + (idx / (valid.length - 1)) * (width - padding * 2);
    const y = height - padding - ((val - min) / range) * graphH;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const polylineStr = points.join(' ');
  const areaPoints = `${padding},${height - padding} ${polylineStr} ${width - padding},${height - padding}`;

  const latest = valid[valid.length - 1];

  return (
    <div className="relative select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        style={{ height }}
      >
        <polygon points={areaPoints} fill={fillColor} />
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polylineStr}
        />
        {/* Latest point dot */}
        {points.length > 0 && (
          <circle
            cx={points[points.length - 1].split(',')[0]}
            cy={points[points.length - 1].split(',')[1]}
            r="3"
            fill={strokeColor}
          />
        )}
      </svg>
      {showMinMax && (
        <div className="flex justify-between items-center text-[10px] text-slate-600 font-mono mt-0.5 px-0.5">
          <span>Min: {min.toFixed(1)}{unit}</span>
          <span className="font-semibold text-slate-700">Latest: {latest.toFixed(1)}{unit}</span>
          <span>Max: {max.toFixed(1)}{unit}</span>
        </div>
      )}
    </div>
  );
};

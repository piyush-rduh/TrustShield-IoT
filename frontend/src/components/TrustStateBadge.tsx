import React from 'react';
import { TrustState } from '../types';

interface Props {
  state: TrustState | string;
  size?: 'sm' | 'md';
}

export const TrustStateBadge: React.FC<Props> = ({ state, size = 'md' }) => {
  const normState = (state || 'NORMAL').toUpperCase();

  let styles = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  let dotColor = 'bg-emerald-500';

  if (normState === 'SUSPECT' || normState === 'WARNING') {
    styles = 'bg-amber-50 text-amber-700 border-amber-200';
    dotColor = 'bg-amber-500';
  } else if (normState === 'UNTRUSTED' || normState === 'CRITICAL') {
    styles = 'bg-rose-50 text-rose-700 border-rose-200';
    dotColor = 'bg-rose-500';
  } else if (normState === 'REVALIDATING' || normState === 'DEGRADED') {
    styles = 'bg-blue-50 text-blue-700 border-blue-200';
    dotColor = 'bg-blue-500 animate-pulse';
  }

  const px = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';

  return (
    <span className={`inline-flex items-center font-mono font-medium rounded border ${styles} ${px}`}>
      <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${dotColor}`}></span>
      {normState}
    </span>
  );
};

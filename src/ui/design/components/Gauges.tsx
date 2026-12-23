/**
 * ZERO40 Data Visualization & Gauge Primitives:
 * - ProgressRing
 * - CircularGauge (supports direct SVG stroke/needle refs for 60Hz rAF bypass)
 * - HandlingDiamond (Race / Drift / Road / Off-Road tune balance chart)
 */

import React from 'react';

export interface DsProgressRingProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  label?: string;
  children?: React.ReactNode;
}

export function ProgressRing({
  value,
  max = 100,
  size = 48,
  strokeWidth = 4,
  color = 'var(--ds-accent)',
  trackColor = 'rgba(255,255,255,0.14)',
  label,
  children,
}: DsProgressRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = Math.max(0, Math.min(1, value / Math.max(1, max)));
  const dashOffset = circumference * (1 - ratio);

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-label={label}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      {children ? <div className="absolute inset-0 flex items-center justify-center">{children}</div> : null}
    </div>
  );
}

export interface DsCircularGaugeProps {
  value: number;
  max?: number;
  redlineRatio?: number;
  size?: number;
  strokeWidth?: number;
  arcRef?: React.Ref<SVGCircleElement>;
  needleRef?: React.Ref<SVGGElement>;
  children?: React.ReactNode;
  ariaLabel?: string;
}

export function CircularGauge({
  value,
  max = 100,
  redlineRatio = 0.82,
  size = 148,
  strokeWidth = 8,
  arcRef,
  needleRef,
  children,
  ariaLabel = 'Gauge',
}: DsCircularGaugeProps) {
  const radius = (size - strokeWidth - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const arcSpan = circumference * 0.75; // 270° sweep
  const ratio = Math.max(0, Math.min(1, value / Math.max(1, max)));
  const activeLen = arcSpan * ratio;
  const redlineLen = arcSpan * (1 - redlineRatio);
  const needleAngleDeg = -135 + ratio * 270;

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={ariaLabel}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <g transform={`rotate(135 ${size / 2} ${size / 2})`}>
          {/* Base track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcSpan} ${circumference}`}
            strokeLinecap="round"
          />
          {/* Redline band */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--ds-danger)"
            strokeOpacity={0.65}
            strokeWidth={strokeWidth}
            strokeDasharray={`${redlineLen} ${circumference}`}
            strokeDashoffset={-(arcSpan - redlineLen)}
            strokeLinecap="butt"
          />
          {/* Active progress arc (can be driven via rAF ref) */}
          <circle
            ref={arcRef}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={ratio >= redlineRatio ? 'var(--ds-danger)' : 'var(--ds-accent)'}
            strokeWidth={strokeWidth}
            strokeDasharray={`${activeLen} ${circumference}`}
            strokeLinecap="round"
          />
        </g>
        {needleRef ? (
          <g
            ref={needleRef}
            transform={`rotate(${needleAngleDeg} ${size / 2} ${size / 2})`}
            style={{ transformOrigin: `${size / 2}px ${size / 2}px` }}
          >
            <line
              x1={size / 2}
              y1={size / 2}
              x2={size / 2}
              y2={strokeWidth + 14}
              stroke="var(--ds-text-primary)"
              strokeWidth={2}
              strokeLinecap="round"
            />
          </g>
        ) : null}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        {children}
      </div>
    </div>
  );
}

export interface DsHandlingDiamondProps {
  /** -1 = Race, +1 = Drift */
  raceDrift: number;
  /** -1 = Road, +1 = Off-road */
  roadOffroad: number;
  /** Optional preview position when hovering an upgrade/car */
  previewRaceDrift?: number;
  previewRoadOffroad?: number;
  labels?: {
    top: string;
    right: string;
    bottom: string;
    left: string;
  };
  size?: number;
}

export function HandlingDiamond({
  raceDrift,
  roadOffroad,
  previewRaceDrift,
  previewRoadOffroad,
  labels = { top: 'OFF-ROAD', right: 'DRIFT', bottom: 'ROAD', left: 'RACE' },
  size = 156,
}: DsHandlingDiamondProps) {
  const half = size / 2;
  const plot = size * 0.3;
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  const x = half + clamp(raceDrift) * plot;
  const y = half - clamp(roadOffroad) * plot;
  const hasPreview =
    typeof previewRaceDrift === 'number' && typeof previewRoadOffroad === 'number';
  const px = hasPreview ? half + clamp(previewRaceDrift!) * plot : x;
  const py = hasPreview ? half - clamp(previewRoadOffroad!) * plot : y;

  return (
    <div
      data-testid="handling-diamond"
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
      aria-label="Handling balance chart"
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <rect
          x={half - plot}
          y={half - plot}
          width={plot * 2}
          height={plot * 2}
          fill="rgba(255,255,255,0.04)"
          stroke="var(--ds-border-strong)"
          strokeWidth={1}
        />
        <rect
          x={half - plot * 0.5}
          y={half - plot * 0.5}
          width={plot}
          height={plot}
          fill="none"
          stroke="var(--ds-border-subtle)"
          strokeWidth={1}
        />
        <line x1={half} y1={half - plot} x2={half} y2={half + plot} stroke="var(--ds-border-subtle)" strokeDasharray="3 3" />
        <line x1={half - plot} y1={half} x2={half + plot} y2={half} stroke="var(--ds-border-subtle)" strokeDasharray="3 3" />
        {hasPreview && (px !== x || py !== y) ? (
          <>
            <line x1={x} y1={y} x2={px} y2={py} stroke="var(--ds-success)" strokeWidth={1.5} strokeDasharray="2 2" />
            <circle cx={px} cy={py} r={4.5} fill="var(--ds-success)" fillOpacity={0.85} />
          </>
        ) : null}
        <circle cx={x} cy={y} r={5} fill="var(--ds-text-primary)" stroke="var(--ds-surface-base)" strokeWidth={1.5} />
      </svg>
      <span className="absolute top-0 inset-x-0 text-center font-mono-tabular text-[11px] font-bold text-[var(--ds-text-secondary)]">
        {labels.top}
      </span>
      <span className="absolute bottom-0 inset-x-0 text-center font-mono-tabular text-[11px] font-bold text-[var(--ds-text-secondary)]">
        {labels.bottom}
      </span>
      <span className="absolute left-0 top-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-[var(--ds-text-secondary)]">
        {labels.left}
      </span>
      <span className="absolute right-0 top-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-[var(--ds-text-secondary)]">
        {labels.right}
      </span>
    </div>
  );
}

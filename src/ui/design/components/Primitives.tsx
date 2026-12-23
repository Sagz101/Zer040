/**
 * ZERO40 Design System Component Library — Primitives.
 * Every interactive primitive supports keyboard, touch (>=48px tap target option),
 * and gamepad focus states (`data-ds-focus` + `focus-visible`), strict ARIA roles,
 * and WCAG AA contrast with icon + text (never color-only cues).
 */

import React, { useId } from 'react';
import type { InputDeviceKind } from '../uiConfig';
import { IconCheckCircle, IconClose, IconInfo, IconLock, IconShieldAlert, IconWarning } from '../icons';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface DsButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
  gamepadFocused?: boolean;
  fullWidth?: boolean;
}

const BUTTON_VARIANT_CLS: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--ds-accent)] text-[var(--ds-text-inverse)] border border-amber-300/60 hover:brightness-105',
  secondary:
    'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-primary)] border border-[var(--ds-border-strong)] hover:bg-[#172834]',
  ghost:
    'bg-transparent text-[var(--ds-text-secondary)] border border-transparent hover:bg-white/8 hover:text-[var(--ds-text-primary)]',
  danger:
    'bg-[#2a0f12] text-[var(--ds-danger-text)] border border-[var(--ds-danger)]/60 hover:bg-[#3a151a]',
};

const BUTTON_SIZE_CLS: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] px-3 text-xs',
  md: 'min-h-[48px] px-4 text-xs sm:text-sm',
  lg: 'min-h-[54px] px-6 text-sm sm:text-base',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  iconRight,
  gamepadFocused = false,
  fullWidth = false,
  className = '',
  disabled,
  children,
  type = 'button',
  ...rest
}: DsButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      data-ds-focus={gamepadFocused ? 'true' : undefined}
      className={`ds-focus-ring inline-flex items-center justify-center gap-2 rounded-[var(--ds-radius-sm)] font-display font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${BUTTON_VARIANT_CLS[variant]} ${BUTTON_SIZE_CLS[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {icon ? <span className="shrink-0">{icon}</span> : null}
      <span>{children}</span>
      {iconRight ? <span className="shrink-0">{iconRight}</span> : null}
    </button>
  );
}

export interface DsFocusRingProps {
  active?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function FocusRing({ active = false, className = '', children }: DsFocusRingProps) {
  return (
    <div
      data-ds-focus={active ? 'true' : undefined}
      className={`rounded-[var(--ds-radius-sm)] transition-shadow ${active ? 'ring-2 ring-[var(--ds-accent)] ring-offset-2 ring-offset-[var(--ds-surface-base)]' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

export interface DsTileProps {
  label: string;
  sublabel?: string;
  icon: React.ReactNode;
  selected?: boolean;
  locked?: boolean;
  lockReason?: string;
  badgeCount?: number;
  gamepadFocused?: boolean;
  onClick?: () => void;
  testId?: string;
}

export function Tile({
  label,
  sublabel,
  icon,
  selected = false,
  locked = false,
  lockReason,
  badgeCount,
  gamepadFocused = false,
  onClick,
  testId,
}: DsTileProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      data-ds-focus={gamepadFocused ? 'true' : undefined}
      aria-pressed={selected}
      aria-disabled={locked}
      title={locked && lockReason ? lockReason : undefined}
      onClick={locked ? undefined : onClick}
      className={`ds-focus-ring relative flex flex-col items-center justify-center gap-2 rounded-[var(--ds-radius-sm)] border min-h-[96px] px-4 py-3 text-center transition-colors ${
        selected
          ? 'bg-[var(--ds-text-primary)] text-[var(--ds-text-inverse)] border-[var(--ds-accent)] cursor-pointer'
          : locked
            ? 'ds-panel border-white/10 text-[var(--ds-text-muted)] opacity-75 cursor-not-allowed'
            : 'ds-panel border-[var(--ds-border-subtle)] text-[var(--ds-text-primary)] hover:border-[var(--ds-border-strong)] hover:bg-[#101d26] cursor-pointer'
      }`}
    >
      {typeof badgeCount === 'number' && badgeCount > 0 && !locked && (
        <span
          className={`absolute top-2 right-2 font-mono-tabular text-[11px] font-bold px-1.5 py-0.5 rounded-[var(--ds-radius-xs)] ${
            selected ? 'bg-[var(--ds-surface-base)] text-[var(--ds-accent-text)]' : 'bg-white/10 text-[var(--ds-text-secondary)]'
          }`}
        >
          {badgeCount}
        </span>
      )}
      <span className="shrink-0">{locked ? <IconLock size={22} /> : icon}</span>
      <span className="font-display text-xs sm:text-sm font-bold uppercase tracking-wider leading-tight">
        {label}
      </span>
      {locked && lockReason ? (
        <span className="text-[11px] text-[var(--ds-warning-text)] leading-tight">{lockReason}</span>
      ) : sublabel ? (
        <span className={`text-[11px] leading-tight ${selected ? 'text-[#243038]' : 'text-[var(--ds-text-muted)]'}`}>
          {sublabel}
        </span>
      ) : null}
    </button>
  );
}

export interface DsStatBarProps {
  label: string;
  value: number;
  max?: number;
  delta?: number;
  displayValue?: string;
}

export function StatBar({ label, value, max = 100, delta = 0, displayValue }: DsStatBarProps) {
  const safeMax = Math.max(1, max);
  const basePct = Math.max(0, Math.min(100, (value / safeMax) * 100));
  const targetPct = Math.max(0, Math.min(100, ((value + delta) / safeMax) * 100));
  const isGain = delta > 0.001;
  const isLoss = delta < -0.001;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-display font-bold uppercase tracking-wider text-[var(--ds-text-secondary)]">
          {label}
        </span>
        <span className="font-mono-tabular font-bold text-[var(--ds-text-primary)] flex items-center gap-1.5">
          <span>{displayValue ?? value.toFixed(1)}</span>
          {isGain ? (
            <span className="text-[var(--ds-success-text)]">+{delta.toFixed(1)}</span>
          ) : isLoss ? (
            <span className="text-[var(--ds-danger-text)]">{delta.toFixed(1)}</span>
          ) : null}
        </span>
      </div>
      <div className="relative h-2 w-full rounded-[var(--ds-radius-xs)] bg-white/10 overflow-hidden">
        {isGain && (
          <div
            aria-hidden="true"
            className="absolute inset-y-0 left-0 bg-[var(--ds-success)]/55"
            style={{ width: `${targetPct}%` }}
          />
        )}
        <div
          className="relative h-full bg-[var(--ds-text-primary)] transition-[width] duration-200"
          style={{ width: `${isLoss ? targetPct : basePct}%` }}
        />
        {isLoss && (
          <div
            aria-hidden="true"
            className="absolute inset-y-0 bg-[var(--ds-danger)]/65"
            style={{ left: `${targetPct}%`, width: `${Math.max(0, basePct - targetPct)}%` }}
          />
        )}
      </div>
    </div>
  );
}

export interface DsTabItem {
  id: string;
  label: string;
  hasNotification?: boolean;
  testId?: string;
}

export interface DsTabsProps {
  items: DsTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  device?: InputDeviceKind;
  ariaLabel: string;
  className?: string;
}

export function Tabs({
  items,
  activeId,
  onChange,
  device = 'keyboard',
  ariaLabel,
  className = '',
}: DsTabsProps) {
  const prevGlyph = device === 'gamepad' ? 'L1' : device === 'keyboard' ? 'Q' : null;
  const nextGlyph = device === 'gamepad' ? 'R1' : device === 'keyboard' ? 'E' : null;

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {prevGlyph ? (
        <kbd className="hidden sm:inline-flex items-center justify-center min-w-[30px] h-7 px-1.5 rounded-[var(--ds-radius-xs)] border border-[var(--ds-border-strong)] bg-[var(--ds-surface-elevated)] font-mono-tabular text-[11px] font-bold text-[var(--ds-text-secondary)]">
          {prevGlyph}
        </kbd>
      ) : null}
      <div role="tablist" aria-label={ariaLabel} className="flex items-center gap-1 overflow-x-auto">
        {items.map((item) => {
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={item.testId}
              onClick={() => onChange(item.id)}
              className={`ds-focus-ring relative min-h-[44px] px-4 rounded-[var(--ds-radius-xs)] font-display text-xs sm:text-sm font-bold uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--ds-text-primary)] text-[var(--ds-text-inverse)]'
                  : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)] hover:bg-white/8'
              }`}
            >
              <span>{item.label}</span>
              {item.hasNotification && !active ? (
                <span
                  aria-label="New"
                  className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-[var(--ds-accent)] align-middle"
                />
              ) : null}
            </button>
          );
        })}
      </div>
      {nextGlyph ? (
        <kbd className="hidden sm:inline-flex items-center justify-center min-w-[30px] h-7 px-1.5 rounded-[var(--ds-radius-xs)] border border-[var(--ds-border-strong)] bg-[var(--ds-surface-elevated)] font-mono-tabular text-[11px] font-bold text-[var(--ds-text-secondary)]">
          {nextGlyph}
        </kbd>
      ) : null}
    </div>
  );
}

export type AlertSeverity = 'info' | 'warning' | 'critical' | 'success';

const SEVERITY_META: Record<AlertSeverity, { border: string; text: string; bg: string; Icon: typeof IconInfo }> = {
  info: {
    border: 'border-sky-400/45',
    text: 'text-sky-200',
    bg: 'bg-[#081721]/92',
    Icon: IconInfo,
  },
  warning: {
    border: 'border-[var(--ds-warning)]/60',
    text: 'text-[var(--ds-warning-text)]',
    bg: 'bg-[#1c1507]/92',
    Icon: IconWarning,
  },
  critical: {
    border: 'border-[var(--ds-danger)]/75',
    text: 'text-[var(--ds-danger-text)]',
    bg: 'bg-[#220a0d]/94',
    Icon: IconShieldAlert,
  },
  success: {
    border: 'border-[var(--ds-success)]/55',
    text: 'text-[var(--ds-success-text)]',
    bg: 'bg-[#081c11]/92',
    Icon: IconCheckCircle,
  },
};

export interface DsToastProps {
  message: string;
  severity?: AlertSeverity;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}

export function Toast({ message, severity = 'info', actionLabel, onAction, onDismiss }: DsToastProps) {
  const meta = SEVERITY_META[severity];
  const Icon = meta.Icon;
  return (
    <div
      role="status"
      aria-live={severity === 'critical' ? 'assertive' : 'polite'}
      className={`ds-panel flex items-center gap-2.5 rounded-[var(--ds-radius-sm)] border px-3.5 py-2.5 shadow-lg ${meta.border} ${meta.bg}`}
    >
      <Icon size={18} className={`shrink-0 ${meta.text}`} />
      <span className="text-xs sm:text-sm font-medium text-[var(--ds-text-primary)]">{message}</span>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="ds-focus-ring min-h-[36px] px-2.5 rounded-[var(--ds-radius-xs)] border border-white/20 bg-white/10 text-xs font-display font-bold uppercase text-[var(--ds-accent-text)] cursor-pointer shrink-0"
        >
          {actionLabel}
        </button>
      ) : null}
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="ds-focus-ring min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-[var(--ds-radius-xs)] text-[var(--ds-text-secondary)] hover:bg-white/10 cursor-pointer shrink-0"
        >
          <IconClose size={16} />
        </button>
      ) : null}
    </div>
  );
}

export interface DsBannerProps {
  title: string;
  body?: string;
  severity?: AlertSeverity;
  icon?: React.ReactNode;
  onDismiss?: () => void;
  testId?: string;
}

export function Banner({ title, body, severity = 'info', icon, onDismiss, testId }: DsBannerProps) {
  const meta = SEVERITY_META[severity];
  const DefaultIcon = meta.Icon;
  return (
    <div
      data-testid={testId}
      role="alert"
      aria-live={severity === 'critical' ? 'assertive' : 'polite'}
      className={`flex items-start gap-2.5 rounded-[var(--ds-radius-sm)] border px-3.5 py-2.5 shadow-lg ${meta.border} ${meta.bg}`}
    >
      <span className={`shrink-0 mt-0.5 ${meta.text}`}>{icon ?? <DefaultIcon size={18} />}</span>
      <div className="min-w-0 flex-1">
        <div className={`font-display text-xs sm:text-sm font-bold uppercase tracking-wider ${meta.text}`}>
          {title}
        </div>
        {body ? <p className="mt-0.5 text-xs text-[var(--ds-text-secondary)] leading-snug">{body}</p> : null}
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss alert"
          className="ds-focus-ring min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-[var(--ds-radius-xs)] text-[var(--ds-text-secondary)] hover:bg-white/10 cursor-pointer shrink-0"
        >
          <IconClose size={16} />
        </button>
      ) : null}
    </div>
  );
}

export interface DsModalProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  testId?: string;
  children: React.ReactNode;
}

export function Modal({
  title,
  subtitle,
  onClose,
  footer,
  maxWidthClass = 'max-w-2xl',
  testId,
  children,
}: DsModalProps) {
  const headingId = useId();
  return (
    <div
      data-testid={testId}
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
      style={{ zIndex: 'var(--ds-z-modal)' }}
      className="fixed inset-0 flex items-center justify-center bg-[var(--ds-surface-scrim)] backdrop-blur-sm p-3 sm:p-6 pointer-events-auto overflow-y-auto"
    >
      <div className={`ds-panel w-full ${maxWidthClass} rounded-[var(--ds-radius-md)] shadow-2xl flex flex-col max-h-[92vh] overflow-hidden`}>
        <div className="flex items-start justify-between gap-4 border-b border-[var(--ds-border-subtle)] px-5 py-4">
          <div className="min-w-0">
            <h2 id={headingId} className="font-display text-lg sm:text-xl font-bold uppercase tracking-wide text-[var(--ds-text-primary)]">
              {title}
            </h2>
            {subtitle ? <p className="mt-0.5 text-xs text-[var(--ds-text-muted)]">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="ds-focus-ring min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-subtle)] text-[var(--ds-text-secondary)] hover:bg-white/10 cursor-pointer shrink-0"
          >
            <IconClose size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--ds-border-subtle)] bg-[#060c11] px-5 py-3">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export interface DsCoachMarkProps {
  title: string;
  body: string;
  stepText?: string;
  primaryLabel?: string;
  onAcknowledge?: () => void;
  onSkip?: () => void;
  testId?: string;
}

export function CoachMark({
  title,
  body,
  stepText,
  primaryLabel = 'Got it',
  onAcknowledge,
  onSkip,
  testId,
}: DsCoachMarkProps) {
  return (
    <div
      data-testid={testId}
      role="status"
      aria-live="polite"
      className="ds-panel pointer-events-auto max-w-sm rounded-[var(--ds-radius-sm)] border border-[var(--ds-accent)]/55 p-3.5 shadow-xl space-y-2"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-xs font-bold uppercase tracking-wider text-[var(--ds-accent-text)]">
          {title}
        </span>
        {stepText ? (
          <span className="font-mono-tabular text-[11px] text-[var(--ds-text-muted)]">{stepText}</span>
        ) : null}
      </div>
      <p className="text-xs text-[var(--ds-text-secondary)] leading-relaxed">{body}</p>
      {(onAcknowledge || onSkip) ? (
        <div className="flex items-center justify-end gap-2 pt-1">
          {onSkip ? (
            <button
              type="button"
              onClick={onSkip}
              className="ds-focus-ring min-h-[36px] px-2.5 text-xs font-display font-semibold text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] cursor-pointer"
            >
              Skip
            </button>
          ) : null}
          {onAcknowledge ? (
            <button
              type="button"
              onClick={onAcknowledge}
              className="ds-focus-ring min-h-[36px] px-3 rounded-[var(--ds-radius-xs)] bg-[var(--ds-accent)] text-[var(--ds-text-inverse)] text-xs font-display font-bold uppercase cursor-pointer"
            >
              {primaryLabel}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export interface DsToggleProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  testId?: string;
}

export function Toggle({ label, description, checked, onChange, disabled = false, testId }: DsToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      data-testid={testId}
      onClick={() => onChange(!checked)}
      className="ds-focus-ring flex w-full items-center justify-between gap-4 rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-subtle)] bg-[var(--ds-surface-elevated)]/70 px-3.5 py-2.5 min-h-[48px] text-left cursor-pointer disabled:opacity-50"
    >
      <div className="min-w-0">
        <div className="text-xs sm:text-sm font-semibold text-[var(--ds-text-primary)]">{label}</div>
        {description ? <div className="text-[11px] text-[var(--ds-text-muted)] leading-snug">{description}</div> : null}
      </div>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
          checked ? 'bg-[var(--ds-accent)] border-amber-300' : 'bg-white/10 border-white/25'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full transition-transform ${
            checked ? 'translate-x-6 bg-[var(--ds-text-inverse)]' : 'translate-x-1 bg-[var(--ds-text-secondary)]'
          }`}
        />
      </span>
    </button>
  );
}

export interface DsSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  displayValue?: string;
  onChange: (value: number) => void;
  testId?: string;
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  displayValue,
  onChange,
  testId,
}: DsSliderProps) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <label htmlFor={id} className="font-semibold text-[var(--ds-text-secondary)]">
          {label}
        </label>
        <span className="font-mono-tabular font-bold text-[var(--ds-accent-text)]">
          {displayValue ?? value}
        </span>
      </div>
      <input
        id={id}
        data-testid={testId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="ds-focus-ring w-full h-2 rounded-full accent-[var(--ds-accent)] bg-white/15 cursor-pointer"
      />
    </div>
  );
}

export interface DsSelectOption<T extends string> {
  value: T;
  label: string;
}

export interface DsSelectProps<T extends string> {
  label: string;
  value: T;
  options: DsSelectOption<T>[];
  onChange: (value: T) => void;
  testId?: string;
}

export function Select<T extends string>({ label, value, options, onChange, testId }: DsSelectProps<T>) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-[var(--ds-text-secondary)]">
        {label}
      </label>
      <select
        id={id}
        data-testid={testId}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="ds-focus-ring min-h-[48px] rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-strong)] bg-[var(--ds-surface-elevated)] px-3 text-xs sm:text-sm font-semibold text-[var(--ds-text-primary)] cursor-pointer"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-[#0a141c] text-white">
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export interface DsButtonPromptProps {
  device: InputDeviceKind;
  keyboardKey: string;
  gamepadGlyph: string;
  touchLabel?: string;
  actionLabel: string;
  onClick?: () => void;
}

/** Displays the matching input glyph for the player's last-used device. */
export function ButtonPrompt({
  device,
  keyboardKey,
  gamepadGlyph,
  touchLabel,
  actionLabel,
  onClick,
}: DsButtonPromptProps) {
  const glyph = device === 'gamepad' ? gamepadGlyph : device === 'touch' ? touchLabel ?? 'TAP' : keyboardKey;
  const content = (
    <>
      <span className="inline-flex items-center justify-center min-w-[26px] h-6 px-1.5 rounded-[var(--ds-radius-xs)] border border-[var(--ds-border-strong)] bg-[var(--ds-surface-elevated)] font-mono-tabular text-[11px] font-bold text-[var(--ds-text-primary)]">
        {glyph}
      </span>
      <span className="font-display text-[11px] font-bold uppercase tracking-wider text-[var(--ds-text-secondary)]">
        {actionLabel}
      </span>
    </>
  );
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="ds-focus-ring inline-flex items-center gap-1.5 min-h-[36px] px-1.5 rounded-[var(--ds-radius-xs)] hover:bg-white/8 cursor-pointer whitespace-nowrap shrink-0"
      >
        {content}
      </button>
    );
  }
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">{content}</span>;
}

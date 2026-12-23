/**
 * Consistent original SVG icon set for ZERO40 UI.
 * Grid: 24x24, stroke: 1.75, round caps/joins. No emojis as functional icons.
 */

import React from 'react';

export interface DsIconProps {
  className?: string;
  size?: number;
  title?: string;
}

function makeSvg(
  { className = '', size = 20, title }: DsIconProps,
  children: React.ReactNode,
): React.ReactElement {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

export const IconRoadCity = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <path d="M4 20V8l6-3v15" />
      <path d="M10 20V11l10-3v12" />
      <path d="M2 20h20" />
      <path d="M7 10h.01M7 14h.01M14 13h.01M17 13h.01M14 16h.01M17 16h.01" />
    </>,
  );

export const IconRoadTrunk = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <path d="M4 20L9 4" />
      <path d="M20 20L15 4" />
      <path d="M12 5v2M12 10v3M12 16v3" />
    </>,
  );

export const IconRoadRural = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <path d="M3 19c4-6 14-6 18 0" />
      <path d="M12 13V6" />
      <path d="M8 9c0-2.5 2-4 4-4s4 1.5 4 4" />
    </>,
  );

export const IconRoadMountain = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <path d="M2 20l7-12 4 6 3-4 6 10H2z" />
      <path d="M7.5 11L9 13l2-1.5" />
    </>,
  );

export const IconSpeedometer = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <path d="M4.6 17a9 9 0 1 1 14.8 0" />
      <path d="M12 13l4-4" />
      <circle cx="12" cy="13" r="1.5" />
    </>,
  );

export const IconFuel = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <rect x="4" y="4" width="10" height="16" rx="1.5" />
      <path d="M7 8h4" />
      <path d="M14 8h2l2 2v6a2 2 0 0 1-4 0v-3" />
    </>,
  );

export const IconShieldAlert = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <path d="M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6l8-3z" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </>,
  );

export const IconInfo = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </>,
  );

export const IconCheckCircle = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.5l2.5 2.5 4.5-5" />
    </>,
  );

export const IconWarning = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <path d="M12 3L2.5 20h19L12 3z" />
      <path d="M12 10v4" />
      <path d="M12 17h.01" />
    </>,
  );

export const IconCamera = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <path d="M4 8h3l2-2h6l2 2h3v11H4V8z" />
      <circle cx="12" cy="13.5" r="3" />
    </>,
  );

export const IconLock = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>,
  );

export const IconPhoneCall = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z" />
    </>,
  );

export const IconWrench = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <path d="M14.7 6.3a4 4 0 0 0 3 5.7l-9 9a2 2 0 0 1-2.8-2.8l9-9a4 4 0 0 0-0.2-2.9z" />
      <path d="M17.5 3.5l3 3" />
    </>,
  );

export const IconEngine = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <path d="M6 10h12v7H6z" />
      <path d="M9 10V7h6v3" />
      <path d="M3 12v3M6 13.5H3M21 11v5M18 13.5h3" />
    </>,
  );

export const IconCar = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <path d="M4 15v-3l2.5-5h11L20 12v3" />
      <path d="M3 15h18v3h-2a2 2 0 0 1-4 0H9a2 2 0 0 1-4 0H3v-3z" />
      <path d="M6 12h12" />
    </>,
  );

export const IconRadio = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <rect x="3" y="8" width="18" height="11" rx="2" />
      <path d="M6 8l10-4" />
      <circle cx="9" cy="13.5" r="2.2" />
      <path d="M14 12h4M14 15h4" />
    </>,
  );

export const IconSignal = ({ bars, className = '', size = 18 }: { bars: number; className?: string; size?: number }) =>
  makeSvg(
    { className, size },
    <>
      <path d="M4 19v-2" opacity={bars >= 1 ? 1 : 0.25} />
      <path d="M9 19v-5" opacity={bars >= 2 ? 1 : 0.25} />
      <path d="M14 19v-9" opacity={bars >= 3 ? 1 : 0.25} />
      <path d="M19 19V6" opacity={bars >= 4 ? 1 : 0.25} />
    </>,
  );

export const IconMap = (props: DsIconProps) =>
  makeSvg(
    props,
    <>
      <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z" />
      <path d="M9 4v14M15 6v14" />
    </>,
  );

export const IconChevronUp = (props: DsIconProps) => makeSvg(props, <path d="M6 14l6-6 6 6" />);
export const IconChevronDown = (props: DsIconProps) => makeSvg(props, <path d="M6 10l6 6 6-6" />);
export const IconClose = (props: DsIconProps) => makeSvg(props, <path d="M6 6l12 12M18 6L6 18" />);

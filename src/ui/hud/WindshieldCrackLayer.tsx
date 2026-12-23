/**
 * Dedicated Windshield Crack Plane rendered strictly below HUD elements
 * (Z_INDEX.crackPlane = 5 < Z_INDEX.hud = 10) so cracks never obscure text.
 */

import { Z_INDEX } from '../design/zIndex';

export interface WindshieldCrackLayerProps {
  crackStage: number;
  visible: boolean;
}

export function WindshieldCrackLayer({ crackStage, visible }: WindshieldCrackLayerProps) {
  if (!visible || crackStage <= 0) return null;

  return (
    <div
      aria-hidden="true"
      data-hud-zone="crack-plane"
      style={{ zIndex: Z_INDEX.crackPlane }}
      className="pointer-events-none fixed inset-0 overflow-hidden"
    >
      <svg
        viewBox="0 0 1200 800"
        preserveAspectRatio="none"
        className="w-full h-full opacity-60"
      >
        <g stroke="rgba(226, 232, 240, 0.72)" strokeWidth="1.5" fill="none" strokeLinecap="round">
          <path d="M 105 90 L 168 152 L 152 215 L 204 256" />
          <path d="M 168 152 L 238 144 L 285 184" />
          {crackStage >= 2 && (
            <>
              <path d="M 1075 110 L 990 175 L 1015 245 L 950 302" />
              <path d="M 990 175 L 920 162 L 875 208" />
              <path d="M 152 215 L 92 260 L 65 320" />
            </>
          )}
          {crackStage >= 3 && (
            <>
              <path d="M 96 675 L 185 605 L 245 628 L 310 572" />
              <path d="M 1095 660 L 1005 592 L 945 612 L 892 555" />
              <path d="M 1015 245 L 1110 278" />
            </>
          )}
        </g>
      </svg>
    </div>
  );
}

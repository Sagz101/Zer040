/**
 * Unified keyboard / gamepad / touch input glyph resolver for ZERO40: Malawi Pursuit.
 */

import type { InputDeviceKind } from '../design/uiConfig';

export type InputActionId =
  | 'confirm'
  | 'back'
  | 'tabsPrev'
  | 'tabsNext'
  | 'camera'
  | 'lookBack'
  | 'boost'
  | 'interact'
  | 'call990'
  | 'pause'
  | 'rev';

export const INPUT_GLYPHS: Readonly<Record<InputActionId, Record<InputDeviceKind, string>>> = Object.freeze({
  confirm: { keyboard: 'Enter', gamepad: 'A', touch: 'TAP' },
  back: { keyboard: 'Esc', gamepad: 'B', touch: 'BACK' },
  tabsPrev: { keyboard: 'Q', gamepad: 'L1', touch: 'PREV' },
  tabsNext: { keyboard: 'E', gamepad: 'R1', touch: 'NEXT' },
  camera: { keyboard: 'V / N', gamepad: 'Y', touch: 'CAM' },
  lookBack: { keyboard: 'B', gamepad: 'R3', touch: 'REAR' },
  boost: { keyboard: 'Shift', gamepad: 'RB', touch: 'BOOST' },
  interact: { keyboard: 'F', gamepad: 'X', touch: 'USE' },
  call990: { keyboard: 'C', gamepad: 'D-Up', touch: '990' },
  pause: { keyboard: 'Esc', gamepad: 'Start', touch: 'PAUSE' },
  rev: { keyboard: 'R', gamepad: 'R2', touch: 'REV' },
});

export function getInputGlyph(action: InputActionId, device: InputDeviceKind): string {
  return INPUT_GLYPHS[action][device];
}

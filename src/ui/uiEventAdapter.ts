/**
 * Single typed adapter bridging the UI layer with the existing AmbushEventBus.
 * UI components read snapshots and emit intents here instead of calling game
 * internals directly. Does not rename any existing ambush event.
 */

import type { HudProfileId, InputDeviceKind } from './design/uiConfig';
import type { AlertSeverity } from './design/components/Primitives';

export interface UiToastIntent {
  id: string;
  message: string;
  severity: AlertSeverity;
  durationMs?: number;
  actionLabel?: string;
}

export interface UiEventMap {
  'ui:toast': UiToastIntent;
  'ui:hudProfileChanged': { profile: HudProfileId };
  'ui:inputDeviceChanged': { device: InputDeviceKind };
  'ui:cameraCycleRequested': Record<string, never>;
  'ui:mapToggleRequested': Record<string, never>;
  'ui:garageRevRequested': Record<string, never>;
  'ui:tutorialStepCompleted': { stepIndex: number; elapsedMs: number };
  'ui:tutorialSkipped': { atStepIndex: number };
}

export type UiEventName = keyof UiEventMap;
export type UiEventListener<K extends UiEventName> = (payload: UiEventMap[K]) => void;

export class UiEventAdapter {
  private listeners = new Map<UiEventName, Set<UiEventListener<UiEventName>>>();

  public on<K extends UiEventName>(event: K, listener: UiEventListener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    const wrapped = listener as UiEventListener<UiEventName>;
    set.add(wrapped);
    return () => {
      const current = this.listeners.get(event);
      if (!current) return;
      current.delete(wrapped);
      if (current.size === 0) {
        this.listeners.delete(event);
      }
    };
  }

  public emit<K extends UiEventName>(event: K, payload: UiEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return;
    for (const listener of set) {
      (listener as UiEventListener<K>)(payload);
    }
  }

  public getListenerCount(event?: UiEventName): number {
    if (event) return this.listeners.get(event)?.size ?? 0;
    let total = 0;
    for (const set of this.listeners.values()) total += set.size;
    return total;
  }

  public clear(): void {
    this.listeners.clear();
  }
}

export const uiEventBus = new UiEventAdapter();

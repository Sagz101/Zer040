/**
 * Generic guarded finite state machine used by AmbushController and PoliceReportSystem.
 */

export type TransitionTable<S extends string> = Readonly<Record<S, readonly S[]>>;

export class StateMachine<S extends string> {
  private currentState: S;
  private enteredAtSec = 0;
  private readonly transitions: TransitionTable<S>;
  private readonly onTransition?: (from: S, to: S, atSec: number) => void;

  constructor(
    initialState: S,
    transitions: TransitionTable<S>,
    onTransition?: (from: S, to: S, atSec: number) => void,
  ) {
    this.currentState = initialState;
    this.transitions = transitions;
    this.onTransition = onTransition;
  }

  public get state(): S {
    return this.currentState;
  }

  public get stateEnteredAtSec(): number {
    return this.enteredAtSec;
  }

  public timeInState(nowSec: number): number {
    return Math.max(0, nowSec - this.enteredAtSec);
  }

  public canTransition(next: S): boolean {
    if (next === this.currentState) return false;
    const allowed = this.transitions[this.currentState];
    return Array.isArray(allowed) && allowed.includes(next);
  }

  public transition(next: S, nowSec: number): boolean {
    if (!this.canTransition(next)) return false;
    const prev = this.currentState;
    this.currentState = next;
    this.enteredAtSec = nowSec;
    this.onTransition?.(prev, next, nowSec);
    return true;
  }

  public forceState(next: S, nowSec: number): void {
    const prev = this.currentState;
    this.currentState = next;
    this.enteredAtSec = nowSec;
    if (prev !== next) {
      this.onTransition?.(prev, next, nowSec);
    }
  }
}

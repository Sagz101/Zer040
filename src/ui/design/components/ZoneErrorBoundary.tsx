import { Component, ErrorInfo, ReactNode } from 'react';

interface ZoneErrorBoundaryProps {
  zoneName: string;
  fallbackLabel?: string;
  children: ReactNode;
}

interface ZoneErrorBoundaryState {
  hasError: boolean;
}

const loggedZoneErrors = new Set<string>();

/**
 * Isolates failures inside a single HUD zone or screen so one crashing widget
 * never tears down the rest of the UI. Logs once per distinct zone+message.
 */
export class ZoneErrorBoundary extends Component<ZoneErrorBoundaryProps, ZoneErrorBoundaryState> {
  public state: ZoneErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ZoneErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    const key = `${this.props.zoneName}:${error?.message || 'unknown'}`;
    if (!loggedZoneErrors.has(key)) {
      loggedZoneErrors.add(key);
      console.error(`[UI ZoneErrorBoundary] "${this.props.zoneName}" isolated:`, error, info.componentStack);
    }
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      if (!this.props.fallbackLabel) {
        return null;
      }
      return (
        <div
          role="status"
          data-testid={`zone-fallback-${this.props.zoneName}`}
          className="ds-panel rounded-md px-3 py-1.5 text-xs font-mono-tabular text-[var(--ds-text-muted)]"
        >
          {this.props.fallbackLabel}
        </div>
      );
    }
    return this.props.children;
  }
}

import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected runtime error',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ZERO40 UI ErrorBoundary caught error:', error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#091014] text-stone-100 flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/40 bg-[#10181d] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0" />
              <h1 className="font-display text-lg font-bold text-white">
                Session Interrupted
              </h1>
            </div>
            <p className="text-xs text-stone-300 leading-relaxed">
              Your local campaign &amp; garage save data remain intact. Reload to restore the 3D scene cleanly.
            </p>
            {this.state.message && (
              <div className="rounded-lg border border-white/10 bg-[#0a1115] px-3 py-2 font-mono-tabular text-[11px] text-stone-400 break-words">
                {this.state.message}
              </div>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 py-3 min-h-[48px] font-display text-sm font-bold text-[#0c1215] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reload Game</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

import React, { Component } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  declare props: Readonly<ErrorBoundaryProps>;
  declare setState: (state: Partial<ErrorBoundaryState>) => void;
  state: ErrorBoundaryState = { hasError: false, message: '' };
  constructor(props: ErrorBoundaryProps) {
    super(props);
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const msg = error instanceof Error ? error.message : String(error || 'Unexpected render error');
    return { hasError: true, message: msg };
  }

  componentDidCatch(error: unknown) {
    console.error('Insulation Pro ErrorBoundary caught:', error);
  }

  handleRecover = () => {
    this.setState({ hasError: false, message: '' });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isChunkError = /Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
      this.state.message
    );

    return (
      <div className="p-6 min-h-[60vh] flex items-center justify-center">
        <div className="max-w-md w-full bg-slate-900 border border-white/10 rounded-3xl p-6 space-y-4 text-center shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6 text-amber-400" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-sm font-black text-white uppercase tracking-wider">
              {isChunkError ? 'Offline Module Unavailable' : 'View Interrupted'}
            </h2>
            <p className="text-xs font-medium text-slate-400 leading-relaxed">
              {isChunkError
                ? 'This module could not be loaded offline. Reconnect briefly and reload to update your offline cache.'
                : 'A rendering error occurred in this view. Your projects and settings are safely stored locally.'}
            </p>
            {this.state.message && (
              <p className="text-[11px] font-mono text-slate-500 bg-slate-950/70 rounded-xl p-2.5 break-words">
                {this.state.message.slice(0, 180)}
              </p>
            )}
          </div>
          <div className="flex gap-2 justify-center pt-1">
            <button
              type="button"
              onClick={this.handleRecover}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-black text-white uppercase tracking-wider"
            >
              Return Home
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-xs font-black text-white uppercase tracking-wider flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reload App
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;

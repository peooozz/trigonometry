import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onReset?: () => void;
  title?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error captured cleanly by boundary state so UI remains interactive
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.fallback !== undefined) {
      return this.props.fallback;
    }

    return (
      <div className="pointer-events-auto flex h-full w-full items-center justify-center bg-[#0F1216]/90 p-6 text-center text-xs text-[#F4F1EA]">
        <div className="studio-panel max-w-sm rounded-2xl p-5">
          <div className="text-sm font-bold text-[#FCD34D]">
            {this.props.title ?? 'Display Recovered'}
          </div>
          <p className="mt-1.5 text-stone-300">{this.state.message}</p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              this.props.onReset?.();
            }}
            className="mt-4 rounded-full bg-[#F4F1EA] px-4 py-1.5 font-bold text-[#14171C] hover:bg-white"
          >
            Continue
          </button>
        </div>
      </div>
    );
  }
}

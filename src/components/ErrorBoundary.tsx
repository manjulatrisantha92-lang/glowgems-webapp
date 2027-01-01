import React, { Component, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Application boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5E2DC] p-8 text-center">
            <h1 className="font-display text-2xl text-[#171717] mb-3">Something went wrong</h1>
            <p className="text-sm text-[#5C5A55] mb-6 leading-relaxed">
              We hit an unexpected issue loading this view. Please reload the page to continue shopping.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-6 py-2.5 text-sm font-medium bg-sapphire text-white hover:bg-sapphire-hover transition-colors cursor-pointer"
            >
              Reload Store
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

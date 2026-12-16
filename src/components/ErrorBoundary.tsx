import React from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';
import { getInitialLanguage, translate } from '../lib/languages';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Prevent raw error details or stack traces from displaying in the UI.
  }

  render() {
    if (this.state.hasError) {
      const lang = getInitialLanguage();
      return (
        <div className="min-h-screen bg-[#F4F6F9] text-[#1E293B] flex items-center justify-center p-6 font-sans">
          <div className="w-full max-w-md rounded-xl bg-white border border-[#E2E8F0] p-8 text-center space-y-5 shadow-sm">
            <div className="w-12 h-12 mx-auto rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-[#0A2540]">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-bold text-[#0A2540]">{translate(lang, 'errorTitle')}</h1>
              <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                {translate(lang, 'errorDesc')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-5 rounded-lg bg-[#0A2540] hover:bg-[#13385D] text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{translate(lang, 'reloadPage')}</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

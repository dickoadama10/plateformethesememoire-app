import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Une erreur inattendue est survenue.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center px-6 py-16 theme-canvas">
          <div className="max-w-lg w-full p-8 border theme-surface card-radius">
            <p className="text-xs uppercase tracking-widest mb-2" style={{ color: 'var(--text-muted)' }}>
              Incident technique
            </p>
            <h1 className="text-3xl font-semibold mb-3">
              La bibliothèque a rencontré une interruption
            </h1>
            <p className="text-sm leading-relaxed mb-6" style={{ color: 'var(--text-muted)' }}>
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-primary px-5 py-2.5 text-sm font-medium whitespace-nowrap"
            >
              Recharger la plateforme
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

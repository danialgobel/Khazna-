import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './ui/Button';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Terjadi kesalahan tidak terduga pada aplikasi.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Khazna ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] bg-background text-ink flex items-center justify-center p-4">
          <div className="brutal-card max-w-[420px] w-full p-5 bg-surface space-y-3">
            <h1 className="text-lg font-black">Aplikasi mengalami kendala</h1>
            <p className="text-sm text-ink-muted">{this.state.message}</p>
            <Button type="button" onClick={() => window.location.reload()}>
              Muat Ulang Aplikasi
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Component, type ErrorInfo, type ReactNode } from 'react'
import i18n from '../i18n'
import { TechnicalDetails } from './TechnicalDetails'

interface ErrorBoundaryProps {
  resetKey: string
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
  errorMessage: string
  errorName: string
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    errorName: '',
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorName: error.name || 'RenderError',
      errorMessage: error.message || 'Unexpected render error.',
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[InvestidorSolitario ErrorBoundary]', error, info.componentStack)
  }

  private handleReset = (): void => {
    this.setState({
      hasError: false,
      errorMessage: '',
      errorName: '',
    })
  }

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <section className="error-card" role="alert">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <AlertTriangle size={20} style={{ color: 'var(--c5)', flexShrink: 0 }} />
          <div>
            <h2 style={{ fontSize: 16 }}>{i18n.t('errors.screenCrashTitle')}</h2>
            <p style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 2 }}>
              {i18n.t('errors.screenCrashDesc')}
            </p>
          </div>
        </div>

        <TechnicalDetails
          defaultOpen
          diagnostic={{
            queryOrContext: `render:${this.props.resetKey}`,
            code: this.state.errorName || 'UI_RENDER_ERROR',
            message: this.state.errorMessage,
          }}
        />

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={this.handleReset}>
            <RefreshCw size={14} aria-hidden="true" />
            {i18n.t('buttons.retry')}
          </button>
        </div>
      </section>
    )
  }
}

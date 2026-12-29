import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface Props {
  children: ReactNode;
  onExit?: () => void;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('PaperPlay boundary caught an error', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="state-panel sheet" role="alert">
        <span className="eyebrow">A crease went wrong</span>
        <h1>That sheet folded badly.</h1>
        <p>
          Something unexpected interrupted this page. Your local progress is safe. Try reloading, or
          head back to the table.
        </p>
        <div className="row row--wrap" style={{ justifyContent: 'center' }}>
          <button type="button" className="btn btn--coral" onClick={() => window.location.reload()}>
            Reload
          </button>
          {this.props.onExit ? (
            <button type="button" className="btn btn--paper" onClick={this.props.onExit}>
              Leave table
            </button>
          ) : (
            <Link to="/" className="btn btn--paper" onClick={() => this.setState({ hasError: false })}>
              Back home
            </Link>
          )}
        </div>
      </div>
    );
  }
}

import { Component, useEffect, useState } from 'react';

const formatRuntimeIssue = (event) => {
  const reason = event?.reason || event?.error;
  const status = reason?.response?.status || reason?.status;
  const message = reason?.message || event?.message || '';
  if (reason?.isAxiosError && status && status < 500) return '';
  if (/request failed with status code 4\d\d/i.test(message)) return '';
  if (/^api request failed: 4\d\d/i.test(message)) return '';
  if (event?.reason instanceof Error) return event.reason.message;
  if (event?.error instanceof Error) return event.error.message;
  if (typeof event?.reason === 'string') return event.reason;
  if (typeof event?.message === 'string') return event.message;
  return 'The app hit a startup error. Check the browser console for details.';
};

const RuntimeIssueBanner = () => {
  const [issue, setIssue] = useState('');

  useEffect(() => {
    const handleError = (event) => {
      const message = formatRuntimeIssue(event);
      if (message) setIssue(message);
    };
    const handleRejection = (event) => {
      const message = formatRuntimeIssue(event);
      if (message) setIssue(message);
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  if (!issue) return null;

  return (
    <div className="runtime-issue-banner" role="alert">
      <strong>Frontend runtime issue</strong>
      <span>{issue}</span>
    </div>
  );
};

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('ThriftLoop render failure', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <main className="app-error-screen">
          <section>
            <span className="eyebrow">Frontend crash</span>
            <h1>ThriftLoop could not render this view.</h1>
            <p>{this.state.error.message || 'A React component failed while rendering.'}</p>
            <button type="button" className="primary-button" onClick={() => window.location.reload()}>
              Reload app
            </button>
          </section>
        </main>
      );
    }

    return (
      <>
        <RuntimeIssueBanner />
        {this.props.children}
      </>
    );
  }
}

export default AppErrorBoundary;

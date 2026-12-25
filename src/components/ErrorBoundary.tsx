import { Component, type ReactNode } from 'react';
import { hasUnsaved } from '../lib/kept';

/**
 * Without this, one mistake or one part that could not be loaded would leave an empty
 * page. A new `at`, for example another address, tries again.
 */
export default class ErrorBoundary extends Component<
  { at?: string; small?: string; children: ReactNode },
  { failedAt: string | null }
> {
  state = { failedAt: null };

  static getDerivedStateFromError() {
    return { failedAt: '' };
  }

  static getDerivedStateFromProps(
    { at = '' }: { at?: string },
    { failedAt }: { failedAt: string | null },
  ) {
    if (failedAt === null) return null;
    // Just failed: remember where. Somewhere else: try again.
    if (failedAt === '') return { failedAt: `at ${at}` };
    return failedAt === `at ${at}` ? null : { failedAt: null };
  }

  componentDidMount() {
    window.addEventListener('online', this.again);
  }

  componentWillUnmount() {
    window.removeEventListener('online', this.again);
  }

  /** The part that is missing can be loaded now. */
  again = () => {
    const failed = this.state.failedAt !== null && !this.props.small;
    if (failed && !hasUnsaved()) window.location.reload();
  };

  render() {
    const { small, children } = this.props;
    if (this.state.failedAt === null) return children;
    if (small) {
      return (
        <p role="alert" className="bg-raised rounded-xl p-4">
          {small}
        </p>
      );
    }
    return (
      <main className="flex min-h-full flex-col items-start justify-center gap-3 p-6 sm:p-10">
        <h1 className="text-3xl font-bold">This page could not be shown</h1>
        <p role="alert" className="text-soft max-w-md">
          Your connection may have been away for a moment, or there is a new
          version of the chat. Loading the page again usually helps.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="button" onClick={() => window.location.reload()}>
            Load again
          </button>
          <a className="button-quiet" href="/">
            Your chats
          </a>
        </div>
      </main>
    );
  }
}

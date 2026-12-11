import { Component } from 'react';
import { Button, Container, ErrorState, Section } from './ui/index.js';

/**
 * Shown instead of an empty page when something fails while drawing, such as a
 * page file that could not be downloaded (an update was published meanwhile).
 * The short technical detail is there so it can be passed on to support.
 * A new `resetKey` (the address) tries again.
 */
export default class AppErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) { return { error: error ?? new Error('Unknown error') }; }

  componentDidUpdate(previous) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <Section tone="light">
        <Container>
          <ErrorState headingLevel={1} title="This page could not be shown" actions={<Button onClick={() => window.location.reload()}>Reload the page</Button>}>
            <p>Reload the page to try again. If your browser is translating this site, turn translation off first.</p>
            <p>Technical detail: {String(error.message || error).slice(0, 200)}</p>
          </ErrorState>
        </Container>
      </Section>
    );
  }
}

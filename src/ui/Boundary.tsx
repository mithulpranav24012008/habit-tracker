import { Component, type ReactNode } from 'react';

/** Storage can be switched off (some private windows), and then nothing can work. Say so plainly. */
export class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="page">
        <h1>Unbroken could not open your habits</h1>
        <p className="lede">The browser refused access to its storage. This can happen in a private window or when the disk is full.</p>
        <button className="button primary" onClick={() => location.reload()}>Try again</button>
        <p className="note">Details: {this.state.error.message}</p>
      </main>
    );
  }
}

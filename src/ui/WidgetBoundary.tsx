import { Component, type ReactNode } from 'react'
import { Card } from './ui'

/** One broken widget shows a note instead of taking the whole page down. */
export class WidgetBoundary extends Component<{ name: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: unknown) { console.warn(`The ${this.props.name} widget stopped:`, error) }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <Card title={this.props.name}>
        <p className="muted">This widget ran into a problem. <button className="link-button inline" onClick={() => this.setState({ failed: false })}>Try again</button></p>
      </Card>
    )
  }
}

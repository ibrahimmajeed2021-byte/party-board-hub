import { Component } from 'react'

export default class GameBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="pbh-system-screen" role="alert">
        <h1>Couldn't load the board</h1>
        <p>The 3D renderer could not start, or the game encountered an error. Make sure your browser supports WebGL 2, then try starting the match again.</p>
        <button type="button" className="pbh-cta" onClick={this.props.onBack}>Back to menu</button>
      </div>
    )
  }
}

import { LitElement, html } from 'lit'
import { MainWindow } from './bridge/MainWindow.js'

// In a browser, with Scripts/HotRunFrontend.py, there's no application to talk to.
const connected = 'be' in globalThis

/** The counter. The count lives in Swift: the element shows it whenever it changes, and asks Swift to change it. */
export class AppCounter extends LitElement {
  static get properties() {
    return {
      count: { state: true },
    }
  }

  constructor() {
    super()
    this.count = 0
  }

  // The page's stylesheet styles the counter, so it renders without a shadow root.
  createRenderRoot() {
    return this
  }

  connectedCallback() {
    super.connectedCallback()
    if (connected) {
      this.stop = MainWindow.listen('count', (value) => {
        this.count = value
      })
    }
  }

  disconnectedCallback() {
    this.stop?.()
    super.disconnectedCallback()
  }

  render() {
    return html`
      <main>
        <output class="count">${this.count}</output>
        <div class="buttons">
          <button type="button" aria-label="Count down" @click=${() => connected && MainWindow.down()}>▼</button>
          <button type="button" aria-label="Count up" @click=${() => connected && MainWindow.up()}>▲</button>
        </div>
        ${connected
          ? html`<p class="note">The count lives in Swift, in <code>{{WindowFile}}</code>.</p>`
          : html`<p class="note">Run it in the application, with Scripts/Run.py: in a browser, there's no Swift to count.</p>`}
      </main>
    `
  }
}

window.customElements.define('app-counter', AppCounter)

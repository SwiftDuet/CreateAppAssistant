import { LitElement, html } from 'lit'
import { customElement, state } from 'lit/decorators.js'
import { MainWindow } from './bridge/MainWindow'

// In a browser, with Scripts/HotRunFrontend.py, there's no application to talk to.
const connected = 'be' in globalThis

/** The counter. The count lives in Swift: the element shows it whenever it changes, and asks Swift to change it. */
@customElement('app-counter')
export class AppCounter extends LitElement {
  @state()
  private count = 0

  private stop?: () => void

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

declare global {
  interface HTMLElementTagNameMap {
    'app-counter': AppCounter
  }
}

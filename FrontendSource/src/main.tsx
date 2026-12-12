import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
// Fósforo VFD: its typefaces, which the page carries so that it needs no network, its tokens, its components' styles,
// and the components themselves, which define their custom elements as the module is evaluated.
import "./vfd/fonts/fonts.css"
import "./vfd/tokens.css"
import "./vfd/bundle.css"
import "./vfd/bundle.js"
import "./app.css"
import { App } from "./App"

/** Shows the page, once its typefaces are loaded and a stand-in for the application is there if the page runs in a
    browser. The screens draw their text on canvases, which measure it once: with another typeface, they'd be sized
    for the wrong one. */
async function start() {
  await Promise.all([
    document.fonts.load('13px "Share Tech Mono"'),
    document.fonts.load("9px Michroma"),
    document.fonts.load("11px B612"),
  ]).catch(() => undefined)
  if (import.meta.env.DEV && !("be" in globalThis)) {
    const { installMock } = await import("./bridge/mock")
    installMock()
  }
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

start()

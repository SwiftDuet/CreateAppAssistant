import { createSignal, onCleanup } from 'solid-js'
import { MainWindow } from './bridge/MainWindow.js'

// In a browser, with Scripts/HotRunFrontend.py, there's no application to talk to.
const connected = 'be' in globalThis

// The count lives in Swift: the page shows it whenever it changes, and asks Swift to change it.
function App() {
  const [count, setCount] = createSignal(0)
  if (connected) {
    onCleanup(MainWindow.listen('count', (value) => setCount(value)))
  }

  return (
    <main>
      <output class="count">{count()}</output>
      <div class="buttons">
        <button type="button" aria-label="Count down" onClick={() => connected && MainWindow.down()}>
          ▼
        </button>
        <button type="button" aria-label="Count up" onClick={() => connected && MainWindow.up()}>
          ▲
        </button>
      </div>
      {connected ? (
        <p class="note">
          The count lives in Swift, in <code>{{WindowFile}}</code>.
        </p>
      ) : (
        <p class="note">Run it in the application, with Scripts/Run.py: in a browser, there's no Swift to count.</p>
      )}
    </main>
  )
}

export default App

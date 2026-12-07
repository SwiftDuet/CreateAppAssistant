import { useEffect, useState } from 'react'
import { MainWindow } from './bridge/MainWindow.js'

// In a browser, with Scripts/HotRunFrontend.py, there's no application to talk to.
const connected = 'be' in globalThis

// The count lives in Swift: the page shows it whenever it changes, and asks Swift to change it.
function App() {
  const [count, setCount] = useState(0)
  useEffect(() => (connected ? MainWindow.listen('count', setCount) : undefined), [])

  return (
    <main>
      <output className="count">{count}</output>
      <div className="buttons">
        <button type="button" aria-label="Count down" onClick={() => connected && MainWindow.down()}>
          ▼
        </button>
        <button type="button" aria-label="Count up" onClick={() => connected && MainWindow.up()}>
          ▲
        </button>
      </div>
      {connected ? (
        <p className="note">
          The count lives in Swift, in <code>{{WindowFile}}</code>.
        </p>
      ) : (
        <p className="note">Run it in the application, with Scripts/Run.py: in a browser, there's no Swift to count.</p>
      )}
    </main>
  )
}

export default App

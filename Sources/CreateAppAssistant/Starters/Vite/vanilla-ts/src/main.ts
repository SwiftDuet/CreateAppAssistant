import './style.css'
import { MainWindow } from './bridge/MainWindow'

const count = document.querySelector<HTMLOutputElement>('#count')!

// The count lives in Swift: the page shows it whenever it changes, and asks Swift to change it. In a browser, with
// Scripts/HotRunFrontend.py, there's no application to ask.
if ('be' in globalThis) {
  MainWindow.listen('count', (value) => {
    count.textContent = String(value)
  })
  document.querySelector('#up')!.addEventListener('click', () => MainWindow.up())
  document.querySelector('#down')!.addEventListener('click', () => MainWindow.down())
} else {
  document.querySelector('#note')!.textContent =
    "Run it in the application, with Scripts/Run.py: in a browser, there's no Swift to count."
}

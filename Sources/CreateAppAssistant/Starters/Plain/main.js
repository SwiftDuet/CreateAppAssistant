import { MainWindow } from "./MainWindow.js"

// The count lives in Swift: the page shows it whenever it changes, and asks Swift to change it.
MainWindow.listen("count", count => document.getElementById("count").textContent = String(count))
document.getElementById("up").addEventListener("click", () => MainWindow.up())
document.getElementById("down").addEventListener("click", () => MainWindow.down())

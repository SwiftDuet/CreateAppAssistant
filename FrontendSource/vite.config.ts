import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// The page goes into Sources/Frontend, which Scripts/Run.py packs into
// Sources/CreateAppAssistant/Frontend/Main.cassette. Vite doesn't empty that directory, because that would remove its
// .gitignore: Scripts/BuildFrontend.py does, keeping the .gitignore. In development, `npm run dev` serves the page at
// http://localhost:5173, which the application shows with its HotReloadable trait, on that port and no other.
export default defineConfig({
  plugins: [react()],
  base: "./",
  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: "../Sources/Frontend",
    emptyOutDir: false,
    // The window's page is fixed in size, and loads at once: one script and one stylesheet are enough.
    cssCodeSplit: false,
    assetsInlineLimit: 0,
    // The licences of the packages that the page bundles, such as React's, which go with it into the cassette.
    license: { fileName: "Licenses.md" },
  },
})

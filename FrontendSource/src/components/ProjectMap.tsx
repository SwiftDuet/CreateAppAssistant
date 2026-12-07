// The map of the project, printed on the glass beside the panels: every directory and file that any answer can make is
// there as a ghost, and lights up when the answers so far make it.

import type { Choices, Plan } from "../bridge/AssistantWindow"

/** A word of the map: a directory or a file, and whether the project has it. */
interface Token {
  text: string
  lit: boolean
  /** A directory, printed brighter than files. */
  directory?: boolean
}

/** A line of the map, indented by its depth. */
interface Line {
  depth: number
  tokens: Token[]
}

/** Builds the lines of the map from the plan's files. */
function lines(choices: Choices, plan: Plan | null): Line[] {
  const files = plan?.files ?? []
  const has = (path: string) =>
    files.some((file) => file === path || file.startsWith(path.endsWith("/") ? path : path + "/"))
  const name = choices.name || "App"
  const file = (text: string, path = text): Token => ({ text, lit: has(path) })
  const directory = (text: string, path = text): Token => ({ text, lit: has(path), directory: true })
  const cassette = choices.distribution !== "files"
  return [
    { depth: 0, tokens: [{ text: `${name}/`, lit: plan !== null, directory: true }] },
    { depth: 1, tokens: [file("README.md"), file("LICENSE"), file("Package.swift")] },
    { depth: 1, tokens: [file("Distribute.yaml"), file(".gitignore"), directory(".git/")] },
    { depth: 1, tokens: [file(".swift-version"), file(".swiftformat"), directory(".vscode/")] },
    { depth: 1, tokens: [directory("Artwork/"), file("Icon/Icon.png", "Artwork/Icon/Icon.png")] },
    {
      depth: 1,
      tokens: [
        directory("Binaries/"),
        file("sdgen", "Binaries/sdgen"),
        file("sdcassette", "Binaries/sdcassette"),
        file("sdbundler", "Binaries/sdbundler"),
      ],
    },
    { depth: 1, tokens: [directory("Distributables/"), directory("Documentation/")] },
    {
      depth: 1,
      tokens: [
        directory("FrontendSource/"),
        file("vite", "FrontendSource/vite.config"),
        file("src/", "FrontendSource/src"),
        file("bridge", "FrontendSource/src/bridge"),
      ],
    },
    { depth: 1, tokens: [directory("Scripts/")] },
    { depth: 2, tokens: [file("Run.py", "Scripts/Run.py"), file("Distribute.py", "Scripts/Distribute.py")] },
    { depth: 2, tokens: [file("Gen.py", "Scripts/Gen.py"), file("HotGen.py", "Scripts/HotGen.py")] },
    { depth: 2, tokens: [file("Format.py", "Scripts/Format.py")] },
    {
      depth: 2,
      tokens: [file("BuildFrontend.py", "Scripts/BuildFrontend.py"), file("HotRun.py", "Scripts/HotRun.py")],
    },
    {
      depth: 2,
      tokens: [
        file("HotRunFrontend.py", "Scripts/HotRunFrontend.py"),
        file("InstallTools.py", "Scripts/InstallTools.py"),
      ],
    },
    { depth: 1, tokens: [directory("Sources/")] },
    {
      depth: 2,
      tokens: [
        directory(`${name}/`, `Sources/${name}`),
        file("App", `Sources/${name}/App.swift`),
        file("MainWindow", `Sources/${name}/MainWindow.swift`),
        file("Counter", `Sources/${name}/Counter.swift`),
      ],
    },
    {
      depth: 3,
      tokens: [
        directory("Frontend/", `Sources/${name}/Frontend`),
        { text: "pages", lit: plan !== null && !cassette },
        { text: "Main.cassette", lit: plan !== null && choices.distribution === "cassette" },
      ],
    },
    {
      depth: 2,
      tokens: [directory("Frontend/", "Sources/Frontend"), { text: "pages", lit: plan !== null && cassette }],
    },
    {
      depth: 2,
      tokens: [
        directory("FrontendCassette/", "Sources/FrontendCassette"),
        { text: "Main.cassette.c", lit: plan !== null && choices.distribution === "linked" },
      ],
    },
    { depth: 2, tokens: [directory("SDBundlerMailbox/", "Sources/SDBundlerMailbox")] },
    { depth: 1, tokens: [directory("Tests/"), directory(`${name}Tests/`, `Tests/${name}Tests`)] },
  ]
}

/** The map, its title, and the number of files the plan writes. */
export function ProjectMap(props: { choices: Choices; plan: Plan | null }) {
  const count = props.plan?.files.length ?? 0
  return (
    <div className="map">
      <div className="map-head">
        <span className="vfd-silk">Project map</span>
        <span className="map-count">
          <vfd-seg7 value={count ? String(count) : ""} digits={3} className="tiny" />
          <span className="vfd-silk">Files</span>
        </span>
      </div>
      <div className="map-lines">
        {lines(props.choices, props.plan).map((line, index) => (
          <div key={index} className="map-line" style={{ paddingLeft: line.depth * 14 }}>
            {line.depth > 0 && <span className="map-branch" aria-hidden="true" />}
            {line.tokens.map((token) => (
              <span
                key={token.text}
                className={"token" + (token.lit ? " on" : "") + (token.directory ? " directory" : "")}
              >
                {token.text}
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="map-foot vfd-silk">SwiftDuet · CA-1</div>
    </div>
  )
}

// A stand-in for the application, for working on the page in a browser with Scripts/HotRunFrontend.py: it answers as
// the assistant's window would, with a made-up machine and a creation that only pretends. Only development builds load
// it, and only when there is no SwiftDuet runtime.

import type { AssistantWindowState, Choices, Creation, Plan, StepID, Target } from "./AssistantWindow"
import { scaffolds } from "../model"

type Listener = (value: unknown) => void

/** Installs the stand-in as `be`, the runtime that the window's generated code talks to. */
export function installMock() {
  const state: Record<string, unknown> = { system: null, chosenLocation: null, creation: null, output: null }
  const listeners = new Map<string, Set<Listener>>()
  let sequence = 0
  let timer: number | undefined

  function tell(name: keyof AssistantWindowState, value: unknown) {
    state[name] = value
    listeners.get(name)?.forEach((listener) => listener(value))
  }

  function log(...lines: string[]) {
    tell("output", { lines, sequence: ++sequence })
  }

  function check() {
    tell("system", null)
    setTimeout(() => {
      tell("system", {
        platform: "macOS",
        tools: [
          { id: "swift", status: "ok", path: "/usr/bin/swift", version: "6.4.2" },
          { id: "git", status: "ok", path: "/opt/homebrew/bin/git", version: "2.50.1" },
          { id: "node", status: "ok", path: "/opt/homebrew/bin/node", version: "26.14.0" },
          { id: "npm", status: "ok", path: "/opt/homebrew/bin/npm", version: "11.21.3" },
          { id: "yarn", status: "missing" },
          { id: "pnpm", status: "ok", path: "/opt/homebrew/bin/pnpm", version: "11.1.0" },
          { id: "bun", status: "ok", path: "/opt/homebrew/bin/bun", version: "1.4.5" },
          { id: "deno", status: "ok", path: "/opt/homebrew/bin/deno", version: "2.9.9" },
          { id: "python", status: "ok", path: "/opt/homebrew/bin/python3", version: "3.13.5" },
          { id: "vsCode", status: "ok", path: "/usr/local/bin/code", version: "1.107.0" },
          { id: "swiftFormat", status: "ok", path: "/opt/homebrew/bin/swiftformat", version: "0.58.7" },
        ],
        latestSwiftDuet: "0.6.0",
        swiftDuetVersion: "0.6.0",
        suggestedLocation: "/Users/ana/Developer",
        author: "Ana Silva",
      })
    }, 1400)
  }

  function inspect(choices: Choices): Target {
    const root = choices.createsFolder ? `${choices.location}/${choices.name}` : choices.location
    const state = !/^[A-Za-z][A-Za-z0-9_]*$/.test(choices.name)
      ? "invalidName"
      : !choices.location.startsWith("/")
        ? "noLocation"
        : choices.name === "Taken"
          ? "occupied"
          : "new"
    return { path: root, state, repository: choices.location.includes("monorepo") ? "/Users/ana/monorepo" : undefined }
  }

  function plan(choices: Choices): Plan {
    const name = choices.name
    const vite = choices.framework !== "plain"
    const cassette = choices.distribution !== "files"
    const pages = cassette ? "Sources/Frontend" : `Sources/${name}/Frontend`
    const files = [
      "README.md",
      "LICENSE",
      "Package.swift",
      "Distribute.yaml",
      ".gitignore",
      "Artwork/Icon/Icon.png",
      "Artwork/.gitignore",
      "Documentation/.gitignore",
      "Distributables/.gitignore",
      `Sources/${name}/App.swift`,
      `Sources/${name}/MainWindow.swift`,
      `Sources/${name}/Counter.swift`,
      "Sources/SDBundlerMailbox/AppIdentity.swift",
      `Tests/${name}Tests/CounterTests.swift`,
      "Scripts/README.md",
      "Scripts/Run.py",
      "Scripts/Distribute.py",
      "Scripts/Gen.py",
      "Scripts/HotGen.py",
      vite ? `${pages}/.gitignore` : `${pages}/index.html`,
    ]
    if (vite)
      files.push(
        "Scripts/BuildFrontend.py",
        "Scripts/HotRunFrontend.py",
        "FrontendSource/package.json",
        "FrontendSource/vite.config.ts",
        "FrontendSource/src/main.tsx",
        "FrontendSource/src/bridge/MainWindow.ts",
      )
    if (vite && choices.hotReload) files.push("Scripts/HotRun.py")
    if (choices.distribution === "cassette") files.push(`Sources/${name}/Frontend/.gitignore`)
    if (choices.distribution === "linked") files.push("Sources/FrontendCassette/.gitignore")
    if (choices.swiftFormat) files.push(".swift-version", ".swiftformat", "Scripts/Format.py")
    if (choices.vsCode) files.push(".vscode/tasks.json", ".vscode/launch.json")
    if (choices.initialisesGit) files.push(".git/HEAD")
    const skills = {
      none: [],
      claudeCode: [".claude/skills"],
      others: [".agents/skills"],
      both: [".claude/skills", ".agents/skills"],
    }[choices.agentSkills]
    for (const directory of skills)
      for (const skill of ["swiftduet-authoring", "swiftduet-project", "swiftduet-troubleshoot"])
        files.push(`${directory}/${skill}/SKILL.md`)
    const commands = [
      ...(choices.initialisesGit ? ["git init"] : []),
      ...(vite
        ? [
            `${scaffolds[choices.packageManager].command} ${scaffolds[choices.packageManager].package} FrontendSource --template ${choices.framework}${choices.typeScript ? "-ts" : ""} --no-interactive --no-immediate`,
            `${choices.packageManager} install   (in FrontendSource)`,
          ]
        : []),
      "swift package resolve",
      ...(skills.length ? [`copy .build/checkouts/SwiftDuet/skills to ${skills.join(" and ")}`] : []),
      `swift run sd-cli generate Sources/${name} -e ${vite && choices.typeScript ? "ts" : "js"} -r .`,
    ]
    return { root: inspect(choices).path, files: files.sort(), commands, swiftDuetVersion: "0.6.0" }
  }

  function create(choices: Choices) {
    const order: StepID[] = ["files", "git", "vite", "install", "resolve", "skills", "bridge"]
    const applies: Record<StepID, boolean> = {
      files: true,
      git: choices.initialisesGit,
      vite: choices.framework !== "plain",
      install: choices.framework !== "plain",
      resolve: true,
      skills: choices.agentSkills !== "none",
      bridge: true,
    }
    let creation: Creation = {
      root: inspect(choices).path,
      steps: order.map((id) => ({
        id,
        status: applies[id] ? "pending" : "skipped",
        note: applies[id] ? undefined : "Not asked for",
      })),
      state: "running",
    }
    tell("creation", creation)
    log(`Creating ${creation.root}`)
    let index = 0
    let ticks = 0
    timer = window.setInterval(() => {
      const steps = [...creation.steps]
      while (index < steps.length && steps[index].status === "skipped") index++
      if (index >= steps.length) {
        window.clearInterval(timer)
        creation = { ...creation, state: "finished" }
        tell("creation", creation)
        log(`${choices.name} is ready, in ${creation.root}.`)
        return
      }
      if (steps[index].status === "pending") {
        steps[index] = { ...steps[index], status: "running" }
        log(`$ ${steps[index].id}`)
      } else if (++ticks % 6 === 0) {
        steps[index] = { ...steps[index], status: "done" }
        index++
      } else {
        log(`Compiling ${["swift-syntax", "SwiftDuet", "Yams", "LZ4", "Cassette"][ticks % 5]} (${ticks}/42)`)
      }
      creation = { ...creation, steps }
      tell("creation", creation)
    }, 260)
  }

  const handlers: Record<string, (args: Record<string, unknown>) => unknown> = {
    check: () => check(),
    chooseLocation: () => setTimeout(() => tell("chosenLocation", "/Users/ana/Projects"), 300),
    inspect: (args) => inspect(args.choices as Choices),
    plan: (args) => plan(args.choices as Choices),
    create: (args) => create(args.choices as Choices),
    cancel: () => {
      window.clearInterval(timer)
      const creation = state.creation as Creation
      tell("creation", { ...creation, state: "cancelled", problem: "Cancelled." })
    },
    reset: () => {
      tell("creation", null)
      tell("output", null)
    },
    reveal: () => undefined,
    openInEditor: () => undefined,
  }

  ;(globalThis as Record<string, unknown>).be = {
    ready: Promise.resolve(),
    state,
    listen(name: string, callback: Listener) {
      if (!listeners.has(name)) listeners.set(name, new Set())
      listeners.get(name)!.add(callback)
      if (state[name] !== undefined) callback(state[name])
      return () => listeners.get(name)!.delete(callback)
    },
    async invoke(name: string, args: Record<string, unknown>) {
      return handlers[name]?.(args) ?? null
    },
  }
  check()
}

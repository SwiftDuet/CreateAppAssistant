// Wizard step definitions, descriptions, defaults, and validation rules.

import type {
  AgentSkills,
  Category,
  Choices,
  Distribution,
  Framework,
  Licence,
  MacArchitecture,
  PackageManager,
  Packaging,
  SystemReport,
  Target,
  ToolID,
  ToolReport,
} from "./bridge/AssistantWindow"
import type { Ink } from "./vfd"

/** The steps, each a panel of the deck, in order. */
export const steps = [
  "hello",
  "project",
  "frontend",
  "pages",
  "platforms",
  "skills",
  "extras",
  "review",
  "build",
] as const
export type StepName = (typeof steps)[number]

/** The legend of each step, on the status strip. */
export const stepLegends: Record<StepName, string> = {
  hello: "Hello",
  project: "Project",
  frontend: "Frontend",
  pages: "Pages",
  platforms: "Platforms",
  skills: "Agent Skills",
  extras: "Extras",
  review: "Review",
  build: "Build",
}

/** Prompt displayed on each step's dot-matrix banner. */
export const questions: Record<StepName, string> = {
  hello: "Create a new SwiftDuet application in seven steps.",
  project: "Choose your application's name, identifier, and project folder.",
  frontend: "Choose a Vite framework template, or plain HTML/JS with no build step.",
  pages: "Choose how web assets are packaged with your application.",
  platforms: "Choose target platforms and packaging modes for sd-cli bundle.",
  skills: "Choose which coding agents receive SwiftDuet's guidance in this project.",
  extras: "Choose a license and optional developer tooling.",
  review: "Review your files and setup commands, then press Create.",
  build: "Creating your project.",
}

// MARK: Frameworks

export const frameworks: readonly Framework[] = [
  "plain",
  "vanilla",
  "react",
  "vue",
  "svelte",
  "solid",
  "preact",
  "lit",
  "qwik",
]

/** The name of each framework, on its annunciator. */
export const frameworkLegends: Record<Framework, string> = {
  plain: "Plain",
  vanilla: "Vanilla",
  react: "React",
  vue: "Vue",
  svelte: "Svelte",
  solid: "Solid",
  preact: "Preact",
  lit: "Lit",
  qwik: "Qwik",
}

/** Concise one-line description for each frontend option. */
export const frameworkNotes: Record<Framework, string> = {
  plain: "Hand-written HTML, CSS, and JavaScript—no build step or Node.js required.",
  vanilla: "Vite with ES modules, hot reload, and bundling—no UI framework.",
  react: "Component-based UI with hooks and the largest web ecosystem.",
  vue: "Single-file components with reactive templates.",
  svelte: "Compiler-driven components with runes and no virtual DOM.",
  solid: "Fine-grained reactive signals and JSX with no virtual DOM.",
  preact: "Fast, lightweight (~4 kB) alternative with React's API.",
  lit: "Standards-based Web Components with declarative templates.",
  qwik: "Resumable, lazy-loaded components with minimal startup JavaScript.",
}

// MARK: Distribution

export const distributions: readonly Distribution[] = ["files", "cassette", "linked"]

export const distributionLegends: Record<Distribution, string> = {
  files: "Files",
  cassette: "Cassette",
  linked: "Linked",
}

/** Explanation for each asset distribution mode. */
export const distributionNotes: Record<Distribution, string> = {
  files: "Loose files copied into the SwiftPM resource bundle and served with LocalPage.",
  cassette:
    "A single LZ4-compressed .cassette archive in the resource bundle, packed by sd-cli cassette before building.",
  linked:
    "A cassette embedded directly into the executable via #embed—no loose asset files on disk. Must be packed before building.",
}

// MARK: Package managers

export const packageManagers: readonly PackageManager[] = ["npm", "yarn", "pnpm", "bun", "deno"]

/** What the display says of each package manager. */
export const packageManagerLegends: Record<PackageManager, string> = {
  npm: "NPM",
  yarn: "YARN",
  pnpm: "PNPM",
  bun: "BUN",
  deno: "DENO",
}

/** What to install when a package manager is missing. */
export const packageManagerInstallations: Record<PackageManager, string> = {
  npm: "Install Node.js",
  yarn: "Install Yarn",
  pnpm: "Install pnpm",
  bun: "Install Bun",
  deno: "Install Deno",
}

/** The command that makes the frontend with `create-vite`, which each package manager runs its own way. */
export const scaffolds: Record<PackageManager, { command: string; package: string }> = {
  npm: { command: "npm exec", package: "create-vite@latest" },
  yarn: { command: "yarn create", package: "vite" },
  pnpm: { command: "pnpm create", package: "vite" },
  bun: { command: "bun create", package: "vite" },
  deno: { command: "deno run", package: "-A npm:create-vite@latest" },
}

/** What starts Vite's dev server with each package manager, as the diagram of the pages says it. */
export const devServerCommands: Record<PackageManager, string> = {
  npm: "npm run dev",
  yarn: "yarn run dev",
  pnpm: "pnpm run dev",
  bun: "bun run dev",
  deno: "deno task dev",
}

// MARK: Platforms

export const packagings: readonly Packaging[] = ["system", "copy", "static", "wrappe"]

/** Explanation for each Windows and Linux Swift runtime packaging mode. */
export const packagingNotes: Record<Packaging, string> = {
  system: "Uses the Swift runtime libraries already installed on the target system.",
  copy: "Copies the required Swift runtime libraries alongside the executable.",
  static: "Statically links the Swift runtime directly into the executable.",
  wrappe: "Packs everything into a single self-extracting executable using wrappe.",
}

export const macOSArchitectures: readonly MacArchitecture[] = ["universal", "appleSilicon"]

/** What the display shows for each choice of processors on macOS. */
export const macOSArchitectureLegends: Record<MacArchitecture, string> = {
  universal: "UNIV2",
  appleSilicon: "ARM64",
}

/** Explanation for each choice of processors of the macOS .app bundle, whose Swift runtime is built into the system. */
export const macOSArchitectureNotes: Record<MacArchitecture, string> = {
  universal: "Native macOS .app bundle, universal: one executable for Apple silicon and for Intel Macs.",
  appleSilicon: "Native macOS .app bundle for Apple silicon only, which makes a smaller executable.",
}

export const categories: readonly Category[] = [
  "utilities",
  "developerTools",
  "productivity",
  "graphics",
  "education",
  "games",
  "music",
  "video",
]

/** The legend of each category, its App Store category and its desktop menu's. */
export const categoryDetails: Record<Category, { legend: string; macOS: string; linux: string }> = {
  utilities: { legend: "UTILITIES", macOS: "utilities", linux: "Utility" },
  developerTools: { legend: "DEV TOOLS", macOS: "developer-tools", linux: "Development" },
  productivity: { legend: "PRODUCTIVITY", macOS: "productivity", linux: "Office" },
  graphics: { legend: "GRAPHICS", macOS: "graphics-design", linux: "Graphics" },
  education: { legend: "EDUCATION", macOS: "education", linux: "Education" },
  games: { legend: "GAMES", macOS: "games", linux: "Game" },
  music: { legend: "MUSIC", macOS: "music", linux: "AudioVideo;Audio" },
  video: { legend: "VIDEO", macOS: "video", linux: "AudioVideo;Video" },
}

// MARK: Agent skills

export const agentSkillsOptions: readonly AgentSkills[] = ["none", "claudeCode", "others", "both"]

/** The legend of each option, on its key and on fourteen segments, and who receives the skills, and where. */
export const agentSkillsDetails: Record<AgentSkills, { legend: string; key: string; note: string }> = {
  none: {
    legend: "NONE",
    key: "None",
    note: "No agent gets the skills: nothing is copied into the project.",
  },
  claudeCode: {
    legend: "CLAUDE",
    key: "Claude",
    note: "Only Claude Code gets them: they are copied into .claude/skills.",
  },
  others: {
    legend: "OTHERS",
    key: "Others",
    note: "Only the other agents get them: copied into .agents/skills, read by Codex, GitHub Copilot, Antigravity, OpenCode, and most others.",
  },
  both: {
    legend: "BOTH",
    key: "Both",
    note: "Both get them: Claude Code gets .claude/skills, and the other agents get .agents/skills.",
  },
}

/** Whether an option gives the skills to Claude Code, and to the agents that read `.agents/skills`. */
export function skillsReach(option: AgentSkills): { claude: boolean; others: boolean } {
  return { claude: option === "claudeCode" || option === "both", others: option === "others" || option === "both" }
}

/** The skills that SwiftDuet ships, as ProjectGenerator.skillNames lists them. */
export const skillNames = ["swiftduet-project", "swiftduet-authoring", "swiftduet-troubleshoot"] as const

// MARK: Extras

export const licences: readonly Licence[] = ["mit", "apache", "reserved"]

export const licenceDetails: Record<Licence, { legend: string; note: string }> = {
  mit: { legend: "MIT", note: "Short and permissive: allows reuse and modification with attribution." },
  apache: { legend: "APACHE 2.0", note: "Permissive license with an explicit patent grant." },
  reserved: { legend: "RESERVED", note: "Proprietary copyright notice, all rights reserved." },
}

/** The inks of the icon, which the ICON key cycles. */
export const inks: readonly Ink[] = ["phosphor", "amber", "red", "blue"]

// MARK: Defaults

/** The answers before the user gives any: the folder and the name that the machine suggests. */
export function defaultChoices(system: SystemReport | null): Choices {
  return {
    name: "MyApp",
    appID: "com.example.myapp",
    author: system?.author ?? "",
    location: system?.suggestedLocation ?? "",
    createsFolder: true,
    initialisesGit: true,
    framework: "vanilla",
    typeScript: true,
    packageManager: "npm",
    distribution: "files",
    hotReload: true,
    macOS: true,
    windows: true,
    linux: true,
    macOSArchitecture: "universal",
    windowsPackaging: "copy",
    linuxPackaging: "copy",
    category: "utilities",
    agentSkills: "both",
    licence: "reserved",
    swiftFormat: tool(system, "swiftFormat")?.status === "ok",
    vsCode: tool(system, "vsCode")?.status === "ok",
    argumentParser: true,
  }
}

/** The application's identifier that a name suggests: com.example. and the name in lower case. */
export function suggestedAppID(name: string): string {
  return "com.example." + (name.toLowerCase().replace(/[^a-z0-9]/g, "") || "app")
}

/** What the machine found of a program. */
export function tool(system: SystemReport | null, id: ToolID): ToolReport | undefined {
  return system?.tools.find((tool) => tool.id === id)
}

// MARK: Problems

/** Whether a name can be an application's: a Swift identifier, as the Swift side checks it too. */
export function isValidName(name: string): boolean {
  return /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name)
}

/** Whether an application's identifier is reverse DNS, such as com.example.MyApp. */
export function isValidAppID(appID: string): boolean {
  return /^[A-Za-z][A-Za-z0-9-]*(\.[A-Za-z0-9-]+)+$/.test(appID)
}

/** Validation messages blocking each step; empty when the step is valid. */
export function problems(
  choices: Choices,
  target: Target | null,
  system: SystemReport | null,
): Partial<Record<StepName, string>> {
  const found: Partial<Record<StepName, string>> = {}
  if (system && tool(system, "swift")?.status === "missing") {
    found.hello = "Swift not found. Install Swift 6.4 or later, then press Recheck."
  } else if (system && tool(system, "git")?.status === "missing") {
    found.hello = "Git not found (required by SwiftPM to fetch SwiftDuet). Install Git, then press Recheck."
  }
  if (!isValidName(choices.name)) {
    found.project = "App name must be a valid Swift identifier (start with a letter; letters, digits, or _ only)."
  } else if (!isValidAppID(choices.appID)) {
    found.project = "App ID must use reverse-DNS format, such as com.example.MyApp."
  } else if (target?.state === "invalidName") {
    found.project = `"${choices.name}" conflicts with a reserved project name. Choose a different name.`
  } else if (target?.state === "noLocation") {
    found.project = "Location is not an existing folder. Enter a valid path or press Browse."
  } else if (target?.state === "occupied") {
    found.project = "Destination folder is not empty. Choose a different name or location."
  } else if (target?.state === "file") {
    found.project = "A file already exists at that path. Choose a different name or location."
  }
  if (choices.framework !== "plain" && system && tool(system, choices.packageManager)?.status === "missing") {
    const manager = packageManagerLegends[choices.packageManager].toLowerCase()
    found.frontend = `${manager} was not found. ${packageManagerInstallations[choices.packageManager]}, choose another package manager, or choose Plain HTML/JS.`
  }
  if (!choices.macOS && !choices.windows && !choices.linux) {
    found.platforms = "Select at least one target platform."
  }
  return found
}

/** The first step with a problem, before the review, or undefined. */
export function firstProblem(found: Partial<Record<StepName, string>>): StepName | undefined {
  return steps.slice(0, steps.indexOf("review")).find((step) => found[step])
}

/** The next value of a list, after the last the first. */
export function cycle<Value>(values: readonly Value[], value: Value): Value {
  return values[(values.indexOf(value) + 1) % values.length]
}

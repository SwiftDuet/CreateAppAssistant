// What the assistant asks, in what order, what each answer means, and what keeps a step from being finished.

import type {
  Category,
  Choices,
  Distribution,
  Framework,
  Licence,
  Packaging,
  SystemReport,
  Target,
  ToolID,
  ToolReport,
} from "./bridge/AssistantWindow"
import type { Ink } from "./vfd"

/** The steps, each a panel of the deck, in order. */
export const steps = ["hello", "project", "frontend", "pages", "platforms", "extras", "review", "build"] as const
export type StepName = (typeof steps)[number]

/** The legend of each step, on the status strip. */
export const stepLegends: Record<StepName, string> = {
  hello: "Hello",
  project: "Project",
  frontend: "Frontend",
  pages: "Pages",
  platforms: "Platforms",
  extras: "Extras",
  review: "Review",
  build: "Build",
}

/** The question of each step, which its panel's dot matrix shows. */
export const questions: Record<StepName, string> = {
  hello: "A new SwiftDuet application in six questions.",
  project: "What is the application called, and where does its project go?",
  frontend: "How are its pages made? Vite builds them with a framework; plain pages need no build.",
  pages: "How do the pages travel with the application?",
  platforms: "Which platforms does it run on? sdbundler makes a distributable for each.",
  extras: "Licence, formatting, editor and tools.",
  review: "The project, its files and the commands that set it up. Press Create to make it.",
  build: "Making the project.",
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

/** What each framework is, in a sentence. */
export const frameworkNotes: Record<Framework, string> = {
  plain: "HTML and JavaScript written by hand: no build step, no Node.js.",
  vanilla: "Vite without a framework: modules, hot reload and a build.",
  react: "Components and hooks, with the largest ecosystem.",
  vue: "Single-file components with reactive templates.",
  svelte: "A compiler: components with runes, and no virtual DOM.",
  solid: "Fine-grained signals and JSX, without re-rendering.",
  preact: "React's API in about 4 kB.",
  lit: "Web components: custom elements with templates.",
  qwik: "Resumable components, loaded lazily.",
}

// MARK: Distribution

export const distributions: readonly Distribution[] = ["files", "cassette", "linked"]

export const distributionLegends: Record<Distribution, string> = {
  files: "Files",
  cassette: "Cassette",
  linked: "Linked",
}

/** What each way of carrying the pages means, in three lines. */
export const distributionNotes: Record<Distribution, string> = {
  files: "Loose files in the resource bundle: SwiftPM copies them, and LocalPage serves them.",
  cassette: "One .cassette file in the resource bundle, compressed with LZ4, which sdcassette packs before each build.",
  linked:
    "A cassette inside the executable, embedded with #embed: no file on disk. It must be packed before the package builds.",
}

// MARK: Platforms

export const packagings: readonly Packaging[] = ["system", "copy", "static", "wrappe"]

/** What each packaging of the folders for Windows and Linux does. */
export const packagingNotes: Record<Packaging, string> = {
  system: "Relies on the Swift libraries already installed on the system.",
  copy: "Puts the Swift libraries in the executable's folder.",
  static: "Builds the executable linked statically to Swift's libraries.",
  wrappe: "Makes one executable that transparently extracts every binary and bundle it needs.",
}

/** What the application bundle for macOS is. */
export const macOSNote = "The native .app format of macOS, whose system already has Swift's runtime."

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

// MARK: Extras

export const licences: readonly Licence[] = ["mit", "apache", "reserved"]

export const licenceDetails: Record<Licence, { legend: string; note: string }> = {
  mit: { legend: "MIT", note: "Short and permissive: anything may be done, as long as the notice stays." },
  apache: { legend: "APACHE 2.0", note: "Permissive, with a grant of patents, as CassetteApp's." },
  reserved: { legend: "RESERVED", note: "No licence: all rights reserved." },
}

/** The inks of the icon, which the ICON key cycles. */
export const inks: readonly Ink[] = ["phosphor", "amber", "red", "blue"]

// MARK: Defaults

/** The answers before the user gives any: the folder and the name that the machine suggests. */
export function defaultChoices(system: SystemReport | null): Choices {
  const platform = system?.platform
  return {
    name: "MyApp",
    appID: "com.example.myapp",
    author: system?.author ?? "",
    location: system?.suggestedLocation ?? "",
    createsFolder: true,
    initialisesGit: true,
    framework: "react",
    typeScript: true,
    distribution: "files",
    hotReload: true,
    macOS: platform ? platform === "macOS" : true,
    windows: platform === "Windows",
    linux: platform === "Linux",
    windowsPackaging: "copy",
    linuxPackaging: "copy",
    category: "utilities",
    licence: "mit",
    swiftFormat: tool(system, "swiftFormat")?.status === "ok",
    vsCode: tool(system, "vsCode")?.status === "ok",
    installsTools: ["sdgen", "sdcassette", "sdbundler"].some((id) => tool(system, id as ToolID)?.status !== "ok"),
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

/** What keeps each step from being finished, in the words of the dot matrix; empty when nothing does. */
export function problems(
  choices: Choices,
  target: Target | null,
  system: SystemReport | null,
): Partial<Record<StepName, string>> {
  const found: Partial<Record<StepName, string>> = {}
  if (system && tool(system, "swift")?.status === "missing") {
    found.hello = "Swift is missing. Install Swift 6.4, then press Recheck."
  } else if (system && tool(system, "git")?.status === "missing") {
    found.hello = "git is missing, and SwiftPM fetches SwiftDuet with it. Install git, then press Recheck."
  }
  if (!isValidName(choices.name)) {
    found.project = "The name must be a Swift identifier: a letter, then letters, digits or _."
  } else if (!isValidAppID(choices.appID)) {
    found.project = "The app ID must be reverse DNS, such as com.example.MyApp."
  } else if (target?.state === "invalidName") {
    found.project = `${choices.name} is a name that the project itself uses. Choose another.`
  } else if (target?.state === "noLocation") {
    found.project = "The location isn't a folder. Type one, or press Browse."
  } else if (target?.state === "occupied") {
    found.project = "That folder already has files in it. Choose another name or location."
  } else if (target?.state === "file") {
    found.project = "There is a file there. Choose another name or location."
  }
  if (choices.framework !== "plain" && system && tool(system, "npm")?.status === "missing") {
    found.frontend = "Vite needs Node.js and npm, which aren't installed. Choose Plain, or install Node.js."
  }
  if (!choices.macOS && !choices.windows && !choices.linux) {
    found.platforms = "Choose at least one platform."
  }
  return found
}

/** The first step with a problem, before the review, or undefined. */
export function firstProblem(found: Partial<Record<StepName, string>>): StepName | undefined {
  return steps.slice(0, 6).find((step) => found[step])
}

/** The next value of a list, after the last the first. */
export function cycle<Value>(values: readonly Value[], value: Value): Value {
  return values[(values.indexOf(value) + 1) % values.length]
}

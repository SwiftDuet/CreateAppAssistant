// The first panel: what the assistant makes, and what it found on the machine. The programs that a project can't do
// without are three dials, each a ring that is full when the program is recent enough, part lit and amber when it is
// old, and dark when it is missing, with its version inside; below them, the version of SwiftDuet that the project
// depends on, whose sd-cli comes with it.

import type { SystemReport, ToolID, ToolReport, ToolStatus } from "../bridge/AssistantWindow"
import { Prompt, Ring } from "../components/vfd"
import { questions, tool } from "../model"
import type { Ink } from "../vfd"

/** The programs that a project can't do without. The others, which only some choices need, are shown where they're asked. */
const machine: [ToolID, string][] = [
  ["swift", "Swift"],
  ["git", "Git"],
  ["python", "Python"],
]

/** How much of the ring each state lights, from which fraction it is amber, the ink of its legend, and the legend. */
const states: Record<ToolStatus, { fill: number; hot: number; ink: Ink; legend: string }> = {
  ok: { fill: 1, hot: 2, ink: "phosphor", legend: "OK" },
  outdated: { fill: 0.55, hot: 0, ink: "amber", legend: "OLD" },
  missing: { fill: 0, hot: 2, ink: "red", legend: "NONE" },
}

/** A program as a dial: the ring, its version inside, its name and its state. */
function Dial(props: { label: string; found?: ToolReport }) {
  const state = props.found && states[props.found.status]
  return (
    <div className="dial">
      <Ring value={state?.fill ?? 0} segments={24} hot={state?.hot} className="dial-ring">
        <vfd-seg7 className="tiny" value={props.found?.version ?? ""} digits={5} />
      </Ring>
      <span className="vfd-silk">{props.label}</span>
      <vfd-ann on={!!state} ink={state?.ink} dim={!state}>
        {state?.legend ?? "OK"}
      </vfd-ann>
    </div>
  )
}

export function Hello(props: { system: SystemReport | null; message?: string }) {
  const system = props.system
  const latest = system?.latestSwiftDuet
  return (
    <section className="panel">
      <Prompt text={questions.hello} message={props.message} />
      <div className="hello">
        <div className="intro copy">
          <p>
            The Create App Assistant makes a new SwiftDuet application: a Swift package with a window, its page in the
            system's webview, the scripts that run it, and sd-cli bundle's profiles for macOS, Windows and Linux.
          </p>
          <p>
            The map on the right shows every file a project can have; those that the answers add light up as they are
            given.
          </p>
          <p>The project is then made step by step, with the output of every program that runs.</p>
          {system?.gitHubProblem && (
            <p className="warning">
              GitHub couldn't be reached ({system.gitHubProblem}), so the project depends on SwiftDuet{" "}
              {system.swiftDuetVersion}.
            </p>
          )}
        </div>
        <div className="checks">
          <div className="checks-head">
            <span className="vfd-silk">This machine</span>
            <vfd-seg14 className="tiny" value={system ? "READY" : "CHECK"} digits={5} busy={!system} />
          </div>
          <div className="dials">
            {machine.map(([id, label]) => (
              <Dial key={id} label={label} found={tool(system, id)} />
            ))}
          </div>
          <div className="checks-head">
            <span className="vfd-silk">SwiftDuet</span>
          </div>
          <div className="version">
            <vfd-seg7 className="tiny" value={system?.swiftDuetVersion ?? ""} digits={5} />
            <vfd-ann on={!!system} ink={latest ? "blue" : "amber"} boxed dim={!system}>
              {latest || !system ? "GITHUB" : "OFFLINE"}
            </vfd-ann>
          </div>
          <p className="copy check-detail">
            Latest version of SwiftDuet.
          </p>
        </div>
      </div>
    </section>
  )
}

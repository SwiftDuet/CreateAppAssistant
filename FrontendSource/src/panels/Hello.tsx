// The first panel: what the assistant makes, and what it found on the machine, each program with its version in
// seven segments and one of three annunciators lit: OK, OLD or NONE.

import type { SystemReport, ToolID, ToolStatus } from "../bridge/AssistantWindow"
import { Prompt } from "../components/vfd"
import { questions, tool } from "../model"
import type { Ink } from "../vfd"

/** The programs of the machine, and whether a project can't do without them. */
const machine: [ToolID, string, boolean][] = [
  ["swift", "Swift", true],
  ["git", "git", true],
  ["node", "Node.js", false],
  ["npm", "npm", false],
  ["python", "Python 3", true],
  ["vsCode", "VS Code", false],
  ["swiftFormat", "swiftformat", false],
]

/** SwiftDuet's tools. */
const swiftDuet: [ToolID, string][] = [
  ["sdgen", "sdgen"],
  ["sdcassette", "sdcassette"],
  ["sdbundler", "sdbundler"],
]

/** A program: its name, its version, and OK, OLD or NONE. */
function Check(props: { label: string; version?: string; status?: ToolStatus; required: boolean }) {
  const lit = (status: ToolStatus) => props.status === status
  const none: Ink = props.required ? "red" : "amber"
  return (
    <div className="check">
      <span className="vfd-silk">{props.label}</span>
      <vfd-seg7 className="tiny" value={props.version ?? ""} digits={5} />
      <vfd-ann on={lit("ok")}>OK</vfd-ann>
      <vfd-ann on={lit("outdated")} ink="amber">
        OLD
      </vfd-ann>
      <vfd-ann on={lit("missing")} ink={none}>
        NONE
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
            system's webview, the scripts that run it, and sdbundler's profiles for macOS, Windows and Linux.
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
          {machine.map(([id, label, required]) => {
            const found = tool(system, id)
            return <Check key={id} label={label} version={found?.version} status={found?.status} required={required} />
          })}
          <div className="checks-head">
            <span className="vfd-silk">SwiftDuet</span>
            <span className="anns">
              <vfd-ann on={!!latest} ink="blue" boxed>
                GITHUB
              </vfd-ann>
              <vfd-ann on={!!system && !latest} ink="amber" boxed>
                OFFLINE
              </vfd-ann>
            </span>
          </div>
          <div className="check">
            <span className="vfd-silk">Latest</span>
            <vfd-seg7 className="tiny" value={system?.swiftDuetVersion ?? ""} digits={5} />
            <span className="check-note vfd-silk">{latest ? "from its tags" : system ? "newest known" : ""}</span>
          </div>
          {swiftDuet.map(([id, label]) => {
            const found = tool(system, id)
            return <Check key={id} label={label} version={found?.version} status={found?.status} required={false} />
          })}
        </div>
      </div>
    </section>
  )
}

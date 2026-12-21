// The review: the icon that the name makes, in the ink the ICON key chooses, and the plan: the answers, the number of
// files, and every command, before CREATE.

import { useEffect, useRef } from "react"
import type { Choices, Plan } from "../bridge/AssistantWindow"
import { Path, Prompt } from "../components/vfd"
import { drawIcon, initials } from "../icon"
import { categoryDetails, inks, licenceDetails, questions } from "../model"

/** Where each option puts the agent skills, in the summary. */
const agentSkillsSummary = {
  none: "none",
  claudeCode: "Claude Code (.claude/skills)",
  others: "other agents (.agents/skills)",
  both: "Claude Code (.claude/skills) and other agents (.agents/skills)",
}
import type { Ink } from "../vfd"

/** Concise summary of the selected project options. */
function summary(choices: Choices, plan: Plan | null): string[] {
  const platforms = [
    choices.macOS && `macOS (${choices.macOSArchitecture === "universal" ? "universal" : "Apple silicon"})`,
    choices.windows && `Windows (${choices.windowsPackaging})`,
    choices.linux && `Linux (${choices.linuxPackaging})`,
  ].filter(Boolean)
  const frontend =
    choices.framework === "plain" ? "plain HTML/JS" : `Vite (${choices.framework}${choices.typeScript ? "-ts" : ""}, ${choices.packageManager})`
  const carried = {
    files: "loose files in resource bundle",
    cassette: "cassette in resource bundle",
    linked: "cassette embedded in executable",
  }
  const extras = [
    `${licenceDetails[choices.licence].legend} license`,
    choices.swiftFormat && "swiftformat",
    choices.vsCode && "VS Code",
  ].filter(Boolean)
  return [
    `${choices.name} (${choices.appID}) · SwiftDuet ${plan?.swiftDuetVersion ?? "?"}${choices.argumentParser ? " + Swift Argument Parser" : ""}`,
    `Frontend: ${frontend}, packaged as ${carried[choices.distribution]}${choices.framework !== "plain" && choices.hotReload ? " with hot reload" : ""}.`,
    `Platforms: ${platforms.join(", ")} · Category: ${categoryDetails[choices.category].legend.toLowerCase()}.`,
    `Agent skills: ${agentSkillsSummary[choices.agentSkills]}.`,
    `Extras: ${extras.join(", ")}.`,
  ]
}

export function Review(props: { choices: Choices; plan: Plan | null; ink: Ink; message?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { choices, plan, ink } = props

  useEffect(() => {
    if (canvas.current) drawIcon(canvas.current, choices.name || "App", ink, 288)
  }, [choices.name, ink])

  return (
    <section className="panel">
      <Prompt text={questions.review} message={props.message} />
      <div className="review">
        <div className="icon">
          <canvas ref={canvas} className="icon-canvas" width={288} height={288} />
          <span className="vfd-silk">Icon · {initials(choices.name || "App")}</span>
          <div className="inks">
            {inks.map((name) => (
              <vfd-ann key={name} on={name === ink} ink={name} boxed>
                {name}
              </vfd-ann>
            ))}
          </div>
        </div>
        <div className="summary copy">
          <Path text={plan?.root ?? ""} />
          {summary(choices, plan).map((line) => (
            <p key={line}>{line}</p>
          ))}
          <span className="vfd-silk">{plan?.files.length ?? 0} files, followed by these commands</span>
          <ol className="commands">
            {(plan?.commands ?? []).map((command) => (
              <li key={command}>{command}</li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

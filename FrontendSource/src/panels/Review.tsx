// The review: the icon that the name makes, in the ink the ICON key chooses, and the plan: the answers, the number of
// files, and every command, before CREATE.

import { useEffect, useRef } from "react"
import type { Choices, Plan } from "../bridge/AssistantWindow"
import { Path, Prompt } from "../components/vfd"
import { drawIcon, initials } from "../icon"
import { categoryDetails, inks, licenceDetails, questions } from "../model"
import type { Ink } from "../vfd"

/** The answers, as a few lines of text. */
function summary(choices: Choices, plan: Plan | null): string[] {
  const platforms = [
    choices.macOS && "macOS",
    choices.windows && `Windows (${choices.windowsPackaging})`,
    choices.linux && `Linux (${choices.linuxPackaging})`,
  ].filter(Boolean)
  const frontend =
    choices.framework === "plain" ? "plain pages" : `Vite's ${choices.framework}${choices.typeScript ? "-ts" : ""}`
  const carried = {
    files: "loose files in the bundle",
    cassette: "a cassette in the bundle",
    linked: "a cassette in the executable",
  }
  const extras = [
    `${licenceDetails[choices.licence].legend} licence`,
    choices.swiftFormat && "swiftformat",
    choices.vsCode && "VS Code",
    choices.installsTools && "tools in Binaries",
  ].filter(Boolean)
  return [
    `${choices.name} (${choices.appID}), with SwiftDuet ${plan?.swiftDuetVersion ?? "?"}${choices.argumentParser ? " and Swift Argument Parser" : ""}.`,
    `Pages: ${frontend}, in ${carried[choices.distribution]}${choices.framework !== "plain" && choices.hotReload ? ", with hot reload" : ""}.`,
    `Platforms: ${platforms.join(", ")}; category ${categoryDetails[choices.category].legend.toLowerCase()}.`,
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
          <span className="vfd-silk">{plan?.files.length ?? 0} files, then these commands</span>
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

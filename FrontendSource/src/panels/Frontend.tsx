// The frontend: the chosen framework's icon on a square dot matrix, beside the column of every framework's
// annunciator, the language, what the framework is, and what the frontend's project holds and where its pages go.

import type { Choices } from "../bridge/AssistantWindow"
import { Path, Pixels, Prompt } from "../components/vfd"
import { frameworkIcon, iconSize } from "../frameworkIcons"
import { frameworkLegends, frameworkNotes, frameworks, questions } from "../model"

export function Frontend(props: { choices: Choices; message?: string }) {
  const { framework, typeScript, distribution, name } = props.choices
  const vite = framework !== "plain"
  const template = `${framework}${typeScript ? "-ts" : ""}`
  const pages = distribution === "files" ? `Sources/${name}/Frontend` : "Sources/Frontend"
  return (
    <section className="panel">
      <Prompt text={questions.frontend} message={props.message} />
      <div className="frontend">
        <div className="template">
          <Pixels
            className="framework-icon"
            dots={frameworkIcon(framework)}
            width={iconSize}
            height={iconSize}
            pitch={5}
            dot="round"
          />
          <div className="frameworks">
            {frameworks.map((name) => (
              <vfd-ann key={name} on={name === framework}>
                {frameworkLegends[name].toUpperCase()}
              </vfd-ann>
            ))}
          </div>
          <div className="template-side">
            <div className="anns">
              <vfd-ann on={vite} boxed>
                VITE
              </vfd-ann>
              <vfd-ann on={vite && typeScript} ink="blue">
                TS
              </vfd-ann>
              <vfd-ann on={!vite || !typeScript} ink="blue">
                JS
              </vfd-ann>
            </div>
            <p className="copy">{frameworkNotes[framework]}</p>
          </div>
        </div>
        <div className="command">
          <span className="vfd-silk">{vite ? "npm exec" : "Pages"}</span>
          <Path
            text={
              vite
                ? `create-vite@latest FrontendSource --template ${template}`
                : `${pages}/index.html, main.js, style.css`
            }
          />
        </div>
        <div className="copy frontend-notes">
          {vite ? (
            <>
              <p>
                FrontendSource holds Vite's project. The template's demo is replaced by a counter with ▲ and ▼ whose
                count lives in Swift, in Sources/{name}/MainWindow.swift.
              </p>
              <p>
                Scripts/BuildFrontend.py compiles the pages into {pages}, and sd-cli generate writes the window's{" "}
                {typeScript ? "TypeScript" : "JavaScript"} into FrontendSource/src/bridge.
              </p>
            </>
          ) : (
            <>
              <p>
                The pages are written by hand, with no build step: a counter with ▲ and ▼ whose count lives in Swift, in
                Sources/{name}/MainWindow.swift.
              </p>
              <p>sd-cli generate writes the window's JavaScript beside them, as MainWindow.js.</p>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

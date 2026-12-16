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
                Vite scaffolds the frontend in <code>FrontendSource</code>, replacing the default demo with a ▲/▼
                counter backed by Swift state in <code>Sources/{name}/MainWindow.swift</code>.
              </p>
              <p>
                <code>Scripts/BuildFrontend.py</code> builds assets into <code>{pages}</code>, and{" "}
                <code>sd-cli generate</code> writes {typeScript ? "TypeScript" : "JavaScript"} bindings to{" "}
                <code>FrontendSource/src/bridge</code>.
              </p>
            </>
          ) : (
            <>
              <p>
                Plain HTML, CSS, and JavaScript with no build step: a ▲/▼ counter backed by Swift state in{" "}
                <code>Sources/{name}/MainWindow.swift</code>.
              </p>
              <p>
                <code>sd-cli generate</code> writes the window's JavaScript bindings right beside them as{" "}
                <code>MainWindow.js</code>.
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

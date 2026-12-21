// How the pages travel: the circuit from the frontend's project to the bundle or the executable, the choice on a dot
// matrix, what it means, and the development server of the HotReloadable trait.

import type { Choices } from "../bridge/AssistantWindow"
import { Flow } from "../components/Flow"
import { Path, Prompt } from "../components/vfd"
import { distributionNotes, questions } from "../model"

export function Pages(props: { choices: Choices; message?: string }) {
  const { distribution, framework, hotReload } = props.choices
  const vite = framework !== "plain"
  const where = {
    files: `Sources/${props.choices.name}/Frontend`,
    cassette: `Sources/${props.choices.name}/Frontend/Main.cassette`,
    linked: "Sources/FrontendCassette/Main.cassette",
  }[distribution]
  return (
    <section className="panel">
      <Prompt text={questions.pages} message={props.message} />
      <div className="pages">
        <Flow choices={props.choices} />
        <div className="pages-choice">
          <vfd-dots cols={10} rows={1} pitch={4} dot="round" text={distribution.toUpperCase()} />
          <p className="copy" id="dist_notes">{distributionNotes[distribution]}</p>
        </div>
        <div className="command">
          <span className="vfd-silk">In</span>
          <Path text={where} />
        </div>
        <div className="hot">
          <div className="hot-tags">
            <vfd-ann on={vite && hotReload} boxed>
              HOT RELOAD
            </vfd-ann>
            <vfd-ann on={!vite} ink="amber">
              NEEDS VITE
            </vfd-ann>
          </div>
          <p className="copy" id="hotreloadable_info">
            {vite
              ? "Enables the HotReloadable trait so the app loads directly from Vite's dev server during development."
              : "Hot reload uses Vite's dev server, so it requires a Vite-based frontend."}
          </p>
        </div>
      </div>
    </section>
  )
}

// The finishing touches: the licence, swiftformat, Visual Studio Code and SwiftDuet's tool, each a block of the glass
// with its state lit and what it adds to the project.

import type { Choices, SystemReport, ToolID } from "../bridge/AssistantWindow"
import { Prompt } from "../components/vfd"
import { licenceDetails, questions, tool } from "../model"

/** A block of the panel: its title, lit when it's on, and what it says. */
function Block(props: { title: string; on: boolean; children: React.ReactNode }) {
  return (
    <div className="block">
      <div className="block-head">
        <span className="vfd-silk">{props.title}</span>
        <span className="anns">
          <vfd-ann on={props.on}>ON</vfd-ann>
          <vfd-ann on={!props.on} dim>
            OFF
          </vfd-ann>
        </span>
      </div>
      {props.children}
    </div>
  )
}

/** Whether a program was found, as an annunciator. */
function Found(props: { system: SystemReport | null; id: ToolID; label: string }) {
  const found = tool(props.system, props.id)
  return (
    <span className="anns">
      <vfd-ann on={found?.status === "ok"} ink="blue">
        {props.label} FOUND
      </vfd-ann>
      <vfd-ann on={found?.status === "missing"} ink="amber">
        NOT FOUND
      </vfd-ann>
    </span>
  )
}

export function Extras(props: { choices: Choices; system: SystemReport | null; message?: string }) {
  const { choices, system } = props
  const licence = licenceDetails[choices.licence]
  const missing = tool(system, "sd-cli")?.status !== "ok"
  return (
    <section className="panel">
      <Prompt text={questions.extras} message={props.message} />
      <div className="extras">
        <Block title="Licence" on={choices.licence !== "reserved"}>
          <vfd-seg14 value={licence.legend} digits={10} size="sm" />
          <p className="copy">{licence.note}</p>
        </Block>
        <Block title="swiftformat" on={choices.swiftFormat}>
          <Found system={system} id="swiftFormat" label="SWIFTFORMAT" />
          <p className="copy">SwiftDuet's own options, in .swiftformat, and Scripts/Format.py.</p>
        </Block>
        <Block title="Visual Studio Code" on={choices.vsCode}>
          <Found system={system} id="vsCode" label="CODE" />
          <p className="copy">Tasks for the scripts, debugging with Swift's extension, and settings.</p>
        </Block>
        <Block title="sd-cli in Binaries" on={choices.installsTools}>
          <Found system={system} id="sd-cli" label="SD-CLI" />
          <p className="copy">
            {missing
              ? "sd-cli is missing or older than the project's SwiftDuet. It's built from the package into Binaries, which git ignores."
              : "On the PATH. Binaries would hold a copy built from the project's own SwiftDuet."}
          </p>
        </Block>
      </div>
    </section>
  )
}

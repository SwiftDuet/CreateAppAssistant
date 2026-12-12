// The finishing touches: the licence, swiftformat, Visual Studio Code and SwiftDuet's tool, each a block of the glass
// with its legends, of which the one that holds is lit, and what it adds to the project. The programs show on the right
// of their names whether they were found.

import type { Choices, SystemReport, ToolID } from "../bridge/AssistantWindow"
import { Prompt } from "../components/vfd"
import { licenceDetails, questions, tool } from "../model"

/** A block of the panel: its title on the left, what sits on the right of it, and what it says below. */
function Block(props: { title: string; aside: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="block">
      <div className="block-head">
        <span className="vfd-silk">{props.title}</span>
        {props.aside}
      </div>
      {props.children}
    </div>
  )
}

/** Whether a choice is on or off, in the words of what it does: the legend of the state that holds is lit. */
function OnOff(props: { on: boolean }) {
  return (
    <span className="anns">
      <vfd-ann on={props.on}>ON</vfd-ann>
      <vfd-ann on={!props.on} dim>
        OFF
      </vfd-ann>
    </span>
  )
}

/** Whether a program was found, in green, or not, in amber. An old one was found too. */
function Found(props: { system: SystemReport | null; id: ToolID }) {
  const found = tool(props.system, props.id)
  return (
    <span className="anns">
      <vfd-ann className="green" on={!!found && found.status !== "missing"}>
        FOUND
      </vfd-ann>
      <vfd-ann on={found?.status === "missing"} ink="amber">
        NOT FOUND
      </vfd-ann>
    </span>
  )
}

/** The legends of a choice, of which only the one that holds is lit; one that warns is amber. */
function Legends(props: { legends: { text: string; lit: boolean; warns?: boolean }[]; columns?: number }) {
  return (
    <span
      className="legends"
      style={{ gridTemplateColumns: `repeat(${props.columns ?? props.legends.length}, max-content)` }}
    >
      {props.legends.map((legend) => (
        <vfd-ann
          key={legend.text}
          className={legend.warns ? undefined : "green"}
          ink={legend.warns ? "amber" : undefined}
          on={legend.lit}
          dim={!legend.lit}
        >
          {legend.text}
        </vfd-ann>
      ))}
    </span>
  )
}

/** What the sd-cli of the project is: the one on the PATH, a copy beside it, one built because there is none that
    would do, or none. */
function sdCLIChoice(installed: boolean, builds: boolean): 0 | 1 | 2 | 3 {
  return installed ? (builds ? 1 : 0) : builds ? 2 : 3
}

const sdCLILegends = ["ON THE PATH", "PLUS A COPY", "TO BE BUILT", "NOT AVAILABLE"]

const sdCLINotes = [
  "The scripts run the sd-cli on the PATH.",
  "The sd-cli on the PATH stays, and Binaries also gets a copy built from the project's own SwiftDuet.",
  "sd-cli is missing or older than the project's SwiftDuet, so it's built from the package into Binaries, which git ignores.",
  "sd-cli is missing or older than the project's SwiftDuet, and nothing builds it: the scripts need one installed.",
]

export function Extras(props: { choices: Choices; system: SystemReport | null; message?: string }) {
  const { choices, system } = props
  const licence = licenceDetails[choices.licence]
  const sdCLI = sdCLIChoice(tool(system, "sd-cli")?.status === "ok", choices.installsTools)
  return (
    <section className="panel">
      <Prompt text={questions.extras} message={props.message} />
      <div className="extras">
        <Block title="Licence" aside={<OnOff on={choices.licence !== "reserved"} />}>
          <vfd-dots cols={11} rows={1} pitch={4} dot="round" text={licence.legend} />
          <p className="copy">{licence.note}</p>
        </Block>
        <Block title="swiftformat" aside={<Found system={system} id="swiftFormat" />}>
          <Legends
            columns={1}
            legends={[
              { text: "WITH .SWIFTFORMAT", lit: choices.swiftFormat },
              { text: "WITHOUT .SWIFTFORMAT", lit: !choices.swiftFormat },
            ]}
          />
          <p className="copy">
            Create <code>.swiftformat</code> and <code>.swift-version</code> files for <code>swiftformat</code>.
          </p>
        </Block>
        <Block title="VS Code" aside={<Found system={system} id="vsCode" />}>
          <Legends
            columns={1}
            legends={[
              { text: "WITH .VSCODE", lit: choices.vsCode },
              { text: "WITHOUT .VSCODE", lit: !choices.vsCode },
            ]}
          />
          <p className="copy">Create configuration for Visual Studio Code.</p>
        </Block>
        <Block title="sd-cli" aside={<Found system={system} id="sd-cli" />}>
          <Legends
            columns={2}
            legends={sdCLILegends.map((text, index) => ({ text, lit: index === sdCLI, warns: index === 3 }))}
          />
          <p className="copy">{sdCLINotes[sdCLI]}</p>
        </Block>
      </div>
    </section>
  )
}

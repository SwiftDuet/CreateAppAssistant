// The platforms: a column for each, lit when chosen, with what its distributable is and what a key beside the display
// chooses: the processors of macOS, or how Windows and Linux carry Swift's runtime; and the category, for the App Store
// and the desktop's menu.

import type { Choices, SystemReport } from "../bridge/AssistantWindow"
import { Prompt } from "../components/vfd"
import {
  categories,
  categoryDetails,
  cycle,
  macOSArchitectureLegends,
  macOSArchitectureNotes,
  macOSArchitectures,
  packagingNotes,
  packagings,
  questions,
} from "../model"

/** A platform's column. */
function Platform(props: {
  legend: string
  format: string
  chosen: boolean
  here: boolean
  /** What the key chooses, on the display. */
  mode: string
  /** What the mode does. */
  note: string
  /** Moves the mode to the next, from the glass key beside the display. */
  cycle: () => void
}) {
  return (
    <div className={"platform" + (props.chosen ? "" : " off")}>
      <div className="platform-head">
        <vfd-ann on={props.chosen} boxed>
          {props.legend}
        </vfd-ann>
        <vfd-ann on={props.here} ink="blue">
          NATIVE
        </vfd-ann>
      </div>
      <span className="vfd-silk platform-format">{props.format}</span>
      <div className="packaging">
        <vfd-seg14 value={props.chosen ? props.mode : ""} digits={8} size="sm" />
        <vfd-key shape="glass" aria-label={`Cycle ${props.legend} mode`} onpress={props.cycle} />
      </div>
      <p className={"platform-note copy" + (props.chosen ? "" : " off")}>{props.note}</p>
    </div>
  )
}

export function Platforms(props: {
  choices: Choices
  system: SystemReport | null
  update: (change: Partial<Choices>) => void
  message?: string
}) {
  const { choices } = props
  const here = props.system?.platform
  const category = categoryDetails[choices.category]
  return (
    <section className="panel panel--platforms">
      <Prompt text={questions.platforms} message={props.message} />
      <div className="platforms">
        <Platform
          legend="MACOS"
          format=".app bundle"
          chosen={choices.macOS}
          here={here === "macOS"}
          mode={macOSArchitectureLegends[choices.macOSArchitecture]}
          note={macOSArchitectureNotes[choices.macOSArchitecture]}
          cycle={() =>
            props.update({ macOS: true, macOSArchitecture: cycle(macOSArchitectures, choices.macOSArchitecture) })
          }
        />
        <Platform
          legend="WINDOWS"
          format=".exe folder"
          chosen={choices.windows}
          here={here === "Windows"}
          mode={choices.windowsPackaging.toUpperCase()}
          note={packagingNotes[choices.windowsPackaging]}
          cycle={() => props.update({ windows: true, windowsPackaging: cycle(packagings, choices.windowsPackaging) })}
        />
        <Platform
          legend="LINUX"
          format="ELF folder"
          chosen={choices.linux}
          here={here === "Linux"}
          mode={choices.linuxPackaging.toUpperCase()}
          note={packagingNotes[choices.linuxPackaging]}
          cycle={() => props.update({ linux: true, linuxPackaging: cycle(packagings, choices.linuxPackaging) })}
        />
      </div>
      <div className="category">
        <span className="vfd-silk">Category</span>
        <vfd-seg14 value={category.legend} digits={14} size="sm" />
        <vfd-key
          shape="glass"
          label=""
          label-pos="right"
          onpress={() => props.update({ category: cycle(categories, choices.category) })}
        />
        <p className="copy">
          macOS: {category.macOS}
          <br />
          Linux: {category.linux}
        </p>
      </div>
    </section>
  )
}

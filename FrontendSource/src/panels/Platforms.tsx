// The platforms: a column for each, lit when chosen, with what its distributable is and, for Windows and Linux, how it
// carries Swift's runtime; and the category, for the App Store and the desktop's menu.

import type { Choices, Packaging, SystemReport } from "../bridge/AssistantWindow"
import { Prompt } from "../components/vfd"
import { categories, categoryDetails, cycle, macOSNote, packagingNotes, packagings, questions } from "../model"

/** A platform's column. */
function Platform(props: {
  legend: string
  format: string
  chosen: boolean
  here: boolean
  packaging?: Packaging
  /** What the format or its packaging does. */
  note: string
  /** Moves the packaging to the next, from the glass key beside it. */
  cycle?: () => void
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
      {props.packaging ? (
        <>
          <div className="packaging">
            <vfd-seg14 value={props.chosen ? props.packaging.toUpperCase() : ""} digits={6} size="sm" />
            <vfd-key shape="glass" aria-label={`Cycle ${props.legend} packaging mode`} onpress={props.cycle} />
          </div>
          <div className="packagings packagings--grid">
            {packagings.map((packaging) => (
              <vfd-ann key={packaging} on={props.chosen && packaging === props.packaging}>
                {packaging}
              </vfd-ann>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="packaging">
            <vfd-seg14 value={props.chosen ? "BUNDLE" : ""} digits={6} size="sm" />
          </div>
          <div className="packagings">
            <vfd-ann on={props.chosen}>UNIVERSAL</vfd-ann>
            <vfd-ann on={props.chosen}>SWIFT BUILT IN</vfd-ann>
          </div>
        </>
      )}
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
    <section className="panel">
      <Prompt text={questions.platforms} message={props.message} />
      <div className="platforms">
        <Platform
          legend="MACOS"
          format=".app bundle"
          chosen={choices.macOS}
          here={here === "macOS"}
          note={macOSNote}
        />
        <Platform
          legend="WINDOWS"
          format=".exe folder"
          chosen={choices.windows}
          here={here === "Windows"}
          packaging={choices.windowsPackaging}
          note={packagingNotes[choices.windowsPackaging]}
          cycle={() => props.update({ windows: true, windowsPackaging: cycle(packagings, choices.windowsPackaging) })}
        />
        <Platform
          legend="LINUX"
          format="ELF folder"
          chosen={choices.linux}
          here={here === "Linux"}
          packaging={choices.linuxPackaging}
          note={packagingNotes[choices.linuxPackaging]}
          cycle={() => props.update({ linux: true, linuxPackaging: cycle(packagings, choices.linuxPackaging) })}
        />
      </div>
      <div className="category">
        <span className="vfd-silk">Category</span>
        <vfd-seg14 value={category.legend} digits={12} size="sm" />
        <vfd-key
          shape="glass"
          label="Mode"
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

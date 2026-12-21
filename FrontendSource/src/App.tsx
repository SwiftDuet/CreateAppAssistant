// The assistant: a display and a front. The display's glass has the steps on a strip, the panels on a deck that slides,
// and the map of the project beside them; the front has a bank of keys that slides with the panels, and the keys that
// stay: BACK, NEXT and CREATE.

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  AssistantWindow,
  type Choices,
  type Creation,
  type Output,
  type Plan,
  type SystemReport,
  type Target,
} from "./bridge/AssistantWindow"
import { ProjectMap } from "./components/ProjectMap"
import { Deck } from "./components/vfd"
import { iconPNG } from "./icon"
import {
  agentSkillsDetails,
  agentSkillsOptions,
  cycle,
  defaultChoices,
  distributionLegends,
  distributions,
  firstProblem,
  frameworks,
  inks,
  licences,
  problems,
  type StepName,
  stepLegends,
  steps,
  suggestedAppID,
  tool,
} from "./model"
import { Build } from "./panels/Build"
import { Extras } from "./panels/Extras"
import { Frontend } from "./panels/Frontend"
import { Hello } from "./panels/Hello"
import { Pages } from "./panels/Pages"
import { Platforms } from "./panels/Platforms"
import { Project } from "./panels/Project"
import { Review } from "./panels/Review"
import { Skills } from "./panels/Skills"
import type { Ink } from "./vfd"

/** The LED of a key that shows whether something is on. */
function led(on: boolean): "green" | "off" {
  return on ? "green" : "off"
}

export function App() {
  const [system, setSystem] = useState<SystemReport | null>(null)
  const [choices, setChoices] = useState<Choices>(() => defaultChoices(null))
  const [step, setStep] = useState(0)
  const [target, setTarget] = useState<Target | null>(null)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [creation, setCreation] = useState<Creation | null>(null)
  const [output, setOutput] = useState<Output | null>(null)
  const [ink, setInk] = useState<Ink>("phosphor")
  const [message, setMessage] = useState<{ step: StepName; text: string } | null>(null)
  const [lamp, setLamp] = useState(true)
  const panel = useRef<HTMLElement>(null)
  const edited = useRef({ appID: false, author: false, location: false })
  const defaulted = useRef(false)
  const messageTimer = useRef<number | undefined>(undefined)

  // MARK: The application

  useEffect(() => {
    const stops = [
      AssistantWindow.listen("system", setSystem),
      AssistantWindow.listen("chosenLocation", (location) => {
        if (!location) return
        edited.current.location = true
        setChoices((choices) => ({ ...choices, location }))
      }),
      AssistantWindow.listen("creation", setCreation),
      AssistantWindow.listen("output", setOutput),
    ]
    return () => stops.forEach((stop) => stop())
  }, [])

  // What the machine suggests fills what the user hasn't changed; the platform and the extras only the first time.
  useEffect(() => {
    if (!system) return
    const suggested = defaultChoices(system)
    const first = !defaulted.current
    defaulted.current = true
    setChoices((choices) => ({
      ...choices,
      author: edited.current.author ? choices.author : suggested.author,
      location: edited.current.location ? choices.location : suggested.location,
      ...(!first
        ? {}
        : {
            macOS: suggested.macOS,
            windows: suggested.windows,
            linux: suggested.linux,
            swiftFormat: suggested.swiftFormat,
            vsCode: suggested.vsCode,
          }),
    }))
  }, [system])

  // What is at the place, and what the answers make, asked again a moment after the answers change.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      Promise.all([AssistantWindow.inspect(choices), AssistantWindow.plan(choices)])
        .then(([target, plan]) => {
          setTarget(target)
          setPlan(plan)
        })
        .catch(() => undefined)
    }, 120)
    return () => window.clearTimeout(timer)
  }, [choices, system])

  // The display starts as every display of the system does: everything lit, then the real state.
  useEffect(() => {
    const element = panel.current
    if (!element) return
    document.fonts.ready.then(() =>
      window.setTimeout(() => {
        window.VFD.Power.on(element).then(() => {
          setLamp(false)
        })
      }, 250),
    )
  }, [])

  // MARK: Answers and steps

  const update = useCallback((change: Partial<Choices>, field?: "appID" | "author" | "location") => {
    if (field) edited.current[field] = true
    setChoices((choices) => {
      const next = { ...choices, ...change }
      if (change.name !== undefined && !edited.current.appID) next.appID = suggestedAppID(change.name)
      return next
    })
  }, [])

  const found = useMemo(() => problems(choices, target, system), [choices, target, system])
  const current = steps[step]
  const building = creation?.state === "running"

  /** Shows a message on a step's dot matrix for a while, in amber, instead of its question. */
  const flash = useCallback((at: StepName, text: string) => {
    window.clearTimeout(messageTimer.current)
    setMessage({ step: at, text })
    messageTimer.current = window.setTimeout(() => setMessage(null), 3500)
  }, [])

  const next = useCallback(() => {
    if (building || step >= steps.indexOf("review")) return
    const problem = found[current]
    if (problem) flash(current, problem)
    else setStep(step + 1)
  }, [building, current, flash, found, step])

  const back = useCallback(() => {
    if (building) return
    if (current === "build") {
      AssistantWindow.reset()
      setStep(steps.indexOf("review"))
    } else if (step > 0) setStep(step - 1)
  }, [building, current, step])

  const create = useCallback(() => {
    if (building || creation?.state === "finished") return
    const blocking = firstProblem(found)
    if (blocking) {
      setStep(steps.indexOf(blocking))
      flash(blocking, found[blocking]!)
      return
    }
    if (current !== "review") {
      setStep(steps.indexOf("review"))
      return
    }
    AssistantWindow.create(choices, iconPNG(choices.name, ink))
      .then(() => setStep(steps.indexOf("build")))
      .catch((error: Error) => flash("review", String(error.message ?? error).toUpperCase()))
  }, [building, choices, creation, current, flash, found, ink])

  const startAgain = useCallback(() => {
    AssistantWindow.reset()
    setStep(steps.indexOf("project"))
  }, [])

  const say = (at: StepName) => (message?.step === at ? message.text : undefined)

  // MARK: The keys

  const ready = !firstProblem(found)
  const nextLED = lamp ? "green" : step < steps.indexOf("review") ? (found[current] ? "amber" : "green") : "off"
  const createLED = lamp ? "red" : building ? "red" : creation?.state === "finished" ? "green" : ready ? "red" : "off"
  const vsCode = tool(system, "vsCode")?.status === "ok"
  const bankLED = (on: boolean) => (lamp ? "green" : led(on))

  return (
    <div className="device">
      <vfd-panel ref={panel} power="off" className="glass">
        <div className="strip">
          <div className="anns">
            {steps.map((name, index) => (
              <vfd-ann key={name} on={index <= step} boxed={index === step} dim={index < step}>
                {stepLegends[name]}
              </vfd-ann>
            ))}
          </div>
        </div>
        <div className="main">
          <Deck index={step} width={600} height={392} className="panels">
            <Hello system={system} message={say("hello")} />
            <Project choices={choices} target={target} update={update} next={next} message={say("project")} />
            <Frontend choices={choices} message={say("frontend")} />
            <Pages choices={choices} message={say("pages")} />
            <Platforms choices={choices} system={system} update={update} message={say("platforms")} />
            <Skills choices={choices} message={say("skills")} />
            <Extras choices={choices} system={system} message={say("extras")} />
            <Review choices={choices} plan={plan} ink={ink} message={say("review")} />
            <Build creation={creation} output={output} name={choices.name} />
          </Deck>
          <ProjectMap choices={choices} plan={plan} />
        </div>
      </vfd-panel>

      <div className="front">
        <Deck index={step} axis="y" width={700} height={100} className="bank">
          <div className="vfd-keys bank-row" data-pitch="">
            <vfd-key label="Recheck" onpress={() => AssistantWindow.check()} />
          </div>
          <div className="vfd-keys bank-row" data-pitch="">
            <vfd-key label="Browse" onpress={() => AssistantWindow.chooseLocation(choices.location)} />
            <vfd-key
              label="Folder"
              led={bankLED(choices.createsFolder)}
              onpress={() => update({ createsFolder: !choices.createsFolder })}
            />
            <vfd-key
              label="Git"
              led={bankLED(choices.initialisesGit)}
              onpress={() => update({ initialisesGit: !choices.initialisesGit })}
            />
          </div>
          <div className="vfd-keys bank-row wide" data-pitch="">
            <vfd-key label="Framework" onpress={() => update({ framework: cycle(frameworks, choices.framework) })} />
            <vfd-key
              label="TS"
              led={bankLED(choices.typeScript && choices.framework !== "plain")}
              onpress={() => update({ typeScript: !choices.typeScript })}
            />
          </div>
          <div className="vfd-keys bank-row" data-pitch="">
            {distributions.map((distribution) => (
              <vfd-key
                key={distribution}
                label={distributionLegends[distribution]}
                led={bankLED(choices.distribution === distribution)}
                onpress={() => update({ distribution })}
              />
            ))}
            <vfd-key
              label="Hot"
              led={bankLED(choices.hotReload && choices.framework !== "plain")}
              onpress={() => update({ hotReload: !choices.hotReload })}
            />
          </div>
          <div className="vfd-keys bank-row" data-pitch="">
            <vfd-key label="macOS" led={bankLED(choices.macOS)} onpress={() => update({ macOS: !choices.macOS })} />
            <vfd-key
              label="Windows"
              led={bankLED(choices.windows)}
              onpress={() => update({ windows: !choices.windows })}
            />
            <vfd-key label="Linux" led={bankLED(choices.linux)} onpress={() => update({ linux: !choices.linux })} />
          </div>
          <div className="vfd-keys bank-row" data-pitch="">
            {agentSkillsOptions.map((agentSkills) => (
              <vfd-key
                key={agentSkills}
                label={agentSkillsDetails[agentSkills].key}
                led={bankLED(choices.agentSkills === agentSkills)}
                onpress={() => update({ agentSkills })}
              />
            ))}
          </div>
          <div className="vfd-keys bank-row" data-pitch="">
            <vfd-key label="License" onpress={() => update({ licence: cycle(licences, choices.licence) })} />
            <vfd-key
              label="Format"
              led={bankLED(choices.swiftFormat)}
              onpress={() => update({ swiftFormat: !choices.swiftFormat })}
            />
            <vfd-key
              label="VS Code"
              led={bankLED(choices.vsCode)}
              onpress={() => update({ vsCode: !choices.vsCode })}
            />
          </div>
          <div className="vfd-keys bank-row" data-pitch="">
            <vfd-key label="Icon" onpress={() => setInk((ink) => cycle(inks, ink))} />
          </div>
          <div className="vfd-keys bank-row" data-pitch="">
            <vfd-key label="Cancel" disabled={!building} onpress={() => AssistantWindow.cancel()} />
            <vfd-key label="Reveal" disabled={!creation || building} onpress={() => AssistantWindow.reveal()} />
            <vfd-key
              label="VS Code"
              disabled={!creation || building || !vsCode}
              onpress={() => AssistantWindow.openInEditor()}
            />
            <vfd-key label="New" disabled={!creation || building} onpress={startAgain} />
          </div>
        </Deck>
        <div className="vfd-keys fixed" data-pitch="">
          <vfd-key label="Back" hotkey="Escape" disabled={step === 0 || building} onpress={back} />
          <vfd-key
            label="Next"
            hotkey="Enter"
            led={nextLED}
            led-blink={nextLED === "amber" ? "slow" : undefined}
            disabled={step >= steps.indexOf("review")}
            onpress={next}
          />
          <vfd-key
            label="Create"
            lens="red"
            led={createLED}
            led-blink={building ? "fast" : undefined}
            onpress={create}
          />
        </div>
      </div>
    </div>
  )
}

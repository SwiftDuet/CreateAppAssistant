// The creation: a lamp for each step, a ring that fills as they finish, the state in fourteen segments, and what the
// programs write, scrolling on a phosphor screen.

import { useEffect, useRef, useState } from "react"
import type { Creation, Output, StepID } from "../bridge/AssistantWindow"
import { Phosphor, type PhosphorHandle, Prompt, Ring } from "../components/vfd"

/** The legend of each step. */
const legends: Record<StepID, string> = {
  files: "FILES",
  git: "GIT",
  vite: "VITE",
  install: "INSTALL",
  resolve: "RESOLVE",
  skills: "SKILLS",
  bridge: "SD-CLI",
}

/** What the display says of the creation, in eight characters. */
function headline(creation: Creation | null): string {
  switch (creation?.state) {
    case "running":
      return "BUILDING"
    case "finished":
      return "READY"
    case "failed":
      return "FAILED"
    case "cancelled":
      return "CANCEL"
    default:
      return ""
  }
}

export function Build(props: { creation: Creation | null; output: Output | null; name: string }) {
  const screen = useRef<PhosphorHandle>(null)
  const { creation } = props
  const counted = creation?.steps.filter((step) => step.status !== "skipped") ?? []
  const finished = counted.filter((step) => step.status === "done").length

  // A new creation clears the screen and the clock; each batch of lines is written once.
  const root = creation?.root
  const started = useRef<number | null>(null)
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    screen.current?.clear()
    started.current = null
    setElapsed(0)
  }, [root])

  // The clock runs while the creation does, so that a long step without output still shows that it goes on.
  const running = creation?.state === "running"
  useEffect(() => {
    if (!running) return
    started.current ??= Date.now()
    const tick = () => setElapsed(Math.floor((Date.now() - started.current!) / 1000))
    tick()
    const timer = window.setInterval(tick, 500)
    return () => window.clearInterval(timer)
  }, [running])
  // Hours, minutes and seconds: a creation can take more than ten minutes, the first time, or on a slow network.
  const two = (n: number) => String(n).padStart(2, "0")
  const shown = Math.min(elapsed, 10 * 3600 - 1)
  const clock = `${Math.floor(shown / 3600)}:${two(Math.floor(shown / 60) % 60)}:${two(shown % 60)}`
  const sequence = props.output?.sequence
  useEffect(() => {
    if (props.output) screen.current?.lines(props.output.lines)
    // Only a new batch is written, which its sequence tells.
  }, [sequence])

  const message =
    creation?.state === "finished"
      ? `${props.name} is ready. Run Scripts/Run.py to launch it, or press Reveal to open the folder.`
      : creation?.state === "failed"
        ? "A setup step failed—check the output below. Partial files were left in the folder."
        : creation?.state === "cancelled"
          ? "Creation cancelled. Partial files were left in the folder."
          : "Creating your project—each indicator lights up as its step completes."
  return (
    <section className="panel build-panel">
      <Prompt text={message} message={creation?.state === "failed" ? message : undefined} />
      <div className="build">
        <div className="steps-column">
          <Ring value={counted.length ? finished / counted.length : 0} segments={28} className="progress">
            <vfd-seg7 value={`${finished}`} digits={1} size="md" />
          </Ring>
          <div className="headline">
            <vfd-seg14
              value={headline(creation)}
              digits={8}
              size="sm"
              ink={creation?.state === "failed" ? "red" : undefined}
            />
            <vfd-seg14 digits={1} size="sm" busy={running} />
          </div>
          <div className="clock">
            <span className="vfd-silk">Elapsed</span>
            <vfd-seg7 value={creation ? clock : ""} digits={5} colons="1,3" size="sm" dim={!running} />
          </div>
          <div className="lamps">
            {(creation?.steps ?? []).map((step) => (
              <div key={step.id} className="lamp-row">
                <vfd-lamp
                  size="xs"
                  ink={step.status === "failed" ? "red" : "phosphor"}
                  on={step.status === "done" || step.status === "running" || step.status === "failed"}
                  blink={step.status === "running"}
                />
                <vfd-ann on={step.status !== "skipped" && step.status !== "pending"} dim={step.status === "done"}>
                  {legends[step.id]}
                </vfd-ann>
                <span className="vfd-silk lamp-note">{step.status === "skipped" ? "—" : (step.note ?? "")}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="log">
          <Phosphor ref={screen} fill fontSize={12} className="log-screen" />
          {creation?.problem && <p className="copy warning">{creation.problem}</p>}
        </div>
      </div>
    </section>
  )
}

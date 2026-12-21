// React wrappers of the elements of Fósforo VFD whose state is set by calling them, or whose properties can only be
// read, which JSX would try to set.

import { type ReactNode, type Ref, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react"
import type { Ink } from "../vfd"

/** A deck of panels: `index` slides it to a panel, which no prop of the element can do. */
export function Deck(props: {
  index: number
  axis?: "x" | "y"
  width: number
  height: number
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    ref.current?.setAttribute("index", String(props.index))
  }, [props.index])
  return (
    <vfd-deck ref={ref} axis={props.axis} width={props.width} height={props.height} className={props.className}>
      {props.children}
    </vfd-deck>
  )
}

/** The native field inside a `vfd-field`, which the element keeps. */
type FieldElement = HTMLElement & { value: string; input?: HTMLInputElement }

/** A text field: a CRT window behind the glass, for what the user types. */
export function Field(props: {
  value: string
  onChange: (value: string) => void
  label: string
  placeholder?: string
  width?: number
  ink?: "p1" | "p3"
  disabled?: boolean
  onEnter?: () => void
}) {
  const ref = useRef<FieldElement>(null)
  const handlers = useRef(props)
  handlers.current = props
  // The value is set only when it differs, so that typing never moves the caret.
  useLayoutEffect(() => {
    const field = ref.current
    if (field && field.value !== props.value) field.value = props.value
  }, [props.value])
  useEffect(() => {
    const field = ref.current!
    const input = () => handlers.current.onChange(field.value)
    const key = (event: KeyboardEvent) => {
      if (event.key === "Enter") handlers.current.onEnter?.()
    }
    field.addEventListener("input", input)
    field.addEventListener("keydown", key)
    return () => {
      field.removeEventListener("input", input)
      field.removeEventListener("keydown", key)
    }
  }, [])
  return (
    <vfd-field
      ref={ref}
      label={props.label}
      placeholder={props.placeholder}
      width={props.width}
      ink={props.ink}
      disabled={props.disabled}
      spellcheck="false"
      autocomplete="off"
    />
  )
}

/** What a phosphor screen can be asked to do. */
export interface PhosphorHandle {
  /** Writes text as a terminal does: it wraps, and scrolls up. */
  write(text: string): void
  /** Writes lines, each on a line of its own, wrapped at the screen's width. */
  lines(lines: readonly string[]): void
  /** Empties the screen. */
  clear(): void
}

/** The columns and rows of a phosphor screen whose letters are `fontSize` pixels that fit in a box, measured as the
 * element measures them: the width of an M, lines of 1.3 times the letter and a margin of 0.8 times it all round. */
function fitting(box: HTMLElement, fontSize: number): { cols: number; rows: number } {
  const family = getComputedStyle(box).getPropertyValue("--font-mono").trim() || "monospace"
  const context = document.createElement("canvas").getContext("2d")!
  context.font = `${fontSize}px ${family}`
  const width = context.measureText("M").width || fontSize * 0.6
  const line = Math.round(fontSize * 1.3)
  const margin = Math.round(fontSize * 0.8)
  return {
    cols: Math.max(1, Math.floor((box.clientWidth - margin * 2) / width)),
    rows: Math.max(1, Math.floor((box.clientHeight - margin * 2) / line)),
  }
}

/** A screen of long-persistence phosphor, for logs and service text. With `fill`, it has as many columns and rows as
 * fit in its box, which `className` sizes, and follows it; without, `cols` by `rows`. */
export function Phosphor(props: {
  cols?: number
  rows?: number
  fill?: boolean
  fontSize?: number
  cursor?: boolean
  ink?: Ink
  className?: string
  ref?: Ref<PhosphorHandle>
}) {
  type Screen = HTMLElement & { write(text: string): void; println(text?: string): void; clear(): void }
  const element = useRef<Screen>(null)
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ cols: number; rows: number } | null>(null)
  const fontSize = props.fontSize ?? 15
  useLayoutEffect(() => {
    const target = box.current
    if (!props.fill || !target) return
    const measure = () => {
      const next = fitting(target, fontSize)
      setSize((now) => (now?.cols === next.cols && now?.rows === next.rows ? now : next))
    }
    measure()
    // The typeface may arrive after the first measure, with letters of another width.
    void document.fonts?.ready.then(measure)
    const observer = new ResizeObserver(measure)
    observer.observe(target)
    return () => observer.disconnect()
  }, [props.fill, fontSize])
  // What was written, so that a screen whose size changes shows its last lines again, wrapped at its new width: the
  // element keeps the lines it had and draws them from the top, which would hide the last ones when it has fewer rows.
  const written = useRef("")
  const write = (text: string) => {
    written.current = (written.current + text).slice(-65536)
    element.current?.write(text)
  }
  useLayoutEffect(() => {
    if (!size || !element.current || !written.current) return
    element.current.clear()
    element.current.write(written.current)
  }, [size])
  useImperativeHandle(props.ref, () => ({
    write,
    // A line longer than the screen goes on in the next, as on a terminal.
    lines: (lines) => {
      for (const line of lines) write("\n" + line)
    },
    clear: () => {
      written.current = ""
      element.current?.clear()
    },
  }))
  if (!props.fill)
    return (
      <vfd-phosphor
        ref={element}
        cols={props.cols}
        rows={props.rows}
        font-size={props.fontSize}
        cursor={props.cursor}
        ink={props.ink}
        className={props.className}
      />
    )
  return (
    <div ref={box} className={props.className}>
      {size && (
        <vfd-phosphor
          ref={element}
          cols={size.cols}
          rows={size.rows}
          font-size={props.fontSize}
          cursor={props.cursor}
          ink={props.ink}
        />
      )}
    </div>
  )
}

/** A ring of segments, for progress: its number of segments can only be given as an attribute. Its segments are lit in
    its own ink, unless they pass `hot`, in amber, or `clip`, in red, as fractions of the ring; by default, none does. */
export function Ring(props: {
  value: number
  segments: number
  hot?: number
  clip?: number
  children?: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const ring = ref.current
    if (!ring) return
    ring.setAttribute("segments", String(props.segments))
    ring.setAttribute("value", String(props.value))
    ring.setAttribute("hot", String(props.hot ?? 2))
    ring.setAttribute("clip", String(props.clip ?? 2))
  }, [props.segments, props.value, props.hot, props.clip])
  return (
    <vfd-arc ref={ref} shape="ring" className={props.className}>
      {props.children}
    </vfd-arc>
  )
}

/** The question of a panel, or for a while a message that takes its place, in amber. */
export function Prompt(props: { text: string; message?: string }) {
  return <p className={"prompt" + (props.message ? " warning" : "")}>{props.message ?? props.text}</p>
}

/** A path or a command, on one line, cut at its start when it doesn't fit, so that its end, the part that names it,
    stays. */
export function Path(props: { text: string; className?: string }) {
  return (
    <code className={"path" + (props.className ? " " + props.className : "")} title={props.text}>
      <bdi>{props.text}</bdi>
    </code>
  )
}

/** A dot matrix of free pixels, of width by height dots, whose dots can only be lit by calling it. */
export function Pixels(props: {
  dots: readonly boolean[]
  width: number
  height: number
  pitch?: number
  dot?: "square" | "round"
  ink?: Ink
  className?: string
}) {
  type Matrix = HTMLElement & { clear(): Matrix; set(x: number, y: number, on?: boolean): Matrix; flush(): Matrix }
  const ref = useRef<Matrix>(null)
  useLayoutEffect(() => {
    const matrix = ref.current
    if (!matrix) return
    matrix.clear()
    props.dots.forEach((lit, index) => {
      if (lit) matrix.set(index % props.width, Math.floor(index / props.width))
    })
    matrix.flush()
  }, [props.dots, props.width])
  return (
    <vfd-dots
      ref={ref}
      mode="pixel"
      width={props.width}
      height={props.height}
      pitch={props.pitch}
      dot={props.dot}
      ink={props.ink}
      className={props.className}
    />
  )
}

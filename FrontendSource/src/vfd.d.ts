// The custom elements of Fósforo VFD, for JSX. React 19 sets a property when the element has it, and an attribute
// otherwise; a prop named on<event>, in lower case, listens to that event, such as onpress for a key's press.

import type { DetailedHTMLProps, HTMLAttributes } from "react"

type Element<Props> = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & Props

/** The four colour filters of the display. */
export type Ink = "phosphor" | "amber" | "red" | "blue"

declare global {
  interface Window {
    /** Fósforo VFD's controllers and helpers, which bundle.js defines. */
    VFD: {
      Power: {
        on(panel: HTMLElement): Promise<void>
        off(panel: HTMLElement): Promise<void>
        lampTest(panel: HTMLElement): Promise<void>
      }
      /** The columns of a character of the 5 × 7 dot font, each a byte whose lowest bit is the top row. */
      font5x7(character: string): number[]
    }
  }
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "vfd-panel": Element<{ power?: string; width?: number; dimmer?: string; layout?: string }>
      "vfd-deck": Element<{ axis?: "x" | "y"; width?: number; height?: number }>
      "vfd-key": Element<{
        label?: string
        "label-pos"?: "inside" | "top" | "bottom" | "left" | "right"
        shape?: "round" | "square" | "rect" | "capsule" | "pill" | "glass"
        size?: "sm" | "lg"
        led?: "green" | "amber" | "red" | "off"
        "led-pos"?: "inside" | "top" | "bottom" | "left" | "right"
        "led-blink"?: "slow" | "fast"
        lens?: "green" | "amber" | "red"
        hotkey?: string
        ack?: string
        repeat?: boolean
        disabled?: boolean
        onpress?: (event: Event) => void
      }>
      "vfd-ann": Element<{
        on?: boolean
        boxed?: boolean
        blink?: boolean
        inverse?: boolean
        icon?: string
        ink?: Ink
        dim?: boolean
      }>
      "vfd-seg7": Element<{
        value?: string
        digits?: number
        colons?: string
        align?: "left" | "right"
        size?: "sm" | "md" | "lg" | "xl"
        ink?: Ink
        dim?: boolean
        blink?: boolean
      }>
      "vfd-seg14": Element<{
        value?: string
        digits?: number
        align?: "left" | "right"
        size?: "sm" | "md" | "lg" | "xl"
        ink?: Ink
        dim?: boolean
        blink?: boolean
        busy?: boolean
      }>
      "vfd-dots": Element<{
        mode?: "char" | "pixel"
        cols?: number
        rows?: number
        text?: string
        align?: "left" | "right"
        scroll?: number
        cursor?: string
        width?: number
        height?: number
        pitch?: number
        dot?: "square" | "round"
        ink?: Ink
      }>
      "vfd-phosphor": Element<{
        cols?: number
        rows?: number
        text?: string
        "font-size"?: number
        cursor?: boolean
        ink?: Ink
      }>
      "vfd-field": Element<{
        rows?: number
        scan?: "static" | "interlace"
        ink?: "p1" | "p3"
        width?: number
        label?: string
        caret?: "block" | "bar"
        placeholder?: string
        maxlength?: number
        spellcheck?: string
        autocomplete?: string
        disabled?: boolean
      }>
      "vfd-wedge": Element<{
        dir?: "right" | "left" | "up" | "down"
        on?: boolean
        blink?: boolean
        ink?: Ink
        size?: "sm" | "md" | "lg"
      }>
      "vfd-lamp": Element<{
        on?: boolean
        blink?: boolean
        icon?: string
        ink?: Ink
        size?: "xs" | "md" | "lg"
        label?: string
      }>
      // segments, like a deck's index, is a property that can only be read: the Ring component sets its attribute.
      "vfd-arc": Element<{
        value?: number
        shape?: "semi" | "arc" | "ring" | "ramp"
        taper?: boolean
        scale?: string
      }>
      "vfd-glyph": Element<{
        icon?: string
        lit?: string
        play?: boolean | "once"
        blink?: boolean
        size?: string
        ink?: Ink
        label?: string
      }>
    }
  }
}

// The application's icon: a small vacuum fluorescent display, with the initials of its name lit on a dot matrix, drawn
// on a canvas of 1024 by 1024 pixels, which sd-cli bundle makes every format's icon from.

import type { Ink } from "./vfd"

/** The colours of each ink: lit, ghost and halo, as tokens.css has them. */
const colours: Record<Ink, { lit: string; ghost: string; halo: string }> = {
  phosphor: { lit: "#62f5d9", ghost: "#10302a", halo: "rgba(98, 245, 217, 0.6)" },
  amber: { lit: "#ffb54a", ghost: "#30230e", halo: "rgba(255, 181, 74, 0.6)" },
  red: { lit: "#ff5a6c", ghost: "#35121a", halo: "rgba(255, 90, 108, 0.65)" },
  blue: { lit: "#7ab8ff", ghost: "#12223a", halo: "rgba(122, 184, 255, 0.6)" },
}

/** The letters of the icon: the first two capitals of the name, such as MA for MyApp, or its first letter. */
export function initials(name: string): string {
  const capitals = name.replace(/[^A-Z]/g, "")
  if (capitals.length >= 2) return capitals.slice(0, 2)
  return (name.match(/[A-Za-z]/)?.[0] ?? "A").toUpperCase()
}

/** A rounded rectangle, as a path. */
function rounded(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  context.beginPath()
  context.roundRect(x, y, width, height, radius)
}

/**
 * Draws the icon on a canvas, which it sizes.
 *
 * @param canvas The canvas.
 * @param name The application's name, whose initials it shows.
 * @param ink The filter of the lit dots.
 * @param size The width and height, in pixels.
 */
export function drawIcon(canvas: HTMLCanvasElement, name: string, ink: Ink, size = 1024) {
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext("2d")!
  const scale = size / 1024
  const colour = colours[ink]
  context.save()
  context.scale(scale, scale)
  context.clearRect(0, 0, 1024, 1024)

  // The body, in the colour of the display's frame, inside the margins of a desktop icon.
  rounded(context, 100, 100, 824, 824, 186)
  const body = context.createLinearGradient(0, 100, 0, 924)
  body.addColorStop(0, "#1a2522")
  body.addColorStop(1, "#0b1210")
  context.fillStyle = body
  context.fill()

  // The glass, with its mesh of dots and its two filaments.
  const glass = { x: 164, y: 164, width: 696, height: 696 }
  rounded(context, glass.x, glass.y, glass.width, glass.height, 128)
  context.fillStyle = "#030605"
  context.fill()
  context.save()
  context.clip()
  context.fillStyle = "#14231f"
  for (let y = glass.y + 12; y < glass.y + glass.height; y += 24) {
    for (let x = glass.x + 12; x < glass.x + glass.width; x += 24) {
      context.beginPath()
      context.arc(x, y, 2.2, 0, Math.PI * 2)
      context.fill()
    }
  }
  context.fillRect(glass.x, glass.y + glass.height * 0.3, glass.width, 3)
  context.fillRect(glass.x, glass.y + glass.height * 0.72, glass.width, 3)

  // The letters, on a matrix of 5 by 7 dots each, with a column between them; the unlit dots stay as ghosts.
  const letters = initials(name)
  const columns = letters.length * 6 - 1
  const pitch = Math.min(540 / columns, 430 / 7)
  const radius = pitch * 0.38
  const left = glass.x + (glass.width - (columns - 1) * pitch) / 2
  const top = glass.y + (glass.height - 6 * pitch) / 2
  const dots: { x: number; y: number; lit: boolean }[] = []
  ;[...letters].forEach((letter, index) => {
    const glyph = window.VFD.font5x7(letter)
    for (let column = 0; column < 5; column++) {
      for (let row = 0; row < 7; row++) {
        dots.push({
          x: left + (index * 6 + column) * pitch,
          y: top + row * pitch,
          lit: ((glyph[column] >> row) & 1) === 1,
        })
      }
    }
  })
  context.fillStyle = colour.ghost
  for (const dot of dots.filter((dot) => !dot.lit)) {
    context.beginPath()
    context.arc(dot.x, dot.y, radius, 0, Math.PI * 2)
    context.fill()
  }
  // Lit dots: a wide halo first, then the dot, then its hot centre.
  for (const [blur, fill] of [
    [radius * 2.4, colour.halo],
    [radius * 0.8, colour.lit],
  ] as const) {
    context.shadowColor = colour.halo
    context.shadowBlur = blur
    context.fillStyle = fill
    for (const dot of dots.filter((dot) => dot.lit)) {
      context.beginPath()
      context.arc(dot.x, dot.y, radius, 0, Math.PI * 2)
      context.fill()
    }
  }
  context.shadowBlur = 0
  context.fillStyle = "rgba(255, 255, 255, 0.35)"
  for (const dot of dots.filter((dot) => dot.lit)) {
    context.beginPath()
    context.arc(dot.x - radius * 0.2, dot.y - radius * 0.25, radius * 0.35, 0, Math.PI * 2)
    context.fill()
  }
  context.restore()

  // The light on the glass, from the top left.
  rounded(context, glass.x, glass.y, glass.width, glass.height, 128)
  const light = context.createLinearGradient(glass.x, glass.y, glass.x + glass.width * 0.6, glass.y + glass.height)
  light.addColorStop(0, "rgba(255, 255, 255, 0.07)")
  light.addColorStop(0.38, "rgba(255, 255, 255, 0)")
  context.fillStyle = light
  context.fill()
  context.lineWidth = 4
  context.strokeStyle = "rgba(0, 0, 0, 0.8)"
  context.stroke()
  context.restore()
}

/** The icon as a PNG of 1024 by 1024 pixels, in base64, for the application to write into Artwork/Icon/Icon.png. */
export function iconPNG(name: string, ink: Ink): string {
  const canvas = document.createElement("canvas")
  drawIcon(canvas, name, ink)
  return canvas.toDataURL("image/png").replace(/^data:image\/png;base64,/, "")
}

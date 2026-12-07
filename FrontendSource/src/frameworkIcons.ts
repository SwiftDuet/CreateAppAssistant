// The icon of each framework, for a square dot matrix: simple shapes drawn on a small canvas, whose covered pixels
// become lit dots.

import type { Framework } from "./bridge/AssistantWindow"

/** The width and height of every icon, in dots. */
export const iconSize = 32

/** Draws a framework's icon on a context of iconSize by iconSize pixels, in white. */
const drawings: Record<Framework, (context: CanvasRenderingContext2D) => void> = {
  // A tag, </>, for pages written by hand.
  plain(context) {
    stroke(context, 2.6, "M11.5 9 L4.5 16 L11.5 23", "M19 6.5 L13 25.5", "M20.5 9 L27.5 16 L20.5 23")
  },
  // A bolt, for Vite on its own.
  vanilla(context) {
    fill(context, "M19 2 L7 18 L15 18 L13 30 L25 13 L17 13 Z")
  },
  // An atom: three orbits and the nucleus.
  react(context) {
    for (const angle of [0, 60, 120]) ellipse(context, 16, 16, 14.5, 5.6, angle, 1.7)
    disc(context, 16, 16, 2.8)
  },
  // Two chevrons, one inside the other.
  vue(context) {
    fill(context, "M1 5 L7.5 5 L16 20 L24.5 5 L31 5 L16 30 Z", "M10.5 5 L14 5 L16 8.6 L18 5 L21.5 5 L16 14.6 Z")
  },
  // A slanted band in the shape of an S, drawn as its outline.
  svelte(context) {
    const band = "M22 8 C18 4 10 5.5 10 11 C10 16 22 15.5 22 21 C22 26.5 14 28 10 24"
    context.translate(16, 16)
    context.rotate(-0.3)
    context.translate(-16, -16)
    stroke(context, 8.5, band)
    context.globalCompositeOperation = "destination-out"
    stroke(context, 3, band)
    context.globalCompositeOperation = "source-over"
  },
  // Three slabs, stacked as a ramp.
  solid(context) {
    fill(context, "M8 4 L28 4 L24 10 L4 10 Z", "M8 13 L28 13 L24 19 L4 19 Z", "M8 22 L28 22 L24 28 L4 28 Z")
  },
  // A small atom inside a hexagon.
  preact(context) {
    stroke(context, 2.2, "M16 2.5 L28 9.25 L28 22.75 L16 29.5 L4 22.75 L4 9.25 Z")
    for (const angle of [45, 135]) ellipse(context, 16, 16, 9, 3.6, angle, 1.6)
    disc(context, 16, 16, 2.2)
  },
  // A flame, with its inner tongue dark.
  lit(context) {
    fill(
      context,
      "M16 1.5 C19 8 27 12 26 21 C25.5 27 21 30.5 16 30.5 C11 30.5 6.5 27 6.5 21 C6.5 16 10 13 11.5 8.5 C13.5 12 14 15.5 16 17 C17.5 12 17 6 16 1.5 Z",
    )
    context.globalCompositeOperation = "destination-out"
    fill(
      context,
      "M17.5 15 C19.5 19 22 21 21.5 24.5 C21 27 19 28 16 28 C13 28 11 26.5 11 24 C11 21.5 13 20.5 14 18.5 C15 20.5 16 21 17 21.5 C17.8 19.5 18 17 17.5 15 Z",
    )
    context.globalCompositeOperation = "source-over"
  },
  // A hexagonal Q, whose tail runs out at the bottom right, with a bolt inside.
  qwik(context) {
    const hexagon = (radius: number) => {
      context.beginPath()
      for (let corner = 0; corner < 6; corner++) {
        const angle = Math.PI / 6 + (corner * Math.PI) / 3
        context.lineTo(15 + radius * Math.cos(angle), 15 + radius * Math.sin(angle))
      }
      context.closePath()
    }
    hexagon(13)
    context.fill()
    fill(context, "M19 21 L30 30 L22 30 L14 23 Z")
    context.globalCompositeOperation = "destination-out"
    hexagon(9.5)
    context.fill()
    context.globalCompositeOperation = "source-over"
    fill(context, "M16.5 8.5 L10.5 16.5 L14.5 16.5 L13.5 22 L20 13.8 L16 13.8 Z")
  },
}

function stroke(context: CanvasRenderingContext2D, width: number, ...paths: string[]) {
  context.lineWidth = width
  context.lineCap = "round"
  context.lineJoin = "round"
  for (const path of paths) context.stroke(new Path2D(path))
}

function fill(context: CanvasRenderingContext2D, ...paths: string[]) {
  for (const path of paths) context.fill(new Path2D(path))
}

function ellipse(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
  degrees: number,
  width: number,
) {
  context.lineWidth = width
  context.beginPath()
  context.ellipse(x, y, radiusX, radiusY, (degrees * Math.PI) / 180, 0, Math.PI * 2)
  context.stroke()
}

function disc(context: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  context.beginPath()
  context.arc(x, y, radius, 0, Math.PI * 2)
  context.fill()
}

const cache = new Map<Framework, boolean[]>()

/** The dots of a framework's icon, row by row: true where a dot is lit. */
export function frameworkIcon(framework: Framework): boolean[] {
  let dots = cache.get(framework)
  if (!dots) {
    const canvas = document.createElement("canvas")
    canvas.width = iconSize
    canvas.height = iconSize
    const context = canvas.getContext("2d", { willReadFrequently: true })!
    context.fillStyle = "#fff"
    context.strokeStyle = "#fff"
    drawings[framework](context)
    // A dot is lit when the shape covers most of its pixel.
    const alpha = context.getImageData(0, 0, iconSize, iconSize).data
    dots = Array.from({ length: iconSize * iconSize }, (_, index) => alpha[index * 4 + 3] >= 110)
    cache.set(framework, dots)
  }
  return dots
}

// How the pages travel, drawn on the glass as a fixed circuit: every path is there, as a ghost, and the one that the
// answers choose lights up, from the frontend's project to the bundle or the executable.

import type { Choices } from "../bridge/AssistantWindow"

/** A box of the circuit, with its label. */
function Node(props: { x: number; y: number; width: number; label: string; lit: boolean }) {
  return (
    <g className={props.lit ? "node on" : "node"}>
      <rect x={props.x} y={props.y} width={props.width} height={22} rx={2} />
      <text x={props.x + props.width / 2} y={props.y + 14.5}>
        {props.label}
      </text>
    </g>
  )
}

/** A wire of the circuit, with an arrowhead at its end and its label printed beside it. */
function Wire(props: { points: [number, number][]; lit: boolean; label?: string; labelAt?: [number, number] }) {
  const [x1, y1] = props.points[props.points.length - 2]
  const [x2, y2] = props.points[props.points.length - 1]
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const head = [
    [x2, y2],
    [x2 - 7 * Math.cos(angle) + 4 * Math.sin(angle), y2 - 7 * Math.sin(angle) - 4 * Math.cos(angle)],
    [x2 - 7 * Math.cos(angle) - 4 * Math.sin(angle), y2 - 7 * Math.sin(angle) + 4 * Math.cos(angle)],
  ]
  return (
    <g className={props.lit ? "wire on" : "wire"}>
      <polyline points={props.points.map((point) => point.join(",")).join(" ")} />
      <polygon points={head.map((point) => point.join(",")).join(" ")} />
      {props.label && props.labelAt && (
        <text className="silk" x={props.labelAt[0]} y={props.labelAt[1]}>
          {props.label}
        </text>
      )}
    </g>
  )
}

/** The circuit of the pages: Vite, sd-cli cassette, the bundle and the executable, and the development server below. */
export function Flow(props: { choices: Choices }) {
  const { framework, distribution, hotReload } = props.choices
  const vite = framework !== "plain"
  const cassette = distribution !== "files"
  const hot = vite && hotReload
  const wires: Parameters<typeof Wire>[0][] = [
    {
      points: [
        [118, 55],
        [160, 55],
      ],
      lit: vite,
      label: "VITE",
      labelAt: [125, 47],
    },
    {
      points: [
        [232, 55],
        [284, 55],
      ],
      lit: cassette,
      label: "SDCASSETTE",
      labelAt: [232, 38],
    },
    {
      points: [
        [396, 55],
        [425, 55],
        [425, 19],
        [452, 19],
      ],
      lit: distribution === "cassette",
      label: "COPY",
      labelAt: [390, 35],
    },
    {
      points: [
        [396, 55],
        [425, 55],
        [425, 91],
        [452, 91],
      ],
      lit: distribution === "linked",
      label: "#EMBED",
      labelAt: [375, 80],
    },
    {
      points: [
        [197, 44],
        [197, 19],
        [452, 19],
      ],
      lit: distribution === "files",
      label: "COPY",
      labelAt: [204, 14],
    },
    {
      points: [
        [59, 66],
        [59, 120],
      ],
      lit: hot,
      label: "NPM RUN DEV",
      labelAt: [65, 97],
    },
    {
      points: [
        [118, 133],
        [517, 133],
        [517, 104],
      ],
      lit: hot,
      label: "HOTRELOADABLE · EXTERNALPAGE",
      labelAt: [196, 127],
    },
  ]
  return (
    <svg className="flow" viewBox="0 0 580 150" width={580} height={150} aria-hidden="true">
      {/* The lit wires are drawn last, over the ghosts they share a stretch with. */}
      {[...wires.filter((wire) => !wire.lit), ...wires.filter((wire) => wire.lit)].map((wire) => (
        <Wire key={wire.points.join(" ")} {...wire} />
      ))}
      <Node x={0} y={44} width={118} label="FRONTENDSOURCE" lit={vite} />
      <Node x={162} y={44} width={70} label="PAGES" lit />
      <Node x={286} y={44} width={110} label="MAIN.CASSETTE" lit={cassette} />
      <Node x={454} y={8} width={126} label="RESOURCE BUNDLE" lit={distribution !== "linked"} />
      <Node x={454} y={80} width={126} label="EXECUTABLE" lit />
      <Node x={0} y={122} width={118} label="VITE DEV SERVER" lit={hot} />
    </svg>
  )
}

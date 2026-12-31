// The agent skills: a circuit printed on the glass, from SwiftDuet's skills in the package's checkout to the directories
// that the agents read, whose branches light up for the agents chosen, with chevrons that run along a lit branch as
// the files would; below it, the choice in fourteen segments, and what it copies where.

import type { Choices } from "../bridge/AssistantWindow"
import { Prompt } from "../components/vfd"
import { agentSkillsDetails, questions, skillNames, skillsReach } from "../model"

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

/** A wire of the circuit, with an arrowhead at its end when it goes into a box. */
function Wire(props: { points: [number, number][]; lit: boolean; head?: boolean }) {
  const [x2, y2] = props.points[props.points.length - 1]
  return (
    <g className={props.lit ? "wire on" : "wire"}>
      <polyline points={props.points.map((point) => point.join(",")).join(" ")} />
      {props.head && <polygon points={`${x2},${y2} ${x2 - 7},${y2 - 4} ${x2 - 7},${y2 + 4}`} />}
    </g>
  )
}

/** Three chevrons on a branch, which, while it is lit, light one at a time, in the direction of the copy. */
function Chevrons(props: { x: number; y: number; lit: boolean }) {
  return (
    <g className={props.lit ? "chevrons on" : "chevrons"}>
      {[0, 1, 2].map((index) => {
        const x = props.x + index * 14
        return (
          <polygon
            key={index}
            points={`${x},${props.y - 5} ${x + 6},${props.y} ${x},${props.y + 5} ${x + 2.5},${props.y}`}
          />
        )
      })}
    </g>
  )
}

/** The circuit of the skills: the three skills, the copy, and the two directories, with the agents that read each. */
function Circuit(props: { claude: boolean; others: boolean }) {
  const { claude, others } = props
  const any = claude || others
  const rows = [25, 80, 135]
  const wires: Parameters<typeof Wire>[0][] = [
    {
      points: [
        [124, rows[0]],
        [150, rows[0]],
        [150, rows[1]],
      ],
      lit: any,
    },
    {
      points: [
        [124, rows[2]],
        [150, rows[2]],
        [150, rows[1]],
      ],
      lit: any,
    },
    {
      points: [
        [124, rows[1]],
        [212, rows[1]],
      ],
      lit: any,
      head: true,
    },
    {
      points: [
        [286, rows[1]],
        [310, rows[1]],
        [310, 30],
        [376, 30],
      ],
      lit: claude,
      head: true,
    },
    {
      points: [
        [286, rows[1]],
        [310, rows[1]],
        [310, 130],
        [376, 130],
      ],
      lit: others,
      head: true,
    },
  ]
  return (
    <svg className="flow skills-flow" viewBox="0 0 542 160" width={542} height={160} aria-hidden="true">
      {/* The lit wires are drawn last, over the ghosts they share a stretch with. */}
      {[...wires.filter((wire) => !wire.lit), ...wires.filter((wire) => wire.lit)].map((wire) => (
        <Wire key={wire.points.join(" ")} {...wire} />
      ))}
      {skillNames.map((name, index) => (
        <Node
          key={name}
          x={0}
          y={rows[index] - 11}
          width={124}
          label={name.replace("swiftduet-", "").toUpperCase()}
          lit={any}
        />
      ))}
      <text className="silk" x={0} y={7}>
        SWIFTDUET SKILLS
      </text>
      <Node x={214} y={rows[1] - 11} width={72} label="COPY" lit={any} />
      <text className="silk centered" x={250} y={rows[1] + 24}>
        EDITABLE
      </text>
      <Chevrons x={328} y={30} lit={claude} />
      <Chevrons x={328} y={130} lit={others} />
      <Node x={378} y={19} width={136} label=".CLAUDE/SKILLS" lit={claude} />
      <text className="silk centered" x={446} y={56}>
        CLAUDE CODE
      </text>
      <Node x={378} y={119} width={136} label=".AGENTS/SKILLS" lit={others} />
      <text className="silk centered" x={446} y={156}>
        CODEX · COPILOT · AGY · OPENCODE
      </text>
    </svg>
  )
}

export function Skills(props: { choices: Choices; message?: string }) {
  const option = props.choices.agentSkills
  const { claude, others } = skillsReach(option)
  const details = agentSkillsDetails[option]
  return (
    <section className="panel">
      <Prompt text={questions.skills} message={props.message} />
      <div className="skills">
        <div className="skills-circuit">
          <Circuit claude={claude} others={others} />
        </div>
        <div className="skills-choice">
          <vfd-seg14 value={details.legend} digits={8} size="sm" />
          <div className="skills-copy">
            <p className="copy skills-note">{details.note}</p>
            <p className="copy">
              They teach the agent how to set up, build, and fix SwiftDuet apps. Added copies are editable project
              files, matched to your app's SwiftDuet version and ready to commit.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

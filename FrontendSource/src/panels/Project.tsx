// The project: its name, echoed in fourteen segments, its identifier, its author and its place, with what is there.

import type { Choices, Target } from "../bridge/AssistantWindow"
import { Field, Path, Prompt } from "../components/vfd"
import { isValidAppID, isValidName, questions } from "../model"

export function Project(props: {
  choices: Choices
  target: Target | null
  update: (change: Partial<Choices>, edited?: "appID" | "author" | "location") => void
  next: () => void
  message?: string
}) {
  const { choices, target } = props
  const state = target?.state
  const nameValid = isValidName(choices.name)
  return (
    <section className="panel">
      <Prompt text={questions.project} message={props.message} />
      <div className="project">
        <div className="echo">
          <vfd-seg14 value={choices.name.toUpperCase()} digits={12} size="md" ink={nameValid ? undefined : "amber"} />
        </div>
        <div className="fields">
          <span className="vfd-silk">Name</span>
          <Field
            label="Name"
            value={choices.name}
            placeholder="MyApp"
            onChange={(name) => props.update({ name })}
            onEnter={props.next}
          />
          <span className="vfd-silk">App ID</span>
          <Field
            label="Application identifier"
            value={choices.appID}
            placeholder="com.example.myapp"
            onChange={(appID) => props.update({ appID }, "appID")}
            onEnter={props.next}
          />
          <span className="vfd-silk">Author</span>
          <Field
            label="Author"
            value={choices.author}
            placeholder="Who holds the copyright"
            onChange={(author) => props.update({ author }, "author")}
            onEnter={props.next}
          />
          <span className="vfd-silk">Location</span>
          <Field
            label="Location"
            value={choices.location}
            placeholder="The folder of the project"
            onChange={(location) => props.update({ location }, "location")}
            onEnter={props.next}
          />
        </div>
        <div className="checks-side">
          <vfd-ann on={nameValid} boxed>
            IDENTIFIER
          </vfd-ann>
          <vfd-ann on={isValidAppID(choices.appID)} boxed>
            REVERSE DNS
          </vfd-ann>
          <vfd-ann on={choices.appID.startsWith("com.example.")} ink="amber" boxed>
            EXAMPLE ID
          </vfd-ann>
          <vfd-ann on={!!choices.author.trim()} boxed>
            COPYRIGHT
          </vfd-ann>
        </div>
        <div className="target">
          <span className="vfd-silk">Into</span>
          <Path text={target?.path ?? ""} />
        </div>
        <div className="anns target-state">
          <vfd-ann on={choices.createsFolder}>NEW FOLDER</vfd-ann>
          <vfd-ann on={state === "new" || state === "empty"}>{state === "empty" ? "EMPTY" : "FREE"}</vfd-ann>
          <vfd-ann on={state === "occupied" || state === "file"} ink="red">
            OCCUPIED
          </vfd-ann>
          <vfd-ann on={!!target?.repository} ink="blue">
            IN A REPOSITORY
          </vfd-ann>
          <vfd-ann on={choices.initialisesGit && !target?.repository}>GIT INIT</vfd-ann>
        </div>
      </div>
    </section>
  )
}

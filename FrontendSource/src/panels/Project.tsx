// The project: its name, its identifier, its author and its place, and what is there. A set of lamps in fixed places
// lights up for what is wrong: red for what stops the project from being made, amber for what asks for care. On the
// right, under the fields, a key on the glass turns Swift Argument Parser on and off, and its indicator shows which.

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
  const taken = state === "occupied" || state === "file"
  return (
    <section className="panel">
      <Prompt text={questions.project} message={props.message} />
      <div className="project">
        <div className="fields">
          <label className="field-name">
            <span className="vfd-silk">Name</span>
            <Field
              label="Name"
              value={choices.name}
              placeholder="MyApp"
              onChange={(name) => props.update({ name })}
              onEnter={props.next}
            />
          </label>
          <label className="field-id">
            <span className="vfd-silk">App ID</span>
            <Field
              label="Application identifier"
              value={choices.appID}
              placeholder="com.example.myapp"
              onChange={(appID) => props.update({ appID }, "appID")}
              onEnter={props.next}
            />
          </label>
          <label className="field-author">
            <span className="vfd-silk">Author</span>
            <Field
              label="Author"
              value={choices.author}
              placeholder="Copyright holder name"
              onChange={(author) => props.update({ author }, "author")}
              onEnter={props.next}
            />
          </label>
          <label className="field-location">
            <span className="vfd-silk">Location</span>
            <Field
              label="Location"
              value={choices.location}
              placeholder="Parent directory for the project"
              onChange={(location) => props.update({ location }, "location")}
              onEnter={props.next}
            />
          </label>
        </div>
        <div className="parser">
          <vfd-ann on={choices.argumentParser}>SWIFT ARGUMENT PARSER</vfd-ann>
          <vfd-key
            shape="glass"
            aria-label="Swift Argument Parser"
            onpress={() => props.update({ argumentParser: !choices.argumentParser })}
          />
        </div>
        <div className="below">
          <div className="where">
            <span className="vfd-silk">Into</span>
            <Path text={target?.path ?? ""} />
            <div className="anns">
              <vfd-ann on={choices.createsFolder}>NEW FOLDER</vfd-ann>
              <vfd-ann on={state === "new" || state === "empty"}>{state === "empty" ? "EMPTY" : "FREE"}</vfd-ann>
              <vfd-ann on={!!target?.repository} ink="blue">
                IN A REPOSITORY
              </vfd-ann>
              <vfd-ann on={choices.initialisesGit && !target?.repository}>GIT INIT</vfd-ann>
            </div>
          </div>
          <div className="problems">
            <div className="problem-lamps">
              <vfd-lamp ink="red" on={!nameValid || state === "invalidName"} label="Invalid or reserved app name">
                INVALID NAME
              </vfd-lamp>
              <vfd-lamp ink="red" on={!isValidAppID(choices.appID)} label="App ID must use reverse-DNS format">
                INVALID APP ID
              </vfd-lamp>
              <vfd-lamp ink="red" on={state === "noLocation"} label="Location is not an existing directory">
                NOT A FOLDER
              </vfd-lamp>
              <vfd-lamp ink="red" on={taken} label="Destination folder is not empty">
                FOLDER NOT EMPTY
              </vfd-lamp>
              <vfd-lamp ink="amber" on={choices.appID.startsWith("com.example.")} label="Using placeholder com.example.* app ID">
                EXAMPLE APP ID
              </vfd-lamp>
              <vfd-lamp ink="amber" on={!choices.author.trim()} label="No author specified for copyright notice">
                NO AUTHOR
              </vfd-lamp>
            </div>
            <span className="vfd-silk">Problems</span>
          </div>
        </div>
      </div>
    </section>
  )
}

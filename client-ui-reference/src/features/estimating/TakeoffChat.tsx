import { useState } from "react";
import { ModuleChat } from "../../shared/ModuleChat";

const tasks = {
  Measure: ["Measure a room", "Measure a wall", "Count doors"],
  Find: ["Current drawing", "Which areas are printed?"],
  Export: ["Show saved quantities", "Export to Excel"],
} as const;
type ChatTask = keyof typeof tasks;
export function TakeoffChat({
  context,
  run,
  onOpen,
}: {
  context: string;
  run: (text: string, previous: string) => Promise<string>;
  onOpen: () => void;
}) {
  const [task, setTask] = useState<ChatTask>("Measure");
  return (
    <ModuleChat
      name="Quantity Takeoff"
      subtitle={context || "Drawing workspace"}
      onOpen={onOpen}
      reply={(question, history) =>
        run(
          question,
          history
            .slice(-2)
            .map(
              (turn) =>
                "user: " + turn.question + "\nassistant: " + turn.answer,
            )
            .join("\n"),
        )
      }
      actions={(send, busy) => (
        <>
          <select
            aria-label="Drawing actions"
            value={task}
            onChange={(e) => setTask(e.target.value as ChatTask)}
          >
            {Object.keys(tasks).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          {tasks[task].map((label) => (
            <button
              key={label}
              type="button"
              disabled={busy}
              onClick={() => send(label)}
            >
              {label}
            </button>
          ))}
        </>
      )}
    />
  );
}

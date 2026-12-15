import { useState } from "react";
type Prefs = {
  assignments: boolean;
  deadlines: boolean;
  billingName: string;
  billingEmail: string;
  reference: string;
  securityEmail: string;
  reviewDate: string;
};
const defaults: Prefs = {
  assignments: true,
  deadlines: true,
  billingName: "",
  billingEmail: "",
  reference: "",
  securityEmail: "",
  reviewDate: "",
};
const key = "autotender-workspace-preferences";
export function preferences(): Prefs {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(key) || "{}") };
  } catch {
    return { ...defaults };
  }
}
export function WorkspacePreferences({ section }: { section: string }) {
  const [draft, setDraft] = useState(preferences),
    [message, show] = useState("");
  const fields =
    section === "Billing"
      ? ([
          ["billingName", "Billing contact", "text"],
          ["billingEmail", "Invoice email", "email"],
          ["reference", "Purchase order reference", "text"],
        ] as const)
      : ([
          ["securityEmail", "Workspace security contact", "email"],
          ["reviewDate", "Next access review", "date"],
        ] as const);
  return (
    <form
      className="card space-y-4 p-6"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          localStorage.setItem(key, JSON.stringify(draft));
          show("Saved on this device.");
        } catch {
          show("Could not save preferences.");
        }
      }}
    >
      <h2 className="font-display text-xl">{section}</h2>
      {section === "Notifications" ? (
        <>
          {(["assignments", "deadlines"] as const).map((k) => (
            <label className="work-row" key={k}>
              {k === "assignments"
                ? "Project team assignments"
                : "Upcoming tender deadlines"}
              <input
                type="checkbox"
                checked={draft[k]}
                onChange={(e) => setDraft({ ...draft, [k]: e.target.checked })}
              />
            </label>
          ))}
        </>
      ) : (
        fields.map(([k, label, type]) => (
          <label key={k} className="block text-sm">
            {label}
            <input
              type={type}
              className="field mt-1"
              value={draft[k]}
              onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
            />
          </label>
        ))
      )}
      <button className="action-dark">Save settings</button>
      <span className="ml-3 text-xs" role="status">
        {message}
      </span>
    </form>
  );
}

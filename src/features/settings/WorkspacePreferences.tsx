import { useCallback, useEffect, useState } from "react";
import { getApiErrorDetailMessage } from "@/lib/apiErrorMessage";
import { Switch } from "@/shared/Switch";
import {
  getWorkspacePreferences,
  saveWorkspacePreferences,
  type WorkspacePrefs,
} from "@/services/workspaceService";

const defaults: WorkspacePrefs = {
  assignments: true,
  deadlines: true,
  billingName: "",
  billingEmail: "",
  reference: "",
  securityEmail: "",
  reviewDate: "",
};
// The last settings read from or saved to the server, kept so the
// dashboard can read them without a call of its own.
const key = "autotender-workspace-preferences";
export function preferences(): WorkspacePrefs {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(key) || "{}") };
  } catch {
    return { ...defaults };
  }
}
function remember(value: WorkspacePrefs) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function WorkspacePreferences({ section }: { section: string }) {
  const [saved, setSaved] = useState<WorkspacePrefs | null>(null);
  const [draft, setDraft] = useState<WorkspacePrefs>(defaults);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const load = useCallback(() => {
    setLoadError("");
    getWorkspacePreferences()
      .then((value) => {
        remember(value);
        setSaved(value);
        setDraft(value);
      })
      .catch((err) =>
        setLoadError(
          getApiErrorDetailMessage(err, "Could not load these settings."),
        ),
      );
  }, []);
  useEffect(load, [load]);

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

  if (!saved)
    return (
      <section className="card space-y-4 p-6">
        <h2 className="font-display text-xl">{section}</h2>
        {loadError ? (
          <>
            <p className="m-0 text-xs text-rose-700" role="alert">
              {loadError}
            </p>
            <button
              onClick={load}
              className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-[10px] font-semibold"
            >
              Try again
            </button>
          </>
        ) : (
          <p className="m-0 text-xs text-neutral-500" role="status">
            Loading settings…
          </p>
        )}
      </section>
    );

  const changed = (Object.keys(draft) as (keyof WorkspacePrefs)[]).some(
    (k) => draft[k] !== saved[k],
  );

  async function save() {
    if (!changed || saving) return;
    setSaving(true);
    setStatus(null);
    try {
      // The API wants all seven fields, so the other tabs' values go too.
      const next = await saveWorkspacePreferences(draft);
      remember(next);
      setSaved(next);
      setDraft(next);
      setStatus({ ok: true, text: "✓ Settings saved" });
    } catch (err) {
      setStatus({
        ok: false,
        text: getApiErrorDetailMessage(err, "Could not save these settings."),
      });
    } finally {
      setSaving(false);
    }
  }
  const edit = (patch: Partial<WorkspacePrefs>) => {
    setStatus(null);
    setDraft((d) => ({ ...d, ...patch }));
  };

  return (
    <form
      className="card space-y-4 p-6"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <h2 className="font-display text-xl">{section}</h2>
      {section === "Notifications" ? (
        <>
          {(
            [
              ["assignments", "Project team assignments"],
              ["deadlines", "Upcoming tender deadlines"],
            ] as const
          ).map(([k, title]) => (
            // Clicking the text toggles too: a button is labelled by its <label>.
            <label className="work-row cursor-pointer" key={k}>
              {title}
              <Switch
                checked={draft[k]}
                label={title}
                onChange={(on) => edit({ [k]: on })}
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
              name={k}
              className="field mt-1"
              value={draft[k]}
              onChange={(e) => edit({ [k]: e.target.value })}
            />
          </label>
        ))
      )}
      <button className="action-dark" disabled={!changed || saving}>
        {saving ? "Saving…" : "Save settings"}
      </button>
      {status && (
        <span
          className={`ml-3 text-xs font-semibold ${status.ok ? "text-emerald-700" : "text-rose-700"}`}
          role={status.ok ? "status" : "alert"}
        >
          {status.text}
        </span>
      )}
    </form>
  );
}

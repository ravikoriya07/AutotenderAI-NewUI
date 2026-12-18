import { useCallback, useEffect, useState } from "react";
import { getApiErrorDetailMessage } from "@/lib/apiErrorMessage";
import {
  getCompany,
  saveCompany,
  type CompanyInput,
} from "@/services/workspaceService";

const fields: [keyof CompanyInput, string, string][] = [
  ["name", "Company name", "DCK Construction Ltd"],
  ["companyNumber", "Company number", "08271456"],
  ["industry", "Industry", "Construction"],
  ["companySize", "Company size", "51–200 employees"],
  ["website", "Website", "dckconstruction.co.uk"],
  ["primaryOffice", "Primary office", "London"],
];

const empty: CompanyInput = {
  name: "",
  companyNumber: "",
  industry: "",
  companySize: "",
  website: "",
  primaryOffice: "",
};

/** "DCK Construction Ltd" → "DCK"; "Acme Building" → "AB". */
function logoText(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "–";
  if (/^[A-Z0-9&]{2,4}$/.test(words[0])) return words[0];
  return words
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

export function CompanySettings({
  onSaved,
}: {
  /** Called with the saved company name, for the settings sidebar. */
  onSaved?: (name: string) => void;
}) {
  const [saved, setSaved] = useState<CompanyInput | null>(null);
  const [draft, setDraft] = useState<CompanyInput>(empty);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const load = useCallback(() => {
    setLoadError("");
    getCompany()
      .then(({ id: _id, ...company }) => {
        setSaved(company);
        setDraft(company);
      })
      .catch((err) =>
        setLoadError(
          getApiErrorDetailMessage(err, "Could not load the company profile."),
        ),
      );
  }, []);
  useEffect(load, [load]);

  if (!saved)
    return (
      <section className="card p-6">
        {loadError ? (
          <>
            <p className="m-0 text-[11px] text-rose-700" role="alert">
              {loadError}
            </p>
            <button
              onClick={load}
              className="mt-3 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-[10px] font-semibold"
            >
              Try again
            </button>
          </>
        ) : (
          <p className="m-0 text-[11px] text-neutral-500" role="status">
            Loading the company profile…
          </p>
        )}
      </section>
    );

  const changed = fields.some(([k]) => draft[k] !== saved[k]);
  const nameMissing = !draft.name.trim();

  async function save() {
    if (!changed || nameMissing || saving) return;
    setSaving(true);
    setStatus(null);
    try {
      // The API wants every field on each save.
      const { id: _id, ...company } = await saveCompany(draft);
      setSaved(company);
      setDraft(company);
      onSaved?.(company.name);
      setStatus({ ok: true, text: "✓ Changes saved" });
    } catch (err) {
      setStatus({
        ok: false,
        text: getApiErrorDetailMessage(err, "Could not save the company."),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="card overflow-hidden"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="border-b border-neutral-100 p-6">
        <h2 className="font-display m-0 text-lg">Company profile</h2>
        <p className="mb-0 mt-1 text-[11px] text-neutral-500">
          Information used across bids, documents and presentations.
        </p>
      </div>
      <div className="p-6">
        <div className="mb-6 flex items-center gap-4">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-neutral-950 text-xl font-black text-white">
            {logoText(saved.name)}
          </span>
          <div className="min-w-0">
            <b className="block truncate text-[12px]">{saved.name}</b>
            {(saved.industry || saved.primaryOffice) && (
              <p className="mb-0 mt-1 text-[10px] text-neutral-400">
                {[saved.industry, saved.primaryOffice]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map(([key, label, example]) => (
            <label
              key={key}
              className="text-[10px] font-semibold text-neutral-600"
            >
              {label}
              <input
                name={key}
                value={draft[key]}
                placeholder={example}
                required={key === "name"}
                aria-invalid={key === "name" && nameMissing}
                onChange={(e) => {
                  setStatus(null);
                  setDraft((d) => ({ ...d, [key]: e.target.value }));
                }}
                className="mt-2 block w-full rounded-xl border border-neutral-200 bg-white px-3 py-3 text-[11px] font-normal text-neutral-900 outline-none focus:border-blue-500"
              />
              {key === "name" && nameMissing && (
                <span className="mt-1.5 block text-[9px] font-normal text-rose-700">
                  Enter the company name
                </span>
              )}
            </label>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-neutral-100 bg-neutral-50 p-4">
        {status && (
          <span
            role={status.ok ? "status" : "alert"}
            className={`text-[10px] font-semibold ${status.ok ? "text-emerald-700" : "text-rose-700"}`}
          >
            {status.text}
          </span>
        )}
        <button
          type="submit"
          disabled={!changed || nameMissing || saving}
          className="rounded-xl bg-neutral-900 px-4 py-2.5 text-[10px] font-semibold text-white disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save company"}
        </button>
      </div>
    </form>
  );
}

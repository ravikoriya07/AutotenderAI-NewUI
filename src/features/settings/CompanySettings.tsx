import { useState, type FormEvent } from "react";

const storageKey = "autotender-account-Company";

export function CompanySettings() {
  const [feedback, setFeedback] = useState<"saved" | "error" | null>(null);
  const [values] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? "{}") ?? {};
    } catch {
      return {};
    }
  });
  const readField = (label: string, fallback: string) =>
    values[label] ?? fallback;
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))),
      );
      setFeedback("saved");
    } catch {
      setFeedback("error");
    }
  }
  return (
    <form className="card overflow-hidden" onSubmit={save}>
      <div className="border-b border-neutral-100 p-6">
        <h2 className="font-display m-0 text-lg">Company profile</h2>
        <p className="mb-0 mt-1 text-[11px] text-neutral-500">
          Information used across bids, documents and presentations.
        </p>
      </div>
      <div className="p-6">
        <div className="mb-6 flex items-center gap-4">
          <span className="grid size-16 place-items-center rounded-2xl bg-neutral-950 text-xl font-black text-white">
            DCK
          </span>
          <div>
            <b className="text-[12px]">DCK Construction Ltd</b>
            <p className="mb-0 mt-1 text-[10px] text-neutral-400">
              Verified organisation
            </p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            ["Company name", "DCK Construction Ltd"],
            ["Company number", "08271456"],
            ["Industry", "Construction"],
            ["Company size", "51–200 employees"],
            ["Website", "dckconstruction.co.uk"],
            ["Primary office", "London"],
          ].map(([label, value]) => (
            <label
              key={label}
              className="text-[10px] font-semibold text-neutral-600"
            >
              {label}
              <input
                name={label}
                defaultValue={readField(label, value)}
                className="mt-2 block w-full rounded-xl border border-neutral-200 bg-white px-3 py-3 text-[11px] font-normal text-neutral-900 outline-none focus:border-blue-500"
              />
            </label>
          ))}
        </div>
      </div>
      {feedback && (
        <p
          className="px-6 text-xs"
          role={feedback === "error" ? "alert" : "status"}
        >
          {feedback === "saved"
            ? "Changes saved."
            : "Could not save company details in this browser."}
        </p>
      )}
      <div className="flex justify-end border-t border-neutral-100 bg-neutral-50 p-4">
        <button
          type="submit"
          className="rounded-xl bg-neutral-900 px-4 py-2.5 text-[10px] font-semibold text-white"
        >
          Save company
        </button>
      </div>
    </form>
  );
}

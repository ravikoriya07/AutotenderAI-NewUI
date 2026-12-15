import { tenderSummary } from "./reports";
import { lossReasons } from "./TenderLessons";
import { useRoleAccess } from "../settings/roleAccess";
import { CompanyMemberPicker } from "../settings/CompanyMemberPicker";
import { SectionHeader, SummaryFields } from "./ProjectSections";
import { TenderRegisters } from "./TenderRegisters";
import {
  assignedMembers,
  projectTeamSelection,
} from "../settings/companyMembers";
import { useState } from "react";
import { projectStatuses, type Tender } from "./TenderIntake";

const input =
  "mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm";
const primary =
  "rounded-xl bg-neutral-900 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800";

export function TenderWorkspacePanel({
  tab,
  tender,
  onSave,
  fullFacts,
}: {
  fullFacts?: Tender["facts"];
  tab: string;
  tender: Tender;
  onSave: (value: Tender) => boolean;
}) {
  const { can } = useRoleAccess();
  const editable =
    tab === "Team"
      ? can("manageTeams")
      : tab === "Contract Review"
        ? can("reviewContracts")
        : tab === "Missing Documents"
          ? can("manageDocuments")
          : tab === "Named Suppliers"
            ? can("manageSuppliers")
            : tab === "Updates"
              ? can("postUpdates")
              : can("editProjects");
  const [draft, setDraft] = useState(tender);
  const [editingSummary, setEditingSummary] = useState(false);
  const assigned = assignedMembers(tender);
  const [editingTeam, setEditingTeam] = useState(false);
  const [team, setTeam] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState("");
  const [failed, setFailed] = useState(false);
  function save(value: Tender) {
    if (!editable) return false;
    const success = onSave(value);
    setFailed(!success);
    setFeedback(
      success
        ? "Saved on this device."
        : "Could not save in this browser. Try again.",
    );
    return success;
  }

  return (
    <section className="card p-5 sm:p-6">
      {!editable && (
        <p role="status" className="mb-3 rounded-xl bg-neutral-100 p-3 text-sm">
          Read-only for this role.
        </p>
      )}
      <fieldset disabled={!editable} className="min-w-0">
        <TenderRegisters tab={tab} tender={tender} onSave={save} />
        {tab === "Tender Summary" && (
          <>
            <SectionHeader
              title="Tender Summary"
              subtitle="Key project information, dates, scope and commercial requirements."
              action={
                editable &&
                !editingSummary && (
                  <button
                    type="button"
                    className={primary}
                    onClick={() => {
                      setDraft(tender);
                      setEditingSummary(true);
                    }}
                  >
                    Edit project details
                  </button>
                )
              }
            />
            {editingSummary && editable ? (
              <form
                className="grid gap-4 rounded-2xl border border-neutral-200 p-4 sm:grid-cols-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!draft.title.trim()) {
                    setFailed(true);
                    setFeedback("Enter a project name.");
                    return;
                  }
                  if (draft.status === "Completed" && !draft.outcome) {
                    setFailed(true);
                    setFeedback(
                      "Choose Won or Lost before completing this project.",
                    );
                    return;
                  }
                  const saved = save({
                    ...tender,
                    title: draft.title.trim(),
                    client: draft.client.trim(),
                    value: draft.value.trim(),
                    deadline: draft.deadline.trim(),
                    scope: draft.scope.trim(),
                    priceQuality: draft.priceQuality?.trim() || undefined,
                    socialValue: draft.socialValue?.trim() || undefined,
                    status: draft.status ?? "New",
                    outcome:
                      draft.status === "Completed" ? draft.outcome : undefined,
                    lossFeedback:
                      draft.status === "Completed" &&
                      draft.outcome === "Lost" &&
                      draft.lossFeedback
                        ? {
                            ...draft.lossFeedback,
                            notes: draft.lossFeedback.notes.trim(),
                          }
                        : undefined,
                    estimating:
                      draft.status === "Completed"
                        ? undefined
                        : draft.estimating || undefined,
                  });
                  if (saved) setEditingSummary(false);
                }}
              >
                {(
                  [
                    ["title", "Project name"],
                    ["client", "Client"],
                    ["value", "Estimated value"],
                    ["deadline", "Submission deadline"],
                    ["priceQuality", "Price / Quality"],
                    ["socialValue", "Social value"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="text-sm font-semibold">
                    {label}
                    <input
                      className={input}
                      required={key === "title"}
                      value={draft[key] ?? ""}
                      onChange={(event) =>
                        setDraft({ ...draft, [key]: event.target.value })
                      }
                    />
                  </label>
                ))}
                <label className="text-sm font-semibold">
                  Project status
                  <select
                    className={input}
                    value={draft.status ?? "New"}
                    onChange={(event) => {
                      const status = projectStatuses.find(
                        (item) => item === event.target.value,
                      );
                      if (status) setDraft({ ...draft, status });
                    }}
                  >
                    {projectStatuses.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </label>
                {draft.status === "Completed" ? (
                  <label className="text-sm font-semibold">
                    Tender outcome
                    <select
                      className={input}
                      required
                      value={draft.outcome ?? ""}
                      onChange={(event) => {
                        const value = event.currentTarget.value;
                        setDraft({
                          ...draft,
                          outcome:
                            value === "Won" || value === "Lost"
                              ? value
                              : undefined,
                        });
                      }}
                    >
                      <option value="" disabled>
                        Select Won or Lost
                      </option>
                      <option>Won</option>
                      <option>Lost</option>
                    </select>
                  </label>
                ) : (
                  <label className="flex items-center gap-2 text-sm font-semibold">
                    <input
                      type="checkbox"
                      checked={draft.estimating ?? false}
                      className="size-4 accent-accent"
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          estimating: event.currentTarget.checked,
                        })
                      }
                    />
                    Currently estimating
                  </label>
                )}
                {draft.status === "Completed" && draft.outcome === "Lost" && (
                  <fieldset className="space-y-3 rounded-2xl border border-neutral-200 p-4 sm:col-span-2">
                    <legend className="px-1 text-sm font-bold">
                      Loss feedback
                    </legend>
                    <p className="text-xs text-neutral-500">
                      Record what the client said and what the team should check
                      next time.
                    </p>
                    <label className="block text-sm font-semibold">
                      Main reason
                      <select
                        className={input}
                        value={draft.lossFeedback?.reason ?? ""}
                        onChange={(event) => {
                          const reason = lossReasons.find(
                            (item) => item === event.currentTarget.value,
                          );
                          setDraft({
                            ...draft,
                            lossFeedback: reason
                              ? {
                                  reason,
                                  notes: draft.lossFeedback?.notes ?? "",
                                }
                              : undefined,
                          });
                        }}
                      >
                        <option value="">Select a reason</option>
                        {lossReasons.map((reason) => (
                          <option key={reason}>{reason}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm font-semibold">
                      Client feedback or lessons learned
                      <textarea
                        className={input}
                        rows={4}
                        maxLength={3000}
                        value={draft.lossFeedback?.notes ?? ""}
                        onChange={(event) =>
                          setDraft({
                            ...draft,
                            lossFeedback: {
                              reason: draft.lossFeedback?.reason ?? "Other",
                              notes: event.currentTarget.value,
                            },
                          })
                        }
                      />
                    </label>
                  </fieldset>
                )}
                <label className="text-sm font-semibold sm:col-span-2">
                  Scope
                  <textarea
                    rows={4}
                    className={input}
                    value={draft.scope}
                    onChange={(event) =>
                      setDraft({ ...draft, scope: event.target.value })
                    }
                  />
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    className="px-3 py-2 text-sm"
                    onClick={() => setEditingSummary(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className={primary}>
                    Save project details
                  </button>
                </div>
              </form>
            ) : (
              <SummaryFields rows={tenderSummary(tender, fullFacts)} />
            )}
          </>
        )}
        {tab === "Team" && (
          <>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="font-display font-bold">Project team</h3>
              {editable && !editingTeam && (
                <button
                  type="button"
                  className="action-secondary"
                  onClick={() => {
                    setTeam(assigned.map(([, email]) => email));
                    setFeedback("");
                    setEditingTeam(true);
                  }}
                >
                  Edit team
                </button>
              )}
            </div>
            {!editingTeam ? (
              assigned.length ? (
                <ul
                  aria-label="Assigned project members"
                  className="divide-y divide-neutral-100"
                >
                  {assigned.map(([name, email, role]) => (
                    <li key={email} className="flex items-center gap-3 py-3">
                      <span
                        aria-hidden="true"
                        className="grid size-9 shrink-0 place-items-center rounded-full bg-neutral-100 text-xs font-semibold"
                      >
                        {name
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((word) => word[0])
                          .join("")
                          .toUpperCase()}
                      </span>
                      <div>
                        <strong className="block text-sm">{name}</strong>
                        {role && (
                          <span className="text-xs text-neutral-500">
                            {role}
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-neutral-500">
                  No one is assigned to this project yet.
                </p>
              )
            ) : (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (save({ ...tender, ...projectTeamSelection(team) }))
                    setEditingTeam(false);
                }}
              >
                <CompanyMemberPicker
                  selectedEmails={team}
                  onToggle={([, email]) =>
                    setTeam((current) =>
                      current.includes(email)
                        ? current.filter((value) => value !== email)
                        : [...current, email],
                    )
                  }
                />
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="submit" className={primary}>
                    Save team
                  </button>
                  <button
                    type="button"
                    className="action-secondary"
                    onClick={() => {
                      setEditingTeam(false);
                      setFeedback("");
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </>
        )}
        {tab === "Updates" && (
          <>
            <h3 className="font-display mb-3 font-bold">Project updates</h3>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const text = note.trim();
                if (!text) return;
                if (
                  save({
                    ...tender,
                    updates: [
                      {
                        id: crypto.randomUUID(),
                        text,
                        createdAt: new Date().toISOString(),
                      },
                      ...(tender.updates ?? []),
                    ],
                  })
                )
                  setNote("");
              }}
            >
              <label className="text-sm font-semibold">
                New update
                <textarea
                  className={input}
                  rows={3}
                  required
                  maxLength={2000}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </label>
              <button type="submit" disabled={!note.trim()} className={primary}>
                Post update
              </button>
            </form>
            <ul className="mt-4 space-y-2">
              {(tender.updates ?? []).map((update) => (
                <li
                  key={update.id}
                  className="rounded-xl border border-neutral-200 p-3"
                >
                  <time
                    className="text-xs text-neutral-500"
                    dateTime={update.createdAt}
                  >
                    {new Date(update.createdAt).toLocaleString("en-GB")}
                  </time>
                  <p className="whitespace-pre-wrap break-words text-sm">
                    {update.text}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </fieldset>
      {feedback && (
        <p
          role={failed ? "alert" : "status"}
          className={`mt-4 text-sm ${failed ? "text-rose-700" : "text-emerald-700"}`}
        >
          {feedback}
        </p>
      )}
    </section>
  );
}

import { useState } from "react";
import { Check, Search, Users } from "lucide-react";
import { readCompanyMembers, type CompanyMember } from "./companyMembers";

const memberKey = (name: string) => name.trim().toLowerCase();

export function CompanyMemberPicker({
  selectedEmails,
  onToggle,
}: {
  selectedEmails: string[];
  onToggle: (member: CompanyMember) => void;
}) {
  const [query, setQuery] = useState("");
  const selected = new Set(selectedEmails.map(memberKey));
  const members = readCompanyMembers();
  const search = query.trim().toLowerCase();
  const visible = members.filter(([name, , role]) =>
    `${name} ${role}`.toLowerCase().includes(search),
  );
  const count = members.filter(([, email]) =>
    selected.has(memberKey(email)),
  ).length;
  return (
    <fieldset
      aria-label="Company team"
      className="min-w-0 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"
        >
          <Users size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display m-0 text-sm font-bold">Company team</p>
          <p className="m-0 text-xs text-neutral-500">
            Select everyone working on this tender.
          </p>
        </div>
        <span
          aria-live="polite"
          className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-xs font-semibold"
        >
          {count} selected
        </span>
      </div>
      {members.length > 6 && (
        <label className="relative mb-3 block">
          <span className="sr-only">Search company members</span>
          <Search
            aria-hidden="true"
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            placeholder="Search by name or role"
            className="w-full rounded-xl border border-neutral-200 bg-white py-2 pl-9 pr-3 text-sm"
          />
        </label>
      )}
      {visible.length ? (
        <div className="max-h-72 overflow-y-auto p-1">
          <div className="grid gap-2 sm:grid-cols-2">
            {visible.map((member) => {
              const [name, email, role, initials] = member;
              const active = selected.has(memberKey(email));
              return (
                <label
                  key={email}
                  className={`relative flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors focus-within:ring-2 focus-within:ring-accent/60 ${active ? "border-accent bg-blue-50" : "border-neutral-200 bg-white hover:border-accent/60"}`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={active}
                    onChange={() => onToggle(member)}
                  />
                  <span
                    aria-hidden="true"
                    className={`grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold ${active ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-700"}`}
                  >
                    {initials}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-semibold">
                      {name}
                    </span>
                    <span className="block break-words text-xs text-neutral-500">
                      {role}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`grid size-5 shrink-0 place-items-center rounded-md border ${active ? "border-accent bg-accent text-neutral-950" : "border-neutral-300 bg-white"}`}
                  >
                    {active && <Check size={14} strokeWidth={3} />}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      ) : (
        <p className="m-0 text-sm text-neutral-500">
          {members.length
            ? "No members match your search."
            : "No company members available."}
        </p>
      )}
    </fieldset>
  );
}

import { WorkspacePreferences } from "./WorkspacePreferences";
import { CompanySettings } from "./CompanySettings";
import { defaults, readPermissions, useRoleAccess } from "./roleAccess";
import { RolePermissions } from "./RolePermissions";
import {
  readCompanyMembers,
  saveCompanyMembers,
  type CompanyMember,
} from "./companyMembers";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ChevronRight,
  Users,
  Bell,
  Building2,
  ShieldCheck,
  CreditCard,
  UserPlus,
  Trash2,
} from "lucide-react";
import type { SettingsTab } from "@/lib/appRoutes";
import { getMe } from "@/services/accountService";

const demoMembers: CompanyMember[] = [
  ["Amelia Foster", "amelia.foster@example.test", "Bid manager", "AF"],
  ["Noah Patel", "noah.patel@example.test", "Estimator", "NP"],
  ["Isla Bennett", "isla.bennett@example.test", "Contributor", "IB"],
  ["Oliver Walsh", "oliver.walsh@example.test", "Viewer", "OW"],
  ["Freya Collins", "freya.collins@example.test", "Estimator", "FC"],
  ["Leo Hughes", "leo.hughes@example.test", "Contributor", "LH"],
  ["Sienna Brooks", "sienna.brooks@example.test", "Bid manager", "SB"],
  ["Ethan Clarke", "ethan.clarke@example.test", "Contributor", "EC"],
  ["Grace Ahmed", "grace.ahmed@example.test", "Estimator", "GA"],
  ["Henry Evans", "henry.evans@example.test", "Viewer", "HE"],
];

export function SettingsPage({
  tab: urlTab,
  onTab,
}: {
  /** The open tab; it comes from the URL (/settings[/{tab}]). */
  tab: SettingsTab;
  onTab: (tab: SettingsTab) => void;
}) {
  const { can } = useRoleAccess();
  const [, refreshRoles] = useState(0);
  // Company and Billing are only for people who can manage members.
  const tab =
    (urlTab === "Company" || urlTab === "Billing") && !can("manageMembers")
      ? "Members & roles"
      : urlTab;
  const [inviteOpen, setInviteOpen] = useState(false);
  // The workspace name. Every member can read /me; /company needs a permission.
  const [companyName, setCompanyName] = useState("");
  useEffect(() => {
    let live = true;
    getMe()
      .then((me) => live && setCompanyName(me.company?.name ?? ""))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const [members, setMembers] = useState(readCompanyMembers);
  useEffect(() => {
    saveCompanyMembers(members);
  }, [members]);
  const roles: [string, string, string][] = [
    ["Workspace owner", "Full access, billing and workspace security", "4"],
    ["Bid manager", "Create projects, manage bids and approve content", "7"],
    ["Estimator", "Quantity take-off, pricing and commercial documents", "5"],
    ["Contributor", "Edit assigned responses and project files", "3"],
    ["Viewer", "Read-only access to assigned projects", "1"],
  ];
  for (const name of Object.keys(readPermissions()))
    if (!Object.hasOwn(defaults, name)) roles.push([name, "Custom role", ""]);
  const updateRole = (index: number, role: string) =>
    can("manageMembers") &&
    setMembers((list) =>
      list.map((member, i) =>
        i === index ? [member[0], member[1], role, member[3]] : member,
      ),
    );
  return (
    <div className="settings-page grid gap-4 lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="card h-fit p-3">
        <div className="p-3">
          <b className="font-display text-sm">Workspace settings</b>
          <p className="mb-0 mt-1 min-h-[15px] truncate text-[10px] text-neutral-400">
            {companyName}
          </p>
        </div>
        <nav className="mt-2 space-y-1">
          {[
            ["Members & roles", Users],
            ...(can("manageMembers") ? [["Company", Building2] as const] : []),
            ["Security", ShieldCheck],
            ["Notifications", Bell],
            ...(can("manageMembers") ? [["Billing", CreditCard] as const] : []),
          ].map(([name, Icon]) => (
            <button
              key={name as string}
              onClick={() => onTab(name as SettingsTab)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[11px] font-semibold transition-colors ${tab === name ? "bg-neutral-950 text-white" : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"}`}
            >
              <Icon className="size-4" />
              {name as string}
              <ChevronRight className="ml-auto size-3.5 opacity-50" />
            </button>
          ))}
        </nav>
      </aside>
      <main className="space-y-4">
        {tab === "Members & roles" ? (
          <>
            {can("manageMembers") && (
              <section className="card overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-neutral-100 p-6 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-display m-0 text-lg">
                      Members & roles
                    </h2>
                    <p className="mb-0 mt-1 text-[11px] text-neutral-500">
                      Control access and responsibilities across your tender
                      workspace.
                    </p>
                  </div>
                  {process.env.NODE_ENV !== "production" && (
                    <button
                      type="button"
                      className="ml-auto mr-2 rounded-xl border border-neutral-200 px-3 py-2 text-xs font-semibold"
                      onClick={() =>
                        setMembers((current) => [
                          ...current,
                          ...demoMembers.filter(
                            (demo) =>
                              !current.some((member) => member[1] === demo[1]),
                          ),
                        ])
                      }
                    >
                      Add 10 demo members
                    </button>
                  )}
                  <button
                    onClick={() => setInviteOpen((v) => !v)}
                    className="flex items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 py-2.5 text-[10px] font-semibold text-white"
                  >
                    <UserPlus className="size-4" />
                    Invite member
                  </button>
                </div>
                {inviteOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    className="border-b border-neutral-100 bg-neutral-50 p-5"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        placeholder="name@company.co.uk"
                        className="min-w-0 flex-1 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-[11px] outline-none focus:border-blue-400"
                      />
                      <select className="rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-[10px]">
                        <option>Contributor</option>
                        <option>Bid manager</option>
                        <option>Estimator</option>
                        <option>Viewer</option>
                      </select>
                      <button
                        disabled
                        title="Unavailable in this demo"
                        className="rounded-xl bg-[#2563eb] px-4 py-2.5 text-[10px] font-semibold text-white"
                      >
                        Send invitation
                      </button>
                    </div>
                  </motion.div>
                )}
                <div className="divide-y divide-neutral-100">
                  {members.map((member, index) => (
                    <div
                      key={member[1]}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-neutral-900 text-[10px] font-bold text-white">
                        {member[3]}
                      </span>
                      <div className="min-w-0 flex-1">
                        <b className="block truncate text-[12px]">
                          {member[0]}
                          {index === 0 && (
                            <span className="ml-2 rounded-full bg-blue-50 px-2 py-1 text-[8px] text-blue-700">
                              You
                            </span>
                          )}
                        </b>
                        <span className="text-[10px] text-neutral-400">
                          {member[1]}
                        </span>
                      </div>
                      <select
                        value={member[2]}
                        onChange={(e) => updateRole(index, e.target.value)}
                        disabled={index === 0}
                        className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-[10px] font-semibold disabled:opacity-60"
                      >
                        {roles.map((role) => (
                          <option key={role[0]}>{role[0]}</option>
                        ))}
                      </select>
                      {index > 0 && (
                        <button
                          onClick={() =>
                            setMembers((list) =>
                              list.filter((_, i) => i !== index),
                            )
                          }
                          aria-label={`Remove ${member[0]}`}
                          className="grid size-9 place-items-center rounded-xl text-neutral-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
            {can("manageRoles") && (
              <RolePermissions
                roles={roles.filter(([name]) => Object.hasOwn(defaults, name))}
                assignedRoles={members.map((member) => member[2])}
                onSaved={() => refreshRoles((value) => value + 1)}
              />
            )}
          </>
        ) : tab === "Company" && can("manageMembers") ? (
          <CompanySettings onSaved={setCompanyName} />
        ) : (
          <WorkspacePreferences key={tab} section={tab} />
        )}
      </main>
    </div>
  );
}

import { WorkspacePreferences } from "./WorkspacePreferences";
import { CompanySettings } from "./CompanySettings";
import { defaults, readPermissions, useRoleAccess } from "./roleAccess";
import { RolePermissions } from "./RolePermissions";
import { readCompanyMembers } from "./companyMembers";
import { MembersSection } from "./MembersSection";
import { useCallback, useEffect, useState } from "react";
import {
  ChevronRight,
  Users,
  Bell,
  Building2,
  ShieldCheck,
  CreditCard,
} from "lucide-react";
import type { SettingsTab } from "@/lib/appRoutes";
import { getMe } from "@/services/accountService";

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
  // Each member's role, so the role editor knows which roles are in use.
  const [memberRoles, setMemberRoles] = useState(() =>
    readCompanyMembers().map((member) => member[2]),
  );
  const onMembers = useCallback(
    (list: { role: string }[]) => setMemberRoles(list.map((m) => m.role)),
    [],
  );
  const roles: [string, string, string][] = [
    ["Workspace owner", "Full access, billing and workspace security", "4"],
    ["Bid manager", "Create projects, manage bids and approve content", "7"],
    ["Estimator", "Quantity take-off, pricing and commercial documents", "5"],
    ["Contributor", "Edit assigned responses and project files", "3"],
    ["Viewer", "Read-only access to assigned projects", "1"],
  ];
  for (const name of Object.keys(readPermissions()))
    if (!Object.hasOwn(defaults, name)) roles.push([name, "Custom role", ""]);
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
            {can("manageMembers") && <MembersSection onMembers={onMembers} />}
            {can("manageRoles") && (
              <RolePermissions
                roles={roles.filter(([name]) => Object.hasOwn(defaults, name))}
                assignedRoles={memberRoles}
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

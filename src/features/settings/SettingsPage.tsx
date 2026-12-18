import { WorkspacePreferences } from "./WorkspacePreferences";
import { CompanySettings } from "./CompanySettings";
import { useRoleAccess } from "./roleAccess";
import { RolePermissions } from "./RolePermissions";
import { MembersSection } from "./MembersSection";
import { useEffect, useState } from "react";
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
  // Members and roles reload each other's lists after a change.
  const [rolesVersion, setRolesVersion] = useState(0);
  const [membersVersion, setMembersVersion] = useState(0);
  // Company and workspace settings need manageMembers on the server.
  const tab =
    urlTab !== "Members & roles" && !can("manageMembers")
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
            ...(can("manageMembers")
              ? ([
                  ["Company", Building2],
                  ["Security", ShieldCheck],
                  ["Notifications", Bell],
                  ["Billing", CreditCard],
                ] as const)
              : []),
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
              <MembersSection
                rolesVersion={rolesVersion}
                onChanged={() => setMembersVersion((v) => v + 1)}
              />
            )}
            {can("manageRoles") && (
              <RolePermissions
                version={membersVersion}
                onChanged={() => setRolesVersion((v) => v + 1)}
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

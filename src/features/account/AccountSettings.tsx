import { useRoleAccess } from "../settings/roleAccess";
import type React from "react";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  UserRound,
  ChevronRight,
  Upload,
  Bell,
  ShieldCheck,
  Plug,
} from "lucide-react";
import { AccountIntegrations } from "./AccountIntegrations";
import type { AccountTab } from "@/lib/appRoutes";

export function AccountSettings({
  tab: urlTab,
  onTab,
}: {
  /** The open tab; it comes from the URL (/account[/{tab}]). */
  tab: AccountTab;
  onTab: (tab: AccountTab) => void;
}) {
  const { can } = useRoleAccess();
  // Integrations is only for people who can manage integrations.
  const tab =
    urlTab === "Integrations" && !can("manageIntegrations")
      ? "Profile"
      : urlTab;
  const [saved, setSaved] = useState(false);
  const [notifications, setNotifications] = useState({
    deadlines: true,
    mentions: true,
    digests: false,
    product: false,
  });
  const save = (event: React.MouseEvent<HTMLButtonElement>) => {
    const fields = event.currentTarget
      .closest("section")
      ?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        "input, textarea",
      );
    if (!fields?.length) return;
    const values = Object.fromEntries(
      Array.from(fields).map((field) => [field.name, field.value]),
    );
    try {
      localStorage.setItem("autotender-account-" + tab, JSON.stringify(values));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  };
  const readField = (name: string, fallback: string): string => {
    try {
      return (
        JSON.parse(localStorage.getItem("autotender-account-" + tab) ?? "{}")[
          name
        ] ?? fallback
      );
    } catch {
      return fallback;
    }
  };
  return (
    <div className="account-page grid gap-4 lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="card h-fit p-3">
        <div className="flex items-center gap-3 p-3">
          <span className="grid size-11 place-items-center rounded-full bg-blue-600 text-[12px] font-bold text-white">
            RV
          </span>
          <div className="min-w-0">
            <b className="block truncate text-[12px]">Ramil Veliiev</b>
            <span className="text-[9px] text-neutral-400">Workspace owner</span>
          </div>
        </div>
        <nav className="mt-3 space-y-1">
          {[
            ["Profile", UserRound],
            ["Security", ShieldCheck],
            ["Notifications", Bell],
            ...(can("manageIntegrations")
              ? [["Integrations", Plug] as const]
              : []),
          ].map(([name, Icon]) => (
            <button
              key={name as string}
              onClick={() => onTab(name as AccountTab)}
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
        {tab === "Integrations" && can("manageIntegrations") ? (
          <AccountIntegrations />
        ) : tab === "Profile" ? (
          <>
            <section className="card overflow-hidden">
              <div className="border-b border-neutral-100 p-6">
                <h2 className="font-display m-0 text-lg">
                  Personal information
                </h2>
                <p className="mb-0 mt-1 text-[11px] text-neutral-500">
                  Update your photo and personal details.
                </p>
              </div>
              <div className="p-6">
                <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
                  <span className="grid size-20 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-blue-700 text-xl font-bold text-white shadow-lg">
                    RV
                  </span>
                  <div>
                    <button
                      disabled
                      title="Unavailable in this demo"
                      className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-[10px] font-semibold"
                    >
                      <Upload className="mr-1.5 inline size-3.5" />
                      Upload photo
                    </button>
                    <button
                      disabled
                      title="Unavailable in this demo"
                      className="ml-2 px-3 py-2 text-[10px] font-semibold text-neutral-400"
                    >
                      Remove
                    </button>
                    <p className="mb-0 mt-2 text-[9px] text-neutral-400">
                      JPG or PNG. Maximum size 2 MB.
                    </p>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {[
                    ["First name", "Ramil"],
                    ["Last name", "Veliiev"],
                    ["Email address", "ramil@dckconstruction.co.uk"],
                    ["Phone number", "+44 7700 900 128"],
                    ["Job title", "Preconstruction Manager"],
                    ["Location", "London, United Kingdom"],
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
                <label className="mt-4 block text-[10px] font-semibold text-neutral-600">
                  Bio
                  <textarea
                    name="Bio"
                    defaultValue={readField(
                      "Bio",
                      "Leading preconstruction, bid strategy and digital tender delivery across DCK Construction.",
                    )}
                    className="mt-2 h-24 w-full resize-none rounded-xl border border-neutral-200 bg-white p-3 text-[11px] font-normal leading-5 text-neutral-900 outline-none focus:border-blue-500"
                  />
                </label>
              </div>
              <div className="flex justify-end border-t border-neutral-100 bg-neutral-50 p-4">
                <button
                  onClick={save}
                  className="rounded-xl bg-blue-600 px-4 py-2.5 text-[10px] font-semibold text-white"
                >
                  {saved ? "✓ Changes saved" : "Save changes"}
                </button>
              </div>
            </section>
          </>
        ) : tab === "Security" ? (
          <>
            <section className="card p-6">
              <h2 className="font-display m-0 text-lg">
                Password & authentication
              </h2>
              <p className="mt-1 text-[11px] text-neutral-500">
                Keep your account protected with a strong password and
                two-factor authentication.
              </p>
              <div className="mt-5 flex items-center justify-between rounded-2xl border border-neutral-200 p-4">
                <div>
                  <b className="text-[11px]">Password</b>
                  <p className="mb-0 mt-1 text-[10px] text-neutral-400">
                    Last changed 18 days ago
                  </p>
                </div>
                <button
                  disabled
                  title="Unavailable in this demo"
                  className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-[10px] font-semibold"
                >
                  Change password
                </button>
              </div>
              <div className="mt-3 flex items-center justify-between rounded-2xl border border-blue-200 bg-blue-50 p-4">
                <div>
                  <b className="text-[11px] text-blue-900">
                    Two-factor authentication
                  </b>
                  <p className="mb-0 mt-1 text-[10px] text-blue-700">
                    Enabled via authenticator app
                  </p>
                </div>
                <span className="rounded-full bg-blue-600 px-2.5 py-1 text-[9px] font-semibold text-white">
                  Protected
                </span>
              </div>
            </section>
            <section className="card p-6">
              <h3 className="font-display m-0 text-sm">Active sessions</h3>
              {[
                ["Windows · Chrome", "London, United Kingdom · This device"],
                ["iPhone · Safari", "London, United Kingdom · 2 hours ago"],
              ].map((session, i) => (
                <div
                  key={session[0]}
                  className="mt-4 flex items-center gap-3 rounded-2xl border border-neutral-200 p-4"
                >
                  <span className="grid size-9 place-items-center rounded-xl bg-neutral-100">
                    <ShieldCheck className="size-4" />
                  </span>
                  <div className="flex-1">
                    <b className="block text-[11px]">{session[0]}</b>
                    <span className="text-[9px] text-neutral-400">
                      {session[1]}
                    </span>
                  </div>
                  {i > 0 && (
                    <button
                      disabled
                      title="Unavailable in this demo"
                      className="text-[9px] font-semibold text-rose-600"
                    >
                      Sign out
                    </button>
                  )}
                </div>
              ))}
            </section>
          </>
        ) : (
          <section className="card p-6">
            <h2 className="font-display m-0 text-lg">
              Notification preferences
            </h2>
            <p className="mt-1 text-[11px] text-neutral-500">
              Choose which account updates you receive.
            </p>
            <div className="mt-5 divide-y divide-neutral-100">
              {(
                [
                  [
                    "deadlines",
                    "Deadline reminders",
                    "Alerts before tender deadlines and review dates",
                  ],
                  [
                    "mentions",
                    "Mentions and assignments",
                    "When a colleague mentions you or assigns work",
                  ],
                  [
                    "digests",
                    "Weekly summary",
                    "A Monday summary of bids, risks and activity",
                  ],
                  [
                    "product",
                    "Product updates",
                    "New AutoTender features and improvements",
                  ],
                ] as const
              ).map(([key, title, note]) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-5 py-4"
                >
                  <div>
                    <b className="text-[11px]">{title}</b>
                    <p className="mb-0 mt-1 text-[10px] text-neutral-400">
                      {note}
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      setNotifications((value) => ({
                        ...value,
                        [key]: !value[key],
                      }))
                    }
                    className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${notifications[key] ? "bg-blue-600" : "bg-neutral-200"}`}
                  >
                    <motion.i
                      animate={{ x: notifications[key] ? 22 : 3 }}
                      className="absolute left-0 top-1 size-5 rounded-full bg-white shadow"
                    />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

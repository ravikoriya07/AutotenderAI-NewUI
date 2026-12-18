import { useRoleAccess } from "../settings/roleAccess";
import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserRound, ChevronRight, Bell, ShieldCheck, Plug } from "lucide-react";
import { AccountIntegrations } from "./AccountIntegrations";
import type { AccountTab } from "@/lib/appRoutes";
import {
  getMe,
  getMyNotifications,
  saveMyNotifications,
  updateMe,
  type Me,
  type MyNotifications,
  type ProfilePatch,
} from "@/services/accountService";
import { changePassword } from "@/services/authService";
import { setAuthToken, setAuthUserName } from "@/lib/authStorage";
import { getApiErrorDetailMessage } from "@/lib/apiErrorMessage";
import {
  setPasswordSchema,
  type SetPasswordFormValues,
} from "@/lib/validations/setPasswordSchema";

const inputClass =
  "mt-2 block w-full rounded-xl border border-neutral-200 bg-white px-3 py-3 text-[11px] font-normal text-neutral-900 outline-none focus:border-blue-500";

/** Account pages, on the v2 API: `/me`, `/me/password`, `/me/notifications`. */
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
  const [me, setMe] = useState<Me | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const load = useCallback(() => {
    setLoadError(null);
    getMe().then(setMe, (err) =>
      setLoadError(
        getApiErrorDetailMessage(err, "Could not load your account."),
      ),
    );
  }, []);
  useEffect(load, [load]);

  return (
    <div className="account-page grid gap-4 lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="card h-fit p-3">
        <div className="flex items-center gap-3 p-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-blue-600 text-[12px] font-bold text-white">
            {me?.initials || "…"}
          </span>
          <div className="min-w-0">
            <b className="block truncate text-[12px]">
              {me ? me.name || me.email : "Loading…"}
            </b>
            <span className="text-[9px] text-neutral-400">
              {me?.role?.name ?? ""}
            </span>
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
        ) : tab === "Notifications" ? (
          <NotificationsTab />
        ) : !me ? (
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
                Loading your account…
              </p>
            )}
          </section>
        ) : tab === "Profile" ? (
          <ProfileTab key={me.id} me={me} onSaved={setMe} />
        ) : (
          <SecurityTab email={me.email} />
        )}
      </main>
    </div>
  );
}

const profileFields: [keyof ProfilePatch, string][] = [
  ["firstName", "First name"],
  ["lastName", "Last name"],
  ["phone", "Phone number"],
  ["jobTitle", "Job title"],
  ["location", "Location"],
];

function ProfileTab({ me, onSaved }: { me: Me; onSaved: (me: Me) => void }) {
  const initial = useMemo(
    () => ({
      firstName: me.firstName,
      lastName: me.lastName,
      phone: me.phone,
      jobTitle: me.jobTitle,
      location: me.location,
      bio: me.bio,
    }),
    [me],
  );
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const changed = (Object.keys(draft) as (keyof typeof draft)[]).filter(
    (k) => draft[k] !== initial[k],
  );
  const set = (k: keyof typeof draft, v: string) => {
    setStatus(null);
    setDraft((d) => ({ ...d, [k]: v }));
  };

  async function save() {
    if (!changed.length || saving) return;
    setSaving(true);
    setStatus(null);
    try {
      // Only the fields that changed, as the API asks.
      const next = await updateMe(
        Object.fromEntries(changed.map((k) => [k, draft[k]])),
      );
      setAuthUserName(next.name);
      onSaved(next);
      setStatus({ ok: true, text: "✓ Changes saved" });
    } catch (err) {
      setStatus({
        ok: false,
        text: getApiErrorDetailMessage(err, "Could not save your changes."),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card overflow-hidden">
      <div className="border-b border-neutral-100 p-6">
        <h2 className="font-display m-0 text-lg">Personal information</h2>
        <p className="mb-0 mt-1 text-[11px] text-neutral-500">
          Update your personal details.
        </p>
      </div>
      <div className="p-6">
        <div className="mb-6 flex items-center gap-4">
          <span className="grid size-20 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-blue-700 text-xl font-bold text-white shadow-lg">
            {me.initials}
          </span>
          <div className="min-w-0">
            <b className="block truncate text-[13px]">{me.name}</b>
            <span className="text-[10px] text-neutral-400">
              {[me.role?.name, me.company?.name].filter(Boolean).join(" · ")}
            </span>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {profileFields.slice(0, 2).map(([key, label]) => (
            <label
              key={key}
              className="text-[10px] font-semibold text-neutral-600"
            >
              {label}
              <input
                name={key}
                value={draft[key]}
                onChange={(e) => set(key, e.target.value)}
                className={inputClass}
              />
            </label>
          ))}
          <label className="text-[10px] font-semibold text-neutral-600">
            Email address
            <input
              name="email"
              value={me.email}
              readOnly
              aria-describedby="account-email-note"
              className={inputClass + " bg-neutral-50 text-neutral-500"}
            />
            <span
              id="account-email-note"
              className="mt-1.5 block text-[9px] font-normal text-neutral-400"
            >
              Only a workspace admin can change your e-mail address.
            </span>
          </label>
          {profileFields.slice(2).map(([key, label]) => (
            <label
              key={key}
              className="text-[10px] font-semibold text-neutral-600"
            >
              {label}
              <input
                name={key}
                value={draft[key]}
                onChange={(e) => set(key, e.target.value)}
                className={inputClass}
              />
            </label>
          ))}
        </div>
        <label className="mt-4 block text-[10px] font-semibold text-neutral-600">
          Bio
          <textarea
            name="bio"
            value={draft.bio}
            onChange={(e) => set("bio", e.target.value)}
            className="mt-2 h-24 w-full resize-none rounded-xl border border-neutral-200 bg-white p-3 text-[11px] font-normal leading-5 text-neutral-900 outline-none focus:border-blue-500"
          />
        </label>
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
          onClick={() => void save()}
          disabled={!changed.length || saving}
          className="rounded-xl bg-blue-600 px-4 py-2.5 text-[10px] font-semibold text-white disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </section>
  );
}

function SecurityTab({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <section className="card p-6">
      <h2 className="font-display m-0 text-lg">Password</h2>
      <p className="mt-1 text-[11px] text-neutral-500">
        Keep your account protected with a strong password.
      </p>
      <div className="mt-5 rounded-2xl border border-neutral-200 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <b className="text-[11px]">Password</b>
            <p className="mb-0 mt-1 text-[10px] text-neutral-400">
              At least 10 characters, with a letter and a number.
            </p>
          </div>
          {!open && (
            <button
              onClick={() => {
                setDone(false);
                setOpen(true);
              }}
              className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-[10px] font-semibold"
            >
              Change password
            </button>
          )}
        </div>
        {done && !open && (
          <p
            role="status"
            className="mb-0 mt-3 text-[10px] font-semibold text-emerald-700"
          >
            ✓ Your password was changed.
          </p>
        )}
        {open && (
          <ChangePasswordForm
            email={email}
            onCancel={() => setOpen(false)}
            onDone={() => {
              setOpen(false);
              setDone(true);
            }}
          />
        )}
      </div>
    </section>
  );
}

function ChangePasswordForm({
  email,
  onCancel,
  onDone,
}: {
  email: string;
  onCancel: () => void;
  onDone: () => void;
}) {
  const schema = useMemo(() => setPasswordSchema(email, "current"), [email]);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SetPasswordFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(values: SetPasswordFormValues) {
    setFormError(null);
    try {
      // Every older token is revoked: keep the one that comes back.
      setAuthToken(
        await changePassword(values.currentPassword, values.newPassword),
      );
      onDone();
    } catch (err) {
      setFormError(
        getApiErrorDetailMessage(err, "Could not change your password."),
      );
    }
  }

  const field = (
    name: keyof SetPasswordFormValues,
    label: string,
    autoComplete: string,
  ) => (
    <label className="block text-[10px] font-semibold text-neutral-600">
      {label}
      <input
        type="password"
        autoComplete={autoComplete}
        aria-invalid={Boolean(errors[name])}
        className={inputClass}
        {...register(name)}
      />
      {errors[name] && (
        <span
          role="alert"
          className="mt-1.5 block text-[10px] font-medium text-rose-700"
        >
          {errors[name]?.message}
        </span>
      )}
    </label>
  );

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="mt-4 grid gap-4 border-t border-neutral-100 pt-4 sm:grid-cols-3"
    >
      {formError && (
        <p
          role="alert"
          className="m-0 rounded-xl bg-rose-50 px-3 py-2.5 text-[11px] font-medium text-rose-700 sm:col-span-3"
        >
          {formError}
        </p>
      )}
      {field("currentPassword", "Current password", "current-password")}
      {field("newPassword", "New password", "new-password")}
      {field("confirmPassword", "Confirm new password", "new-password")}
      <div className="flex justify-end gap-2 sm:col-span-3">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-[10px] font-semibold"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-xl bg-blue-600 px-4 py-2.5 text-[10px] font-semibold text-white disabled:opacity-50"
        >
          {isSubmitting ? "Saving…" : "Save password"}
        </button>
      </div>
    </form>
  );
}

const notificationRows = [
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
  ["digests", "Weekly summary", "A Monday summary of bids, risks and activity"],
  ["product", "Product updates", "New AutoTender features and improvements"],
] as const;

function NotificationsTab() {
  const [value, setValue] = useState<MyNotifications | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  useEffect(() => {
    getMyNotifications().then(setValue, (err) =>
      setStatus({
        ok: false,
        text: getApiErrorDetailMessage(
          err,
          "Could not load your notification settings.",
        ),
      }),
    );
  }, []);

  // Each switch saves at once; a failed save puts the switch back.
  async function toggle(key: keyof MyNotifications) {
    if (!value) return;
    const before = value;
    const next = { ...value, [key]: !value[key] };
    setValue(next);
    setStatus(null);
    try {
      setValue(await saveMyNotifications(next));
      setStatus({ ok: true, text: "✓ Saved" });
    } catch (err) {
      setValue(before);
      setStatus({
        ok: false,
        text: getApiErrorDetailMessage(err, "Could not save that change."),
      });
    }
  }

  return (
    <section className="card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display m-0 text-lg">Notification preferences</h2>
          <p className="mb-0 mt-1 text-[11px] text-neutral-500">
            Choose which account updates you receive.
          </p>
        </div>
        {status && (
          <span
            role={status.ok ? "status" : "alert"}
            className={`text-[10px] font-semibold ${status.ok ? "text-emerald-700" : "text-rose-700"}`}
          >
            {status.text}
          </span>
        )}
      </div>
      <div className="mt-5 divide-y divide-neutral-100">
        {notificationRows.map(([key, title, note]) => (
          <div
            key={key}
            className="flex items-center justify-between gap-5 py-4"
          >
            <div>
              <b className="text-[11px]">{title}</b>
              <p className="mb-0 mt-1 text-[10px] text-neutral-400">{note}</p>
            </div>
            <button
              role="switch"
              aria-checked={value?.[key] ?? false}
              aria-label={title}
              disabled={!value}
              onClick={() => void toggle(key)}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${value?.[key] ? "bg-blue-600" : "bg-neutral-200"}`}
            >
              <motion.i
                animate={{ x: value?.[key] ? 22 : 3 }}
                className="absolute left-0 top-1 size-5 rounded-full bg-white shadow"
              />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

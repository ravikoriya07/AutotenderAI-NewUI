import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { motion } from "framer-motion";
import {
  Copy,
  KeyRound,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
} from "lucide-react";
import { getApiErrorDetailMessage } from "@/lib/apiErrorMessage";
import { getAuthUserEmail } from "@/lib/authStorage";
import { toast } from "@/shared/toast";
import {
  inviteMember,
  listMembers,
  removeMember,
  resetMemberPassword,
  updateMember,
  type Member,
} from "@/services/membersService";
import { listRoles } from "@/services/rolesService";
import { saveCompanyMembers } from "./companyMembers";

const builtInRoles = [
  "Workspace owner",
  "Bid manager",
  "Estimator",
  "Contributor",
  "Viewer",
];

/** A temporary password the admin must hand over: kept on screen until the next action. */
type Notice = { email: string; password: string };
type Pending = { id: string; action: "reset" | "deactivate" | "remove" };

/** Keeps the project-team pickers in step with the real roster. */
function remember(members: Member[]) {
  saveCompanyMembers(
    members
      .filter((m) => m.isActive)
      .map((m) => [m.name, m.email, m.role, m.initials]),
  );
}

export function MembersSection({
  rolesVersion = 0,
  onChanged,
}: {
  /** Bump to reload the role list, e.g. after a role was created. */
  rolesVersion?: number;
  /** Called after a member was invited, changed or removed. */
  onChanged?: () => void;
}) {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [roles, setRoles] = useState<string[]>(builtInRoles);
  const [loadError, setLoadError] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("Contributor");
  const [inviting, setInviting] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [copied, setCopied] = useState(false);
  const me = (getAuthUserEmail() ?? "").toLowerCase();

  const show = useCallback((list: Member[]) => {
    setMembers(list);
    remember(list);
  }, []);
  // After a change, so other cards (role member counts) can refresh.
  const changedList = (list: Member[]) => {
    show(list);
    onChanged?.();
  };
  const loadRoles = useCallback(() => {
    listRoles()
      .then((list) => list.length && setRoles(list.map((r) => r.name)))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (rolesVersion) loadRoles();
  }, [rolesVersion, loadRoles]);

  const load = useCallback(() => {
    setLoadError("");
    loadRoles();
    listMembers()
      .then(show)
      .catch((err) =>
        setLoadError(getApiErrorDetailMessage(err, "Could not load members.")),
      );
  }, [show, loadRoles]);
  useEffect(load, [load]);

  const fail = (err: unknown, fallback: string) =>
    toast.error(getApiErrorDetailMessage(err, fallback));
  /** The server's sentence as a toast; a temporary password stays on screen. */
  const done = (message: string, email: string, password?: string | null) => {
    toast.success(message);
    if (password) setNotice({ email, password });
  };
  const replace = (next: Member) =>
    members && changedList(members.map((m) => (m.id === next.id ? next : m)));

  async function invite(event: FormEvent) {
    event.preventDefault();
    if (inviting || !members) return;
    setInviting(true);
    setNotice(null);
    setCopied(false);
    try {
      const res = await inviteMember({ email: email.trim(), role: inviteRole });
      changedList([...members, res.member]);
      setEmail("");
      setInviteOpen(false);
      done(res.message, res.member.email, res.temporaryPassword);
    } catch (err) {
      fail(err, "Could not send the invitation.");
    } finally {
      setInviting(false);
    }
  }

  async function changeRole(member: Member, role: string) {
    if (!members || role === member.role) return;
    setNotice(null);
    setBusyId(member.id);
    // Show the new role at once; put the old one back if the server says no.
    show(members.map((m) => (m.id === member.id ? { ...m, role } : m)));
    try {
      const next = await updateMember(member.id, { role });
      changedList(members.map((m) => (m.id === next.id ? next : m)));
      toast.success(`${next.name} is now ${next.role}.`);
    } catch (err) {
      show(members);
      fail(err, "Could not change the role.");
    } finally {
      setBusyId("");
    }
  }

  async function run(member: Member, action: Pending["action"] | "activate") {
    if (!members) return;
    setPending(null);
    setNotice(null);
    setCopied(false);
    setBusyId(member.id);
    try {
      if (action === "remove") {
        const message = await removeMember(member.id);
        changedList(members.filter((m) => m.id !== member.id));
        toast.success(
          message || `${member.name} was removed from the workspace.`,
        );
      } else if (action === "reset") {
        const res = await resetMemberPassword(member.id);
        replace({ ...member, mustChangePassword: true });
        done(res.message, member.email, res.temporaryPassword);
      } else {
        const next = await updateMember(member.id, {
          isActive: action === "activate",
        });
        replace(next);
        toast.success(
          next.isActive
            ? `${next.name} can sign in again.`
            : `${next.name} was deactivated and signed out.`,
        );
      }
    } catch (err) {
      fail(err, "Could not update this member.");
    } finally {
      setBusyId("");
    }
  }

  const question = (m: Member, action: Pending["action"]) =>
    action === "remove"
      ? `Remove ${m.name} from the workspace?`
      : action === "reset"
        ? `Send ${m.name} a new temporary password? Their current sessions end.`
        : `Deactivate ${m.name}? They are signed out and cannot sign in.`;
  const confirmLabel = {
    remove: "Remove",
    reset: "Reset password",
    deactivate: "Deactivate",
  };

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-neutral-100 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display m-0 text-lg">Members & roles</h2>
          <p className="mb-0 mt-1 text-[11px] text-neutral-500">
            Control access and responsibilities across your tender workspace.
          </p>
        </div>
        <button
          onClick={() => setInviteOpen((v) => !v)}
          disabled={!members}
          className="flex items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 py-2.5 text-[10px] font-semibold text-white disabled:opacity-50"
        >
          <UserPlus className="size-4" />
          Invite member
        </button>
      </div>
      {inviteOpen && (
        <motion.form
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          onSubmit={invite}
          className="border-b border-neutral-100 bg-neutral-50 p-5"
        >
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="email"
              required
              name="inviteEmail"
              aria-label="E-mail address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.co.uk"
              className="min-w-0 flex-1 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-[11px] outline-none focus:border-blue-400"
            />
            <select
              name="inviteRole"
              aria-label="Role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-[10px]"
            >
              {roles.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <button
              type="submit"
              disabled={inviting}
              className="rounded-xl bg-[#2563eb] px-4 py-2.5 text-[10px] font-semibold text-white disabled:opacity-60"
            >
              {inviting ? "Sending…" : "Send invitation"}
            </button>
          </div>
          <p className="mb-0 mt-2 text-[10px] text-neutral-400">
            They get a temporary password by e-mail and choose their own when
            they first sign in.
          </p>
        </motion.form>
      )}
      {notice && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2 border-b border-neutral-100 px-6 py-3 text-[11px] text-amber-700"
        >
          <span>
            Temporary password for <b>{notice.email}</b>, shown only once:
          </span>
          <code className="rounded-lg bg-neutral-100 px-2 py-1 font-mono text-[12px] text-neutral-900">
            {notice.password}
          </code>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard
                ?.writeText(notice.password)
                .then(() => {
                  setCopied(true);
                  toast.success("Temporary password copied.");
                })
                .catch(() =>
                  toast.error(
                    "Could not copy. Select the password and copy it.",
                  ),
                );
            }}
            className="flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2 py-1 text-[10px] font-semibold"
          >
            <Copy className="size-3" />
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      )}
      {!members ? (
        <div className="p-6">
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
              Loading members…
            </p>
          )}
        </div>
      ) : (
        <div>
          {members.map((m) => {
            const self = m.email.toLowerCase() === me;
            const busy = busyId === m.id;
            const status = !m.isActive
              ? "Deactivated"
              : m.mustChangePassword
                ? m.lastLoginAt
                  ? "Password reset"
                  : "Invited"
                : "";
            return (
              <div
                key={m.id}
                data-member={m.email}
                className="border-t border-neutral-100 p-4 first:border-t-0"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-full bg-neutral-900 text-[10px] font-bold text-white ${m.isActive ? "" : "opacity-40"}`}
                  >
                    {m.initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-[12px]">
                      {m.name || m.email}
                      {self && (
                        <span className="ml-2 rounded-full bg-blue-50 px-2 py-1 text-[8px] text-blue-700">
                          You
                        </span>
                      )}
                      {status && (
                        <span
                          className={`ml-2 rounded-full px-2 py-1 text-[8px] ${m.isActive ? "bg-amber-50 text-amber-700" : "bg-neutral-100 text-neutral-500"}`}
                        >
                          {status}
                        </span>
                      )}
                    </b>
                    <span className="text-[10px] text-neutral-400">
                      {m.email}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <select
                      aria-label={`Role for ${m.name || m.email}`}
                      value={m.role}
                      onChange={(e) => void changeRole(m, e.target.value)}
                      disabled={self || busy}
                      className="mr-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-[10px] font-semibold disabled:opacity-60"
                    >
                      {(roles.includes(m.role)
                        ? roles
                        : [m.role, ...roles]
                      ).map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                    {!self && (
                      <>
                        <IconButton
                          label={`Reset password for ${m.name}`}
                          disabled={busy || !m.isActive}
                          onClick={() =>
                            setPending({ id: m.id, action: "reset" })
                          }
                        >
                          <KeyRound className="size-4" />
                        </IconButton>
                        {m.isActive ? (
                          <IconButton
                            label={`Deactivate ${m.name}`}
                            disabled={busy}
                            onClick={() =>
                              setPending({ id: m.id, action: "deactivate" })
                            }
                          >
                            <UserX className="size-4" />
                          </IconButton>
                        ) : (
                          <IconButton
                            label={`Activate ${m.name}`}
                            disabled={busy}
                            onClick={() => void run(m, "activate")}
                          >
                            <UserCheck className="size-4" />
                          </IconButton>
                        )}
                        <IconButton
                          label={`Remove ${m.name}`}
                          danger
                          disabled={busy}
                          onClick={() =>
                            setPending({ id: m.id, action: "remove" })
                          }
                        >
                          <Trash2 className="size-4" />
                        </IconButton>
                      </>
                    )}
                  </div>
                </div>
                {pending?.id === m.id && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-neutral-50 p-3 text-[11px]">
                    <span className="flex-1">
                      {question(m, pending.action)}
                    </span>
                    <button
                      onClick={() => setPending(null)}
                      className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-[10px] font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => void run(m, pending.action)}
                      className={`rounded-lg px-3 py-1.5 text-[10px] font-semibold text-white ${pending.action === "reset" ? "bg-neutral-900" : "bg-rose-600"}`}
                    >
                      {confirmLabel[pending.action]}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function IconButton({
  label,
  danger,
  disabled,
  onClick,
  children,
}: {
  label: string;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`grid size-9 place-items-center rounded-xl text-neutral-400 disabled:opacity-40 ${danger ? "hover:bg-rose-50 hover:text-rose-600" : "hover:bg-neutral-100 hover:text-neutral-900"}`}
    >
      {children}
    </button>
  );
}

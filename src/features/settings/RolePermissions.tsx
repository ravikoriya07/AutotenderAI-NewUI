import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, Plus, ShieldCheck, X } from "lucide-react";
import { getApiErrorDetailMessage } from "@/lib/apiErrorMessage";
import {
  createRole,
  deleteRole,
  getPermissionCatalogue,
  listRoles,
  restoreRoleDefaults,
  updateRolePermissions,
  type PermissionCatalogue,
  type Role,
} from "@/services/rolesService";
import { storageKey, useRoleAccess } from "./roleAccess";

const primary =
  "rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50";
const secondary =
  "rounded-xl border border-neutral-200 px-4 py-2 text-xs font-semibold hover:bg-neutral-50 disabled:opacity-50";

/** Until the app reads permissions from /me, keep the local role map (used
 * by `can` and "Preview as") in step with the server. */
function remember(roles: Role[]) {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify(
        Object.fromEntries(roles.map((r) => [r.name, r.permissions])),
      ),
    );
  } catch {}
}

const sameKeys = (a: string[], b: string[]) =>
  a.length === b.length && a.every((k) => b.includes(k));

export function RolePermissions({
  version = 0,
  onChanged,
}: {
  /** Bump to reload the roles, e.g. after a member's role changed. */
  version?: number;
  /** Called after a role was created, changed or deleted. */
  onChanged?: () => void;
}) {
  const { preview } = useRoleAccess();
  const [roles, setRoles] = useState<Role[] | null>(null);
  const [catalogue, setCatalogue] = useState<PermissionCatalogue | null>(null);
  const [loadError, setLoadError] = useState("");
  const [editor, setEditor] = useState<{ id: string } | null>(null);
  const [notice, setNotice] = useState("");

  const show = useCallback((list: Role[]) => {
    setRoles(list);
    remember(list);
  }, []);
  const load = useCallback(() => {
    setLoadError("");
    Promise.all([listRoles(), getPermissionCatalogue()])
      .then(([list, cat]) => {
        show(list);
        setCatalogue(cat);
      })
      .catch((err) =>
        setLoadError(getApiErrorDetailMessage(err, "Could not load roles.")),
      );
  }, [show]);
  useEffect(load, [load]);
  // Member counts change when members do: refresh the cards quietly.
  useEffect(() => {
    if (version)
      listRoles()
        .then(show)
        .catch(() => {});
  }, [version, show]);

  const changed = (list: Role[], text: string) => {
    show(list);
    setNotice(text);
    onChanged?.();
  };
  const role = editor && roles?.find((r) => r.id === editor.id);

  return (
    <section className="card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display m-0 text-sm font-bold">Role permissions</h3>
        <button
          type="button"
          aria-haspopup="dialog"
          disabled={!roles || !catalogue}
          className={`flex shrink-0 items-center gap-2 ${primary}`}
          onClick={() => {
            setNotice("");
            setEditor({ id: "" });
          }}
        >
          <Plus size={15} /> Create role
        </button>
      </div>
      <p className="mb-4 mt-1 text-xs text-neutral-500">
        Select a role to review or change its permissions.
      </p>
      {notice && (
        <p
          role="status"
          className="mb-3 mt-0 text-xs font-semibold text-emerald-700"
        >
          {notice}
        </p>
      )}
      {!roles || !catalogue ? (
        loadError ? (
          <div>
            <p className="m-0 text-xs text-rose-700" role="alert">
              {loadError}
            </p>
            <button
              onClick={load}
              className="mt-3 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-[10px] font-semibold"
            >
              Try again
            </button>
          </div>
        ) : (
          <p className="m-0 text-xs text-neutral-500" role="status">
            Loading roles…
          </p>
        )
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          {roles.map((r) => (
            <button
              type="button"
              key={r.id}
              data-role={r.name}
              aria-haspopup="dialog"
              className="flex items-start gap-3 rounded-2xl border border-neutral-200 p-3 text-left hover:border-accent/50 hover:bg-neutral-50"
              onClick={() => {
                setNotice("");
                setEditor({ id: r.id });
              }}
            >
              <ShieldCheck className="mt-1 size-4 shrink-0 text-blue-700" />
              <span className="min-w-0 flex-1">
                <span className="block break-words text-sm font-semibold">
                  {r.name}
                </span>
                <span className="block text-xs text-neutral-500">
                  {r.description}
                </span>
                <span className="mt-1 block text-xs text-neutral-600">
                  {r.permissions.length} enabled ·{" "}
                  {r.memberCount === 1
                    ? "1 member"
                    : `${r.memberCount} members`}
                </span>
              </span>
              <ChevronRight className="mt-1 size-4 shrink-0 text-neutral-400" />
            </button>
          ))}
        </div>
      )}
      {editor && roles && catalogue && (editor.id === "" || role) && (
        <RoleDialog
          role={role || null}
          catalogue={catalogue}
          onClose={() => setEditor(null)}
          onCreated={(next) => {
            setEditor(null);
            // Built-in first, then custom A–Z, as the server lists them.
            const custom = [...roles.filter((r) => !r.isSystem), next].sort(
              (a, b) => a.name.localeCompare(b.name),
            );
            changed(
              [...roles.filter((r) => r.isSystem), ...custom],
              `✓ Role ${next.name} created.`,
            );
          }}
          onSaved={(next, text) => {
            setEditor(null);
            changed(
              roles.map((r) => (r.id === next.id ? next : r)),
              text,
            );
          }}
          onDeleted={(id, text) => {
            setEditor(null);
            changed(
              roles.filter((r) => r.id !== id),
              text,
            );
          }}
          onPreview={(name) => {
            setEditor(null);
            preview(name);
          }}
        />
      )}
    </section>
  );
}

function requires(
  key: string,
  needed: string,
  map: Record<string, string>,
  depth = 0,
): boolean {
  const parent = map[key];
  return (
    !!parent &&
    depth < 10 &&
    (parent === needed || requires(parent, needed, map, depth + 1))
  );
}

/** Ticking adds what a permission needs; unticking drops what needs it. */
function toggle(
  selected: string[],
  key: string,
  on: boolean,
  all: string[],
  map: Record<string, string>,
) {
  if (!on) return selected.filter((k) => k !== key && !requires(k, key, map));
  const next = [...selected, key];
  return all.filter(
    (k) => next.includes(k) || next.some((s) => requires(s, k, map)),
  );
}

function RoleDialog({
  role,
  catalogue,
  onClose,
  onCreated,
  onSaved,
  onDeleted,
  onPreview,
}: {
  /** `null` to create a new role. */
  role: Role | null;
  catalogue: PermissionCatalogue;
  onClose: () => void;
  onCreated: (role: Role) => void;
  onSaved: (role: Role, text: string) => void;
  onDeleted: (id: string, text: string) => void;
  onPreview: (name: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<string[]>(
    () => role?.permissions ?? [],
  );
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const creating = !role;
  const all = catalogue.groups.flatMap((g) => g.items.map((i) => i.key));
  const search = query.trim().toLowerCase();
  const shownGroups = catalogue.groups
    .filter((group) => category === "All" || group.name === category)
    .map((group) => ({
      ...group,
      items: group.items.filter(({ label, detail }) =>
        `${label} ${detail}`.toLowerCase().includes(search),
      ),
    }))
    .filter((group) => group.items.length > 0);
  const changed = !role || !sameKeys(selected, role.permissions);
  const atDefaults =
    !!role?.defaultPermissions &&
    sameKeys(role.permissions, role.defaultPermissions) &&
    !changed;

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => {
      if (element?.open) element.close();
    };
  }, []);

  async function act(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (err) {
      setError(getApiErrorDetailMessage(err, "Could not save the role."));
    } finally {
      setBusy(false);
    }
  }

  const save = () =>
    act(async () => {
      if (creating) {
        if (!name.trim()) {
          setError("Enter a role name.");
          return;
        }
        onCreated(
          await createRole({ name: name.trim(), permissions: selected }),
        );
        return;
      }
      if (!changed) return;
      // The server may add what the ticked keys need: show its list.
      const next = await updateRolePermissions(role.id, selected);
      onSaved(next, `✓ ${next.name} permissions saved.`);
    });

  return (
    <dialog
      ref={dialog}
      aria-labelledby="role-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(48rem,calc(100vw-2rem))] overflow-auto rounded-3xl border border-neutral-200 bg-white text-neutral-900 shadow-xl backdrop:bg-neutral-950/45"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <header className="sticky top-0 z-10 flex items-start gap-3 border-b border-neutral-200 bg-white p-5">
          <span
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"
            aria-hidden="true"
          >
            <ShieldCheck size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <h3
              id="role-dialog-title"
              className="font-display m-0 break-words text-lg font-bold"
            >
              {creating ? "Create role" : role.name}
            </h3>
            <p className="m-0 text-xs text-neutral-500">
              Choose what members with this role can do.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close role settings"
            className="grid size-8 shrink-0 place-items-center rounded-lg hover:bg-neutral-100"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </header>
        <div className="space-y-4 p-5">
          {creating && (
            <label className="block text-sm font-semibold">
              Role name
              <input
                autoFocus
                required
                maxLength={40}
                name="roleName"
                value={name}
                onChange={(event) => {
                  setName(event.currentTarget.value);
                  setError("");
                }}
                className="mt-1 block w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm font-normal"
                placeholder="e.g. Design reviewer"
              />
            </label>
          )}
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display m-0 text-sm font-bold">Permissions</h4>
            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
              {selected.length} enabled
            </span>
          </div>
          <div
            className="flex flex-wrap gap-2"
            aria-label="Permission categories"
          >
            {["All", ...catalogue.groups.map((group) => group.name)].map(
              (item) => (
                <button
                  type="button"
                  key={item}
                  aria-pressed={category === item}
                  onClick={() => setCategory(item)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${category === item ? "border-accent bg-blue-50 text-blue-800" : "border-neutral-200 hover:bg-neutral-50"}`}
                >
                  {item}
                </button>
              ),
            )}
          </div>
          <input
            type="search"
            aria-label="Search permissions"
            placeholder="Search permissions…"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm"
          />
          {shownGroups.length === 0 && (
            <p className="text-sm text-neutral-500">No matching permissions.</p>
          )}
          <div className="space-y-3">
            {shownGroups.map((group) => (
              <fieldset
                key={group.name}
                className="min-w-0 rounded-2xl border border-neutral-200 p-3"
              >
                <legend className="px-1 text-xs font-bold text-neutral-600">
                  {group.name}
                </legend>
                <div className="grid gap-x-3 gap-y-1 sm:grid-cols-2">
                  {group.items.map(({ key, label, detail }) => (
                    <label
                      key={key}
                      className="flex min-w-0 items-start gap-2 rounded-lg p-2 text-sm hover:bg-neutral-50"
                    >
                      <input
                        type="checkbox"
                        name={key}
                        className="mt-0.5 size-4 shrink-0 accent-accent"
                        checked={selected.includes(key)}
                        disabled={
                          role?.name === "Workspace owner" &&
                          key === "manageRoles"
                        }
                        onChange={(event) => {
                          const on = event.currentTarget.checked;
                          setError("");
                          setSelected((current) =>
                            toggle(
                              current,
                              key,
                              on,
                              all,
                              catalogue.prerequisites,
                            ),
                          );
                        }}
                      />
                      <span>
                        <span className="block font-semibold">{label}</span>
                        <span className="block text-xs text-neutral-500">
                          {detail}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          {role && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                className={secondary}
                disabled={changed}
                onClick={() => onPreview(role.name)}
              >
                Preview as {role.name}
              </button>
              {role.isSystem && (
                <button
                  type="button"
                  className="text-xs font-semibold underline disabled:no-underline disabled:opacity-50"
                  disabled={busy || atDefaults}
                  onClick={() =>
                    void act(async () => {
                      const next = await restoreRoleDefaults(role.id);
                      onSaved(next, `✓ ${next.name} is back to its defaults.`);
                    })
                  }
                >
                  Restore defaults
                </button>
              )}
              {!role.isSystem && (
                <button
                  type="button"
                  className="text-xs font-semibold text-rose-700"
                  onClick={() => {
                    setError("");
                    setConfirmDelete(true);
                  }}
                >
                  Delete role
                </button>
              )}
            </div>
          )}
          {role && confirmDelete && (
            <div className="rounded-xl border border-rose-200 p-3 text-xs">
              <p className="mb-2">Delete {role.name}?</p>
              <button
                type="button"
                disabled={busy}
                className="mr-3 font-semibold text-rose-700"
                onClick={() =>
                  void act(async () => {
                    const message = await deleteRole(role.id);
                    onDeleted(
                      role.id,
                      message || `The role ${role.name} was deleted.`,
                    );
                  })
                }
              >
                Confirm deletion
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)}>
                Keep role
              </button>
            </div>
          )}
          {error && (
            <p role="alert" className="text-xs text-rose-700">
              {error}
            </p>
          )}
        </div>
        <footer className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-neutral-200 bg-white p-4">
          <button type="button" className={secondary} onClick={onClose}>
            {creating || changed ? "Cancel" : "Close"}
          </button>
          <button
            type="submit"
            className={primary}
            disabled={busy || (!creating && !changed)}
          >
            {busy && !confirmDelete
              ? "Saving…"
              : creating
                ? "Create role"
                : "Save permissions"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

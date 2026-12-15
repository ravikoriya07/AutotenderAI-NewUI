import { useEffect, useRef, useState } from "react";
import { ChevronRight, Plus, ShieldCheck, X } from "lucide-react";
import {
  defaults,
  groups,
  readPermissions,
  storageKey,
  togglePermission,
  useRoleAccess,
  type Permission,
} from "./roleAccess";

const primary =
  "rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white";
const secondary =
  "rounded-xl border border-neutral-200 px-4 py-2 text-xs font-semibold hover:bg-neutral-50";

export function RolePermissions({
  roles,
  assignedRoles,
  onSaved,
}: {
  assignedRoles: string[];
  onSaved: () => void;
  roles: readonly (readonly [string, string, ...string[]])[];
}) {
  const { can, preview } = useRoleAccess();
  const [permissions, setPermissions] = useState(readPermissions);
  const [editor, setEditor] = useState<{ role: string } | null>(null);
  const roleCards = [
    ...roles,
    ...Object.keys(permissions)
      .filter((name) => !roles.some(([role]) => role === name))
      .map((name) => [name, "Custom role"] as const),
  ];

  function persist(next: typeof permissions) {
    if (!can("manageRoles")) return false;
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      return false;
    }
    setPermissions(next);
    setEditor(null);
    onSaved();
    return true;
  }

  return (
    <section className="card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display m-0 text-sm font-bold">Role permissions</h3>
        <button
          type="button"
          aria-haspopup="dialog"
          className={`flex shrink-0 items-center gap-2 ${primary}`}
          onClick={() => setEditor({ role: "" })}
        >
          <Plus size={15} /> Create role
        </button>
      </div>
      <p className="mb-4 mt-1 text-xs text-neutral-500">
        Select a role to review or change its permissions.
      </p>
      <div className="grid gap-2 md:grid-cols-2">
        {roleCards.map(([name, description]) => (
          <button
            type="button"
            key={name}
            aria-haspopup="dialog"
            className="flex items-start gap-3 rounded-2xl border border-neutral-200 p-3 text-left hover:border-accent/50 hover:bg-neutral-50"
            onClick={() => setEditor({ role: name })}
          >
            <ShieldCheck className="mt-1 size-4 shrink-0 text-blue-700" />
            <span className="min-w-0 flex-1">
              <span className="block break-words text-sm font-semibold">
                {name}
              </span>
              <span className="block text-xs text-neutral-500">
                {description}
              </span>
              <span className="mt-1 block text-xs text-neutral-600">
                {permissions[name]?.length ?? 0} enabled
              </span>
            </span>
            <ChevronRight className="mt-1 size-4 shrink-0 text-neutral-400" />
          </button>
        ))}
      </div>
      {editor && (
        <RoleDialog
          role={editor.role}
          permissions={permissions}
          assignedRoles={assignedRoles}
          onClose={() => setEditor(null)}
          onSave={persist}
          onPreview={(role) => {
            setEditor(null);
            preview(role);
          }}
        />
      )}
    </section>
  );
}

function RoleDialog({
  role,
  permissions,
  assignedRoles,
  onClose,
  onSave,
  onPreview,
}: {
  role: string;
  permissions: Record<string, Permission[]>;
  assignedRoles: string[];
  onClose: () => void;
  onSave: (value: Record<string, Permission[]>) => boolean;
  onPreview: (role: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const search = query.trim().toLowerCase();
  const shownGroups = groups
    .filter((group) => category === "All" || group.name === category)
    .map((group) => ({
      ...group,
      items: group.items.filter(([, label, detail]) =>
        `${label} ${detail}`.toLowerCase().includes(search),
      ),
    }))
    .filter((group) => group.items.length > 0);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<Permission[]>(
    () => permissions[role] ?? [],
  );
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const creating = role === "";
  const custom = !creating && !Object.hasOwn(defaults, role);
  const changed =
    selected.length !== (permissions[role]?.length ?? 0) ||
    selected.some((key) => !permissions[role]?.includes(key));

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => {
      if (element?.open) element.close();
    };
  }, []);

  function save() {
    const title = creating ? name.trim() : role;
    if (
      creating &&
      (!title ||
        Object.keys(permissions).some(
          (key) => key.toLowerCase() === title.toLowerCase(),
        ) ||
        ["__proto__", "constructor", "prototype"].includes(title.toLowerCase()))
    ) {
      setError("Enter a unique role name.");
      return;
    }
    if (!onSave({ ...permissions, [title]: selected }))
      setError("Could not save permissions in this browser.");
  }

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
          save();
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
              {creating ? "Create role" : role}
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
            {["All", ...groups.map((group) => group.name)].map((item) => (
              <button
                type="button"
                key={item}
                aria-pressed={category === item}
                onClick={() => setCategory(item)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${category === item ? "border-accent bg-blue-50 text-blue-800" : "border-neutral-200 hover:bg-neutral-50"}`}
              >
                {item}
              </button>
            ))}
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
                  {group.items.map(([key, label, detail]) => (
                    <label
                      key={key}
                      className="flex min-w-0 items-start gap-2 rounded-lg p-2 text-sm hover:bg-neutral-50"
                    >
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4 shrink-0 accent-accent"
                        checked={selected.includes(key)}
                        disabled={
                          role === "Workspace owner" && key === "manageRoles"
                        }
                        onChange={(event) => {
                          const checked = event.currentTarget.checked;
                          setSelected((current) =>
                            togglePermission(current, key, checked),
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
          {!creating && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                className={secondary}
                disabled={changed}
                onClick={() => onPreview(role)}
              >
                Preview as {role}
              </button>
              <button
                type="button"
                className="text-xs font-semibold underline"
                onClick={() =>
                  setSelected(
                    Object.hasOwn(defaults, role) ? defaults[role] : [],
                  )
                }
              >
                Restore defaults
              </button>
              {custom && (
                <button
                  type="button"
                  className="text-xs font-semibold text-rose-700"
                  onClick={() => {
                    if (assignedRoles.includes(role)) {
                      setError(
                        "Reassign members with this role before deleting it.",
                      );
                      return;
                    }
                    setError("");
                    setConfirmDelete(true);
                  }}
                >
                  Delete role
                </button>
              )}
            </div>
          )}
          {confirmDelete && (
            <div className="rounded-xl border border-rose-200 p-3 text-xs">
              <p className="mb-2">Delete {role}?</p>
              <button
                type="button"
                className="mr-3 font-semibold text-rose-700"
                onClick={() => {
                  if (assignedRoles.includes(role)) return;
                  const next = Object.fromEntries(
                    Object.entries(permissions).filter(([key]) => key !== role),
                  );
                  if (!onSave(next))
                    setError("Could not delete the role in this browser.");
                }}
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
            Cancel
          </button>
          <button
            type="submit"
            className={primary}
            disabled={!creating && !changed}
          >
            {creating ? "Create role" : "Save permissions"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

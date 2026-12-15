import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  Mail,
  Plug,
  Search,
  X,
} from "lucide-react";

const connectionKey = "autotender-outlook-demo-connected";
const storageKey = "autotender-outlook-preferences-v1";
const features = [
  {
    key: "mail",
    title: "Tender email",
    description:
      "Bring relevant tender emails into your workspace after connecting Outlook.",
    icon: Mail,
  },
  {
    key: "calendar",
    title: "Tender deadlines",
    description:
      "Send tender return dates and reminders to your Outlook calendar after connection.",
    icon: CalendarDays,
  },
] as const;
const tabs = ["Overview", "Configuration", "Capabilities"] as const;

function readPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
    return { mail: saved?.mail === true, calendar: saved?.calendar === true };
  } catch {
    return { mail: false, calendar: false };
  }
}

export function AccountIntegrations() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [open, setOpen] = useState(false);
  const [connected, setConnected] = useState(() => {
    try {
      return localStorage.getItem(connectionKey) === "true";
    } catch {
      return false;
    }
  });
  function connect() {
    try {
      localStorage.setItem(connectionKey, "true");
    } catch {
      /* Keep the demo usable for the current session. */
    }
    setConnected(true);
  }
  const matches =
    (category === "all" ||
      category === (connected ? "connected" : "not-connected")) &&
    "microsoft outlook email calendar".includes(query.trim().toLowerCase());
  return (
    <section className="card overflow-hidden">
      <header className="border-b border-neutral-100 px-5 py-6 sm:px-7">
        <p className="mb-1 flex items-center gap-2 text-xs font-semibold text-blue-700">
          <Plug size={14} /> Account integrations
        </p>
        <h2 className="font-display m-0 text-2xl font-bold">
          Connector directory
        </h2>
      </header>
      <div className="p-5 sm:p-7">
        <div className="mb-5 flex flex-wrap items-end gap-3">
          <label className="min-w-0 flex-1 text-xs font-semibold sm:max-w-xs">
            Search connectors
            <span className="relative mt-1 block">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
              />
              <input
                type="search"
                placeholder="Search by name or category"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2 pl-9 pr-3 text-sm font-normal"
              />
            </span>
          </label>
          <label className="text-xs font-semibold">
            Connection status
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="mt-1 block rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm font-normal"
            >
              <option value="all">All connectors</option>
              <option value="connected">Connected</option>
              <option value="not-connected">Not connected</option>
            </select>
          </label>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-neutral-200">
          <table className="w-full min-w-[440px] text-left text-xs">
            <thead className="bg-neutral-50 text-neutral-600">
              <tr>
                <th scope="col" className="p-3 font-semibold">
                  Connector
                </th>
                <th scope="col" className="p-3 font-semibold">
                  Category
                </th>
                <th scope="col" className="p-3 font-semibold">
                  Status
                </th>
                <th scope="col" className="p-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {matches ? (
                <tr className="border-t border-neutral-100">
                  <td className="p-3">
                    <button
                      type="button"
                      className="flex items-center gap-3 text-left font-semibold hover:text-blue-700"
                      onClick={() => setOpen(true)}
                    >
                      <OutlookIcon /> Microsoft Outlook
                    </button>
                  </td>
                  <td className="p-3 text-neutral-600">Email &amp; calendar</td>
                  <td className="p-3">
                    <ConnectionBadge connected={connected} />
                  </td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      aria-label="Configure Outlook"
                      onClick={() => setOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-1.5 font-semibold hover:bg-neutral-50"
                    >
                      Configure <ArrowUpRight size={13} />
                    </button>
                  </td>
                </tr>
              ) : (
                <tr>
                  <td
                    colSpan={4}
                    className="border-t border-neutral-100 p-5 text-center text-neutral-500"
                  >
                    No connectors match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {open && (
        <OutlookDialog
          connected={connected}
          onConnect={connect}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}

function OutlookIcon() {
  return (
    <span
      aria-hidden="true"
      className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"
    >
      <Mail size={18} />
    </span>
  );
}

function ConnectionBadge({ connected }: { connected: boolean }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${connected ? "bg-emerald-50 text-emerald-800" : "bg-neutral-100 text-neutral-600"}`}
    >
      {connected ? "Connected" : "Not connected"}
    </span>
  );
}

function OutlookDialog({
  onClose,
  connected,
  onConnect,
}: {
  onClose: () => void;
  connected: boolean;
  onConnect: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<(typeof tabs)[number]>("Overview");
  const [preferences, setPreferences] = useState(readPreferences);
  const [feedback, setFeedback] = useState<"saved" | "error" | null>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => {
      if (element?.open) element.close();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="outlook-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(48rem,calc(100vw-2rem))] overflow-auto rounded-3xl border border-neutral-200 bg-white text-neutral-900 shadow-xl backdrop:bg-neutral-950/40"
    >
      <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3">
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-semibold text-neutral-600 hover:text-blue-700"
        >
          ← Connector directory
        </button>
        <button
          type="button"
          aria-label="Close Outlook settings"
          onClick={onClose}
          className="grid size-8 place-items-center rounded-lg hover:bg-neutral-100"
        >
          <X size={17} />
        </button>
      </div>
      <header className="flex flex-wrap items-center gap-4 border-b border-neutral-100 bg-neutral-50 p-5 sm:p-7">
        <OutlookIcon />
        <div className="min-w-0 flex-1">
          <h3 id="outlook-title" className="font-display text-xl font-bold">
            Microsoft Outlook
          </h3>
          <p className="text-sm text-neutral-600">
            Tender correspondence and calendar deadlines
          </p>
        </div>
        <ConnectionBadge connected={connected} />
        {!connected && (
          <button
            type="button"
            onClick={onConnect}
            className="rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white"
          >
            Connect
          </button>
        )}
      </header>
      <div className="grid gap-5 p-5 sm:grid-cols-[minmax(0,1fr)_10rem] sm:p-7">
        <div className="min-w-0">
          <nav
            aria-label="Outlook settings"
            className="mb-4 flex flex-wrap gap-3 border-b border-neutral-200"
          >
            {tabs.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={tab === item}
                onClick={() => setTab(item)}
                className={`border-b-2 px-1 pb-2 text-xs font-semibold ${tab === item ? "border-accent text-neutral-900" : "border-transparent text-neutral-500 hover:text-neutral-900"}`}
              >
                {item}
              </button>
            ))}
          </nav>
          {tab === "Overview" && (
            <div className="space-y-3">
              <p className="text-sm leading-6 text-neutral-600">
                Choose which Outlook features to use for tender emails and
                deadline reminders.
              </p>
              <button
                type="button"
                onClick={() => setTab("Configuration")}
                className="rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Configure Outlook
              </button>
            </div>
          )}
          {tab === "Configuration" && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                try {
                  localStorage.setItem(storageKey, JSON.stringify(preferences));
                  setFeedback("saved");
                } catch {
                  setFeedback("error");
                }
              }}
            >
              <fieldset>
                <legend className="text-sm font-semibold">
                  Sync preferences
                </legend>
                {features.map(({ key, title, description }) => (
                  <label
                    key={key}
                    className="flex items-start gap-3 border-b border-neutral-100 py-3"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">
                        {title}
                      </span>
                      <span className="block text-xs text-neutral-500">
                        {description}
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      className="mt-1 size-4 shrink-0 accent-accent"
                      checked={preferences[key]}
                      onChange={(event) => {
                        setPreferences({
                          ...preferences,
                          [key]: event.currentTarget.checked,
                        });
                        setFeedback(null);
                      }}
                    />
                  </label>
                ))}
              </fieldset>
              <button
                type="submit"
                className="mt-4 rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Save preferences
              </button>
              {feedback && (
                <p
                  className="mt-2 text-xs"
                  role={feedback === "error" ? "alert" : "status"}
                >
                  {feedback === "saved"
                    ? "Preferences saved on this device."
                    : "Could not save preferences in this browser."}
                </p>
              )}
            </form>
          )}
          {tab === "Capabilities" && (
            <ul className="space-y-2">
              {features.map(({ key, title, description, icon: Icon }) => (
                <li
                  key={key}
                  className="flex gap-3 rounded-xl border border-neutral-200 p-3"
                >
                  <Icon size={16} className="shrink-0 text-blue-700" />
                  <div>
                    <b className="text-sm">{title}</b>
                    <p className="text-xs text-neutral-500">{description}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <aside className="space-y-3 rounded-2xl bg-neutral-50 p-4 text-xs">
          <dl className="space-y-3">
            <div>
              <dt className="text-neutral-500">Provider</dt>
              <dd className="font-semibold">Microsoft</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Category</dt>
              <dd className="font-semibold">Email &amp; calendar</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Sign-in</dt>
              <dd className="font-semibold">Demo</dd>
            </div>
          </dl>
          <p className="leading-5 text-neutral-600">
            Demo connection. No Microsoft sign-in or data sync.
          </p>
        </aside>
      </div>
    </dialog>
  );
}

import { PackCoverage } from "./PackCoverage";
import { SupplierCard } from "./SupplierCard";
import { specificationSuppliers } from "./specificationSuppliers";
import { getSourceText } from "../../shared/sourceStore";
import { useEffect, useMemo } from "react";
import { useState } from "react";
import {
  AlertTriangle,
  Building2,
  FileCheck2,
  FileText,
  Plus,
  Target,
} from "lucide-react";
import { InfoCard } from "./InfoCard";
import { SectionHeader } from "./ProjectSections";
import {
  TenderDocuments,
  AttachTenderFiles,
  type Tender,
  type TenderRegister,
} from "./TenderIntake";

const registerTabs = {
  "Contract Review": {
    key: "contractTerms",
    subtitle: "Review key terms, obligations and commercial exposure.",
    action: "Add contract term",
    label: "Contract term",
    detail: "Review notes",
    statuses: ["Reviewed", "Action required", "High risk"],
    empty: "No contract terms have been reviewed yet.",
  },
  "Missing Documents": {
    key: "documentChecklist",
    subtitle:
      "Track tender information and resolve missing submission documents.",
    action: "Add required document",
    label: "Document name",
    detail: "Notes",
    statuses: ["Missing", "Check with issuer", "Complete"],
    empty: "No additional references recorded.",
  },
  "Named Suppliers": {
    key: "suppliers",
    subtitle: "Products and contacts from the project specifications.",
    action: "Add supplier",
    label: "Supplier name",
    detail: "Product / specification",
    statuses: ["Proposed", "Contacted", "Confirmed"],
    empty: "No suppliers have been added.",
  },
} as const satisfies Record<
  string,
  {
    key: TenderRegister;
    subtitle: string;
    action: string;
    label: string;
    detail: string;
    statuses: readonly string[];
    empty: string;
  }
>;

const fieldClass =
  "mt-1 w-full rounded-xl border border-neutral-200 bg-white p-2 text-sm";
const buttonClass =
  "flex items-center gap-2 rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white";

export function TenderRegisters({
  tab,
  tender,
  onSave,
}: {
  tab: string;
  tender: Tender;
  onSave: (value: Tender) => boolean;
}) {
  const [texts, setTexts] = useState<Record<string, string>>({});
  useEffect(() => {
    let active = true;
    if (tab === "Named Suppliers") {
      setTexts({});
      void getSourceText(tender.id)
        .then((value) => {
          if (active) setTexts(value);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [tab, tender.id, tender.files]);
  const extracted = useMemo(
    () =>
      tab === "Named Suppliers"
        ? specificationSuppliers(tender.files, texts)
        : [],
    [tab, tender.files, texts],
  );
  const [editing, setEditing] = useState<string | null>(null);
  if (!Object.hasOwn(registerTabs, tab)) return null;
  const config = registerTabs[tab as keyof typeof registerTabs];
  const savedRows = (tender.registers?.[config.key] ?? []).filter(
    (row) =>
      config.key !== "documentChecklist" || !/^(index:|return:)/.test(row.id),
  );
  const rows =
    config.key === "suppliers"
      ? [
          ...savedRows,
          ...extracted.filter(
            (r) =>
              !savedRows.some(
                (s) =>
                  s.id === r.id ||
                  (s.name.toLowerCase() === r.name.toLowerCase() &&
                    s.detail === r.detail),
              ),
          ),
        ]
      : savedRows;
  const current = rows.find((row) => row.id === editing);
  const count = (status: string) =>
    rows.filter((row) => row.status === status).length;
  const Icon =
    config.key === "suppliers"
      ? Building2
      : config.key === "contractTerms"
        ? FileCheck2
        : FileText;
  const content = (
    <>
      <SectionHeader
        title={
          config.key === "documentChecklist" ? "Additional references" : tab
        }
        subtitle={config.subtitle}
        action={
          <button
            type="button"
            className={buttonClass}
            onClick={() => setEditing("new")}
          >
            <Plus size={15} />
            {config.action}
          </button>
        }
      />
      {config.key === "contractTerms" && (
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <InfoCard
            label="Terms reviewed"
            value={String(rows.length)}
            icon={FileCheck2}
          />
          <InfoCard
            label="Actions required"
            value={String(count("Action required"))}
            icon={AlertTriangle}
          />
          <InfoCard
            label="High risks"
            value={String(count("High risk"))}
            icon={Target}
          />
        </div>
      )}

      {editing && (
        <form
          key={editing}
          className="mb-4 grid gap-3 rounded-2xl border border-neutral-200 p-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const values = new FormData(event.currentTarget);
            const name = String(values.get("name") ?? "").trim();
            if (!name) return;
            const record = {
              id: current?.id ?? crypto.randomUUID(),
              name,
              detail: String(values.get("detail") ?? "").trim(),
              status:
                config.key === "suppliers"
                  ? ""
                  : String(values.get("status") ?? config.statuses[0]),
              ...(config.key === "suppliers"
                ? Object.fromEntries(
                    ["contact", "phone", "email", "website", "address"].map(
                      (key) => [key, String(values.get(key) ?? "").trim()],
                    ),
                  )
                : {}),
            };
            const existing = tender.registers?.[config.key] ?? [];
            const next =
              current && existing.some((row) => row.id === current.id)
                ? existing.map((row) => (row.id === current.id ? record : row))
                : [...existing, record];
            if (
              onSave({
                ...tender,
                registers: { ...tender.registers, [config.key]: next },
              })
            )
              setEditing(null);
          }}
        >
          <label className="text-xs font-semibold">
            {config.label}
            <input
              name="name"
              required
              className={fieldClass}
              defaultValue={current?.name}
            />
          </label>
          {config.key === "suppliers" ? (
            <label className="text-xs font-semibold">
              Contact person / details
              <input
                className={fieldClass}
                name="contact"
                defaultValue={current?.contact}
                placeholder="Contact name, email or phone"
              />
            </label>
          ) : (
            <label className="text-xs font-semibold">
              Status
              <select
                name="status"
                className={fieldClass}
                defaultValue={current?.status ?? config.statuses[0]}
              >
                {config.statuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>
          )}
          <label className="text-xs font-semibold sm:col-span-2">
            {config.detail}
            <textarea
              name="detail"
              rows={2}
              className={fieldClass}
              defaultValue={current?.detail}
            />
          </label>
          {config.key === "suppliers" &&
            (["phone", "email", "website", "address"] as const).map((key) => (
              <label key={key} className="text-xs font-semibold">
                {key[0].toUpperCase() + key.slice(1)}
                <input
                  name={key}
                  className={fieldClass}
                  defaultValue={current?.[key]}
                />
              </label>
            ))}
          <div className="flex gap-2">
            <button type="submit" className={buttonClass}>
              Save entry
            </button>
            <button
              type="button"
              className="px-3 text-xs"
              onClick={() => setEditing(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {!rows.length && (
        <p className="rounded-2xl border border-dashed border-neutral-200 p-4 text-sm text-neutral-500">
          {config.empty}
        </p>
      )}
      <div
        className={config.key === "suppliers" ? "supplier-grid" : "grid gap-3"}
      >
        {rows.map((row) =>
          config.key === "suppliers" ? (
            <SupplierCard
              key={row.id}
              row={row}
              onEdit={() => setEditing(row.id)}
              lookup
            />
          ) : (
            <article
              key={row.id}
              className={`flex flex-wrap items-start gap-3 rounded-2xl border p-4 ${row.status === "Missing" ? "border-rose-200 bg-rose-50/40" : "border-neutral-200"}`}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-neutral-100">
                <Icon size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <b className="block break-words text-xs">{row.name}</b>
                <p className="m-0 whitespace-pre-wrap break-words text-xs text-neutral-500">
                  {row.detail}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-xs ${row.status === "Missing" || row.status === "High risk" ? "bg-rose-50 text-rose-700" : ["Action required", "Check with issuer"].includes(row.status) ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}
              >
                {row.status}
              </span>
              <button
                type="button"
                className="rounded-lg border border-neutral-200 px-2 py-1 text-xs"
                onClick={() => setEditing(row.id)}
              >
                Edit
              </button>
            </article>
          ),
        )}
      </div>
      {config.key === "documentChecklist" && (
        <>
          <AttachTenderFiles tender={tender} onSave={onSave} />
          <TenderDocuments tender={tender} />
        </>
      )}
    </>
  );
  return config.key === "documentChecklist" ? (
    <PackCoverage tender={tender} onSave={onSave}>
      {content}
    </PackCoverage>
  ) : (
    content
  );
}

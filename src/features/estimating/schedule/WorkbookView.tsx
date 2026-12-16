import { useRef, useState } from "react";
import {
  CircleCheck,
  CircleX,
  ClipboardList,
  FileSpreadsheet,
  ListChecks,
  LoaderCircle,
  Scissors,
  Upload,
} from "lucide-react";
import {
  submitSowWorkbook,
  sowWorkbookSections,
  validateSowWorkbookTemplate,
  type SowSplit,
  type SowWorkbookSection,
} from "@/services/sowService";
import { ApplyNotice } from "./AllocationControls";
import type { AllocationEdits } from "./useAllocationEdits";

type WorkbookStatus = { kind: "info" | "success" | "error"; text: string };

/**
 * The Create Workbook form. The workspace keeps it, so the template, ticks and
 * status stay across tabs and split runs. New Split clears only the template, as before.
 */
export function useWorkbookForm(jobId: string) {
  const [template, setTemplate] = useState<File>();
  const [templateError, setTemplateError] = useState("");
  const [checked, setChecked] = useState<SowWorkbookSection[]>([
    ...sowWorkbookSections,
  ]);
  const [status, setStatus] = useState<WorkbookStatus | null>(null);
  const [building, setBuilding] = useState(false);

  /** A bad file is refused and the drop zone shows why. */
  async function pickTemplate(file: File) {
    setTemplateError("");
    const error = await validateSowWorkbookTemplate(file);
    if (error) {
      setTemplate(undefined);
      setTemplateError(error);
      return;
    }
    setTemplate(file);
  }

  function clearTemplate() {
    setTemplate(undefined);
    setTemplateError("");
  }

  function toggle(key: SowWorkbookSection, on: boolean) {
    setChecked((keys) =>
      sowWorkbookSections.filter((k) => (k === key ? on : keys.includes(k))),
    );
  }

  async function create() {
    if (building) return;
    if (!checked.length) {
      setStatus({
        kind: "error",
        text: "Select at least one workbook section to include.",
      });
      return;
    }
    if (!template) {
      setStatus({
        kind: "error",
        text: "Please upload a DCK Tender Workbook template (.xlsx).",
      });
      setTemplateError(
        "Please upload a DCK Tender Workbook template (.xlsx) before creating the workbook.",
      );
      return;
    }
    setBuilding(true);
    setStatus(null);
    try {
      const invalid = await validateSowWorkbookTemplate(template);
      if (invalid) throw new Error(invalid);
      setStatus({ kind: "info", text: "Generating workbook…" });
      await submitSowWorkbook(jobId, {
        template,
        // With every section ticked the backend builds them all.
        include:
          checked.length === sowWorkbookSections.length ? undefined : checked,
      });
      setStatus({ kind: "success", text: "Workbook downloaded" });
    } catch (err) {
      setStatus({
        kind: "error",
        text:
          err instanceof Error && err.message
            ? err.message
            : "Workbook generation failed",
      });
    } finally {
      setBuilding(false);
    }
  }

  return {
    template,
    templateError,
    setTemplateError,
    pickTemplate,
    clearTemplate,
    checked,
    toggle,
    status,
    building,
    create,
  };
}

export type WorkbookForm = ReturnType<typeof useWorkbookForm>;

/** Each section's label and its second line; Comp tabs and P.SUMS show counts. */
function sectionText(key: SowWorkbookSection, comps: number, psums: number) {
  switch (key) {
    case "wb-include-summary":
      return ["Tender Summary", "Project Summary tab"];
    case "wb-include-sow":
      return ["Client Pricing Document", "4. SoW sheet with rate links"];
    case "wb-include-comps":
      return ["Comparison Tabs", `${comps} tab${comps === 1 ? "" : "s"}`];
    case "wb-include-psums":
      return [
        "Provisional Sums",
        psums > 0
          ? `${psums} item${psums === 1 ? "" : "s"} found`
          : "P.SUMS tab",
      ];
    case "wb-include-sc":
      return ["SC Summary", "Subcontractor summary tab"];
    case "wb-include-links":
      return ["Rate Cross-links", "SOW rates linked to Comp tabs"];
  }
}

export function WorkbookView({
  split,
  form,
  edits,
}: {
  split: SowSplit;
  form: WorkbookForm;
  edits: AllocationEdits;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const trades = split.trades.filter((t) => t.id !== "unallocated");
  const psums = split.trades.reduce(
    (sum, t) =>
      sum +
      t.items.filter((i) => i.desc.toLowerCase().includes("provisional sum"))
        .length,
    0,
  );

  return (
    <div className="sow-content sow-workbook-view">
      <header className="sow-wb-head">
        <FileSpreadsheet size={22} aria-hidden="true" />
        <div>
          <h3>Create Tender Workbook</h3>
          <p>
            Generates a fully populated DCK Tender Workbook from the trade
            documents above — Tender Summary, client pricing document, Comp
            tabs, P.SUMS and SC Summary, all cross-linked and ready to price.
          </p>
        </div>
      </header>
      <ApplyNotice edits={edits} />

      <div className="sow-wb-body">
        <section className="sow-wb-section" aria-label="Workbook template">
          <h4>
            <ClipboardList size={14} /> Workbook Template
          </h4>
          {form.template ? (
            <div className="sow-rev-pill">
              <FileSpreadsheet size={15} />
              <strong className="sow-wb-name">{form.template.name}</strong>
              <button
                type="button"
                disabled={form.building}
                onClick={form.clearTemplate}
              >
                change
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                className={
                  "sow-rev-drop" +
                  (dragging ? " is-over" : "") +
                  (form.templateError ? " has-error" : "")
                }
                onClick={() => input.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const files = e.dataTransfer.files;
                  if (!files.length)
                    return form.setTemplateError("No file was dropped.");
                  if (files.length > 1)
                    return form.setTemplateError(
                      "Please drop only one template file.",
                    );
                  void form.pickTemplate(files[0]);
                }}
              >
                <Upload size={18} />
                <strong>Upload DCK Tender Workbook template (.xlsx)</strong>
                <small>Drop here or click to browse</small>
              </button>
              <p className="sow-wb-ems">
                or use{" "}
                <button
                  type="button"
                  onClick={() =>
                    edits.setNotice({
                      kind: "info",
                      text: "Opens the EMS template library",
                    })
                  }
                >
                  EMS template library ↗
                </button>
                <span aria-hidden="true">|</span>
                <span>EMS: standard template available</span>
              </p>
            </>
          )}
          <input
            ref={input}
            type="file"
            hidden
            aria-label="Workbook template file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => {
              const picked = e.target.files?.[0];
              e.target.value = "";
              if (picked) void form.pickTemplate(picked);
            }}
          />
          {form.templateError && (
            <small role="alert" className="sow-wb-error">
              <CircleX size={13} /> {form.templateError}
            </small>
          )}
        </section>

        <section className="sow-wb-section" aria-label="Include in workbook">
          <h4>
            <ListChecks size={14} /> Include in Workbook
          </h4>
          <div className="sow-wb-options">
            {sowWorkbookSections.map((key) => {
              const [label, sub] = sectionText(key, trades.length, psums);
              return (
                <label key={key}>
                  <input
                    type="checkbox"
                    name={key}
                    checked={form.checked.includes(key)}
                    disabled={form.building}
                    onChange={(e) => form.toggle(key, e.target.checked)}
                  />
                  <span>
                    <strong>{label}</strong>
                    <small>{sub}</small>
                  </span>
                </label>
              );
            })}
          </div>
        </section>

        <section className="sow-wb-section" aria-label="Trades to include">
          <h4>
            <Scissors size={14} /> Trades to Include
          </h4>
          <div className="sow-wb-trades">
            {trades.map((t) => (
              <span key={t.id}>
                {t.label}
                <small>{t.lineCount}</small>
              </span>
            ))}
          </div>
        </section>
      </div>

      <div className="sow-wb-run">
        <button
          type="button"
          className="sow-primary"
          disabled={form.building}
          onClick={() => void form.create()}
        >
          {form.building ? (
            <>
              <LoaderCircle
                size={14}
                className="animate-spin"
                aria-hidden="true"
              />{" "}
              Building workbook…
            </>
          ) : (
            <>
              <FileSpreadsheet size={14} /> Create &amp; Download Tender
              Workbook
            </>
          )}
        </button>
        {form.status && (
          <p
            className={"sow-wb-status " + form.status.kind}
            role={form.status.kind === "error" ? "alert" : "status"}
          >
            {form.status.kind === "success" && <CircleCheck size={14} />}
            {form.status.kind === "error" && <CircleX size={14} />}
            {form.status.text}
          </p>
        )}
      </div>
    </div>
  );
}

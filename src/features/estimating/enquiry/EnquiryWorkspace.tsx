import { use, useEffect, useRef } from "react";
import { toast } from "@/shared/toast";
import { downloadReport } from "../../../shared/office";
import { inPackage, packageTable } from "../schedule/packages";
import { makeEnquiries, saveWork } from "../work";
import { askAI } from "../../../shared/ai";
import { addDrawingSource, getSources } from "../../../shared/sourceStore";
import { projectRows, readTenders } from "../../projects/projectData";
import { readWork, readSchedule } from "../work";

// The reference workflow, its theme and the host bridge are served from public/enquiry/.
let documentRequest: Promise<string | null> | undefined;
function loadDocument() {
  documentRequest ??= Promise.all(
    ["reference.html", "theme.css", "bridge.js"].map((name) =>
      fetch("/enquiry/" + name).then((response) => {
        if (!response.ok) throw Error(name);
        return response.text();
      }),
    ),
  ).then(
    ([template, theme, bridge]) =>
      template
        .replace(
          /<link ([^>]*fonts\.googleapis[^>]*)>/,
          '<template id="enquiry-font"><link $1></template>',
        )
        .replace("</head>", () => "<style>" + theme + "</style></head>")
        .replace("<body>", '<body style="visibility:hidden">')
        .replace("</body>", () => "<script>" + bridge + "</script></body>"),
    () => {
      documentRequest = undefined;
      return null;
    },
  );
  return documentRequest;
}

export default function EnquiryWorkspace({
  id,
  example,
  summaryVisible,
  onBack,
  onView,
}: {
  id: string;
  example: boolean;
  summaryVisible: boolean;
  onBack: () => void;
  onView: (
    view: "Project register" | "Reference example" | "Project workspace",
  ) => void;
}) {
  const documentHtml = use(loadDocument());
  const frame = useRef<HTMLIFrameElement>(null);
  const storage =
    "autotender-enquiry-v1:" + id + (example ? ":example" : ":project");
  function send(message: unknown) {
    frame.current?.contentWindow?.postMessage(message, "*");
  }
  function applyTheme() {
    send({
      type: "theme",
      dark:
        document.documentElement.classList.contains("dark") ||
        !!document.querySelector(".dark"),
    });
  }
  function init() {
    const p = projectRows().find((p) => p.id === id),
      tender = readTenders().find((t) => t.id === id);
    const enquiries = readWork(id).enquiries;
    const facts = tender?.facts || {};
    const scheduleTrades = [
      ...new Set(
        readSchedule(id).flatMap((r) => [
          r.trade,
          ...(r.support || []).map((s) => s.trade),
        ]),
      ),
    ];
    const fact = (pattern: RegExp) =>
      Object.entries(facts).find(([key]) => pattern.test(key))?.[1].value || "";
    let state = null;
    try {
      state = JSON.parse(localStorage.getItem(storage) || "null");
    } catch {
      toast.error("Saved enquiry settings could not be read.");
    }
    send({
      type: "enquiry-init",
      example,
      state,
      project: {
        fields: {
          "p-name": p?.title || "",
          "p-client": p?.client || "",
          "p-budget": p?.value || "",
          "p-return": p?.deadline && p.deadline !== "-" ? p.deadline : "",
          "p-stage": p?.status || "Tender",
          "p-address": fact(/^project address/i),
          "p-arch": fact(/^architect$/i),
          "p-start": fact(/^(start date|start on site)$/i),
          "p-completion": fact(/^completion date$/i),
          "p-duration": fact(/^contract (period|duration)$/i),
          "p-contract": fact(/^(contract type|form of contract)$/i),
          "w-general": summaryVisible ? p?.scope || "" : "",
        },
        scheduleTrades,
        files: (tender?.files || []).map((f) => f.name),
        enquiries,
        trades: [
          ...new Set([...scheduleTrades, ...enquiries.map((q) => q.trade)]),
        ].filter((t) => t && t !== "Unassigned"),
      },
    });
    applyTheme();
  }
  useEffect(() => {
    let active = true;
    const receive = async (e: MessageEvent) => {
      if (
        !frame.current ||
        e.source !== frame.current.contentWindow ||
        e.origin !== "null"
      )
        return;
      const m = e.data;
      if (m?.type === "enquiry-toast" && typeof m.text === "string" && m.text) {
        const kind: "error" | "success" | "info" =
          m.kind === "error" || m.kind === "success" ? m.kind : "info";
        toast[kind](m.text.slice(0, 300));
        return;
      }
      if (m?.type === "enquiry-back") {
        onBack();
        return;
      }
      if (
        m?.type === "enquiry-view" &&
        ["Project register", "Reference example", "Project workspace"].includes(
          m.view,
        )
      ) {
        onView(m.view);
        return;
      }
      if (m?.type === "enquiry-save") {
        try {
          localStorage.setItem(storage, JSON.stringify(m.state));
        } catch {
          toast.error("Enquiry changes could not be saved on this device.");
        }
      } else if (m?.type === "enquiry-file" && !example) {
        const f = m.file;
        if (
          !(f instanceof File) ||
          !f.size ||
          !Number.isFinite(m.value) ||
          m.value < 0 ||
          typeof m.company !== "string" ||
          !m.company.trim() ||
          typeof m.trade !== "string"
        )
          return;
        try {
          await addDrawingSource(id + ":enquiry-quotes", f);
          const attachment = {
              name: f.name,
              size: f.size,
              lastModified: f.lastModified,
            },
            today = new Date().toLocaleDateString("en-GB");
          const record = {
            id: crypto.randomUUID(),
            trade: m.trade,
            recipient: m.company,
            body: "",
            status: "Received" as const,
            quote:
              new Intl.NumberFormat("en-GB", {
                style: "currency",
                currency: "GBP",
              }).format(m.value) +
              " - " +
              f.name,
            quoteFile: attachment,
            quoteDate: today,
            quoteValue: m.value,
          };
          saveWork(id, (w) => ({ ...w, enquiries: [...w.enquiries, record] }));
          if (active) send({ type: "file-stored", record });
        } catch {
          if (active)
            send({
              type: "file-error",
              text: "The quotation could not be stored on this device.",
            });
        }
      } else if (
        m?.type === "enquiry-trade-sheet" &&
        !example &&
        typeof m.trade === "string"
      ) {
        const items = readSchedule(id).filter((r) => inPackage(r, m.trade));
        if (items.length)
          downloadReport(m.trade + " - Schedule of Works", packageTable(items));
      } else if (m?.type === "enquiry-open-file" && !example) {
        try {
          const f = (await getSources(id + ":enquiry-quotes")).find(
            (f) =>
              f.name === m.file?.name &&
              f.size === m.file?.size &&
              f.lastModified === m.file?.lastModified,
          );
          if (!f) throw Error();
          const url = URL.createObjectURL(f),
            a = document.createElement("a");
          a.href = url;
          a.download = f.name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 2000);
        } catch {
          toast.error("The quotation file is unavailable on this device.");
        }
      } else if (
        m?.type === "enquiry-confirm" &&
        !example &&
        Array.isArray(m.contacts)
      ) {
        try {
          const project = projectRows().find((p) => p.id === id);
          for (const c of m.contacts)
            if (typeof c.trade === "string" && typeof c.recipient === "string")
              makeEnquiries(id, project?.title || "", [c.trade], c.recipient);
        } catch {
          toast.error(
            "The selected recipients could not be saved to the project register.",
          );
        }
      } else if (
        m?.type === "enquiry-export-chasing" &&
        Array.isArray(m.rows)
      ) {
        downloadReport("Enquiry tracking", [
          [
            "Trade",
            "Company",
            "Contact",
            "Email",
            "Sent",
            "Return",
            "Chaser 1",
            "Chaser 2",
            "Status",
            "Notes",
          ],
          ...m.rows.map((r: Record<string, string>) =>
            [
              "trade",
              "company",
              "name",
              "email",
              "sentDate",
              "returnDate",
              "chase1",
              "chase2",
              "status",
              "notes",
            ].map((key) => String(r[key] || "")),
          ),
        ]);
      } else if (m?.type === "enquiry-ai" && typeof m.prompt === "string") {
        try {
          const result = await askAI(
            m.action === "contact" ? "enquiry-contact" : "enquiry-quote",
            m.prompt,
          );
          if (active) send({ type: "ai-result", key: m.key, result });
        } catch (e) {
          if (active)
            send({
              type: "ai-result",
              key: m.key,
              error: e instanceof Error ? e.message : "AI unavailable",
            });
        }
      }
    };
    window.addEventListener("message", receive);
    const obs = new MutationObserver(applyTheme);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => {
      active = false;
      obs.disconnect();
      window.removeEventListener("message", receive);
    };
  }, [storage, onBack, onView]);
  if (documentHtml === null)
    return (
      <p role="alert">
        Enquiry Management could not be loaded. Reload the page to try again.
      </p>
    );
  return (
    <>
      <iframe
        ref={frame}
        title="Enquiry management workspace"
        srcDoc={documentHtml}
        onLoad={init}
        sandbox="allow-scripts allow-forms allow-modals allow-popups allow-downloads"
        className="enquiry-frame"
      />
    </>
  );
}

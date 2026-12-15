import { missingValue } from "./summaryFields";
import { sampleProjectSummary, sampleTerms } from "./reports";
import { SupplierCard } from "./SupplierCard";
import { QueryDraft } from "./QueryDraft";
import type React from "react";
import { motion } from "framer-motion";
import {
  Settings,
  AlertTriangle,
  Plus,
  FileCheck2,
  Target,
} from "lucide-react";
import { BidWritingSection } from "./BidWritingSection";
import { InfoCard } from "./InfoCard";

import { projects, type Project } from "./projectData";

export function ProjectSection({
  tab,
  project,
}: {
  tab: string;
  project: Project;
}) {
  if (tab === "Bid Writing") return <BidWritingSection />;
  if (tab === "Tender Summary")
    return <TenderSummarySection project={project} />;
  if (
    project !== projects[0] &&
    ["Contract Review", "Missing Documents", "Named Suppliers"].includes(tab)
  ) {
    return (
      <section className="card p-6">
        <SectionHeader
          title={tab}
          subtitle="No records are available for this project."
        />
      </section>
    );
  }
  if (tab === "Contract Review") return <ContractReviewSection />;
  if (tab === "Missing Documents") return <MissingDocumentsSection />;
  if (tab === "Named Suppliers") return <NamedSuppliersSection />;
  return <NamedSuppliersSection />;
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-display m-0 text-lg">{title}</h2>
        <p className="mb-0 mt-1 text-[11px] text-neutral-500">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

export function SummaryFields({ rows }: { rows: string[][] }) {
  return (
    <dl
      aria-label="Tender summary fields"
      className="divide-y divide-neutral-100"
    >
      {rows.map(([label, value]) => (
        <div className="py-4 first:pt-1" key={label}>
          <dt className="font-display text-sm font-bold">{label}</dt>
          <dd
            className={`mt-1 whitespace-pre-line break-words text-sm leading-relaxed ${value === missingValue ? "text-neutral-500" : ""}`}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function TenderSummarySection({ project }: { project: Project }) {
  return (
    <section className="card p-6">
      <SectionHeader
        title="Tender Summary"
        subtitle="Project details, contacts and contract requirements."
      />
      <SummaryFields rows={sampleProjectSummary(project)} />
    </section>
  );
}

const riskTone: Record<string, string> = {
  green: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  red: "bg-rose-50 text-rose-700",
  grey: "bg-neutral-100 text-neutral-600",
};
function ContractReviewSection() {
  const terms = sampleTerms;
  return (
    <section className="card p-6">
      <SectionHeader
        title="Contract Review"
        subtitle="AI-assisted review of key terms, obligations and commercial exposure."
        action={
          <button
            disabled
            title="Unavailable in this demo"
            className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-[10px] font-semibold"
          >
            <Settings className="size-4" />
            Review settings
          </button>
        }
      />
      <div className="mb-5 grid grid-cols-3 gap-3">
        <InfoCard
          label="Terms reviewed"
          value={String(terms.length)}
          icon={FileCheck2}
        />
        <InfoCard label="Actions required" value="2" icon={AlertTriangle} />
        <InfoCard label="High risks" value="1" icon={Target} />
      </div>
      <div className="space-y-3">
        {terms.map(([name, detail, state, risk, tone]) => (
          <motion.div
            whileHover={{ y: -2 }}
            key={name}
            className="flex flex-col gap-4 rounded-2xl border border-neutral-200 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <b className="text-xs">{name}</b>
              <p className="mb-0 mt-1 text-[11px] text-neutral-500">{detail}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-[9px] font-semibold ${riskTone[tone]}`}
              >
                {state}
              </span>
              <span
                className={`rounded-full px-2.5 py-1 text-[9px] font-semibold ${riskTone[tone]}`}
              >
                {risk}
              </span>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function MissingDocumentsSection() {
  const missing = ["Environmental Impact Assessment", "Geotechnical Report"];
  return (
    <section className="card p-6">
      <h2 className="font-display mb-4 text-lg font-bold">Missing Documents</h2>
      <ul className="list-disc space-y-2 pl-5 text-sm font-semibold">
        {missing.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
      <details className="mt-4">
        <summary className="cursor-pointer text-xs font-semibold text-neutral-500">
          Review checklist
        </summary>
        <QueryDraft project={projects[0][0]} missing={missing} />
      </details>
    </section>
  );
}

function NamedSuppliersSection() {
  const suppliers = [
    ["SteelCorp Industries", "Structural steel", "john.smith@steelcorp.com"],
    ["ConcreteMax Ltd", "Concrete supply", "sarah.jones@concretemax.com"],
    [
      "ElectroTech Solutions",
      "Electrical systems",
      "mike.wilson@electrotech.com",
    ],
    ["PlumbPro Services", "Plumbing & HVAC", "lisa.brown@plumbpro.com"],
  ] as const;
  return (
    <section className="card p-6">
      <SectionHeader
        title="Named Suppliers"
        subtitle="Preferred subcontractors and suppliers proposed for the tender."
        action={
          <button
            disabled
            title="Unavailable in this demo"
            className="flex items-center gap-2 rounded-xl bg-neutral-900 px-3 py-2 text-[10px] font-semibold text-white"
          >
            <Plus className="size-4" />
            Add supplier
          </button>
        }
      />
      <div className="supplier-grid">
        {suppliers.map(([name, detail, email]) => (
          <SupplierCard
            key={name}
            row={{ id: name, name, detail, email, status: "" }}
          />
        ))}
      </div>
    </section>
  );
}

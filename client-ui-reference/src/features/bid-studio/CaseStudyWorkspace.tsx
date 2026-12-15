import { useState } from "react";
import {
  Search,
  Type,
  Image,
  Grid2X2Plus,
  Globe2,
  ChartColumn,
  PanelsTopLeft,
  SquarePen,
} from "lucide-react";

export function CaseStudyWorkspace() {
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const editorTools = [
    [Search, "Search"],
    [Type, "Text"],
    [Image, "Images"],
    [Grid2X2Plus, "Layout"],
    [Globe2, "Research"],
    [ChartColumn, "Data"],
    [PanelsTopLeft, "Templates"],
    [SquarePen, "Edit"],
  ] as const;
  const toolOptions: Record<string, string[]> = {
    Search: [
      "Project evidence",
      "Company library",
      "Previous case studies",
      "Tender documents",
    ],
    Text: ["Heading", "Body text", "Quote", "Caption"],
    Images: [
      "Project photos",
      "Upload image",
      "Company library",
      "Image search",
    ],
    Layout: ["One column", "Two columns", "Image gallery", "Key facts"],
    Research: [
      "Search web",
      "Search project files",
      "Verify evidence",
      "Find statistics",
    ],
    Data: ["Key statistic", "Impact metric", "Timeline", "Outcome chart"],
    Templates: ["Social value", "Healthcare", "Education", "Commercial"],
    Edit: ["Page setup", "Brand colours", "Fonts", "Spacing"],
  };
  return (
    <div className="relative grid h-full min-h-0 gap-4 lg:grid-cols-[minmax(0,1fr)_76px]">
      <main className="editor-surface studio-scrollbar min-w-0 overflow-y-auto rounded-[24px] border border-neutral-200 bg-[#e7e5e1] p-5 shadow-inner sm:p-8">
        <article className="document-paper mx-auto min-h-[1120px] max-w-[800px] overflow-hidden bg-white shadow-[0_18px_55px_rgba(35,32,28,.18)]">
          <div className="relative h-[430px] overflow-hidden bg-gradient-to-br from-sky-200 via-blue-500 to-neutral-900">
            <div
              className="absolute inset-0 opacity-30"
              style={{
                backgroundImage:
                  "linear-gradient(25deg,transparent 35%,rgba(255,255,255,.6) 36%,transparent 38%),linear-gradient(145deg,transparent 52%,rgba(255,255,255,.35) 53%,transparent 55%)",
                backgroundSize: "90px 90px",
              }}
            />
            <div className="absolute right-7 top-7 text-4xl font-black tracking-tight text-white">
              DCK
            </div>
            <div className="absolute inset-x-0 bottom-0 bg-blue-600/90 px-8 py-5">
              <h1
                contentEditable
                suppressContentEditableWarning
                className="font-display m-0 text-4xl font-extrabold leading-tight text-white outline-none"
              >
                Broadwater Farm Job Club:
                <br />
                Building a Brighter Future
              </h1>
            </div>
          </div>
          <div className="grid grid-cols-[1.55fr_1fr] gap-5 p-7">
            <section
              contentEditable
              suppressContentEditableWarning
              className="text-[11px] leading-[1.45] text-neutral-700 outline-none"
            >
              <p className="mt-0 font-bold text-neutral-900">
                DCK had the privilege of attending the launch of the Broadwater
                Farm Job Club, an initiative aimed at empowering local residents
                and fostering economic growth within the community.
              </p>
              <p>
                Councillor Sarah Williams highlighted the importance of the job
                club in providing residents with the tools and resources to
                succeed.
              </p>
              <p>
                A range of organisations offered valuable insights into
                construction training, health and social care, retail,
                education, volunteering and youth programmes.
              </p>
              <p>
                DCK’s Managing Quantity Surveyor shared his journey into
                employment, giving attendees a firsthand account of the
                different construction roles available.
              </p>
              <p>
                The project team has fostered a collaborative approach by
                working closely with local agencies, project partners and
                residents.
              </p>
              <p>
                The event underscores the power of community engagement. DCK is
                proud to support this transformative journey and continue its
                commitment to the community.
              </p>
            </section>
            <aside className="space-y-3">
              {[
                "Community presentation",
                "Local conversations",
                "Employment support",
              ].map((label, i) => (
                <button
                  disabled
                  title="Unavailable in this demo"
                  key={label}
                  className={`group relative flex aspect-[1.3] w-full items-center justify-center overflow-hidden border-0 ${i === 0 ? "bg-gradient-to-br from-amber-100 via-blue-300 to-neutral-700" : i === 1 ? "bg-gradient-to-br from-blue-100 via-sky-400 to-neutral-800" : "bg-gradient-to-br from-rose-100 via-red-300 to-neutral-700"}`}
                >
                  <div className="absolute inset-0 bg-black/10 transition-colors group-hover:bg-black/20" />
                  <div className="relative flex flex-col items-center text-white">
                    <Image className="size-6" />
                    <span className="mt-2 text-[8px] font-semibold">
                      {label}
                    </span>
                  </div>
                </button>
              ))}
            </aside>
          </div>
          <footer className="flex items-center justify-between bg-neutral-900 px-7 py-4 text-white">
            <span className="text-[8px] font-bold uppercase tracking-[.18em] text-sky-400">
              Social value
            </span>
            <span className="text-[8px] text-neutral-400">
              CASE STUDY · DCK CONSTRUCTION
            </span>
          </footer>
        </article>
      </main>
      {activeTool && (
        <section className="absolute bottom-0 right-[92px] top-0 z-30 hidden w-[300px] overflow-hidden rounded-[22px] border border-neutral-200 bg-white shadow-[0_18px_60px_rgba(25,23,20,.18)] lg:flex lg:flex-col">
          <header className="flex items-center justify-between border-b border-neutral-100 p-4">
            <div>
              <b className="text-xs">{activeTool}</b>
              <p className="mb-0 mt-1 text-[9px] text-neutral-400">
                Edit your case study
              </p>
            </div>
            <button
              onClick={() => setActiveTool(null)}
              className="grid size-7 place-items-center rounded-lg text-neutral-500 hover:bg-neutral-100"
            >
              ×
            </button>
          </header>
          <div className="grid grid-cols-2 gap-2 p-3">
            {toolOptions[activeTool].map((option) => (
              <button
                disabled
                title="Unavailable in this demo"
                key={option}
                className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-left text-[9px] font-medium hover:border-violet-300 hover:bg-violet-50"
              >
                {option}
              </button>
            ))}
          </div>
        </section>
      )}
      <aside className="hidden flex-col items-center gap-3 lg:flex">
        <div className="flex w-full flex-col items-center gap-1 rounded-[22px] border border-neutral-200 bg-white p-2 shadow-[0_10px_30px_rgba(35,32,28,.08)]">
          {editorTools.map(([Icon, label]) => (
            <button
              onClick={() => setActiveTool((v) => (v === label ? null : label))}
              title={label}
              key={label}
              className={`grid size-10 place-items-center rounded-xl ${activeTool === label ? "bg-neutral-900 text-white" : "text-neutral-500 hover:bg-neutral-100"}`}
            >
              <Icon className="size-[17px]" />
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
}

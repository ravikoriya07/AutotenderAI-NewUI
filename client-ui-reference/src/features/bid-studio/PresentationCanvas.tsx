import { useState } from "react";
import {
  MoreHorizontal,
  Sparkles,
  Plus,
  Search,
  Type,
  Image,
  Grid2X2Plus,
  Globe2,
  ChartColumn,
  Film,
  PanelsTopLeft,
  SquarePen,
} from "lucide-react";

export function PresentationCanvas() {
  const slides = [
    "Why DCK Construction",
    "Our understanding",
    "Delivery approach",
    "Relevant experience",
    "Social value",
    "Programme certainty",
    "Value and benefits",
    "Mobilisation plan",
  ];
  const [selected, setSelected] = useState(0);
  const [activePresentationTool, setActivePresentationTool] = useState<
    string | null
  >(null);
  const presentationTools = [
    [Search, "Search"],
    [Type, "Text"],
    [Image, "Images"],
    [Grid2X2Plus, "Blocks"],
    [Globe2, "Web content"],
    [ChartColumn, "Charts"],
    [Film, "Media"],
    [PanelsTopLeft, "Templates"],
    [SquarePen, "Edit"],
  ] as const;
  const toolPanels: Record<
    string,
    { title: string; subtitle: string; items: string[] }
  > = {
    Search: {
      title: "Search assets",
      subtitle: "Find anything in this presentation.",
      items: [
        "Project evidence",
        "Tender content",
        "Company library",
        "Recent assets",
        "Brand elements",
        "Saved items",
      ],
    },
    Text: {
      title: "Add text",
      subtitle: "Add an editable text block.",
      items: [
        "Heading",
        "Subheading",
        "Body text",
        "Quote",
        "Number highlight",
        "Caption",
        "Callout",
        "Footnote",
        "Label",
      ],
    },
    Images: {
      title: "Images",
      subtitle: "Add project and company imagery.",
      items: [
        "Project photos",
        "Company library",
        "Upload image",
        "Image search",
        "People",
        "Buildings",
        "Textures",
        "Backgrounds",
        "Logos",
      ],
    },
    Blocks: {
      title: "Content blocks",
      subtitle: "Build slides from flexible sections.",
      items: [
        "Two columns",
        "Three columns",
        "Key statistic",
        "Feature cards",
        "Timeline",
        "Comparison",
        "Quote panel",
        "Image + text",
        "Process steps",
      ],
    },
    "Web content": {
      title: "Smart diagrams",
      subtitle: "Visualize your text with diagrams.",
      items: [
        "Semi circle road",
        "Target",
        "Minimal road",
        "Linear venn",
        "Linear venn filled",
        "Diamonds",
        "Minimal funnel",
        "Connected circles",
        "Concentric circles",
        "Funnel 3d",
        "Road",
        "Isometric building",
        "Isometric globe",
        "Isometric dashed squares",
        "Gears",
        "Pillar",
        "Orbit",
        "Venn diagram",
        "Chain",
        "Bullseye",
        "Ribbon arrows",
        "Ideas",
        "Inputs",
        "Quadrant",
      ],
    },
    Charts: {
      title: "Charts",
      subtitle: "Turn project data into clear visuals.",
      items: [
        "Column chart",
        "Bar chart",
        "Line chart",
        "Area chart",
        "Donut chart",
        "Pie chart",
        "Progress rings",
        "Waterfall",
        "Scatter plot",
      ],
    },
    Media: {
      title: "Media",
      subtitle: "Add engaging media to your slide.",
      items: [
        "Upload video",
        "Project video",
        "Embed link",
        "Audio",
        "Screen recording",
        "Animated graphic",
        "Video background",
        "Client interview",
        "Site walkthrough",
      ],
    },
    Templates: {
      title: "Slide templates",
      subtitle: "Start from an approved layout.",
      items: [
        "Title slide",
        "Executive summary",
        "Our approach",
        "Case study",
        "Programme",
        "Social value",
        "Team",
        "Key benefits",
        "Closing slide",
      ],
    },
    Edit: {
      title: "Edit slide",
      subtitle: "Adjust the selected slide.",
      items: [
        "Background",
        "Slide size",
        "Theme colours",
        "Brand fonts",
        "Spacing",
        "Transitions",
        "Speaker notes",
        "Accessibility",
        "Slide settings",
      ],
    },
  };
  const activePanel = activePresentationTool
    ? toolPanels[activePresentationTool]
    : null;
  return (
    <div className="relative grid h-full min-h-0 gap-4 lg:grid-cols-[190px_minmax(0,1fr)_76px]">
      <aside className="hidden min-h-0 flex-col overflow-hidden rounded-[24px] border border-neutral-200 bg-white shadow-[0_12px_35px_rgba(35,32,28,.06)] lg:flex">
        <div className="border-b border-neutral-100 p-4">
          <b className="text-xs">Slides</b>
          <p className="mb-0 mt-1 text-[9px] text-neutral-400">
            8 slides in this deck
          </p>
        </div>
        <button
          disabled
          title="Unavailable in this demo"
          className="mx-3 mt-3 flex items-center justify-center gap-2 rounded-xl bg-neutral-900 py-2.5 text-[10px] font-semibold text-white"
        >
          <Plus className="size-3.5" />
          New slide
        </button>
        <div className="studio-scrollbar mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
          {slides.map((s, i) => (
            <button
              onClick={() => setSelected(i)}
              key={s}
              className={`relative w-full rounded-xl border bg-white p-1.5 text-left transition-all ${selected === i ? "border-neutral-900 ring-2 ring-neutral-900/10" : "border-neutral-200 hover:border-neutral-400"}`}
            >
              <div className="relative aspect-video overflow-hidden rounded-lg bg-[#090909] p-2 text-white">
                <div className="absolute -right-5 -top-5 size-20 rounded-full bg-gradient-to-br from-blue-400 to-blue-950 blur-sm" />
                <span className="relative text-[5px] font-bold uppercase tracking-widest text-blue-400">
                  DCK
                </span>
                <b className="relative mt-2 block max-w-[75%] text-[7px] leading-tight">
                  {s}
                </b>
              </div>
              <div className="mt-1 flex items-center gap-2 px-1">
                <span
                  className={`grid size-4 place-items-center rounded text-[7px] font-bold ${selected === i ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-500"}`}
                >
                  {i + 1}
                </span>
                <span className="min-w-0 truncate text-[8px] text-neutral-500">
                  {s}
                </span>
              </div>
            </button>
          ))}
        </div>
      </aside>
      <main className="editor-surface studio-scrollbar min-w-0 overflow-y-auto rounded-[24px] border border-neutral-200 bg-[#e7e5e1] p-4 shadow-inner sm:p-6">
        <div className="mx-auto max-w-[1120px]">
          <div className="relative aspect-video overflow-hidden rounded-[18px] border-2 border-sky-500 bg-[#070707] p-8 text-white shadow-[0_24px_80px_rgba(0,0,0,.45)] sm:p-12">
            <div className="absolute inset-y-0 right-[-5%] w-[68%] rotate-[-7deg] rounded-[46%] bg-gradient-to-br from-blue-300 via-blue-700 to-[#1a0500] opacity-80" />
            <div className="absolute -right-20 -top-20 size-96 rounded-full bg-white/25 blur-3xl" />
            <div className="absolute bottom-[-30%] left-[24%] size-96 rounded-full bg-blue-700/40 blur-3xl" />
            <div className="relative flex h-full flex-col">
              <span
                contentEditable
                suppressContentEditableWarning
                className="text-[9px] font-bold uppercase tracking-[.22em] text-blue-400 outline-none"
              >
                NORTHBRIDGE CIVIC CENTRE
              </span>
              <h2
                contentEditable
                suppressContentEditableWarning
                className="font-display mt-10 max-w-[62%] text-4xl font-semibold leading-[1.02] outline-none sm:text-6xl"
              >
                Built to deliver
                <br />
                certainty.
              </h2>
              <p
                contentEditable
                suppressContentEditableWarning
                className="mt-5 max-w-[48%] text-[10px] leading-5 text-neutral-300 outline-none sm:text-sm"
              >
                Why DCK Construction is the right delivery partner for
                Northbridge Council.
              </p>
              <div className="mt-auto flex items-end justify-between">
                <span className="text-[8px] text-neutral-500">
                  DCK CONSTRUCTION · OCTOBER 2026
                </span>
                <div className="flex gap-2">
                  <span className="rounded-full bg-white px-4 py-2 text-[9px] font-semibold text-black">
                    £4.8m project
                  </span>
                  <span className="rounded-full bg-blue-500 px-4 py-2 text-[9px] font-semibold text-black">
                    42 weeks
                  </span>
                </div>
              </div>
            </div>
            <div className="absolute left-3 top-3 flex gap-1">
              <button
                disabled
                title="Unavailable in this demo"
                className="grid size-7 place-items-center rounded-md bg-[#252932] text-white"
              >
                <MoreHorizontal className="size-3.5" />
              </button>
              <button
                disabled
                title="Unavailable in this demo"
                className="grid size-7 place-items-center rounded-md bg-[#252932] text-sky-300"
              >
                <Sparkles className="size-3.5" />
              </button>
            </div>
          </div>
          <div className="mx-auto my-3 flex w-fit overflow-hidden rounded-xl border border-neutral-200 bg-white text-neutral-800 shadow-sm">
            <button
              disabled
              title="Unavailable in this demo"
              className="grid size-9 place-items-center border-r border-neutral-100"
            >
              <Plus className="size-4" />
            </button>
            <button
              disabled
              title="Unavailable in this demo"
              className="grid size-9 place-items-center border-r border-neutral-100 text-violet-600"
            >
              <Sparkles className="size-4" />
            </button>
            <button
              disabled
              title="Unavailable in this demo"
              className="grid size-9 place-items-center"
            >
              <PanelsTopLeft className="size-4" />
            </button>
          </div>
          <div className="relative aspect-video overflow-hidden rounded-[18px] border border-white/15 bg-[#140b08] p-10 text-white">
            <h3
              contentEditable
              suppressContentEditableWarning
              className="font-display text-3xl font-semibold outline-none"
            >
              Our delivery advantage
            </h3>
            <div className="mt-10 grid grid-cols-3 gap-3">
              {[
                ["96%", "Programme certainty"],
                ["92%", "Client satisfaction"],
                ["0", "Reportable incidents"],
              ].map((x) => (
                <div
                  key={x[1]}
                  className="rounded-xl border border-white/15 bg-black/30 p-5"
                >
                  <b className="text-2xl text-blue-400">{x[0]}</b>
                  <span className="mt-2 block text-[9px] text-neutral-400">
                    {x[1]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
      {activePanel && (
        <section className="absolute bottom-0 right-[92px] top-0 z-30 hidden w-[330px] overflow-hidden rounded-[22px] border border-neutral-200 bg-[#f7f7f8] shadow-[0_18px_60px_rgba(25,23,20,.18)] lg:flex lg:flex-col">
          <header className="flex items-start justify-between border-b border-neutral-200 bg-white px-4 py-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="grid size-6 place-items-center rounded-lg bg-neutral-100 text-neutral-700">
                  <Sparkles className="size-3.5" />
                </span>
                <b className="text-[13px]">{activePanel.title}</b>
              </div>
              <p className="mb-0 mt-1 text-[10px] text-neutral-500">
                {activePanel.subtitle}
              </p>
            </div>
            <button
              onClick={() => setActivePresentationTool(null)}
              aria-label="Close tools panel"
              className="grid size-7 place-items-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900"
            >
              ×
            </button>
          </header>
          <div className="studio-scrollbar min-h-0 flex-1 overflow-y-auto p-3">
            <h3 className="mb-3 mt-0 text-[11px] font-semibold text-neutral-700">
              {activePanel.title}
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {activePanel.items.map((item, i) => (
                <button
                  disabled
                  title="Unavailable in this demo"
                  key={item}
                  className="group flex min-h-[92px] flex-col items-center justify-center rounded-xl border border-neutral-200 bg-white px-2 py-3 text-center shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                >
                  <span className="relative mb-2 grid h-8 w-14 place-items-center text-blue-600">
                    <i
                      className={`absolute rounded-full border border-blue-300 ${i % 3 === 0 ? "h-3 w-12" : i % 3 === 1 ? "size-7" : "h-6 w-10 rotate-45"}`}
                    />
                    <i className="relative size-2 rounded-full bg-blue-600" />
                    <i className="absolute left-1 top-1/2 h-px w-12 bg-blue-200" />
                  </span>
                  <span className="text-[10px] leading-3 text-neutral-700">
                    {item}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
      <aside className="hidden flex-col items-center gap-3 lg:flex">
        <div className="flex w-full flex-col items-center gap-1 rounded-[22px] border border-neutral-200 bg-white p-2 shadow-[0_10px_30px_rgba(35,32,28,.08)]">
          {presentationTools.map(([Icon, label]) => (
            <button
              onClick={() =>
                setActivePresentationTool((current) =>
                  current === label ? null : label,
                )
              }
              title={label}
              aria-label={label}
              aria-pressed={activePresentationTool === label}
              key={label}
              className={`grid size-10 place-items-center rounded-xl transition-colors ${activePresentationTool === label ? "bg-neutral-900 text-white shadow-sm" : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"}`}
            >
              <Icon className="size-[17px]" strokeWidth={1.8} />
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
}

import React from "react";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronRight,
  ArrowLeft,
  FileText,
  MoreHorizontal,
  Plus,
  Download,
  FolderOpen,
  Search,
  Trash2,
} from "lucide-react";

type LibraryNode = {
  name: string;
  type: "folder" | "file";
  size?: string;
  modified?: string;
  owner?: string;
  children?: LibraryNode[];
};
const libraryTree: LibraryNode[] = [
  {
    name: "Northbridge Civic Centre",
    type: "folder",
    children: [
      {
        name: "1. TENDER DOCUMENTS",
        type: "folder",
        children: [
          {
            name: "Appendix A Drawings",
            type: "folder",
            children: [
              {
                name: "1310_T Alteration",
                type: "folder",
                children: [
                  {
                    name: "1310_T_A 100 Demolition Plans",
                    type: "folder",
                    children: [
                      { name: "Superseded", type: "folder", children: [] },
                      {
                        name: "A_100 Demolition Basement Plan.pdf",
                        type: "file",
                        size: "284 KB",
                        modified: "21 Oct 2026",
                        owner: "Ramil Veliiev",
                      },
                      {
                        name: "A_101 Demolition Ground Floor Plan_revE.pdf",
                        type: "file",
                        size: "312 KB",
                        modified: "21 Oct 2026",
                        owner: "Ramil Veliiev",
                      },
                      {
                        name: "A_102 Demolition First Floor Plan.pdf",
                        type: "file",
                        size: "296 KB",
                        modified: "20 Oct 2026",
                        owner: "Alex Lewis",
                      },
                      {
                        name: "A_103 Demolition Second Floor Plan.pdf",
                        type: "file",
                        size: "301 KB",
                        modified: "20 Oct 2026",
                        owner: "Alex Lewis",
                      },
                    ],
                  },
                ],
              },
            ],
          },
          { name: "Appendix B MEP", type: "folder", children: [] },
          { name: "Appendix C ITC AV", type: "folder", children: [] },
          { name: "Appendix D PCI Information", type: "folder", children: [] },
          {
            name: "Appendix E Contract Amendments",
            type: "folder",
            children: [],
          },
          { name: "Schedules", type: "folder", children: [] },
          {
            name: "Specification",
            type: "folder",
            children: [
              {
                name: "NBS Specification.pdf",
                type: "file",
                size: "8.4 MB",
                modified: "18 Oct 2026",
                owner: "Maya Khan",
              },
            ],
          },
          { name: "Surveys", type: "folder", children: [] },
          {
            name: "1310 40 Cumberland Rd CDP Employer Requirements RevA.pdf",
            type: "file",
            size: "177 KB",
            modified: "16 Oct 2026",
            owner: "Maya Khan",
          },
          {
            name: "1310_Drawing Register_250227.pdf",
            type: "file",
            size: "371 KB",
            modified: "15 Oct 2026",
            owner: "Ramil Veliiev",
          },
        ],
      },
    ],
  },
  {
    name: "Riverside Health Campus",
    type: "folder",
    children: [
      { name: "Tender documents", type: "folder", children: [] },
      { name: "Drawings", type: "folder", children: [] },
      { name: "Specifications", type: "folder", children: [] },
    ],
  },
  {
    name: "Meridian Logistics Hub",
    type: "folder",
    children: [
      { name: "Tender documents", type: "folder", children: [] },
      { name: "Commercial", type: "folder", children: [] },
    ],
  },
  {
    name: "Broadwater Farm Job Club",
    type: "folder",
    children: [
      { name: "Case study assets", type: "folder", children: [] },
      { name: "Social value evidence", type: "folder", children: [] },
    ],
  },
  {
    name: "Company Library",
    type: "folder",
    children: [
      { name: "Policies", type: "folder", children: [] },
      { name: "Approved content", type: "folder", children: [] },
      { name: "Templates", type: "folder", children: [] },
    ],
  },
];
export function Documents() {
  const [path, setPath] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [activeFile, setActiveFile] = useState<LibraryNode | null>(null);
  const current = path.reduce<LibraryNode[]>(
    (items, part) => items.find((item) => item.name === part)?.children ?? [],
    libraryTree,
  );
  const visible = current.filter((item) =>
    item.name.toLowerCase().includes(query.toLowerCase()),
  );
  const allSelected =
    visible.length > 0 && visible.every((item) => selected.includes(item.name));
  const open = (item: LibraryNode) => {
    if (item.type === "folder") {
      setPath((value) => [...value, item.name]);
      setSelected([]);
      setActiveFile(null);
    } else setActiveFile(item);
  };
  const toggle = (name: string) =>
    setSelected((value) =>
      value.includes(name)
        ? value.filter((item) => item !== name)
        : [...value, name],
    );
  return (
    <div className="file-library card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-neutral-200 p-4 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
          {path.length > 0 && (
            <button
              onClick={() => {
                setPath((value) => value.slice(0, -1));
                setSelected([]);
                setActiveFile(null);
              }}
              className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-2 text-[10px] font-semibold text-neutral-500 hover:bg-neutral-100"
            >
              <ArrowLeft className="size-3.5" />
              Back
            </button>
          )}
          <button
            onClick={() => {
              setPath([]);
              setSelected([]);
              setActiveFile(null);
            }}
            className="shrink-0 text-[10px] text-neutral-400 hover:text-blue-600"
          >
            Library
          </button>
          {path.map((part, index) => (
            <React.Fragment key={`${part}-${index}`}>
              <ChevronRight className="size-3 shrink-0 text-neutral-300" />
              <button
                onClick={() => {
                  setPath((value) => value.slice(0, index + 1));
                  setSelected([]);
                  setActiveFile(null);
                }}
                className={`shrink-0 text-[10px] ${index === path.length - 1 ? "font-bold text-neutral-900" : "text-neutral-400 hover:text-blue-600"}`}
              >
                {part}
              </button>
            </React.Fragment>
          ))}
        </div>
        <div className="relative w-full lg:w-72">
          <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-neutral-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search this folder..."
            className="h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-9 pr-3 text-[10px] outline-none focus:border-blue-500"
          />
        </div>
        <button
          disabled
          title="Unavailable in this demo"
          className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 text-[10px] font-semibold text-white"
        >
          <Plus className="size-4" />
          New
        </button>
      </div>
      <div className="flex min-h-11 items-center gap-2 border-b border-neutral-200 bg-neutral-50 px-4">
        <span className="text-[9px] text-neutral-400">
          {selected.length
            ? `${selected.length} selected`
            : `${visible.length} items`}
        </span>
        <div className="ml-auto flex gap-2">
          <button
            disabled
            title="Unavailable in this demo"
            className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-[9px] font-semibold disabled:opacity-40"
          >
            <Download className="size-3.5" />
            Download
          </button>
          <button
            disabled
            title="Unavailable in this demo"
            className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-[9px] font-semibold disabled:opacity-40"
          >
            <FolderOpen className="size-3.5" />
            Move
          </button>
          <button
            disabled
            title="Unavailable in this demo"
            className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-[9px] font-semibold text-rose-600 disabled:opacity-40"
          >
            <Trash2 className="size-3.5" />
            Delete
          </button>
        </div>
      </div>
      <div
        className={`grid min-h-[520px] ${activeFile ? "xl:grid-cols-[minmax(0,1fr)_330px]" : ""}`}
      >
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="border-b border-neutral-200 text-[9px] text-neutral-400">
                <th className="w-11 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={() =>
                      setSelected(
                        allSelected ? [] : visible.map((item) => item.name),
                      )
                    }
                  />
                </th>
                <th className="px-2 py-3 font-medium">Name</th>
                <th className="w-28 px-3 py-3 font-medium">File size</th>
                <th className="w-36 px-3 py-3 font-medium">Last modified</th>
                <th className="w-36 px-3 py-3 font-medium">Modified by</th>
                <th className="w-16 px-3 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((item, index) => (
                <motion.tr
                  initial={{ opacity: 0, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.018, 0.16) }}
                  onDoubleClick={() => open(item)}
                  key={item.name}
                  className={`group border-b border-neutral-100 text-[10px] hover:bg-blue-50/60 ${selected.includes(item.name) ? "bg-blue-50" : ""}`}
                >
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selected.includes(item.name)}
                      onChange={() => toggle(item.name)}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </td>
                  <td className="px-2 py-3">
                    <button
                      onClick={() => open(item)}
                      className="flex max-w-[560px] items-center gap-3 text-left"
                    >
                      <span
                        className={`grid size-8 shrink-0 place-items-center rounded-lg ${item.type === "folder" ? "bg-blue-50 text-blue-600" : "bg-rose-50 text-rose-600"}`}
                      >
                        {item.type === "folder" ? (
                          <FolderOpen className="size-4" />
                        ) : (
                          <FileText className="size-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <b className="block truncate text-[10px] text-neutral-800">
                          {item.name}
                        </b>
                        {item.type === "folder" && (
                          <span className="mt-0.5 block text-[8px] text-neutral-400">
                            {item.children?.length ?? 0} items
                          </span>
                        )}
                      </div>
                    </button>
                  </td>
                  <td className="px-3 py-3 text-neutral-400">
                    {item.size ?? "—"}
                  </td>
                  <td className="px-3 py-3 text-neutral-400">
                    {item.modified ?? "—"}
                  </td>
                  <td className="px-3 py-3 text-neutral-400">
                    {item.owner ?? "—"}
                  </td>
                  <td className="px-3 py-3">
                    <button
                      disabled
                      title="Unavailable in this demo"
                      className="grid size-8 place-items-center rounded-lg text-neutral-400 opacity-0 hover:bg-neutral-100 group-hover:opacity-100"
                    >
                      <MoreHorizontal className="size-4" />
                    </button>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
          {!visible.length && (
            <div className="grid min-h-80 place-items-center text-center">
              <div>
                <Search className="mx-auto size-7 text-neutral-300" />
                <b className="mt-3 block text-sm">Nothing found</b>
                <p className="text-[10px] text-neutral-400">
                  Try another search in this folder.
                </p>
              </div>
            </div>
          )}
        </div>
        <AnimatePresence>
          {activeFile && (
            <motion.aside
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="border-l border-neutral-200 bg-white"
            >
              <div className="flex items-start justify-between border-b border-neutral-100 p-5">
                <div>
                  <span className="text-[8px] font-semibold uppercase tracking-[.14em] text-blue-600">
                    File details
                  </span>
                  <h3 className="font-display mb-0 mt-2 text-sm">
                    {activeFile.name}
                  </h3>
                </div>
                <button
                  onClick={() => setActiveFile(null)}
                  className="grid size-8 place-items-center rounded-lg bg-neutral-100 text-neutral-500"
                >
                  ×
                </button>
              </div>
              <div className="p-5">
                <div className="grid h-36 place-items-center rounded-2xl bg-gradient-to-br from-slate-100 to-blue-50">
                  <FileText className="size-9 text-blue-600" />
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  {[
                    ["Type", "PDF document"],
                    ["Size", activeFile.size ?? "—"],
                    ["Modified", activeFile.modified ?? "—"],
                    ["Owner", activeFile.owner ?? "—"],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-neutral-50 p-3">
                      <span className="block text-[8px] text-neutral-400">
                        {label}
                      </span>
                      <b className="mt-1 block text-[9px]">{value}</b>
                    </div>
                  ))}
                </div>
                <button
                  disabled
                  title="Unavailable in this demo"
                  className="mt-5 w-full rounded-xl bg-blue-600 py-3 text-[10px] font-semibold text-white"
                >
                  Open document
                </button>
                <button
                  disabled
                  title="Unavailable in this demo"
                  className="mt-2 w-full rounded-xl border border-neutral-200 bg-white py-3 text-[10px] font-semibold"
                >
                  <Download className="mr-1.5 inline size-3.5" />
                  Download
                </button>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

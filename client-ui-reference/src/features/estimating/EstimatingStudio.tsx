import { changePage } from "../../shared/changePage";
import { Assistant } from "../../shared/Assistant";
import { ModuleChat } from "../../shared/ModuleChat";
import { useRoleAccess } from "../settings/roleAccess";
import { readWork } from "./work";
import { useState } from "react";
import { ClipboardList, Ruler, Mail, ArrowUpRight } from "lucide-react";
import { TenderLessons, type LessonContext } from "../projects/TenderLessons";
import { EstimatingPanels, type Section } from "./EstimatingPanels";
const menuCards = [
  { name: "Schedule of Works", icon: ClipboardList },
  { name: "Quantity Takeoff", icon: Ruler },
  { name: "Enquiry Management", icon: Mail },
] as const;
export function EstimatingStudio({
  onBack,
  project,
}: {
  onBack: () => void;
  project: LessonContext & { id: string };
}) {
  const [section, setSection] = useState<Section | null>(null);
  const { can } = useRoleAccess();
  return (
    <>
      {section ? (
        <EstimatingPanels
          key={section}
          id={project.id}
          title={project.title}
          section={section}
          openEnquiries={() =>
            changePage(() => setSection("Enquiry Management"))
          }
          onBack={() => changePage(() => setSection(null), "back")}
        />
      ) : (
        <section>
          <Assistant focus={project.id} />
          <button className="action-secondary" onClick={onBack}>
            ← Project overview
          </button>
          <div className="my-5">
            <p className="m-0 text-xs text-neutral-500">{project.title}</p>
            <h2 className="font-display my-1 text-3xl">Estimating</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {menuCards.map(({ name, icon: Icon }) => {
              return (
                <button
                  key={name}
                  onClick={() => changePage(() => setSection(name))}
                  className="card group flex min-h-36 flex-col justify-between p-5 text-left hover:border-blue-300"
                >
                  <Icon className="size-8 rounded-lg bg-blue-50 p-1.5 text-blue-700" />
                  <span className="flex items-center justify-between font-semibold">
                    {name}
                    <ArrowUpRight size={16} />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
      {section && (section !== "Quantity Takeoff" || !can("viewDocuments")) && (
        <ModuleChat
          name={section}
          project={project.title}
          details={
            section === "Enquiry Management"
              ? () => {
                  const rows = readWork(project.id).enquiries;
                  return [
                    "Project register: " + rows.length + " enquiries",
                    ...rows
                      .slice(0, 80)
                      .map((r) =>
                        [r.trade, r.recipient, r.status]
                          .filter(Boolean)
                          .join(" · "),
                      ),
                  ].join("\n");
                }
              : undefined
          }
        />
      )}
      {section !== "Quantity Takeoff" && (
        <div className="fixed bottom-16 right-4 z-40 sm:bottom-5 sm:right-6">
          <TenderLessons {...project} section="Estimating" />
        </div>
      )}
    </>
  );
}

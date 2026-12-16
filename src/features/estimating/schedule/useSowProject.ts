import { useEffect, useState } from "react";
import {
  fetchSowProjectFiles,
  fetchSowSupportingDocuments,
  type SowProjectFiles,
  type SowSupportingDocuments,
} from "@/services/sowService";

export type SowProjectData = {
  /** null while loading. */
  project: SowProjectFiles | null;
  /** null while loading. */
  supporting: SowSupportingDocuments | null;
  supportingError: string;
};

const noFiles: SowProjectFiles = { files: [], projectName: "", client: "" };
const noDocuments: SowSupportingDocuments = { specifications: [], drawings: [] };

/** Loads the project's schedules and supporting documents for the job id in the URL. */
export function useSowProject(jobId: string): SowProjectData {
  const [data, setData] = useState<SowProjectData & { jobId: string }>({
    jobId,
    project: null,
    supporting: null,
    supportingError: "",
  });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const update = (patch: Partial<SowProjectData>) =>
      setData((old) => (old.jobId === jobId ? { ...old, ...patch } : old));
    setData({ jobId, project: null, supporting: null, supportingError: "" });

    fetchSowProjectFiles(jobId, signal)
      .then((project) => update({ project }))
      .catch(() => {
        if (!signal.aborted) update({ project: noFiles });
      });

    fetchSowSupportingDocuments(jobId, signal)
      .then((supporting) => update({ supporting }))
      .catch(() => {
        if (!signal.aborted)
          update({
            supporting: noDocuments,
            supportingError: "Could not load specifications and drawings.",
          });
      });

    return () => controller.abort();
  }, [jobId]);

  return data.jobId === jobId
    ? data
    : { project: null, supporting: null, supportingError: "" };
}

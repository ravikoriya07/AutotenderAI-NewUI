import { useEffect, useState } from "react";
import {
  listProjectPage,
  type ProjectListItem,
} from "../../services/projectService";

const lookupPageSize = 50;

type Lookup = {
  id: string | null;
  attempt: number;
  item: ProjectListItem | null;
  status: "idle" | "loading" | "found" | "missing" | "error";
};

/**
 * Finds one project for a link opened directly (/projects/{id}).
 * There is no project details API yet, so this pages through /projects/list.
 */
export function useProjectLookup(id: string | null) {
  const [attempt, setAttempt] = useState(0);
  const [lookup, setLookup] = useState<Lookup>({
    id: null,
    attempt: 0,
    item: null,
    status: "idle",
  });
  const current =
    lookup.id === id && lookup.attempt === attempt
      ? lookup
      : { id, attempt, item: null, status: id ? "loading" : "idle" };

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    const find = async () => {
      for (let page = 1; ; page++) {
        const result = await listProjectPage(
          { page, limit: lookupPageSize },
          controller.signal,
        );
        const item = result.projects.find((project) => project.id === id);
        if (item) return item;
        if (!result.projects.length || page >= result.totalPages) return null;
      }
    };
    find()
      .then((item) =>
        setLookup({
          id,
          attempt,
          item,
          status: item ? "found" : "missing",
        }),
      )
      .catch(() => {
        if (!controller.signal.aborted)
          setLookup({ id, attempt, item: null, status: "error" });
      });
    return () => controller.abort();
  }, [id, attempt]);

  return {
    item: current.item,
    status: current.status as Lookup["status"],
    retry: () => setAttempt((value) => value + 1),
  };
}

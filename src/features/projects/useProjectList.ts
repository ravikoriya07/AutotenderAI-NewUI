import { useEffect, useState } from "react";
import {
  listProjectPage,
  type ProjectListItem,
  type ProjectListParams,
} from "../../services/projectService";

export const projectsPageSize = 12;

type ListState = {
  key: string;
  projects: ProjectListItem[];
  page: number;
  done: boolean;
  status: "loading" | "idle" | "error";
};

const startState = (key: string): ListState => ({
  key,
  projects: [],
  page: 0,
  done: false,
  status: "loading",
});

/** Loads /projects/list one page at a time; a new filter starts again at page 1. */
export function useProjectList(
  status: ProjectListParams["status"],
  outcome: ProjectListParams["outcome"],
) {
  const key = `${status ?? ""}|${outcome ?? ""}`;
  const [state, setState] = useState(() => startState(key));
  const [request, setRequest] = useState({ key, page: 1, attempt: 0 });
  if (request.key !== key) {
    setRequest({ key, page: 1, attempt: 0 });
    setState(startState(key));
  }

  useEffect(() => {
    const controller = new AbortController();
    const [requestStatus, requestOutcome] = request.key.split("|");
    setState((current) =>
      current.key === request.key ? { ...current, status: "loading" } : current,
    );
    listProjectPage(
      {
        page: request.page,
        limit: projectsPageSize,
        status: (requestStatus || undefined) as ProjectListParams["status"],
        outcome: (requestOutcome || undefined) as ProjectListParams["outcome"],
      },
      controller.signal,
    )
      .then((result) =>
        setState((current) => {
          if (current.key !== request.key) return current;
          const known = new Set(current.projects.map(({ id }) => id));
          const added = result.projects.filter(({ id }) => !known.has(id));
          return {
            key: current.key,
            projects:
              request.page === 1
                ? result.projects
                : [...current.projects, ...added],
            page: request.page,
            done: !result.projects.length || request.page >= result.totalPages,
            status: "idle",
          };
        }),
      )
      .catch(() => {
        if (controller.signal.aborted) return;
        setState((current) =>
          current.key === request.key
            ? { ...current, status: "error" }
            : current,
        );
      });
    return () => controller.abort();
  }, [request]);

  return {
    projects: state.projects,
    loading: state.status === "loading",
    error: state.status === "error",
    done: state.done,
    page: state.page,
    loadMore: () => {
      if (state.status === "idle" && !state.done)
        setRequest({ key, page: state.page + 1, attempt: 0 });
    },
    retry: () =>
      setRequest((current) => ({ ...current, attempt: current.attempt + 1 })),
  };
}

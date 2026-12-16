import { useCallback, useEffect, useState } from "react";
import {
  clearSavedObjects,
  exportSavedObjects,
  loadSavedObjects,
  newSavedId,
  storeSavedObjects,
  validateObjectForm,
  type SavedObject,
} from "./savedObjects";
import type { Notify } from "./useAutoCount";

/**
 * What a result does to the save form, like the live app: a new analysis
 * empties it and un-picks the saved item, Floor Area only empties it, an add
 * (match, highlight, door, window, wall, room) keeps what was typed.
 */
export type ResultForm = "new" | "floor" | "add";

/** What the last analysis gives a new saved item (the rest comes from the form). */
export type SavedDraft = Pick<
  SavedObject,
  | "count"
  | "analysisKind"
  | "totalWallLengthM"
  | "totalAreaM2"
  | "canvasSnapshot"
>;

/**
 * Saved items of the open drawing, as in the live app: an Object ID / name
 * form saves the last analysis, the list is kept in this browser per drawing,
 * one item can be picked to highlight it, and the list exports as JSON.
 */
export function useSavedItems({
  jobId,
  path,
  notify,
}: {
  jobId: string;
  path: string;
  notify: Notify;
}) {
  const [items, setItems] = useState<SavedObject[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [objectId, setObjectIdState] = useState("");
  const [objectName, setObjectNameState] = useState("");
  const [errors, setErrors] = useState<{
    objectId?: string;
    objectName?: string;
  }>({});

  useEffect(() => {
    setItems(loadSavedObjects(jobId, path));
    setPicked(null);
    setExpanded(null);
  }, [jobId, path]);

  // Typing in a field clears its error, like the live app.
  const setObjectId = useCallback((v: string) => {
    setObjectIdState(v);
    setErrors((e) => (e.objectId ? { ...e, objectId: undefined } : e));
  }, []);
  const setObjectName = useCallback((v: string) => {
    setObjectNameState(v);
    setErrors((e) => (e.objectName ? { ...e, objectName: undefined } : e));
  }, []);

  /** Empty Object ID / name and their errors. */
  const clearForm = useCallback(() => {
    setObjectIdState("");
    setObjectNameState("");
    setErrors({});
  }, []);
  /** A new result: empty form, nothing picked or open (live app). */
  const resetForm = useCallback(() => {
    clearForm();
    setPicked(null);
    setExpanded(null);
  }, [clearForm]);

  /**
   * Save the last analysis, checked in the live app's order: an open drawing,
   * the form, a result to save, then a valid count (`invalid` is its message).
   */
  const save = useCallback(
    (draft: SavedDraft | null, nothing: string, invalid?: string) => {
      if (!jobId || !path) {
        notify("error", "Nothing to save. Run Analyze first.");
        return;
      }
      const errs = validateObjectForm(objectId, objectName);
      setErrors(errs);
      if (errs.objectId || errs.objectName) return;
      if (!draft) {
        notify("error", nothing);
        return;
      }
      if (invalid) {
        notify("error", invalid);
        return;
      }
      const entry: SavedObject = {
        v: 1,
        id: newSavedId(),
        objectId: objectId.trim(),
        objectName: objectName.trim(),
        savedAt: Date.now(),
        ...draft,
      };
      const next = [...loadSavedObjects(jobId, path), entry];
      storeSavedObjects(jobId, path, next);
      setItems(next);
      setObjectIdState("");
      setObjectNameState("");
      setErrors({});
      notify("success", "Object saved.");
    },
    [jobId, path, objectId, objectName, notify],
  );

  const clear = useCallback(() => {
    if (jobId && path) clearSavedObjects(jobId, path);
    setItems([]);
    resetForm();
  }, [jobId, path, resetForm]);

  const exportAll = useCallback(() => {
    if (!jobId || !path || !items.length) return;
    exportSavedObjects(jobId, path, items);
    notify("success", "Export started.");
  }, [jobId, path, items, notify]);

  return {
    items,
    picked,
    /** Tapping the picked item again un-picks it. */
    pick: (id: string) => setPicked((p) => (p === id ? null : id)),
    unpick: () => setPicked(null),
    expanded,
    toggleExpanded: (id: string) => setExpanded((p) => (p === id ? null : id)),
    objectId,
    objectName,
    setObjectId,
    setObjectName,
    errors,
    resetForm,
    clearForm,
    save,
    clear,
    exportAll,
  };
}

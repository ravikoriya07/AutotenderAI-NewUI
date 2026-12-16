import type { FacadeResponse } from "@/services/facadeAnalyzerService";
import type { RoomFinderResponse } from "@/services/roomFinderService";
import type { WallFinderResponse } from "@/services/wallFinderService";
import { FacadeOverlay } from "./FacadeOverlay";
import { FloorOverlay } from "./FloorOverlay";
import { MatchOverlay } from "./MatchOverlay";
import type { CommittedRoi, FloorExtraction, MatchResult } from "./qtoStorage";
import { RoomOverlay } from "./RoomOverlay";
import { savedKind, type SavedObject } from "./savedObjects";
import { WallOverlay } from "./WallOverlay";

const none = () => {};

/**
 * Every saved item of the drawing, on one page, like the live app: drawn in
 * its analysis' colours without a region or ×. The one picked in Saved items
 * is drawn last, with its region, highlighted.
 */
export function SavedOverlay({
  page,
  k,
  items,
  picked,
}: {
  page: number;
  k: number;
  items: SavedObject[];
  picked: string | null;
}) {
  const ordered = [
    ...items.filter((o) => o.id !== picked),
    ...items.filter((o) => o.id === picked),
  ];
  return (
    <>
      {ordered.map((o) => {
        const mode = o.id === picked ? "picked" : "plain";
        const snap = o.canvasSnapshot;
        const common = {
          page,
          k,
          roi: null,
          removable: false,
          onRemove: none,
          saved: mode,
        } as const;
        switch (savedKind(o)) {
          case "walls":
            return (
              <WallOverlay
                {...common}
                key={o.id}
                result={snap as CommittedRoi & { response: WallFinderResponse }}
              />
            );
          case "rooms":
            return (
              <RoomOverlay
                {...common}
                key={o.id}
                result={snap as CommittedRoi & { response: RoomFinderResponse }}
              />
            );
          case "facade":
            return (
              <FacadeOverlay
                {...common}
                key={o.id}
                result={snap as CommittedRoi & { response: FacadeResponse }}
              />
            );
          case "floor":
            return (
              <FloorOverlay
                key={o.id}
                page={page}
                k={k}
                extractions={
                  (snap as { extractions: FloorExtraction[] }).extractions
                }
                seed={null}
                picked={mode === "picked"}
              />
            );
          default:
            return (
              <MatchOverlay
                {...common}
                key={o.id}
                result={snap as MatchResult}
              />
            );
        }
      })}
    </>
  );
}

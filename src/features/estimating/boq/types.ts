// Data shapes of a Bill of Quantities project, as in the client's
// Schedule of Works Module prototype (SoW_Module_Prototype.html).

/** Measurement inputs by key (metres, m², counts). */
export type Inputs = Record<string, number>;

export type Box = [number, number, number, number];

export type Sheet = {
  id: string;
  src: string;
  w: number;
  h: number;
  label: string;
};

/** A region found on a drawing sheet, in sheet pixels. */
export type DrawingElement = {
  label: string;
  box: Box | null;
  cls: string;
  sheet?: string;
};

/** A drawing note or view the items can cite (D-01, PL, V-1…). */
export type DrawingRef = { t: string; el: string | null };

export type SpecClause = {
  id: string;
  cat: string;
  h: string;
  t: string;
  variant?: string | null;
};

export type InputDef = {
  k: string;
  l: string;
  u: string;
  v: number;
  src: string;
  step?: number;
  assumed?: boolean;
};

export type Unit = "m" | "m2" | "m3" | "nr" | "item" | "t";

/** A quantity and how it was worked out. */
export type QtyResult = {
  q: number;
  calc: string;
  err?: boolean;
  orig?: number;
};

export type Item = {
  id: string;
  /** NRM2 work section. */
  s: number;
  /** Trade package. */
  tr: string;
  /** Sub-heading inside the bill. */
  sub?: string;
  d: string;
  u: Unit;
  f: (I: Inputs) => QtyResult;
  spec: string[];
  dwg: string[];
  els: string[];
  /** Confidence 0–1. */
  c: number;
  iss?: string | null;
  excluded?: boolean;
  expr?: string;
  why?: string;
  usesAssumed?: boolean;
};

export type Issue = { sev: "conflict" | "review"; title: string; q: string };

export type IssueSide = { lbl: string; ref?: string; txt: string };

export type IssueOption = {
  k: string;
  lbl: string;
  query?: boolean;
  /** Input changes; a string is an expression over the inputs. */
  inputs?: Record<string, number | string>;
  desc?: Record<string, string>;
  excl?: string[];
};

export type IssueDetail = {
  /** True once the inputs satisfy the check that raised the issue. */
  clears?: ((I: Inputs) => boolean) | null;
  a: IssueSide;
  b: IssueSide;
  basis: string;
  opts: IssueOption[];
};

export type Check = {
  id: string;
  sev: "ok" | "warn" | "bad";
  msg: string;
  /** Items and drawing elements the check is about. */
  items?: string[];
  els?: string[];
};

export type ProjectMeta = {
  project?: string;
  address?: string;
  client?: string;
  employer?: string;
  drawing?: string;
  specification?: string;
};

export type BoqProject = {
  example: boolean;
  sheets: Sheet[];
  elements: Record<string, DrawingElement>;
  dwg: Record<string, DrawingRef>;
  spec: SpecClause[];
  inputDefs: InputDef[];
  issues: Record<string, Issue>;
  issueDetail: Record<string, IssueDetail>;
  trades: string[];
  items: Item[];
  /** [spec clause id, option, reason not included]. */
  notIncluded: [string, string, string][];
  /** NRM2 work sections used by this project. */
  nrm: Record<number, string>;
  derivedRows: (I: Inputs) => [string, number, string][];
  checks: (I: Inputs) => Check[];
  meta: ProjectMeta;
  scaleNote: string;
  observations: string[];
  slug: string;
};

export type Status =
  | "auto"
  | "needs_review"
  | "provisional"
  | "conflict"
  | "approved"
  | "excluded";

/** A reviewer's decision on one item. */
export type ItemReview = { status?: Status; override?: number };

/** A decision on one issue, with what it changed so it can be undone. */
export type IssueDecision = {
  resolved?: boolean;
  query?: boolean;
  label: string;
  at: string;
  undo?: {
    inputs: Record<string, number>;
    desc: Record<string, string | undefined>;
    excl: string[];
  };
};

/** Everything the estimator changes after processing. */
export type BoqState = {
  inputs: Inputs;
  review: Record<string, ItemReview>;
  excl: string[];
  descOverrides: Record<string, string>;
  issueState: Record<string, IssueDecision>;
  rates: Record<string, number>;
  /** Overheads and profit %, or null when blank. */
  ohp: number | null;
};

export type View = "nrm2" | "trade";

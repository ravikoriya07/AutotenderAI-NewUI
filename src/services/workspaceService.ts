import { apiClient } from "@/lib/apiClient";

/** The company profile, as v2 `GET /company` returns it. */
export type Company = {
  id: string;
  name: string;
  companyNumber: string;
  industry: string;
  companySize: string;
  website: string;
  primaryOffice: string;
};

/** Fields `PUT /company` takes; all are sent, `name` is required. */
export type CompanyInput = Omit<Company, "id">;

/** Workspace notification, billing and security-contact settings. */
export type WorkspacePrefs = {
  assignments: boolean;
  deadlines: boolean;
  billingName: string;
  billingEmail: string;
  reference: string;
  securityEmail: string;
  reviewDate: string;
};

const str = (v: unknown) => (typeof v === "string" ? v : "");
const obj = (data: unknown) =>
  data && typeof data === "object" ? (data as Record<string, unknown>) : {};

function toCompany(data: unknown): Company {
  const o = obj(data);
  return {
    id: str(o.id),
    name: str(o.name),
    companyNumber: str(o.companyNumber),
    industry: str(o.industry),
    companySize: str(o.companySize),
    website: str(o.website),
    primaryOffice: str(o.primaryOffice),
  };
}

export async function getCompany(): Promise<Company> {
  const { data } = await apiClient.get<unknown>("/company");
  return toCompany(data);
}

/** Needs `manageMembers`; returns the saved company. */
export async function saveCompany(value: CompanyInput): Promise<Company> {
  const { data } = await apiClient.put<unknown>("/company", value);
  return toCompany(data);
}

function toPrefs(data: unknown): WorkspacePrefs {
  const o = obj(data);
  return {
    assignments: o.assignments === true,
    deadlines: o.deadlines === true,
    billingName: str(o.billingName),
    billingEmail: str(o.billingEmail),
    reference: str(o.reference),
    securityEmail: str(o.securityEmail),
    reviewDate: str(o.reviewDate),
  };
}

/** Needs `manageMembers`. */
export async function getWorkspacePreferences(): Promise<WorkspacePrefs> {
  const { data } = await apiClient.get<unknown>("/workspace/preferences");
  return toPrefs(data);
}

/** Needs `manageMembers`; all seven fields are sent. Returns what was saved. */
export async function saveWorkspacePreferences(
  value: WorkspacePrefs,
): Promise<WorkspacePrefs> {
  const { data } = await apiClient.put<unknown>(
    "/workspace/preferences",
    value,
  );
  return toPrefs(data);
}

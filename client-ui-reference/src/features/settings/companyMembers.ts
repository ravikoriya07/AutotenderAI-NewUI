export type CompanyMember = [
  name: string,
  email: string,
  role: string,
  initials: string,
];
const key = "autotender-company-members-v1";
const initialMembers: CompanyMember[] = [
  ["Ramil Veliiev", "ramil@dckconstruction.co.uk", "Workspace owner", "RV"],
  ["Maya Khan", "maya@dckconstruction.co.uk", "Bid manager", "MK"],
  ["Alex Lewis", "alex@dckconstruction.co.uk", "Estimator", "AL"],
  ["Jamie Stone", "jamie@dckconstruction.co.uk", "Viewer", "JS"],
];
export function readCompanyMembers(): CompanyMember[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (
      Array.isArray(stored) &&
      stored.every(
        (entry) =>
          Array.isArray(entry) &&
          entry.length === 4 &&
          entry.every((value) => typeof value === "string"),
      )
    )
      return stored;
  } catch {
    /* Fall back to the demo workspace roster. */
  }
  return initialMembers;
}
export function saveCompanyMembers(members: CompanyMember[]) {
  try {
    localStorage.setItem(key, JSON.stringify(members));
  } catch {
    /* Settings remain available in the current view. */
  }
}

export function assignedMembers(project: {
  teamMemberEmails?: string[];
  participants?: string;
}) {
  const roster = readCompanyMembers();
  if (Array.isArray(project.teamMemberEmails)) {
    const emails = new Set(
      project.teamMemberEmails.map((email) => email.trim().toLowerCase()),
    );
    return roster.filter(([, email]) => emails.has(email.trim().toLowerCase()));
  }
  const names = new Set(
    (project.participants ?? "")
      .split(/\r?\n/)
      .map((line) => line.split(" - ")[0].trim().toLowerCase()),
  );
  return roster.filter(
    ([name]) =>
      names.has(name.trim().toLowerCase()) &&
      roster.filter(
        ([other]) => other.trim().toLowerCase() === name.trim().toLowerCase(),
      ).length === 1,
  );
}

export function projectTeamSelection(emails: string[]) {
  const members = assignedMembers({ teamMemberEmails: emails });
  return {
    teamMemberEmails: members.map(([, email]) => email),
    participants: members
      .map(([name, , role]) => [name, role].filter(Boolean).join(" - "))
      .join("\n"),
  };
}

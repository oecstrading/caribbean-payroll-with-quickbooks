export type ReportGroupBy = "none" | "employee" | "department" | "company";
export type ReportSortDirection = "asc" | "desc";

export interface ReportOrganization {
  groupBy: ReportGroupBy;
  sortBy: string;
  direction: ReportSortDirection;
}

export interface ReportIdentity {
  employee?: string | null;
  department?: string | null;
  company?: string | null;
}

export interface OrganizedReportGroup<T> {
  key: string;
  label: string;
  rows: T[];
}

const fallbackLabels: Record<Exclude<ReportGroupBy, "none">, string> = {
  employee: "Unassigned employee",
  department: "Unassigned department",
  company: "Unassigned company",
};

export function identityValue(identity: ReportIdentity, key: string) {
  if (key === "employee" || key === "department" || key === "company") {
    return identity[key]?.trim() || fallbackLabels[key];
  }
  return "";
}

function compareValues(a: string | number, b: string | number) {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
}

/** Groups and sorts without changing the source rows, so screen and export share one order. */
export function organizeReportRows<T>(
  rows: T[],
  organization: ReportOrganization,
  identity: (row: T) => ReportIdentity,
  sortValue?: (row: T, key: string) => string | number | null | undefined,
): OrganizedReportGroup<T>[] {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const details = identity(row);
    const key = organization.groupBy === "none" ? "all" : identityValue(details, organization.groupBy);
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  const multiplier = organization.direction === "desc" ? -1 : 1;
  const result = [...groups.entries()].map(([key, groupRows]) => ({
    key,
    label: organization.groupBy === "none" ? "" : key,
    rows: groupRows.map((row, index) => ({ row, index })).sort((a, b) => {
      const aIdentity = identity(a.row);
      const bIdentity = identity(b.row);
      const aValue = sortValue?.(a.row, organization.sortBy) ?? identityValue(aIdentity, organization.sortBy);
      const bValue = sortValue?.(b.row, organization.sortBy) ?? identityValue(bIdentity, organization.sortBy);
      return multiplier * compareValues(aValue, bValue) || a.index - b.index;
    }).map(item => item.row),
  }));

  return result.sort((a, b) => {
    if (organization.groupBy === "none") return 0;
    const groupDirection = organization.sortBy === organization.groupBy ? multiplier : 1;
    return groupDirection * a.label.localeCompare(b.label, undefined, { sensitivity: "base" });
  });
}

/** Adds the same visible group headings to CSV/PDF rows as the on-screen report. */
export function organizedExportRows<T>(
  groups: OrganizedReportGroup<T>[],
  columnCount: number,
  cells: (row: T) => (string | number)[],
) {
  return groups.flatMap(group => {
    const heading: (string | number)[][] = group.label
      ? [[`${group.label} (${group.rows.length})`, ...Array(Math.max(0, columnCount - 1)).fill("")]]
      : [];
    return [...heading, ...group.rows.map(cells)];
  });
}

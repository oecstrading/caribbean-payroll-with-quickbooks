import { Fragment } from "react";
import type { OrganizedReportGroup } from "@/lib/report-organization";

export function ReportTableGroups<T>({ groups, colSpan, children }: {
  groups: OrganizedReportGroup<T>[];
  colSpan: number;
  children: (row: T, index: number) => React.ReactNode;
}) {
  return <>{groups.map(group => <Fragment key={group.key}>
    {group.label && <tr className="border-y border-border bg-secondary/60"><td colSpan={colSpan} className="py-2 px-3 text-xs font-semibold uppercase tracking-wide text-foreground">{group.label}<span className="ml-2 font-normal normal-case text-muted-foreground">{group.rows.length} {group.rows.length === 1 ? "record" : "records"}</span></td></tr>}
    {group.rows.map(children)}
  </Fragment>)}</>;
}

export function ReportCardGroups<T>({ groups, children }: {
  groups: OrganizedReportGroup<T>[];
  children: (row: T, index: number) => React.ReactNode;
}) {
  return <>{groups.map(group => <section key={group.key} className="space-y-3">
    {group.label && <h3 className="rounded-lg bg-secondary/60 px-3 py-2 text-sm font-semibold text-foreground">{group.label}<span className="ml-2 text-xs font-normal text-muted-foreground">{group.rows.length} {group.rows.length === 1 ? "record" : "records"}</span></h3>}
    {group.rows.map(children)}
  </section>)}</>;
}

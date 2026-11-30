import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { ReportGroupBy, ReportOrganization } from "@/lib/report-organization";

export interface ReportSortOption { value: string; label: string }

export const standardReportSortOptions: ReportSortOption[] = [
  { value: "employee", label: "Employee" },
  { value: "department", label: "Department" },
  { value: "company", label: "Company" },
];

export default function ReportOrganizationControls({ value, onChange, sortOptions = standardReportSortOptions, groups = ["none", "employee", "department", "company"], idPrefix = "report" }: {
  value: ReportOrganization;
  onChange: (value: ReportOrganization) => void;
  sortOptions?: ReportSortOption[];
  groups?: ReportGroupBy[];
  idPrefix?: string;
}) {
  const groupLabels: Record<ReportGroupBy, string> = { none: "No grouping", employee: "Employee", department: "Department", company: "Company" };
  return <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end rounded-lg border border-border/60 bg-secondary/20 p-3" aria-label="Report grouping and sorting">
    <div className="space-y-1"><Label htmlFor={`${idPrefix}-group`}>Group by</Label><NativeSelect id={`${idPrefix}-group`} value={value.groupBy} onChange={e => onChange({ ...value, groupBy: e.target.value as ReportGroupBy })}>{groups.map(group => <option key={group} value={group}>{groupLabels[group]}</option>)}</NativeSelect></div>
    <div className="space-y-1"><Label htmlFor={`${idPrefix}-sort`}>Sort by</Label><NativeSelect id={`${idPrefix}-sort`} value={value.sortBy} onChange={e => onChange({ ...value, sortBy: e.target.value })}>{sortOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</NativeSelect></div>
    <Button type="button" variant="outline" className="min-h-11 gap-2" onClick={() => onChange({ ...value, direction: value.direction === "asc" ? "desc" : "asc" })} aria-label={`Sort ${value.direction === "asc" ? "ascending" : "descending"}; change direction`}>
      {value.direction === "asc" ? <ArrowUp size={16} /> : <ArrowDown size={16} />}{value.direction === "asc" ? "Ascending" : "Descending"}
    </Button>
  </div>;
}

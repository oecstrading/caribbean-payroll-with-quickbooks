import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { departmentSummaries, payrollTotals, type PayrollReportRow } from "@/lib/department-payroll";
import { downloadCSV, downloadPDF } from "@/lib/export-utils";
import { formatCurrency } from "@/lib/payroll-engine";
import ReportOrganizationControls from "@/components/ReportOrganizationControls";
import { ReportTableGroups } from "@/components/ReportGroupRows";
import { organizedExportRows, organizeReportRows, type ReportOrganization } from "@/lib/report-organization";
import { useCompany } from "@/hooks/useCompany";

export default function DepartmentPayrollReport({ rows, period, sample = false, currency = "XCD" }: {
  rows: PayrollReportRow[]; period: string; sample?: boolean; currency?: string;
}) {
  const company = useCompany();
  const [mode, setMode] = useState("consolidated");
  const [organization, setOrganization] = useState<ReportOrganization>({ groupBy: "department", sortBy: "employee", direction: "asc" });
  const sections = useMemo(() => organizeReportRows(rows, organization, row => ({ employee: row.name, department: row.department, company: company.company_name }), (row, key) => {
    if (key === "gross" || key === "net" || key === "deductions") return row[key];
    return undefined;
  }), [rows, organization, company.company_name]);
  const summaries = departmentSummaries(rows);
  const totals = payrollTotals(rows);
  const money = (n: number) => n.toFixed(2);
  const title = `${sample ? "Sample · " : ""}${mode === "consolidated" ? "Consolidated" : "Departmental"} payroll`;
  const consolidatedHeaders = ["Department", "Company", "Employees", "Gross", "Employee NIC", "Employer NIC", "PAYE", "Deductions", "Net", "Employer cost"];
  const detailHeaders = ["Employee", "Company", "Department", "Basic", "OT", "Gross", "Employee NIC", "Employer NIC", "PAYE", "Deductions", "Net"];
  const consolidatedRows: (string | number)[][] = [...summaries.map(s => [s.department, company.company_name, s.employees, money(s.gross), money(s.nic), money(s.employerNIC), money(s.paye), money(s.deductions), money(s.net), money(s.cost)]),
    ["CONSOLIDATED TOTAL", company.company_name, totals.employees, money(totals.gross), money(totals.nic), money(totals.employerNIC), money(totals.paye), money(totals.deductions), money(totals.net), money(totals.cost)]];
  const headers = mode === "consolidated" ? consolidatedHeaders : detailHeaders;
  const tableRows: (string | number)[][] = mode === "consolidated" ? consolidatedRows : organizedExportRows(sections, detailHeaders.length, row => [row.name, company.company_name, row.department, money(row.basic), money(row.overtime), money(row.gross), money(row.nic), money(row.employerNIC), money(row.paye), money(row.deductions), money(row.net)]);
  const exportReport = (format: "csv" | "pdf") => {
    const filename = `${sample ? "sample-" : ""}${mode}-payroll-${period}`;
    if (format === "csv") downloadCSV(filename, headers, tableRows);
    else downloadPDF(filename, title, headers, tableRows, {
      subtitle: `${company.company_name} | ${period} | ${currency} | ${totals.employees} employees | ${summaries.length} departments | Grouped by ${organization.groupBy}`,
      summaryRows: [{ label: "Gross", value: `${money(totals.gross)} ${currency}` }, { label: "Deductions", value: `${money(totals.deductions)} ${currency}` },
        { label: "Net", value: `${money(totals.net)} ${currency}` }, { label: "Employer cost (gross + employer NIC)", value: `${money(totals.cost)} ${currency}` }],
    });
  };
  return <section className="space-y-4 border-t border-border pt-5">
    <div className="flex items-center justify-between flex-wrap gap-3">
      <h2 className="font-display font-semibold text-lg text-foreground">Payroll reports · {period}</h2>
      <div className="flex gap-2"><Button variant="secondary" disabled={!rows.length} onClick={() => exportReport("csv")}><Download /> CSV</Button>
        <Button disabled={!rows.length} onClick={() => exportReport("pdf")}><Download /> PDF</Button></div>
    </div>
    <Tabs value={mode} onValueChange={setMode}><TabsList><TabsTrigger value="consolidated">Consolidated</TabsTrigger><TabsTrigger value="departmental">Employee details</TabsTrigger></TabsList></Tabs>
    {mode === "departmental" && <ReportOrganizationControls idPrefix={`payroll-${period}`} value={organization} onChange={setOrganization} sortOptions={[{ value: "employee", label: "Employee" }, { value: "department", label: "Department" }, { value: "company", label: "Company" }, { value: "gross", label: "Gross pay" }, { value: "net", label: "Net pay" }, { value: "deductions", label: "Deductions" }]} />}
    {!rows.length ? <p className="text-sm text-muted-foreground py-5">No payroll records in this selection.</p> : <>
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="border-b border-border bg-secondary/50">{headers.map((h, i) => <th key={h} className={`p-3 whitespace-nowrap font-medium text-muted-foreground ${i > 2 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
        <tbody>{mode === "consolidated" ? tableRows.map((row, index) => <tr key={index} className="border-b border-border/50">{row.map((cell, i) => <td key={i} className={`p-3 ${i > 2 ? "text-right font-mono whitespace-nowrap" : "text-left min-w-32"}`}>{cell}</td>)}</tr>) : <ReportTableGroups groups={sections} colSpan={headers.length}>{row => <tr key={row.id} className="border-b border-border/50">{[row.name, company.company_name, row.department, money(row.basic), money(row.overtime), money(row.gross), money(row.nic), money(row.employerNIC), money(row.paye), money(row.deductions), money(row.net)].map((cell, i) => <td key={i} className={`p-3 ${i > 2 ? "text-right font-mono whitespace-nowrap" : "text-left min-w-32"}`}>{cell}</td>)}</tr>}</ReportTableGroups>}</tbody>
      </table></div>
      <div className="flex flex-wrap justify-between gap-3 text-sm text-muted-foreground"><span>{totals.employees} employees · {summaries.length} departments · {currency}</span><span className="font-semibold text-success">Net pay {formatCurrency(totals.net)} {currency}</span></div>
    </>}
  </section>;
}

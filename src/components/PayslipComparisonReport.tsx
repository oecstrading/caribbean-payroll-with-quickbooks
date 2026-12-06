import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { supabase } from "@/integrations/supabase/client";
import { useCompany } from "@/hooks/useCompany";
import { comparePayslip, rebuiltPayroll, type ComparisonPayroll } from "@/lib/payslip-comparison";
import type { RebuiltSlip } from "@/lib/payslip-pdf";
import { downloadCSV, downloadPDF } from "@/lib/export-utils";
import ReportOrganizationControls from "./ReportOrganizationControls";
import { ReportTableGroups } from "./ReportGroupRows";
import { organizedExportRows, organizeReportRows, type ReportOrganization } from "@/lib/report-organization";

type Run = { id: string; period_start: string | null; period_end: string | null; period: string };
const amount = (n: number | null) => n === null ? "Not available" : n.toFixed(2);

export default function PayslipComparisonReport({ rebuilt, matches, departments, fileName }: {
  rebuilt: RebuiltSlip[]; matches: Record<number, string>; departments: Record<string, string>; fileName: string;
}) {
  const company = useCompany();
  const [source, setSource] = useState("rebuilt");
  const [runs, setRuns] = useState<Run[]>([]);
  const [saved, setSaved] = useState<ComparisonPayroll[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [organization, setOrganization] = useState<ReportOrganization>({ groupBy: "employee", sortBy: "employee", direction: "asc" });
  const start = rebuilt.map(r => r.slip.periodStart).sort()[0] ?? "";
  const end = rebuilt.map(r => r.slip.periodEnd).sort().at(-1) ?? "";
  useEffect(() => {
    let active = true;
    setRuns([]); setSource("rebuilt");
    void supabase.from("payroll_runs").select("id,period_start,period_end,period").eq("status", "approved")
      .eq("period_start", start).eq("period_end", end).then(({ data, error: failure }) => {
        if (!active) return;
        setRuns(data ?? []);
        if (failure) setError("Saved payroll could not be loaded. You can still compare the recalculated draft.");
      });
    return () => { active = false; };
  }, [start, end]);
  useEffect(() => {
    let active = true;
    setSaved([]); setError("");
    if (source === "rebuilt") { setLoading(false); return; }
    setLoading(true);
    void Promise.all([
      supabase.from("payslips").select("*").eq("payroll_run_id", source),
      supabase.from("employee_payslips").select("*").eq("payroll_run_id", source),
    ]).then(([a, b]) => {
      if (!active) return;
      setLoading(false);
      if (a.error || b.error) { setError("Unable to read saved payroll. Choose another comparison or try again."); return; }
      setSaved([...(a.data ?? []), ...(b.data ?? [])]);
    });
    return () => { active = false; };
  }, [source]);
  const rows = useMemo(() => rebuilt.flatMap((r, i) => {
    const candidates = saved.filter(s => s.user_id === matches[i]);
    const payroll = source === "rebuilt" ? rebuiltPayroll(r) : candidates.length === 1 ? candidates[0] : undefined;
    return comparePayslip(r.slip, payroll, { company: company.company_name, department: payroll?.department_snapshot || departments[matches[i]] || "Unassigned" }, source === "rebuilt" ? r : undefined);
  }), [rebuilt, source, saved, matches, departments, company.company_name]);
  const groups = organizeReportRows(onlyDifferences ? rows.filter(r => r.delta !== 0) : rows, organization, r => r, (r, key) => key === "difference" ? Math.abs(r.delta ?? 0) : key === "field" ? r.field : undefined);
  const net = rows.filter(r => r.field === "Net pay" && r.delta !== null);
  const totalDifference = net.reduce((n, r) => n + (r.delta ?? 0), 0).toFixed(2);
  const label = source === "rebuilt" ? "Recalculated import draft" : "Saved approved payroll";
  const headers = ["Employee", "Company", "Department", "From", "To", "Item", "Imported", "Platform", "Difference", "Explanation"];
  const cells = (r: typeof rows[number]) => [r.employee, r.company, r.department, r.start, r.end, r.field, amount(r.imported), amount(r.platform), amount(r.delta), r.reason];
  const exportReport = (format: "csv" | "pdf") => {
    const exportRows = organizedExportRows(groups, headers.length, cells);
    const filename = `payslip-comparison-${start}-to-${end}`;
    if (format === "csv") downloadCSV(filename, headers, [[`Source: ${label}; file: ${fileName}; currency: XCD`, ...Array(9).fill("")], ...exportRows]);
    else downloadPDF(filename, "Payslip Comparative Analysis", headers, exportRows, { preventRowSplit: true, subtitle: `${company.company_name} | ${start} to ${end} | XCD | ${label}`, summaryRows: [{ label: "Net difference (comparable employees only)", value: totalDifference }, { label: "Source file", value: fileName }] });
  };
  return <section className="space-y-3" aria-label="Payslip comparative analysis">
    <div className="flex flex-wrap items-end gap-3"><div className="min-w-0 basis-full space-y-1 sm:flex-1 sm:basis-auto"><label htmlFor="comparison-source" className="text-sm font-medium">Compare imported slips against</label>
      <NativeSelect id="comparison-source" value={source} onChange={e => setSource(e.target.value)}><option value="rebuilt">Recalculated import draft</option>{runs.map(r => <option key={r.id} value={r.id}>Saved payroll: {r.period} · {r.id.slice(0, 8)}</option>)}</NativeSelect></div>
      <Button variant="outline" disabled={loading || !!error || !groups.length} onClick={() => exportReport("csv")}><Download size={16} />CSV</Button>
      <Button disabled={loading || !!error || !groups.length} onClick={() => exportReport("pdf")}><Download size={16} />PDF report</Button></div>
    {!runs.length && <p className="text-sm text-muted-foreground">No approved payroll found for this exact period. The comparison uses the platform’s recalculated draft, not attendance or a saved payroll.</p>}
    <p className="text-sm">Net difference: <strong>XCD {totalDifference}</strong> · {net.length} of {rebuilt.length} employees comparable · Difference = platform minus imported.</p>
    <ReportOrganizationControls idPrefix="payslip-comparison" value={organization} onChange={setOrganization} sortOptions={[{ value: "employee", label: "Employee" }, { value: "department", label: "Department" }, { value: "company", label: "Company" }, { value: "field", label: "Payroll item" }, { value: "difference", label: "Difference" }]} />
    <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={onlyDifferences} onChange={e => setOnlyDifferences(e.target.checked)} />Differences and unavailable amounts only</label>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {loading ? <p role="status">Loading saved payroll…</p> : !error && <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground">{headers.map(h => <th key={h} className="whitespace-nowrap p-2">{h}</th>)}</tr></thead><tbody><ReportTableGroups groups={groups} colSpan={10}>{(r, i) => <tr key={`${r.employee}-${r.field}-${i}`} className="border-b border-border/60 align-top">{cells(r).map((v, k) => <td key={k} className={`p-2 ${k >= 6 && k <= 8 ? "whitespace-nowrap text-right tabular-nums" : ""} ${k === 8 && r.delta !== null && r.delta !== 0 ? "font-semibold text-warning" : ""}`}>{v}</td>)}</tr>}</ReportTableGroups>{!groups.length && <tr><td colSpan={10} className="p-4 text-center">No differences to show.</td></tr>}</tbody></table></div>}
  </section>;
}
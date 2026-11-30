import { useEffect, useMemo, useState } from "react";
import { Download, Landmark } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { formatCurrency } from "@/lib/payroll-engine";
import { levyFor } from "@/lib/statutory-levies";
import { REMITTANCE_TERMS, termsFor } from "@/lib/remittance-terms";
import { SummaryCard } from "@/components/SummaryCard";
import ReportOrganizationControls from "@/components/ReportOrganizationControls";
import { ReportTableGroups } from "@/components/ReportGroupRows";
import { downloadCSV, downloadPDF } from "@/lib/export-utils";
import { organizedExportRows, organizeReportRows, type ReportOrganization } from "@/lib/report-organization";
import { useCompany } from "@/hooks/useCompany";
import { toast } from "sonner";

type Slip = { name: string; department: string; month: string; gross: number; paye: number; ee: number; er: number };
type Row = Slip & { levy: number };

export default function StatutoryRemittanceReport() {
  const company = useCompany();
  const [slips, setSlips] = useState<Slip[]>([]);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [code, setCode] = useState("LC");
  const [organization, setOrganization] = useState<ReportOrganization>({ groupBy: "department", sortBy: "employee", direction: "asc" });

  useEffect(() => { void (async () => {
    const cols = "payroll_run_id,gross_pay,paye,employee_nic,employer_nic,employee_name_snapshot,department_snapshot,created_at";
    const [runs, a, b] = await Promise.all([
      supabase.from("payroll_runs").select("id,period_end,run_date"),
      supabase.from("payslips").select(cols), supabase.from("employee_payslips").select(cols),
    ]);
    const rm = new Map((runs.data ?? []).map(r => [r.id, (r.period_end ?? r.run_date ?? "").slice(0, 7)]));
    setSlips([...(a.data ?? []), ...(b.data ?? [])].map(p => ({ name: p.employee_name_snapshot ?? "Employee", department: p.department_snapshot ?? "Unassigned", month: rm.get(p.payroll_run_id) || String(p.created_at).slice(0, 7),
      gross: Number(p.gross_pay) || 0, paye: Number(p.paye) || 0, ee: Number(p.employee_nic) || 0, er: Number(p.employer_nic) || 0 })));
  })(); }, []);

  const t = termsFor(code);
  const rows = useMemo(() => {
    const g = new Map<string, Row>();
    for (const s of slips.filter(s => s.month === month)) {
      const key = s.name;
      const cur = g.get(key) ?? { ...s, gross: 0, paye: 0, ee: 0, er: 0, levy: 0 };
      cur.gross += s.gross; cur.paye += s.paye; cur.ee += s.ee; cur.er += s.er; g.set(key, cur);
    }
    return [...g.values()].map(r => { const l = levyFor(code, r.gross); return { ...r, levy: l.employee + l.employer }; });
  }, [slips, month, code]);
  const sections = useMemo(() => organizeReportRows(rows, organization, row => ({ employee: row.name, department: row.department, company: company.company_name }), (row, key) => {
    if (key === "gross") return row.gross;
    if (key === "remittance") return row.paye + row.ee + row.er + row.levy;
    return undefined;
  }), [rows, organization, company.company_name]);
  const tot = rows.reduce((s, r) => ({ gross: s.gross + r.gross, paye: s.paye + r.paye, ee: s.ee + r.ee, er: s.er + r.er, levy: s.levy + r.levy }), { gross: 0, paye: 0, ee: 0, er: 0, levy: 0 });
  const remit = tot.paye + tot.ee + tot.er + tot.levy;
  const heads = ["Employee", "Company", "Department", t.gross, t.paye, t.eeNis, t.erNis, t.levies, "Total remittance"];
  const cells = (r: Row) => [r.name, company.company_name, r.department, formatCurrency(r.gross), formatCurrency(r.paye), formatCurrency(r.ee), formatCurrency(r.er), formatCurrency(r.levy), formatCurrency(r.paye + r.ee + r.er + r.levy)];
  const exportReport = (format: "csv" | "pdf") => {
    const exportRows = organizedExportRows(sections, heads.length, cells);
    if (format === "csv") downloadCSV(`statutory-remittance-${month}`, heads, exportRows);
    else downloadPDF(`statutory-remittance-${month}`, "Statutory Remittance Report", heads, exportRows, { subtitle: `${company.company_name} · ${month} · ${t.form} · Grouped by ${organization.groupBy}`, summaryRows: [{ label: "Grand total due", value: formatCurrency(remit) }] });
    toast.success(`Statutory report exported as ${format.toUpperCase()}`);
  };

  return <Card>
    <CardHeader><CardTitle className="font-display flex items-center gap-2"><Landmark size={20} className="text-primary" />Statutory Remittance Report</CardTitle>
      <p className="text-sm text-muted-foreground">{t.form} · payable to {t.authority}</p></CardHeader>
    <CardContent className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3 items-end">
        <div className="space-y-1"><Label htmlFor="rem-month">Month</Label><Input id="rem-month" type="month" value={month} onChange={e => setMonth(e.target.value)} /></div>
        <div className="space-y-1"><Label htmlFor="rem-country">Jurisdiction</Label><NativeSelect id="rem-country" value={code} onChange={e => setCode(e.target.value)}>{Object.entries(REMITTANCE_TERMS).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</NativeSelect></div>
        <div className="sm:col-span-3 lg:col-span-1"><SummaryCard label="Grand total due to government" value={formatCurrency(remit)} icon={Landmark} tone="hibiscus" onClick={()=>document.getElementById("remittance-details")?.scrollIntoView({behavior:"smooth",block:"start"})} /></div>
        <Button variant="outline" disabled={!rows.length} onClick={() => exportReport("csv")}><Download size={15} />CSV</Button><Button disabled={!rows.length} onClick={() => exportReport("pdf")}><Download size={15} />PDF</Button>
      </div>
      <ReportOrganizationControls idPrefix="remittance" value={organization} onChange={setOrganization} sortOptions={[{ value: "employee", label: "Employee" }, { value: "department", label: "Department" }, { value: "company", label: "Company" }, { value: "gross", label: t.gross }, { value: "remittance", label: "Total remittance" }]} />
      <div id="remittance-details" className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="border-b border-border text-muted-foreground">{heads.map((h, i) => <th key={h} className={`py-2 px-2 whitespace-nowrap ${i < 3 ? "text-left" : "text-right"}`}>{h}</th>)}</tr></thead>
        <tbody>{!rows.length ? <tr><td colSpan={9} className="py-6 text-center text-muted-foreground">No approved payslips for this month.</td></tr> : <ReportTableGroups groups={sections} colSpan={9}>{r => <tr key={`${r.name}-${r.department}`} className="border-b border-border/50">{cells(r).map((value, i) => <td key={i} className={`py-2 px-2 ${i < 3 ? "" : "text-right tabular-nums"} ${i === 8 ? "font-semibold" : ""}`}>{value}</td>)}</tr>}</ReportTableGroups>}</tbody>
        {!!rows.length && <tfoot><tr className="font-bold border-t-2 border-border"><td className="py-2 px-2" colSpan={3}>Grand total</td>{[tot.gross, tot.paye, tot.ee, tot.er, tot.levy, remit].map((v, i) => <td key={i} className="px-2 text-right tabular-nums">{formatCurrency(v)}</td>)}</tr></tfoot>}
      </table></div>
      <p className="text-xs text-muted-foreground">Gross wages are not remitted; the total covers PAYE, both NIS/NIB shares and levies. Levies follow the selected country's rules — confirm rates with your accountant.</p>
    </CardContent>
  </Card>;
}

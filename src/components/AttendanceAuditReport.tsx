import { Fragment, useEffect, useMemo, useState } from "react";
import { Clock, Download, UserX } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/payroll-engine";
import { splitHours, isLate, lateMinutes, lunchOverMinutes, LATE_GRACE_MIN, dailyCost, unconfirmedAbsence, type ShiftIn } from "@/lib/attendance-audit";
import { attendanceConfirmed, manuallyConfirmed } from "@/lib/attendance-details";
import { SummaryCard } from "@/components/SummaryCard";
import ReportOrganizationControls from "@/components/ReportOrganizationControls";
import { ReportTableGroups } from "@/components/ReportGroupRows";
import { downloadCSV, downloadPDF } from "@/lib/export-utils";
import { organizedExportRows, organizeReportRows, type ReportOrganization } from "@/lib/report-organization";
import { useCompany } from "@/hooks/useCompany";
import { toast } from "sonner";

type Emp = { id: string; name: string; department: string; salary: number; std: number; users: string[] };
type Shift = ShiftIn & { id: string; employee_id: string };
type Leave = { user_id: string; leave_type: string; start_date: string; end_date: string; status: string };
type GridRow = Shift & ReturnType<typeof splitHours> & { name: string; department: string; late: boolean; lateMin: number; lunchOver: number };

const monthStart = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10); };
const fmtTime = (v: string | null) => v ? new Date(v).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—";

export default function AttendanceAuditReport() {
  const company = useCompany();
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const [emps, setEmps] = useState<Map<string, Emp>>(new Map());
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [leave, setLeave] = useState<Leave[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [grace, setGrace] = useState(LATE_GRACE_MIN);
  const [organization, setOrganization] = useState<ReportOrganization>({ groupBy: "employee", sortBy: "date", direction: "asc" });

  useEffect(() => { void (async () => {
    setLoading(true);
    const [e, s, l, g] = await Promise.all([
      supabase.from("employee_records").select("id,first_name,last_name,department,monthly_salary,std_hours_per_day,user_id,login_user_id").is("deleted_at", null),
      supabase.from("workforce_shifts").select("id,employee_id,shift_date,scheduled_start,clock_in,clock_out,break_minutes,approved_hours,reviewed_at,review_status,lunch_out,lunch_in").gte("shift_date", from).lte("shift_date", to).order("shift_date"),
      supabase.from("leave_requests").select("user_id,leave_type,start_date,end_date,status").lte("start_date", to).gte("end_date", from),
      supabase.from("workforce_clock_settings").select("grace_minutes").maybeSingle(),
    ]);
    if (g.data) setGrace(Number(g.data.grace_minutes));
    const map = new Map<string, Emp>();
    for (const r of e.data ?? []) {
      const emp: Emp = { id: r.id, name: `${r.first_name ?? ""} ${r.last_name ?? ""}`.trim() || "Employee", department: r.department?.trim() || "Unassigned", salary: Number(r.monthly_salary) || 0, std: Number(r.std_hours_per_day) || 8, users: [r.user_id, r.login_user_id].filter(Boolean) as string[] };
      map.set(r.id, emp);
      for (const u of emp.users) if (!map.has(u)) map.set(u, emp);
    }
    setEmps(map);
    setShifts((s.data ?? []) as Shift[]); setLeave((l.data ?? []) as Leave[]); setLoading(false);
  })(); }, [from, to]);

  const grid = useMemo<GridRow[]>(() => shifts.map(s => {
    const emp = emps.get(s.employee_id);
    return { ...s, name: emp?.name ?? "Employee", department: emp?.department ?? "Unassigned", ...splitHours(s, emp?.std, grace), late: isLate(s, grace), lateMin: lateMinutes(s), lunchOver: lunchOverMinutes(s) };
  }), [shifts, emps, grace]);
  const sections = useMemo(() => organizeReportRows(grid, organization, row => ({ employee: row.name, department: row.department, company: company.company_name }), (row, key) => {
    if (key === "date") return row.shift_date;
    if (key === "late") return row.lateMin;
    if (key === "hours") return row.regular + row.overtime + row.double;
    return undefined;
  }), [grid, organization, company.company_name]);

  const summary = useMemo(() => {
    const out = new Map<string, { emp: Emp; absent: number; unexcused: number; sick: number; late: number; lateMin: number }>();
    for (const s of grid) {
      const emp = emps.get(s.employee_id); if (!emp) continue;
      const row = out.get(emp.id) ?? { emp, absent: 0, unexcused: 0, sick: 0, late: 0, lateMin: 0 };
      if (s.late) row.late++;
      row.lateMin += s.lateMin;
      if (unconfirmedAbsence(s)) {
        row.absent++;
        const cover = leave.find(l => emp.users.includes(l.user_id) && l.status === "approved" && l.start_date <= s.shift_date && l.end_date >= s.shift_date);
        if (!cover) row.unexcused++; else if (cover.leave_type === "sick") row.sick++;
      }
      out.set(emp.id, row);
    }
    return [...out.values()].filter(r => r.absent || r.late).sort((a, b) => b.unexcused - a.unexcused || b.late - a.late);
  }, [grid, emps, leave]);
  const summarySections = useMemo(() => organizeReportRows(summary, { ...organization, sortBy: ["employee", "department", "company"].includes(organization.sortBy) ? organization.sortBy : "employee" }, row => ({ employee: row.emp.name, department: row.emp.department, company: company.company_name })), [summary, organization, company.company_name]);
  const dayDetails = (emp: Emp) => {
    const today = new Date().toISOString().slice(0, 10);
    const rows = grid.filter(s => emps.get(s.employee_id)?.id === emp.id && (s.lateMin > 0 || unconfirmedAbsence(s, today)));
    return <table className="w-full text-xs"><thead><tr className="text-muted-foreground text-left">{["Date", "Scheduled start", "Clocked in", "Minutes late", "Status"].map(h => <th key={h} className="py-1 px-2">{h}</th>)}</tr></thead>
      <tbody>{rows.map(s => { const cover = !s.clock_in ? leave.find(l => emp.users.includes(l.user_id) && l.status === "approved" && l.start_date <= s.shift_date && l.end_date >= s.shift_date) : undefined;
        const mins = s.clock_in && s.scheduled_start ? Math.round((new Date(s.clock_in).getTime() - new Date(s.scheduled_start).getTime()) / 60000) : null;
        return <tr key={s.id} className="border-t border-border/40"><td className="py-1 px-2">{s.shift_date}</td><td className="px-2">{fmtTime(s.scheduled_start)}</td><td className="px-2">{fmtTime(s.clock_in)}</td><td className="px-2">{mins !== null ? mins : "—"}</td>
          <td className="px-2">{s.late ? <Badge className="bg-accent text-accent-foreground">Late</Badge> : s.clock_in ? <Badge variant="outline">Within margin</Badge> : cover ? <Badge variant="secondary">{cover.leave_type === "sick" ? "Sick leave" : "Approved leave"}</Badge> : <Badge variant="destructive">Absent – unexcused</Badge>}</td></tr>; })}</tbody></table>;
  };
  const totalCost = summary.reduce((s, r) => s + r.absent * dailyCost(r.emp.salary), 0);
  const exportReport = (format: "csv" | "pdf") => {
    const headers = ["Employee", "Company", "Department", "Date", "Clock-in", "Lunch start", "Lunch end", "Clock-out", "Minutes late", "Lunch over", "Regular", "OT 1.5×", "DT 2.0×"];
    const rows = organizedExportRows(sections, headers.length, row => [row.name, company.company_name, row.department, row.shift_date, fmtTime(row.clock_in), fmtTime(row.lunch_out), fmtTime(row.lunch_in), fmtTime(row.clock_out), row.lateMin, row.lunchOver, row.regular.toFixed(2), row.overtime.toFixed(2), row.double.toFixed(2)]);
    const filename = `attendance-audit-${from}-to-${to}`;
    if (format === "csv") downloadCSV(filename, headers, rows);
    else downloadPDF(filename, "Time & Attendance Audit", headers, rows, { subtitle: `${company.company_name} · ${from} to ${to} · Grouped by ${organization.groupBy}`, orientation: "landscape" });
    toast.success(`Attendance report exported as ${format.toUpperCase()}`);
  };

  return <div className="space-y-5">
    <Card>
      <CardHeader><div className="flex flex-wrap items-start justify-between gap-3"><div><CardTitle className="font-display flex items-center gap-2"><Clock size={20} className="text-primary" />Time & Attendance Audit</CardTitle>
        <p className="text-sm text-muted-foreground">Regular hours up to each employee's standard day; overtime 1.5× beyond; Sunday hours 2.0×. Clock margin: {grace} minutes. Late = more than {grace} minutes after the scheduled start; up to {grace} minutes past the standard day is not overtime. Minutes late are always tracked.</p></div>
        <div className="flex gap-2"><Button variant="outline" disabled={!grid.length} onClick={() => exportReport("csv")}><Download size={15} />CSV</Button><Button disabled={!grid.length} onClick={() => exportReport("pdf")}><Download size={15} />PDF</Button></div></div></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3 max-w-md">
          <div className="space-y-1"><Label htmlFor="ta-from">Pay cycle from</Label><Input id="ta-from" type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
          <div className="space-y-1"><Label htmlFor="ta-to">To</Label><Input id="ta-to" type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
        </div>
        <ReportOrganizationControls idPrefix="attendance-audit" value={organization} onChange={setOrganization} sortOptions={[{ value: "employee", label: "Employee" }, { value: "department", label: "Department" }, { value: "company", label: "Company" }, { value: "date", label: "Date" }, { value: "late", label: "Minutes late" }, { value: "hours", label: "Worked hours" }]} />
        <div className="overflow-x-auto max-h-[480px]"><table className="w-full text-sm">
          <thead className="sticky top-0 bg-card"><tr className="border-b border-border text-muted-foreground text-left">{["Employee", "Company", "Department", "Date", "Clock-in", "Lunch start", "Lunch end", "Clock-out", "Min late", "Lunch over", "Regular", "OT 1.5×", "DT 2.0×"].map((h, i) => <th key={h} className={`py-2 px-2 whitespace-nowrap ${i > 7 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
          <tbody>{loading ? <tr><td colSpan={13} className="py-6 text-center text-muted-foreground">Loading shifts…</td></tr> : !grid.length ? <tr><td colSpan={13} className="py-6 text-center text-muted-foreground">No shifts in this pay cycle.</td></tr> : <ReportTableGroups groups={sections} colSpan={13}>{r => <tr key={r.id} className="border-b border-border/50">
            <td className="py-2 px-2">{r.name}{manuallyConfirmed(r)&&<span className="block text-xs text-primary">Manually confirmed</span>}</td><td className="px-2">{company.company_name}</td><td className="px-2">{r.department}</td><td className="px-2 whitespace-nowrap">{r.shift_date}</td>
            <td className="px-2 whitespace-nowrap">{fmtTime(r.clock_in)} {r.late && <Badge className="ml-1 bg-accent text-accent-foreground">Late</Badge>}{!r.clock_in && <Badge variant={attendanceConfirmed(r) ? "secondary" : "destructive"} className="ml-1">{attendanceConfirmed(r) ? "Manually confirmed" : "Unconfirmed punch"}</Badge>}</td>
            <td className="px-2 whitespace-nowrap">{fmtTime(r.lunch_out)}</td><td className="px-2 whitespace-nowrap">{fmtTime(r.lunch_in)}</td><td className="px-2">{fmtTime(r.clock_out)}{!r.clock_out && attendanceConfirmed(r) && <Badge variant="secondary">Manually confirmed</Badge>}</td><td className="px-2 text-right tabular-nums">{r.lateMin || "—"}</td><td className={`px-2 text-right tabular-nums ${r.lunchOver > grace ? "text-destructive font-semibold" : ""}`}>{r.lunchOver || "—"}</td>
            {[r.regular, r.overtime, r.double].map((v, i) => <td key={i} className="px-2 text-right tabular-nums">{v ? v.toFixed(2) : "—"}</td>)}</tr>}</ReportTableGroups>}</tbody>
          {!!grid.length && <tfoot><tr className="font-semibold border-t-2 border-border"><td className="py-2 px-2" colSpan={8}>Totals</td><td className="px-2 text-right tabular-nums">{grid.reduce((s, r) => s + r.lateMin, 0)}</td><td />{(["regular", "overtime", "double"] as const).map(k => <td key={k} className="px-2 text-right tabular-nums">{grid.reduce((s, r) => s + r[k], 0).toFixed(2)}</td>)}</tr></tfoot>}
        </table></div>
      </CardContent>
    </Card>
    <Card>
      <CardHeader><CardTitle className="font-display flex items-center gap-2"><UserX size={20} className="text-destructive" />Absentee & Leave Summary</CardTitle>
        <p className="text-sm text-muted-foreground">Scheduled days with no clock-in. Approved leave makes an absence excused. Cost = monthly salary ÷ 22 working days per missed day.</p></CardHeader>
      <CardContent className="space-y-3">
        <SummaryCard label="Economic cost of absence this cycle" value={formatCurrency(totalCost)} icon={UserX} tone="coral" valueClassName="text-tone-coral" onClick={()=>document.getElementById("absence-details")?.scrollIntoView({behavior:"smooth",block:"start"})} />
        <div id="absence-details">{!summary.length ? <p className="text-sm text-muted-foreground">No absences or late arrivals in this pay cycle.</p> : <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr className="border-b border-border text-muted-foreground text-left">{["Employee", "Days absent", "Unexcused", "Sick leave", "Late arrivals", "Minutes late", "Cost of absence"].map((h, i) => <th key={h} className={`py-2 px-2 ${i ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
          <tbody><ReportTableGroups groups={summarySections} colSpan={7}>{r => <Fragment key={r.emp.id}><tr onClick={() => setOpen(open === r.emp.id ? null : r.emp.id)} className="border-b border-border/50 cursor-pointer hover:bg-muted/50" title="Click to see each day">
            <td className="py-2 px-2 font-medium text-primary">{open === r.emp.id ? "▾" : "▸"} {r.emp.name}<span className="block text-xs font-normal text-muted-foreground">{r.emp.department}</span></td>
            <td className="px-2 text-right">{r.absent}</td>
            <td className="px-2 text-right">{r.unexcused ? <Badge variant="destructive">{r.unexcused}</Badge> : 0}</td>
            <td className="px-2 text-right">{r.sick ? <Badge variant="secondary">{r.sick}</Badge> : 0}</td>
            <td className="px-2 text-right">{r.late ? <Badge className="bg-accent text-accent-foreground">{r.late}</Badge> : 0}</td>
            <td className="px-2 text-right tabular-nums">{r.lateMin}</td>
            <td className="px-2 text-right tabular-nums">{formatCurrency(r.absent * dailyCost(r.emp.salary))}</td></tr>
            {open === r.emp.id && <tr><td colSpan={7} className="bg-muted/30 p-3">{dayDetails(r.emp)}</td></tr>}</Fragment>}</ReportTableGroups></tbody>
        </table></div>}</div>
      </CardContent>
    </Card>
  </div>;
}

import type { ParsedSlip, RebuiltSlip } from "./payslip-pdf";

export interface ComparisonPayroll {
  user_id: string; basic_pay: number; overtime_pay: number; gross_pay: number;
  employee_nic: number; employer_nic: number; paye: number; total_deductions: number; net_pay: number;
  department_snapshot?: string | null;
}
export interface ComparisonRow {
  employee: string; department: string; company: string; start: string; end: string;
  field: string; imported: number | null; platform: number | null; delta: number | null; reason: string;
}
const cents = (n: number) => Math.round(n * 100) / 100;

/** Missing source amounts stay unknown, never silently become zero. Delta is platform minus imported. */
export function comparePayslip(slip: ParsedSlip, platform: ComparisonPayroll | undefined, identity: { company: string; department: string }, rebuilt?: RebuiltSlip): ComparisonRow[] {
  const basic = cents(slip.earnings.filter(e => e.kind !== "overtime").reduce((s, e) => s + e.current, 0));
  const overtime = cents(slip.earnings.filter(e => e.kind === "overtime").reduce((s, e) => s + e.current, 0));
  const other = cents(slip.otherDeductions.reduce((s, d) => s + d.current, 0));
  const fields: [string, number | null, number | null][] = [
    ["Basic / additions", basic, platform?.basic_pay ?? null],
    ["Overtime", overtime, platform?.overtime_pay ?? null],
    ["Gross pay", slip.gross, platform?.gross_pay ?? null],
    ["NIC (employee)", slip.nicEE, platform?.employee_nic ?? null],
    ["NIC (employer)", slip.nicER, platform?.employer_nic ?? null],
    ["PAYE / income tax", slip.taxes, platform?.paye ?? null],
    ["Other deductions", other, platform ? cents(platform.total_deductions - platform.employee_nic - platform.paye) : null],
    ["Total deductions", cents(slip.taxes + slip.totalAdjustments), platform?.total_deductions ?? null],
    ["Net pay", slip.net, platform?.net_pay ?? null],
  ];
  return fields.map(([field, imported, calculated]) => {
    const delta = imported === null || calculated === null ? null : cents(calculated - imported);
    const reason = !platform ? "No saved payroll for this matched employee in the selected run."
      : imported === null ? "Not printed in the current column of the paystub; excluded from comparison."
      : delta === 0 ? "Match to the cent."
      : rebuilt?.differences.find(d => d.field === field)?.reason
        ?? (field === "Other deductions" ? "Compare meal, policy and other deduction entries." : "Platform amount differs from the imported paystub; review before approval.");
    return { employee: slip.name, ...identity, start: slip.periodStart, end: slip.periodEnd, field, imported, platform: calculated, delta, reason };
  });
}

export function rebuiltPayroll(r: RebuiltSlip): ComparisonPayroll {
  return { user_id: "", basic_pay: r.basic, overtime_pay: r.overtime, gross_pay: r.gross, employee_nic: r.nicEE,
    employer_nic: r.nicER, paye: r.paye, total_deductions: r.totalDeductions, net_pay: r.net };
}

export function payslipImportIssues(slips: ParsedSlip[], matches: Record<number, string>) {
  const issues: string[] = [];
  const ids = new Set<string>();
  slips.forEach((s, i) => {
    if (!s.periodStart || !s.periodEnd || s.periodStart > s.periodEnd) issues.push(`${s.name}: invalid or missing pay period.`);
    if (matches[i]) {
      if (ids.has(matches[i])) issues.push(`${s.name}: this employee is selected more than once. Upload one paystub per employee.`);
      ids.add(matches[i]);
    }
    const expected = cents(s.gross - s.nicEE - s.taxes - s.otherDeductions.reduce((n, d) => n + d.current, 0));
    if (expected !== cents(s.net)) issues.push(`${s.name}: printed net pay does not reconcile with the extracted earnings and deductions.`);
  });
  return issues;
}
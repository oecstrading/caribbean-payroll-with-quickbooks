import { describe, expect, it } from "vitest";
import { comparePayslip, payslipImportIssues, rebuiltPayroll } from "@/lib/payslip-comparison";
import { rebuildSlip, type ParsedSlip } from "@/lib/payslip-pdf";

// Current-period figures from the supplied November 15 slips; no identifiers or YTD amounts stored.
const brian: ParsedSlip = {
  name: "Test employee", periodStart: "2026-11-01", periodEnd: "2026-11-15", payDate: "2026-11-15", check: "",
  earnings: [
    { label: "Fortnight Pay", qty: "", hours: null, rate: null, current: 600, kind: "basic" },
    { label: "Wages X1.5", qty: "3:35", hours: 3 + 35 / 60, rate: 11.25, current: 40.31, kind: "overtime" },
  ], gross: 640.31, taxes: 0, nicEE: 32.02, nicER: 32.02,
  otherDeductions: [{ label: "MEAL DEDUCTIONS", current: 59.92 }], totalAdjustments: 91.94, net: 548.37,
};
describe("payslip comparative analysis", () => {
  it("reconstructs Brian's supplied 548.37 net without deducting NIC twice", () => {
    const r = rebuildSlip(brian, { basis: "gross", paye: "as_slips" });
    expect(r.net).toBe(548.37);
    expect(r.totalDeductions).toBe(91.94);
    expect(payslipImportIssues([brian], { 0: "employee-one" })).toEqual([]);
  });
  it("reconstructs Loriann's supplied 820.29 net and preserves her November 2 start", () => {
    const loriann: ParsedSlip = { ...brian, periodStart: "2026-11-02", earnings: [
      { label: "Fortnight Pay", qty: "", hours: null, rate: null, current: 750, kind: "basic" },
      { label: "Daily Pay", qty: "2:00", hours: 2, rate: 75, current: 150, kind: "basic" },
      { label: "Wages X1.5", qty: "0:58", hours: 58 / 60, rate: 14.06, current: 13.59, kind: "overtime" },
    ], gross: 913.59, nicEE: 45.68, nicER: null, otherDeductions: [{ label: "MEAL DEDUCTIONS", current: 47.62 }], totalAdjustments: 93.30, net: 820.29 };
    const rebuilt = rebuildSlip(loriann, { basis: "gross", paye: "as_slips" });
    expect(rebuilt.net).toBe(820.29);
    expect(comparePayslip(loriann, rebuiltPayroll(rebuilt), { company: "Company", department: "Office" })[0].start).toBe("2026-11-02");
  });
  it("shows signed platform-minus-imported differences in cents", () => {
    const r = rebuiltPayroll(rebuildSlip(brian, { basis: "gross", paye: "as_slips" }));
    const rows = comparePayslip(brian, { ...r, net_pay: 548.36 }, { company: "Company", department: "Office" });
    expect(rows.find(row => row.field === "Net pay")?.delta).toBe(-0.01);
  });
  it("does not treat an absent employer NIC amount as zero", () => {
    const r = rebuiltPayroll(rebuildSlip(brian, { basis: "gross", paye: "as_slips" }));
    const rows = comparePayslip({ ...brian, nicER: null }, r, { company: "Company", department: "Office" });
    expect(rows.find(row => row.field === "NIC (employer)")?.delta).toBeNull();
  });
  it("does not silently substitute draft values for a missing saved employee", () => {
    const rows = comparePayslip(brian, undefined, { company: "Company", department: "Office" });
    expect(rows.every(row => row.platform === null && row.delta === null)).toBe(true);
  });
  it("blocks assigning two imported slips to the same employee", () => {
    expect(payslipImportIssues([brian, { ...brian, name: "Second slip" }], { 0: "same", 1: "same" })).toEqual(["Second slip: this employee is selected more than once. Upload one paystub per employee."]);
  });
  it("blocks nonreconciling imported net pay", () => {
    expect(payslipImportIssues([{ ...brian, net: 500 }], {})).toHaveLength(1);
  });
  it("blocks missing or reversed pay periods", () => {
    expect(payslipImportIssues([{ ...brian, periodStart: "2026-11-16" }], {})).toHaveLength(1);
  });
});
import { describe, expect, it } from "vitest";
import { organizeReportRows, organizedExportRows } from "@/lib/report-organization";

const rows = [
  { id: "a", employee: "Zara", department: "Tinting", company: "Smileys", amount: 20 },
  { id: "b", employee: "Marcus", department: "Administration", company: "Smileys", amount: 10 },
  { id: "c", employee: "Alana", department: "Tinting", company: "SONRISA", amount: 30 },
];

describe("report organization", () => {
  it("groups attendance and other rows by employee, department or company without changing the source", () => {
    const original = rows.map(row => row.id);
    const groups = organizeReportRows(rows, { groupBy: "department", sortBy: "employee", direction: "asc" }, row => row);
    expect(groups.map(group => [group.label, group.rows.map(row => row.id)])).toEqual([
      ["Administration", ["b"]], ["Tinting", ["c", "a"]],
    ]);
    expect(rows.map(row => row.id)).toEqual(original);
  });

  it("sorts numeric report values in either direction", () => {
    const groups = organizeReportRows(rows, { groupBy: "none", sortBy: "amount", direction: "desc" }, row => row, row => row.amount);
    expect(groups[0].rows.map(row => row.id)).toEqual(["c", "a", "b"]);
  });

  it("reverses department or company group order when that is the descending sort", () => {
    const groups = organizeReportRows(rows, { groupBy: "department", sortBy: "department", direction: "desc" }, row => row);
    expect(groups.map(group => group.label)).toEqual(["Tinting", "Administration"]);
  });

  it("uses the same group headings and row order for downloads", () => {
    const groups = organizeReportRows(rows, { groupBy: "company", sortBy: "employee", direction: "asc" }, row => row);
    const exported = organizedExportRows(groups, 3, row => [row.employee, row.department, row.amount]);
    expect(exported[0]).toEqual(["Smileys (2)", "", ""]);
    expect(exported[1][0]).toBe("Marcus");
    expect(exported.at(-1)?.[0]).toBe("Alana");
  });
});

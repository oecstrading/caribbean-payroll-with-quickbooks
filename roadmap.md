# Roadmap

- [x] Add the payslip upload, payroll approval and comparative report workflow as a three-page downloadable guide in both Training Hubs; signed-in download and public listing verified, both resource tests pass, build OK. All PDF pages visually inspected; no clipping or overlap found. No payroll records changed.

- [x] Extend payslip ingestion with employee/period validation and on-screen, grouped CSV/PDF comparative analysis against recalculated drafts or exact-period approved payroll. Uploaded November slips verified signed-in: all three net amounts match, 19 tests pass, PDF row split corrected and all pages inspected. No live payroll approved; two employee mappings and mixed-period approval remain user review steps. No exact-period approved payroll available to exercise saved-run comparison live.

- [x] Add employee, company and department grouping/sorting to attendance, payroll, clock, lateness, incident, field, violation, performance, profitability and history reports, with matching CSV/PDF export order; signed-in desktop/mobile grouping, CSV and PDF verified. Targeted tests and typecheck pass; full suite has one unrelated stale Pay Master security-access expectation.

- [x] Round reviewed hours/minutes upward to two decimals; optional whole-hour checkbox verified signed-in on desktop/mobile, 26 tests passed. Server preserves reviewed choice; no real employee hours changed for testing.

- [x] Count every ended unconfirmed shift as missing and label all manual reviews; signed-in missing list now shows all three, confirmations persist after reload, and tests pass. No unconfirmed employee hours were approved.

- [x] Remove confirmed missing punches from attendance/dashboard/report counts; verified existing confirmations survive reconciliation and reload, missing list excludes them, and 14 regression tests pass. No employee hours were changed for testing.

- [x] Add in-place clock explanations, guided repairs, activation sharing, punch review and confirmed deletion.
- [x] Restrict Monitoring Center to administrators/Pay Masters; signed-in activation sharing/deletion tested on a temporary clock, desktop/mobile checked. Real employee hours and device locks were not changed for testing; physical-device recovery remains unverified.

- [x] Add an Attendance Monitoring Center showing authorized personal/shared clocks, locations, live activity, connectivity and actionable health details.
- [x] Detect clock failures and sync gaps, notify Pay Masters/admins, and let them acknowledge/resolve incidents without changing punches or payroll.
- [x] Extend AI Paymaster with proactive clock-health checks and recommended next steps while preserving human review and tenant isolation.
- [x] Verify access rules, alert lifecycle, live dashboard interactions, tests and build; report any physical-device or notification-delivery limits. Signed-in desktop/mobile, AI health check, deduplication and acknowledge/resolve/reopen verified; physical-device and external notification delivery not tested.

- [x] Streamline shared-clock QR/email/WhatsApp activation, device permission setup and dedicated home-screen clock entry; retain administrator-issued single-use activation and prevent concurrent redemption.
- [x] Verify real automatic activation, device permissions, admin sharing and mobile layout; temporary clock switched off, no staff punches made. Browser/OS installation and physical-device voice/selfies remain unverified.

- [x] Add atomic platform-Super-Admin multi-company Pay Master assignment in User Management and All Companies Dashboard; preserve employment and administrator authority and enforce the active company's module cap.
- [x] Verify Super Admin saves Loriann's existing Smiley/Sonarisa email-account assignments unchanged, read-back remains Pay Master/non-employee, company-to-payroll entry works, 21 tests pass and build OK. No payroll approved; sign-in as the delegated Pay Master was not exercised.

- [x] Enable payroll-history summaries and employee payslip drill-downs, plus matching dashboard and attendance detail filters and report summary breakdowns.
- [x] Verify signed-in dashboard-to-period details, four saved employee payslips, individual payslip selection, attendance filter navigation and report columns; mobile has no page overflow, 31 tests passed and build OK. Attendance selection had no live records to exercise; no payroll or clock records changed.

- [x] Correct dashboard employee, salary, payroll and attendance totals to the selected company's real employee directory.
- [x] Add an authorized all-companies dashboard for administrators, Pay Masters and super administrators.
- [x] Verify company counts, financial aggregation and signed-in dashboard/company-switch flows (33 tests passed; Smiley 4, Sonarisa 5 saved folders including Cuthbert's clock-enabled folder; no employee records altered).

- [x] Create illustrated full-length user guide and company setup guide covering install/share, punches, disputes, import, AI review and post-approval tasks.
- [x] Add versioned downloadable PDFs to both Training Hubs and Files; retain older resources and uploads. Published-site availability requires the app update.
- [x] Inspect all 36 PDF pages; correct cover spacing and reading-path page numbers; verify both Training downloads and nine relevant tests.

- [x] Build full-coverage onboarding template v2 (Instructions, Company, Employees/HR, Payroll, Allowances & Deductions, Loans & Balances, Accounts, Departments) and verify formulas.
- [x] Extend the importer to read every sheet: company settings, full HR fields, per-employee pay basis/weekly hours, allowances, deductions/creditors, loans, QuickBooks account codes.
- [x] Surface the template: Training Hub listing, company setup page download, and a Files copy.
- [x] Add a coverage test (template fields vs platform fields) and run the test suite; update project notes.

- [x] Make the user's home company the default workspace: fresh sign-in opens it instead of the last company switched to; per-tab marker keeps an in-session switch intact.
- [x] Verify signed-in start lands on Smileys Inc from a SONRISA starting point (dashboard shows 4 active employees, switcher marks it home); 6 new tests pass; build OK.

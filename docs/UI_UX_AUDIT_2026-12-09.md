# Finora UI/UX audit — 09 Dec 2026

Review of the user-facing finance application using the `ux-designer` workflow, current source, saved route captures, and a production-preview inspection at 320px and 390px. Follow-up changes unify selected states across tabs and filter controls, add selected-state accessibility attributes to income/transaction/payroll filters, simplify selected colors in the quick-entry modal, collapse quick presets by default, widen the desktop sidebar to 280px (keeping 260px at 901–1100px), improve the narrow-screen guest action, add actionable savings/debt empty states, add category search with a no-results recovery action, reduce report KPI stacking on mobile, regroup investment settings, and align Finora naming and dark surfaces between the app and landing page.

## Findings by user impact

### Major — Transaction entry asks users to choose between too many equally visible controls

**Who is affected:** anyone logging a routine purchase, especially mobile users.

**Where:** [SmartQuickEntry.tsx](/home/duong/Downloads/Finora/src/components/SmartQuickEntry.tsx:2250), [Transactions.tsx](/home/duong/Downloads/Finora/src/features/transactions/Transactions.tsx:2008). Screens: [mobile entry modal](/home/duong/Downloads/Finora/.taste-skill/review-dec09/add-modal-iphone-final.png), [desktop entry modal](/home/duong/Downloads/Finora/.taste-skill/review-dec09/add-modal-laptop-final.png).

**Evidence:** the entry surface exposes four entry modes, then four transaction types, then free-text/amount input, six presets, date and account controls, and footer actions in one flow. Quick entry and detailed entry compete for prominence.

**Fix applied:** quick presets and the optional numpad now start collapsed behind labelled controls; the date chips use the shared neutral selected state. Quick entry is the default path; scan, AI and detailed entry are shown as secondary choices, with an explicit return-to-quick action in those modes. Amount, description, type, category and account remain immediately available. Further collapsing category/account should be based on a mobile browser pass so routine logging does not become ambiguous.

**Reference:** recognition over recall; one primary action; progressive disclosure (Nielsen heuristics 6 and 8; UX Designer interaction/form guidance).

### Major — Selected-tab styling has conflicting global rules

**Who is affected:** users switching between views across Transactions, Reports, Budgets, Payroll, and other sections; inconsistent active states slow recognition of the current view.

**Where:** [styles.css](/home/duong/Downloads/Finora/src/styles.css:1659), [styles.css](/home/duong/Downloads/Finora/src/styles.css:2058), [styles.css](/home/duong/Downloads/Finora/src/styles.css:2208), [styles.css](/home/duong/Downloads/Finora/src/styles.css:2450).

**Evidence:** there are multiple global selected-state rules. One set uses a neutral surface, while the later tablist rules set light tabs to dark brown with a gold lower edge and dark tabs to gold with a darker lower edge. Component-specific styles add additional active colors. Current captures show dark green, gold, and neutral selected states across screens.

**Fix applied:** a final shared selected-state rule now gives navigation and filter controls a quiet sage surface in light mode and charcoal-sage surface in dark mode, with one border radius and no selected shadow. Income source, payroll month, transaction type/date filters, and quick-entry mode/type now expose `aria-pressed`. The quick-entry icon keeps the income/expense/saving/investment hue as a small semantic cue; the selected surface itself is unified. Chart series chips remain color-coded because their hues identify plotted series.

**Remaining cleanup:** older duplicate CSS blocks still exist earlier in the file. The final rule currently wins by order and specificity, but these blocks should eventually be consolidated to reduce cascade fragility. Some MUI controls still have local inline active colors (for example savings, budgets, debt, and category tabs) and need a browser pass to confirm the final selector wins at every route.

**Reference:** consistency and system status visibility (Nielsen heuristics 1 and 4).

### Major — Reports make users scroll through too many stacked sections to reach analysis

**Who is affected:** people checking a specific financial result on a phone.

**Where:** [Reports.tsx](/home/duong/Downloads/Finora/src/features/reports/Reports.tsx:153), [Reports.tsx](/home/duong/Downloads/Finora/src/features/reports/Reports.tsx:566). Screen: [Reports mobile](/home/duong/Downloads/Finora/.taste-skill/review-dec09/reports-light-iphone.png).

**Evidence:** the latest available 390px route capture is 1,711px tall; current Dec 9 screenshot shows top-level tabs partially clipped behind a scroll affordance and three full-width summary panels before the first analysis chart. Older captures were much longer, so their 8,073px measurement is not used as the current baseline.

**Fix applied:** the three overview KPIs now occupy two rows on phone screens instead of three full-width rows; the final KPI spans the second row to remain readable. The report already defaults to the Dòng tiền tab. Further section collapsing is still needed for users who choose Tất cả.

**Reference:** match information to the user's question and reduce unnecessary recall/scroll (Nielsen heuristic 8; UX Designer data-visualization guidance).

### Major — Mobile shell gives too much space to global controls

**Who is affected:** phone users who need the active screen title and its primary task.

**Where:** [Layout.tsx](/home/duong/Downloads/Finora/src/components/Layout.tsx:840), [Layout.tsx](/home/duong/Downloads/Finora/src/components/Layout.tsx:890). Screens: [dashboard mobile](/home/duong/Downloads/Finora/.taste-skill/review-dec09/dashboard-iphone-current.png), [transactions mobile](/home/duong/Downloads/Finora/.taste-skill/review-dec09/transactions-iphone-final.png).

**Evidence:** the header contains a menu, brand, current page label, sync/status, privacy, theme, and notification controls; the bottom navigation and floating assistant add more persistent chrome. Page names are shortened in the narrow header and the floating assistant sits close to content/navigation.

**Next:** retain page identity and the two or three frequent global actions in the header; put the rest in the menu. Keep the bottom bar to primary navigation, and verify the assistant button never covers focused controls or the last content row.

**Reference:** mobile navigation should keep top level scannable and sticky elements must not obscure focus (WCAG 2.4.11; UX Designer navigation/mobile guidance).

### Major — 320px auth view has an edge-hugging action and small text

**Who is affected:** users on narrow phones and users who increase text size.

**Where:** [Auth.tsx](/home/duong/Downloads/Finora/src/features/auth/Auth.tsx:1). Inspection output: [320px report](/home/duong/Downloads/Finora/.taste-skill/ux-review-current/mobile-320-page-01.jpg).

**Evidence:** production inspection at 320px reports the “Dùng ngay không cần tài khoản” text block 7px from the left edge, against the 16–20px content margin; 60% of measured text is below 13px at 320px and 390px. There is no horizontal overflow. The title and form remain visible.

**Fix applied:** guest access button now fills its parent safely, wraps long copy, and uses responsive horizontal padding with a 44px minimum height. The existing production capture measured the old layout; verify the new layout at 320px/200% zoom and with expanded translated copy in a browser.

**Reference:** WCAG 1.4.10 Reflow (content must remain usable without two-dimensional scrolling) and UX Designer visual/mobile guidance. The measurement found no horizontal overflow; the edge spacing and small type are usability findings, not a claimed WCAG failure.

## Minor findings

### Income, expense, payroll, and report filters used different selection languages

**Who is affected:** users who move between income-source filters, transaction filters, payroll periods, report tabs, and quick entry.

**Evidence:** income sources used primary-colored chips; transaction type filters used semantic red/green while date filters used a hard-coded gold; payroll month chips used the primary color; report section tabs had a separate selected color; quick entry used four unrelated dark saturated fills. Report chart-series toggles use semantic colors for a different purpose and should remain distinct.

**Fix applied:** the selected background, border, radius, and weight are now consistent across these navigational/filter choices. `aria-pressed` was added where it was missing. Semantic chart series color remains intact.

### Sidebar width was tight for longer labels

**Who is affected:** desktop users scanning the main navigation.

**Fix applied:** desktop sidebar width is 280px; compact desktop widths from 901–1100px stay at 260px to preserve content room. The mobile drawer continues to cap its width at 85vw.

### Finance screens need a second hierarchy pass after the selection-state fix

**Who is affected:** users managing money goals, debt, budgets, and investments.

**Evidence:** the current mobile captures show savings and debt empty states taking substantial vertical space, categories rendered as a long card feed, and investments stacking filters and KPIs before detail. The route review also found the reports page stacks multiple sections before focused analysis, while transaction entry exposes multiple modes and advanced controls together.

**Fix applied:** the investment header has fewer actions; source settings now sit beside the position list, the AI recommendation preview uses less space with a clear details action, and the portfolio dashboard now appears before the quick investment form. Savings/debt empty states and category search were also improved in this pass. Align money values, period labels, and account/category context across goals, debt, budgets, and net-worth cards in a dedicated data/UI pass before changing their calculations.

This pass reviewed presentation consistency and saved route captures; it did not verify financial calculations or reconcile goal/debt/budget values against live user data.

### Category management turns a short scan into a long card feed

**Who is affected:** people finding or editing one category among many.

**Where:** [Categories.tsx](/home/duong/Downloads/Finora/src/features/categories/Categories.tsx:160). Existing 390px captures range from about 3,329–3,394px page height for 19 categories.

**Fix applied:** added a category-name search and a no-results message with a one-click clear action. A compact list/table mode remains a larger follow-up.

**Reference:** search/filter patterns and recognition over recall (UX Designer search/table guidance).

### Investment view stacks many controls and KPIs before useful detail

**Who is affected:** users who want to check an asset or add an investment quickly.

**Where:** [Assets.tsx](/home/duong/Downloads/Finora/src/features/assets/Assets.tsx:103). Existing 390px captures are about 2,450–3,542px tall. Screen: [assets mobile](/home/duong/Downloads/Finora/.taste-skill/review-round-2/assets-final-390.png).

**Fix:** group controls under portfolio/entry sections and place the most useful current position or next action before secondary risk and data-source controls.

### Empty states leave large unused regions or lack a clear next task

**Who is affected:** new users with no savings goals, debts, or investments.

**Where:** [Savings.tsx](/home/duong/Downloads/Finora/src/features/savings/Savings.tsx:227), [Debts.tsx](/home/duong/Downloads/Finora/src/features/debts/Debts.tsx:294). Screens: [savings mobile](/home/duong/Downloads/Finora/.taste-skill/review-round-2/savings-390.png), [debts mobile](/home/duong/Downloads/Finora/.taste-skill/review-round-2/debts-390.png).

**Fix applied:** savings and debt empty states now use short explanatory copy and a direct create action, with less vertical padding. Table empty rows also use concise instructions. Verify actual rendered height on mobile in a browser.

**Reference:** empty states should explain what appears and provide the next action (UX Designer onboarding guidance).

### Landing and authenticated app need one brand lockup and a final visual comparison

**Who is affected:** prospective users moving from marketing into the app.

**Where:** [LandingPage.tsx](/home/duong/Downloads/Finora/src/features/landing/LandingPage.tsx:1), [Layout.tsx](/home/duong/Downloads/Finora/src/components/Layout.tsx:1). Screen: [landing desktop](/home/duong/Downloads/Finora/.taste-skill/review-dec09/landing-light-laptop-final.png).

**Evidence:** marketing uses a dark visual language while the app also supports a pale sage light theme. Branding had shifted between “Finora”, “Tích Sản” and “AI Personal CFO”.

**Fix applied:** the app and landing now use the Finora / Tích Sản lockup, the unsupported “AI CFO first in Vietnam” hero claim was replaced with a product description, the landing's dark surfaces now match the app's dark theme, and the investment accent was changed from violet to the shared gold accent. An unsupported 20.5% expected-return figure was removed from the demo and labelled as illustrative. A final browser comparison at mobile and desktop widths and a broader marketing-claim review remain.

## Route coverage and limits

- Existing captures cover overview, transactions, accounts, assets, income, payroll, categories, budgets, savings, debts, reports, settings, pricing, calendar, and recurring transactions at 390px; a subset also has 768px and 1440px captures.
- The current production inspection at 320px/390px was on the logged-out/auth screen. At 320px it found no horizontal overflow and no browser console errors, but reported the edge text, heavy static panel shadow, and small-text findings above.
- Admin views were not reviewed because no admin session was available. This pass did not test 200% zoom, keyboard-only operation, screen readers, slow network, all error states, every create/edit success path, or physical iOS/Android safe areas. Do not treat saved screenshots or automated inspection as proof of those states.

## Skill installation

Installed `ux-designer` into `~/.agents/skills/ux-designer` for Codex. The installer reported that PromptScript does not support global skill installation; Codex installation completed successfully.

## Follow-up verification

- `pnpm build` passes. Vite warns that the environment uses Node 20.18.0 (below its 20.19+ recommendation) and that the main JS chunk exceeds 1.5 MB.
- `pnpm test` passes: 23 files, 221 tests.
- `git diff --check` passes for the touched UI and audit files.
- No browser binary is available in this workspace, so the latest changes were not visually re-captured at mobile/desktop widths. Use the saved routes/screenshots as the prior baseline, not as a post-change visual pass.

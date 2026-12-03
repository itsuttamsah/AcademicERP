# Fee & Billing Management

47 page files under `src/pages/FeeManagement/`. This README documents what
each page actually does, which API endpoints it calls, which database
tables sit behind those endpoints, and its real implementation status —
verified against the code (routing in `App.tsx`, calls in each file), not
inferred from filenames.

**Headline findings from this pass:**
- **12 of 47 files are unbuilt placeholders** ("Placeholder page" / "under development") — see §5.
- **2 files are dead code**, never imported by the router — see §6.
- **2 database tables used by `fee_ledger.js` (`fee_ledger_credits`,
  `payment_allocations`) were missing from the baseline migration set** —
  now added as `database/migrations/0010_fees_addendum_schema.sql`, copied
  directly from that route file's own table-creation code.

---

## 1. Fee Item Setup (`FeeItemSetup/`)

Configuring what can be charged, and the rules/reductions/penalties around it.

| Page | Route | Calls | DB tables | Status |
|---|---|---|---|---|
| `FeeItemPage/FeeItemPage.jsx` | `/fee-management/fee-item` | tab container — no direct calls | — | Built (wraps 3 tabs below) |
| ↳ `FeeItemTab.jsx` | (tab) | `GET/POST/PUT/DELETE /api/fee-items` | `fee_items` | Built |
| ↳ `GroupwiseFeeItemTab.jsx` | (tab) | `/api/fee-item-groups`, `/api/fee-items` | `fee_item_groups`, `fee_item_group_items` | Built |
| ↳ `LedgerCodesTab.jsx` | (tab) | `/api/fee-ledger-codes` | `fee_ledger_codes` | Built |
| `FeeItemCreatePage.jsx` | (modal/sub-page of Fee Item) | `/api/fee-items`, `/api/fee-ledger-codes` | `fee_items`, `fee_ledger_codes` | Built |
| `discount/DiscountSetupPage.jsx` | `/fee-management/discount-setup` | tab container | — | Built (wraps 3 tabs below) |
| ↳ `DiscountMasterTab.jsx` | (tab) | `/api/discounts`, `/api/fee-items` | `fee_discount_master`, `fee_discount_items` | Built |
| ↳ `DiscountMasterWiseTab.jsx` | (tab) | `/api/discounts/student-assignments`, `/api/discounts` | `fee_discount_student_assignments` | Built |
| ↳ `StudentWiseSetupTab.jsx` | (tab) | `/api/discounts/student/:id/effective`, `/api/discounts/student/:id/overrides` | `fee_discount_student_overrides` | Built |
| ↳ `DiscountReportTab.jsx` | (tab) | `/api/discounts/discount-report` | reads across the above | Built |
| `ConcessionWaivers/ConcessionWaiversPage.jsx` | `/fee-management/concession-waivers` | tab container | — | Built (wraps 3 tabs below) |
| ↳ `WaiverCategoriesTab.jsx` | (tab) | `/api/concessions/categories` | `fee_waiver_categories`, `fee_waiver_allowed_items` | Built |
| ↳ `StudentWaiverApplyTab.jsx` | (tab) | `/api/concessions/applications` | `fee_waiver_applications` | Built |
| ↳ `WaiverApprovalTab.jsx` | (tab) | `/api/concessions/applications/:id` (approve/reject) | `fee_waiver_applications` | Built |
| ↳ `ConcessionReportTab.jsx` | (tab) | `/api/concessions/report` | reads across the above | Built |
| `FineSetup/FineSetupPage.jsx` | `/fee-management/fine-setup` | tab container | — | Built (wraps 3 tabs below) |
| ↳ `FineMasterTab.jsx` | (tab) | `/api/fee-fines/master` | `fee_fine_master` | Built |
| ↳ `RangeFineSetupTab.jsx` | (tab) | `/api/fee-fines/range-settings`, `/api/fee-fines/global-settings` | `fee_range_fine_settings`, `fee_range_fine_intervals`, `fee_fine_general_settings` | Built |
| ↳ `StudentFineApplyTab.jsx` | (tab) | `/api/fee-fines/student-fines` | `fee_student_fines` | Built |
| ↳ `FineReportTab.jsx` | (tab) | `/api/fee-fines/report` | reads across the above | Built |
| `StudentOpening/StudentOpeningPage.jsx` | `/fee-management/student-opening` | tab container | — | Built (wraps 3 tabs below) |
| ↳ `StudentWiseTab.jsx` | (tab) | `/api/student-opening/class/:classId` | `student_opening_balances` | Built |
| ↳ `FeeItemWiseTab.jsx` | (tab) | `/api/student-opening/fee-item` | `student_opening_balances` | Built |
| ↳ `OpeningReportTab.jsx` | (tab) | `/api/student-opening` | `student_opening_balances` | Built |
| `FeeMappingPage.jsx` *(in `FeeItemSetup/`)* | — not routed — | none | — | **Dead file — see §6** |

## 2. Fee Mapping (`FeeMapping/`)

Controls which fee items apply to which students — the actual routed
module is `FeeMapping/FeeMappingPage.jsx` (not the placeholder of the same
name in `FeeItemSetup/`, see §6).

| Page | Route | Calls | DB tables | Status |
|---|---|---|---|---|
| `FeeMappingPage.jsx` | `/fee-management/fee-mapping` | tab container | — | Built (wraps tabs below) |
| ↳ `ClassRulesTab.jsx` | (tab) | `/api/fee-mappings/class-rules` | `class_fee_mappings` | Built |
| ↳ `IndividualAssignmentTab.jsx` | (tab) | `/api/fee-mappings/individual/*` | `student_fee_mappings` | Built |
| ↳ `FeeExceptionsTab.jsx` | (tab) | `/api/fee-item-groups/assigned/list`, `/api/fee-item-groups/student/:id` | `fee_item_groups`, `student_fee_item_groups` | Built |
| ↳ `BoardingPlansTab.jsx` | (tab) | `/api/fee-mappings/individual/section` | `student_fee_mappings` | Built (generic tab, boarding-specific framing only) |
| ↳ `ExtraCurriculumTab.jsx` | (tab) | `/api/fee-mappings/individual/section` | `student_fee_mappings` | Built (same underlying tab as above) |
| ↳ `RecordAssignmentModal.jsx` | (modal, used by tabs above) | `/api/fee-mappings/individual/section` | `student_fee_mappings` | Built |
| ↳ `CategoryRulesTab.jsx` | (tab) | none | — | **Placeholder — see §5** |
| ↳ `AdvancedRulesTab.jsx` | (tab) | none | — | **Placeholder — see §5** |
| ↳ `LearningMediumTab.jsx` | (tab) | none | — | **Placeholder — see §5** |

## 3. Billing (`Billing/`)

| Page | Route | Calls | DB tables | Status |
|---|---|---|---|---|
| `BillGeneratePage/BillGeneratePage.jsx` | `/fee-management/bill-generate` | `/api/billing/generate`, `/api/billing/generate-preview`, `/api/billing/generation-report` | `student_bills`, `student_bill_items` (via `backend/services/feeCalculationService.js`) | Built |
| `BillPrintPage.jsx` | `/fee-management/bill-print` | `/api/billing/search` | `student_bills`, `student_bill_items` | Built |
| `ManualBillingPage.jsx` | `/fee-management/manual-billing` | none | — | **Placeholder — see §5** |
| `FeeDebitPage.jsx` | `/fee-management/fee-debit` | none | — | **Placeholder — see §5** |

## 4. Ledger, Reports & Standalone Pages

| Page | Route | Calls | DB tables | Status |
|---|---|---|---|---|
| `Ledger/LedgerBookPage.jsx` | `/fee-management/fee-receipt` (menu label: "Ledger Book") | `/api/fee-ledger/*`, `/api/fee-ledger/credits/*`, `/api/fee-ledger/search` | `fee_ledger_credits`, `payment_allocations`, `student_bills`, `student_bill_items` — see gap note above | Built |
| `FamilyFeePage.jsx` | `/fee-management/family-fee` | none | — | **Built (new Family Fee scaffold)** |
| `FeeReturnPage.jsx` | `/fee-management/fee-return` | none | — | **Placeholder — see §5** |
| `FeeSetupPage.jsx` | `/fee-management/setup` | none | — | **Placeholder — see §5** |
| `Report/StudentStatementPage.jsx` | `/fee-management/report/student-statement` | none | — | **Placeholder — see §5** |
| `Report/FeeSummaryPage.jsx` | `/fee-management/report/fee-summary` | none | — | **Placeholder — see §5** |
| `Report/IncomeRegisterPage.jsx` | `/fee-management/report/income-register` | none | — | **Placeholder — see §5** |
| `Report/FeeAdditionalReportPage.jsx` | `/fee-management/report/additional` | none | — | **Placeholder — see §5** |
| `FeeReceiptPage.jsx` *(root of `FeeManagement/`)* | — not routed — | none | — | **Dead file — see §6** |

## 5. Unbuilt Pages (12 total)

All 12 render nothing but a heading and "Placeholder page" / "This module
is under development" text — no API calls, no logic:

- `Billing/ManualBillingPage.jsx`, `Billing/FeeDebitPage.jsx`
- `FeeMapping/tabs/CategoryRulesTab.jsx`, `AdvancedRulesTab.jsx`, `LearningMediumTab.jsx`
- `FeeReturnPage.jsx`, `FeeSetupPage.jsx`
- `Report/StudentStatementPage.jsx`, `FeeSummaryPage.jsx`, `IncomeRegisterPage.jsx`, `FeeAdditionalReportPage.jsx`

If any of these are expected to be live for staff, they need to be
prioritized — from the menu, a user can navigate to all of them today and
get an empty page.

## 6. Dead Files (2 total)

Neither of these is imported anywhere in `App.tsx` — they exist on disk but
no route ever renders them:

- `FeeItemSetup/FeeMappingPage.jsx` — a placeholder stub that's shadowed by
  the real, fully-built `FeeMapping/FeeMappingPage.jsx`. Likely left over
  from before the Fee Mapping module was built out. Safe to delete once
  confirmed, or keep if there's a reason to reintroduce it as a separate page.
- `FeeReceiptPage.jsx` (root level) — another placeholder stub; the "Ledger
  Book" menu item actually routes to `Ledger/LedgerBookPage.jsx` instead.

## 7. Database Gap Found & Fixed

`fee_ledger.js` (and `fee_fines.js`, which reads from the same tables)
depend on `fee_ledger_credits` and `payment_allocations`. These weren't in
`database/migrations/0006_fees_schema.sql` because that migration was built
from a database export taken before `fee_ledger.js` existed. Both tables
self-create on backend startup (`ensureTable()` in `fee_ledger.js`), so the
app still worked — but a fresh database set up purely from
`database/migrations/` would have been missing them until the backend ran
once. Added as `database/migrations/0010_fees_addendum_schema.sql`,
verified against a live MySQL/MariaDB instance (fresh apply + no-op re-apply,
both clean).

## 8. Shared Dependency

`Billing/BillGeneratePage/BillGeneratePage.jsx` is the only page that pulls
in `backend/services/feeCalculationService.js` (via the billing API) rather
than doing fee math client-side — worth knowing if you're tracing a billing
calculation bug, since the logic lives server-side in that one service file,
not scattered across the page components.

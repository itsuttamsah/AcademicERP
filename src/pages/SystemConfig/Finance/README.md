# Finance Configuration

This directory contains the Finance submenu pages under **System Configuration**.

## Navigation

- **System Configuration**
  - **Finance**
    - **Ledger Group**: `/system-config/finance/ledger-group`
    - **Ledger**: `/system-config/finance/ledger`
    - **Voucher**: `/system-config/finance/voucher`

The menu tree is defined in `src/utils/menuData.tsx` and the routes are registered in `src/App.tsx`.

## Ledger Page

Source: `LedgerPage.tsx`

The Ledger page is a persisted ledger master screen. It loads ledger records from `/api/ledgers`, supports filtering and pagination, and allows users to add, edit, or delete ledger records through the backend.

### List view

The list view contains:

- A searchable ledger table.
- An **Add Ledger** action.
- Configurable entries per page.
- Ledger Group filter.
- Ledger Type filter.
- Status filter: Active or Inactive.
- Edit and delete actions for each row.
- Pagination.
- Export metadata title: `Ledger_Master_List`.

The table displays:

| Column | Description |
| --- | --- |
| Ledger Name | Ledger display name. |
| Code | Unique or manually entered ledger code. |
| Ledger Group | Selected group name. |
| Type | Ledger type. |
| Opening Balance | Amount with DR or CR balance type. |
| Status | Active or Inactive. |

### Seeded ledgers

The initial page state includes example/system records such as:

- Cash
- Bank - Main Account
- Student Receivables
- Tuition Fee Income
- Transport Fee Income
- Fine Income
- Student Fee Advance

These defaults are seeded by `database/migrations/0027_finance_default_groups_ledgers.sql`. The frontend keeps the `SEED_LEDGERS` constant only as a fallback when the API cannot be reached.

## Add and Edit Form

Clicking **Add Ledger** opens a form. Clicking **Edit** loads the selected row into the same form. The form has four tabs:

1. **Basic Info**
2. **Contact Details**
3. **Other Details**
4. **Doc. Attach**

The left side also contains shared ledger controls:

- Status: Active or De-Active.
- Bill wise adjustments.
- Inventory Values are affected.
- Cost content are applied.
- Active Cheque Details.
- Is Import or Export Ledger.

### Basic Info tab

Fields:

- **Name**: Required ledger name.
- **Alias**: Optional short name.
- **Code**: Required ledger code. The **Auto** button generates a code from the group and ledger name.
- **Group**: Required searchable ledger-group dropdown.
- **PAN/VAT No.**
- **Address**
- **Credit Limit**
- **Credit Days**
- **Credit Policy**: ALLOW, WARN, or BLOCK.
- **Opening Balance**: Numeric amount.
- **Balance Type**: DR or CR.
- **Date From**: Nepali calendar date picker in B.S. mode.
- **Currency**: NPR, USD, INR, EUR, or GBP.
- **SalesMan**
- **Area**
- **Debtor/Creditor Type**: None, Student, Parent, Supplier, Employee, or Other.
- **Debtor/Creditor Route**: None, Standard, Export, or Import.
- **Notes**: Internal notes.

Fee Items connect to this Ledger page through the Fee Item form's **Ledger** dropdown. The selected ledger is stored as `fee_items.ledger_id`, and the Fee Item list displays the linked ledger name, code, and ledger group.

All dropdowns in the add form use the shared `SearchableSelect` component. The date field uses the shared `NepaliDatePicker` component.

Selecting a ledger group automatically derives:

- Balance type from the group normal balance.
- A default ledger type from the group nature/name.
- A suggested **Types of ledger** value: Bank Accounts -> BANK, Cash-in-Hand -> CASH, receivable groups -> RECEIVABLE, liability/payable/creditor groups -> PAYABLE, income groups -> INCOME, expense groups -> EXPENSE, and other groups -> GENERAL.
- Bill-wise behavior for receivable/payable ledgers.
- Reconciliation for bank/cash ledgers.

The selected group also displays its nature and normal balance below the dropdown.

The suggested **Types of ledger** value is not forced. It is written into the shared dropdown when the Group changes, and the user can select a different value afterward. Available values are GENERAL, CASH, BANK, RECEIVABLE, PAYABLE, INCOME, EXPENSE, and OTHERS.

### Contact Details tab

Contact and party fields include:

- Contact member name.
- Designation.
- Address.
- Email ID.
- Citizenship number.
- Mobile number 1.
- Mobile number 2.
- Telephone number 1.
- Telephone number 2.

The **Add New Member** action adds a contact member to the in-memory member list. Added members appear in a table with an option to remove them.

### Other Details tab

Bank and ledger detail fields include:

- Bank Name.
- Bank Account No.
- Types of ledger: GENERAL, CASH, BANK, RECEIVABLE, PAYABLE, INCOME, EXPENSE, or OTHERS.
- Rate.
- Additional Cost On The Basis Of (Inventory): Amount, Quantity, or Percentage.
- For Branch.
- Appropriate to: Both, Purchase, or Sales.
- Ledger Wise Cost Center.
- Is L.C.
- General Ledger selector when L.C. is enabled.
- Block Transaction Debit.
- Block Transaction Credit.
- Not Visible.

Area details include:

- Province.
- District.
- Palika.
- Tole.
- Ward No.

### Doc. Attach tab

The document section contains:

- Document type: Agreement, VAT Document, Bank Document, License, or Other.
- File attachment input.
- Add More action.
- Attached-document table with serial number, type, name, and remove action.

The UI is prepared for document attachments, but attachment persistence is not currently implemented in `LedgerPage.tsx`.

## Form actions

- **Back To List** closes the form and returns to the ledger list.
- **Reset** replaces the current form state with the default empty form.
- **Save** creates a new ledger through `/api/ledgers`.
- **Update** updates the selected ledger through `/api/ledgers/:id`.
- **Delete** removes a non-system ledger through `/api/ledgers/:id` after confirmation.

Required fields checked before save:

- Ledger Name.
- Ledger Code.
- Ledger Group.

System ledgers cannot be deleted. The page shows a protection message and instructs the user to deactivate the ledger instead.

## Shared components

The Ledger page uses these reusable project components:

- `@/components/TableControls`
- `@/components/DataTable`
- `@/components/ConfirmModal`
- `@/components/SearchableSelect`
- `@/components/NepaliDatePicker`

The date picker is explicitly configured with `mode="bs"`, so the opening-balance date is entered as a Bikram Sambat date.

## State and persistence

Current implementation details:

- Ledger records are loaded from `/api/ledgers`.
- Add, edit, and delete operations are persisted through the Finance Ledger API.
- Filters, pagination, and contact members remain React local state.
- If the API cannot be reached, the page falls back to `SEED_LEDGERS` for display.
- The Fee Item Ledger dropdown reads the same `/api/ledgers` data, so it lists persisted Finance Ledger records.
- The document file input does not yet add uploaded files to `doc_attachments`.
- The General Ledger selector shown for L.C. currently has a placeholder option only.

## Future integration checklist

When connecting this page to the backend:

1. Load ledger groups and ledger types from the backend where appropriate.
2. Persist the extended form fields that are not yet included in the basic Ledger API payload.
3. Persist B.S. dates using the same date format used by the backend.
4. Upload and persist document attachments.
5. Add server-side validation for code uniqueness and protected system ledgers.
6. Preserve the existing shared dropdown and Nepali date-picker components.
7. Add tests for group-derived defaults, required-field validation, system-ledger protection, filtering, and date serialization.

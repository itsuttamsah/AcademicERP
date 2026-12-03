// src/components/table/index.js
// Complete 3-Tier Table System for Medhavan ERP

// Tier 1: Simple Display Table (DataTable)
export { default as DataTable } from '../DataTable';

// Tier 2: Inline Editable Spreadsheet Table
export { default as EditableTable } from './EditableTable';

// Tier 3: Advanced Excel-Grade Data Grid (Resizing, Pinning, Visibility)
export { default as AdvancedDataGrid } from './AdvancedDataGrid';

// Supporting Table Components
export { default as TableControls } from '../TableControls';
export { default as DataTableFooter } from '../DataTableFooter';
export { default as Pagination } from '../Pagination';

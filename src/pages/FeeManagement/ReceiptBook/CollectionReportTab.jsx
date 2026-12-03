import React, { useState, useMemo } from "react";
import { RefreshCw, Download, Printer } from "lucide-react";
import NepaliDate from "nepali-date-converter";
import NepaliDatePicker from "@/components/NepaliDatePicker";
import SearchableSelect from "@/components/SearchableSelect";
import { exportToExcel } from "@/utils/exportUtils";
import { printData } from "@/utils/printUtils";
import DataTable from "@/components/DataTable";
import Button from '@/components/ui/Button';
import apiClient from '@/utils/apiClient';

const COLUMNS = [
  { key: "date", label: "Date", width: 100 },
  { key: "created_by", label: "Accountant", width: 150 },
  { key: "cash_total", label: "Cash", width: 110, numeric: true },
  { key: "bank_total", label: "Bank", width: 110, numeric: true },
  { key: "discount_total", label: "Discount", width: 110, numeric: true },
  { key: "receipt_count", label: "Receipts", width: 90, numeric: true },
  { key: "total", label: "Total Collected", width: 130, numeric: true },
];

const fmt = (n) =>
  Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// `employeeOptions` is passed down from LedgerBookPage so the accountant
// filter reuses the same active-employee list as the Collect Payment tab,
// instead of fetching it a second time.
const CollectionReportTab = ({ employeeOptions = [] }) => {
  const [dateFrom, setDateFrom] = useState(
    new NepaliDate().format("YYYY-MM-DD"),
  );
  const [dateTo, setDateTo] = useState(new NepaliDate().format("YYYY-MM-DD"));
  const [accountantFilter, setAccountantFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [rows, setRows] = useState([]);

  // The report groups by created_by, which is stored as a display-name
  // string, not an employee id — so the accountant dropdown filters by name.
  const accountantOptions = useMemo(
    () => [
      { value: "", label: "All Accountants" },
      ...employeeOptions.map((e) => ({
        value: e.label.split("-Ep:")[0],
        label: e.label.split("-Ep:")[0],
      })),
    ],
    [employeeOptions],
  );

  const handleLoad = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (dateFrom) qs.append("date_from", dateFrom);
      if (dateTo) qs.append("date_to", dateTo);
      if (accountantFilter) qs.append("created_by", accountantFilter);

      const data = await apiClient.get(`/api/fee-ledger/reports/collection-summary?${qs.toString()}`);
      setRows(
        (Array.isArray(data) ? data : []).map((r) => ({
          ...r,
          cash_total: Number(r.cash_total || 0),
          bank_total: Number(r.bank_total || 0),
          discount_total: Number(r.discount_total || 0),
          receipt_count: Number(r.receipt_count || 0),
          total: Number(r.cash_total || 0) + Number(r.bank_total || 0),
        })),
      );
      setLoaded(true);
    } catch (err) {
      console.error("[CollectionReport] fetch error:", err);
      setRows([]);
      setLoaded(true);
    } finally {
      setLoading(false);
    }
  };

  const totals = useMemo(
    () => ({
      cash_total: rows.reduce((s, r) => s + r.cash_total, 0),
      bank_total: rows.reduce((s, r) => s + r.bank_total, 0),
      discount_total: rows.reduce((s, r) => s + r.discount_total, 0),
      receipt_count: rows.reduce((s, r) => s + r.receipt_count, 0),
      total: rows.reduce((s, r) => s + r.total, 0),
    }),
    [rows],
  );

  const reportColumns = COLUMNS.map((column) => ({
    key: column.key,
    label: column.label,
    width: column.width,
    align: column.numeric ? "right" : "left",
    render: (row) => column.key === "date"
      ? row.date
      : column.key === "created_by"
        ? row.created_by || "—"
        : column.key === "receipt_count"
          ? row.receipt_count
          : fmt(row[column.key]),
  }));

  return (
    <div
      className="sub-tab-content"
      style={{
        padding: "var(--tab-content-padding)",
        display: "flex",
        flexDirection: "column",
        gap: "5px",
      }}
    >
      <div
        style={{
          display: "flex",
          gap: "16px",
          alignItems: "flex-end",
          flexWrap: "wrap",
        }}
      >
        <div>
          <label
            style={{
              display: "block",
              fontSize: "13px",
              color: "#475569",
              marginBottom: "4px",
              fontWeight: 500,
            }}
          >
            Date From
          </label>
          <NepaliDatePicker value={dateFrom} onChange={setDateFrom} />
        </div>
        <div>
          <label
            style={{
              display: "block",
              fontSize: "13px",
              color: "#475569",
              marginBottom: "4px",
              fontWeight: 500,
            }}
          >
            Date To
          </label>
          <NepaliDatePicker value={dateTo} onChange={setDateTo} />
        </div>
        <div style={{ width: "220px" }}>
          <label
            style={{
              display: "block",
              fontSize: "13px",
              color: "#475569",
              marginBottom: "4px",
              fontWeight: 500,
            }}
          >
            Accountant
          </label>
          <SearchableSelect
            options={accountantOptions}
            value={accountantFilter}
            onChange={setAccountantFilter}
            placeholder="All Accountants"
          />
        </div>
        <button
          className="btn btn-success"
          onClick={handleLoad}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? "spin-anim" : ""} />{" "}
          {loading ? "Loading..." : "Load"}
        </button>
        <div style={{ display: "flex", gap: "8px", marginLeft: "auto" }}>
          <Button
            variant="outline"
            title="Export to Excel"
            onClick={() => exportToExcel(rows, COLUMNS, "Collection_Summary")}
            disabled={!rows.length}
          >
            <Download size={14} /> Export
          </Button>
          <Button
            variant="outline"
            title="Print"
            onClick={() => printData(rows, COLUMNS, "Daily Collection Summary")}
            disabled={!rows.length}
          >
            <Printer size={14} /> Print
          </Button>
        </div>
      </div>

      <DataTable
        className="collection-report-table"
        columns={reportColumns}
        rows={rows}
        rowKey={(row, index) => `${row.date}-${row.created_by}-${index}`}
        showActions={false}
        showFooter={false}
        stickyHeader
        maxHeight="calc(100vh - 330px)"
        loading={loading}
        emptyMessage={!loaded ? "Choose a date range and click Load." : "No collections found in this range."}
      />
      {rows.length > 0 && (
        <div className="receipt-record-total" style={{ gap: '16px', flexWrap: 'wrap' }}>
          <strong>Total</strong>
          <span>Cash: <strong>{fmt(totals.cash_total)}</strong></span>
          <span>Bank: <strong>{fmt(totals.bank_total)}</strong></span>
          <span>Discount: <strong>{fmt(totals.discount_total)}</strong></span>
          <span>Receipts: <strong>{totals.receipt_count}</strong></span>
          <span>Collected: <strong>{fmt(totals.total)}</strong></span>
        </div>
      )}
    </div>
  );
};

export default CollectionReportTab;

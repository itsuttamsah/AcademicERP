import React, { useState, useEffect, useMemo } from "react";
import {
  Calendar,
  X,
  AlertCircle,
  CheckCircle,
  Clock,
} from "lucide-react";
import NepaliDate from "nepali-date-converter";
import SearchableSelect from "../../../components/SearchableSelect";
import TableControls from "../../../components/TableControls";
import DataTable from "../../../components/DataTable";
import NepaliDatePicker from "../../../components/NepaliDatePicker";
import API_URL from "../../../config/api.js";
import { useTeacher } from "../../context/TeacherContext";
import { confirmDialog, alertDialog } from '@/components/ConfirmDialog';

/**
 * Student Leave Request Page — Teacher Portal
 *
 * Teachers can view and manage leave requests from their students.
 * Features: Nepali calendar date selection, default 1-week range, sorting, and advanced filtering.
 */

interface LeaveRequest {
  id: string;
  studentId: string;
  studentName: string;
  class: string;
  section: string;
  rollNo: string;
  requestDate: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
}

const BS_MONTHS = [
  "Baisakh",
  "Jestha",
  "Ashadh",
  "Shrawan",
  "Bhadra",
  "Ashwin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
];

const formatNepaliDate = (isoString: string) => {
  if (!isoString) return "—";
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "—";
    const nd = new NepaliDate(d);
    const yyyy = nd.getYear();
    const monthName = BS_MONTHS[nd.getMonth()] || "";
    const dd = String(nd.getDate()).padStart(2, "0");
    return `${dd} ${monthName} ${yyyy}`;
  } catch (e) {
    return "—";
  }
};

const getNepaliDateRange = (days: number = 7) => {
  const today = new NepaliDate();
  const fromDate = new NepaliDate(today.getYear(), today.getMonth(), today.getDate());
  const toDate = new NepaliDate(today.getYear(), today.getMonth(), today.getDate() + days - 1);
  return { fromDate, toDate };
};

const formatDateForInput = (nepaliDate: NepaliDate | null) => {
  if (!nepaliDate) return "";
  const y = nepaliDate.getYear();
  const m = String(nepaliDate.getMonth() + 1).padStart(2, "0");
  const d = String(nepaliDate.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const StudentLeaveRequestPage: React.FC = () => {
  const { token } = useTeacher();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Date range (Nepali Calendar - default 1 week)
  const { fromDate: defaultFromDate, toDate: defaultToDate } =
    getNepaliDateRange(7);
  const [fromDate, setFromDate] = useState(formatDateForInput(defaultFromDate));
  const [toDate, setToDate] = useState(formatDateForInput(defaultToDate));

  // Filters
  const [sortBy, setSortBy] = useState("today");
  const [searchTerm, setSearchTerm] = useState("");
  const [todaysApplicationCount, setTodaysApplicationCount] = useState(0);

  // Fetch students
  useEffect(() => {
    if (!token) return;
    const fetchStudents = async () => {
      try {
        setLoading(true);
        const response = await fetch(`${API_URL}/teacher/my-students`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) throw new Error("Failed to fetch students");
        // We fetch students but don't use them in the new UI
      } catch (err) {
        console.error("Error fetching students:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchStudents();
  }, [token]);

  // Fetch leave requests with date range
  useEffect(() => {
    if (!token) return;
    const fetchLeaveRequests = async () => {
      try {
        setLoading(true);
        setError(null);
        const params = new URLSearchParams();
        params.append("fromDate", fromDate);
        params.append("toDate", toDate);

        const url = `${API_URL}/teacher/student-leave-requests?${params.toString()}`;
        const response = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) throw new Error("Failed to fetch leave requests");
        const data = await response.json();
        const requests: LeaveRequest[] = Array.isArray(data) ? data : data.data || [];
        setLeaveRequests(requests);

        // Count today's applications
        const today = new Date().toISOString().split("T")[0];
        const todayCount = requests.filter(
          (req: LeaveRequest) =>
            req.requestDate &&
            req.requestDate.startsWith(today)
        ).length;
        setTodaysApplicationCount(todayCount);
      } catch (err) {
        console.error("Error fetching leave requests:", err);
        setError("Failed to load leave requests");
      } finally {
        setLoading(false);
      }
    };
    fetchLeaveRequests();
  }, [token, fromDate, toDate]);

  // Filter and sort leave requests
  const filteredRequests = useMemo(() => {
    const results = leaveRequests.filter((req: LeaveRequest) => {
      const matchesSearch =
        !searchTerm ||
        (req.studentName &&
          req.studentName.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (req.reason &&
          req.reason.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (req.studentId &&
          req.studentId.toLowerCase().includes(searchTerm.toLowerCase()));

      return matchesSearch;
    });

    switch (sortBy) {
      case "name":
        results.sort((a: LeaveRequest, b: LeaveRequest) =>
          (a.studentName || "").localeCompare(b.studentName || "")
        );
        break;
      case "section":
        results.sort((a: LeaveRequest, b: LeaveRequest) =>
          (a.section || "").localeCompare(b.section || "")
        );
        break;
      case "class":
        results.sort((a: LeaveRequest, b: LeaveRequest) =>
          (a.class || "").localeCompare(b.class || "")
        );
        break;
      case "id":
        results.sort((a: LeaveRequest, b: LeaveRequest) =>
          (a.studentId || "").localeCompare(b.studentId || "")
        );
        break;
      case "today":
      default:
        results.sort((a: LeaveRequest, b: LeaveRequest) => {
          const today = new Date().toISOString().split("T")[0];
          const aIsToday = a.requestDate?.startsWith(today) ? 0 : 1;
          const bIsToday = b.requestDate?.startsWith(today) ? 0 : 1;
          return aIsToday - bIsToday;
        });
        break;
    }

    return results;
  }, [leaveRequests, searchTerm, sortBy]);

  const perPage = entries === 999999 ? filteredRequests.length : entries;
  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / (perPage || 1)));
  const displayedRequests = filteredRequests.slice(
    (currentPage - 1) * perPage,
    currentPage * perPage,
  );

  const handleApprove = async (id: string) => {
    if (!token || !await confirmDialog("Approve this leave request?")) return;
    try {
      const response = await fetch(
        `${API_URL}/teacher/student-leave-requests/${id}/approve`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!response.ok) throw new Error("Failed to approve request");
      setLeaveRequests((prev) =>
        prev.map((req: LeaveRequest) =>
          req.id === id ? { ...req, status: "approved" } : req
        )
      );
    } catch (err) {
      console.error("Error approving request:", err);
      setError("Failed to approve request");
    }
  };

  const handleReject = async (id: string) => {
    if (!token || !await confirmDialog("Reject this leave request?")) return;
    try {
      const response = await fetch(
        `${API_URL}/teacher/student-leave-requests/${id}/reject`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!response.ok) throw new Error("Failed to reject request");
      setLeaveRequests((prev) =>
        prev.map((req: LeaveRequest) =>
          req.id === id ? { ...req, status: "rejected" } : req
        )
      );
    } catch (err) {
      console.error("Error rejecting request:", err);
      setError("Failed to reject request");
    }
  };

  const handleDownload = () => {
    // Prepare CSV data
    const headers = [
      "ID",
      "Class",
      "Section",
      "Student Name",
      "Roll No",
      "Request Date",
      "Leave Date",
      "Reason",
      "Status",
    ];
    const rows = filteredRequests.map((req: LeaveRequest) => [
      req.studentId || "",
      req.class || "",
      req.section || "",
      req.studentName || "",
      req.rollNo || "",
      formatNepaliDate(req.requestDate) || "",
      `${formatNepaliDate(req.fromDate)} to ${formatNepaliDate(req.toDate)}`,
      req.reason || "",
      req.status || "",
    ]);

    const csv = [
      headers.join(","),
      ...rows.map((row) =>
        row.map((cell) => `"${cell}"`).join(",")
      ),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leave-requests-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const html = `
      <html>
        <head>
          <title>Leave Requests Report</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f0f0f0; font-weight: bold; }
            .header { font-size: 18px; font-weight: bold; margin-bottom: 10px; }
            .meta { margin-bottom: 10px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="header">Leave Requests Report</div>
          <div class="meta">
            <p>Date Range: ${fromDate} to ${toDate}</p>
            <p>Generated: ${new Date().toLocaleString()}</p>
          </div>
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Class</th>
                <th>Section</th>
                <th>Student Name</th>
                <th>Roll No</th>
                <th>Request Date</th>
                <th>Leave Date</th>
                <th>Reason</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${filteredRequests
                .map(
                  (req: LeaveRequest) => `
                <tr>
                  <td>${req.studentId || ""}</td>
                  <td>${req.class || ""}</td>
                  <td>${req.section || ""}</td>
                  <td>${req.studentName || ""}</td>
                  <td>${req.rollNo || ""}</td>
                  <td>${formatNepaliDate(req.requestDate) || ""}</td>
                  <td>${formatNepaliDate(req.fromDate)} to ${formatNepaliDate(req.toDate)}</td>
                  <td>${req.reason || ""}</td>
                  <td>${req.status || ""}</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return (
          <span className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-full bg-green-50 text-green-700 border border-green-200">
            <CheckCircle size={14} />
            Approved
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-full bg-red-50 text-red-700 border border-red-200">
            <X size={14} />
            Rejected
          </span>
        );
      case "pending":
      default:
        return (
          <span className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-full bg-yellow-50 text-yellow-700 border border-yellow-200">
            <Clock size={14} />
            Pending
          </span>
        );
    }
  };

  const sortOptions = [
    { value: "today", label: "Today Application" },
    { value: "name", label: "Name" },
    { value: "section", label: "Section & Roll" },
    { value: "class", label: "Class & Section" },
    { value: "id", label: "ID" },
  ];

  const columns = [
    { key: "studentId", label: "ID", width: 90, align: "center" },
    { key: "class", label: "Class", width: 90, align: "center" },
    { key: "section", label: "Section", width: 100, align: "center" },
    {
      key: "studentName",
      label: "Student Name",
      width: 220,
      render: (row: LeaveRequest) => row.studentName || "—",
    },
    { key: "rollNo", label: "Roll No", width: 100, align: "center" },
    {
      key: "requestDate",
      label: "Request Date",
      width: 150,
      align: "center",
      render: (row: LeaveRequest) =>
        formatNepaliDate(row.requestDate),
    },
    {
      key: "leaveDate",
      label: "Leave Date",
      width: 170,
      render: (row: LeaveRequest) =>
        row.fromDate && row.toDate
          ? `${formatNepaliDate(row.fromDate)} to ${formatNepaliDate(row.toDate)}`
          : "—",
    },
    {
      key: "reason",
      label: "Reason",
      width: 220,
      render: (row: LeaveRequest) => row.reason || "—",
    },
    {
      key: "status",
      label: "Status",
      width: 120,
      align: "center",
      render: (row: LeaveRequest) => getStatusBadge(row.status),
    },
    {
      key: "action",
      label: "Action",
      width: 180,
      align: "center",
      render: (row: LeaveRequest) =>
        row.status === "pending" ? (
          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
            <button
              onClick={() => handleApprove(row.id)}
              disabled={loading}
              className="btn btn-xs btn-success"
            >
              Approve
            </button>
            <button
              onClick={() => handleReject(row.id)}
              disabled={loading}
              className="btn btn-xs btn-danger"
            >
              Reject
            </button>
          </div>
        ) : (
          <span style={{ color: "#94a3b8", fontSize: 12 }}>No action</span>
        ),
    },
  ];

  return (
    <div className="module-container">
      <div
        style={{
          padding: "14px 20px 0",
          display: "flex",
          gap: 14,
          flexWrap: "wrap",
          alignItems: "flex-end",
        }}
      >
        <div style={{ minWidth: 220 }}>
          <label
            style={{
              fontSize: 12,
              fontWeight: 500,
              color: "#475569",
              display: "block",
              marginBottom: 4,
            }}
          >
            From Date
          </label>
          <NepaliDatePicker
            value={fromDate}
            onChange={(v: string) => setFromDate(v)}
            placeholder="YYYY-MM-DD"
            mode="bs"
          />
        </div>

        <div style={{ minWidth: 220 }}>
          <label
            style={{
              fontSize: 12,
              fontWeight: 500,
              color: "#475569",
              display: "block",
              marginBottom: 4,
            }}
          >
            To Date
          </label>
          <NepaliDatePicker
            value={toDate}
            onChange={(v: string) => setToDate(v)}
            placeholder="YYYY-MM-DD"
            mode="bs"
          />
        </div>

        <div style={{ minWidth: 180 }}>
          <label
            style={{
              fontSize: 12,
              fontWeight: 500,
              color: "#475569",
              display: "block",
              marginBottom: 4,
            }}
          >
            Sort By
          </label>
          <SearchableSelect
            options={sortOptions}
            value={sortBy}
            onChange={(v: string) => {
              setSortBy(v);
              setCurrentPage(1);
            }}
            placeholder="Select sort..."
          />
        </div>
      </div>

      <div style={{ padding: "14px 20px 0" }}>
        <TableControls
          hideAdd
          searchValue={searchTerm}
          onSearchChange={(v: string) => {
            setSearchTerm(v);
            setCurrentPage(1);
          }}
          showEntries={entries}
          onEntriesChange={(v: number) => {
            setEntries(v);
            setCurrentPage(1);
          }}
          data={displayedRequests}
          columns={columns}
          title="Student Leave Requests"
          onCSV={handleDownload}
          onPrint={handlePrint}
          rightControls={
            <span
              style={{
                fontSize: 12.5,
                color: "#475569",
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              Today's Applications:
              <span
                style={{
                  display: "inline-flex",
                  minWidth: 28,
                  justifyContent: "center",
                  padding: "2px 6px",
                  borderRadius: 4,
                  background: "#f8fafc",
                  border: "1px solid #cbd5e1",
                  color: "#0f172a",
                }}
              >
                {todaysApplicationCount}
              </span>
            </span>
          }
        />

        <div style={{ overflowX: "auto" }}>
          <DataTable
            columns={columns}
            rows={loading ? [] : displayedRequests}
            showActions={false}
            totalCount={filteredRequests.length}
            pagination={{
              current: currentPage,
              total: totalPages,
              perPage,
              onChange: setCurrentPage,
            }}
          />
        </div>
      </div>

      {error && (
        <div
          style={{
            margin: "14px 20px 0",
            display: "flex",
            alignItems: "center",
            gap: 8,
            color: "#dc2626",
            fontWeight: 500,
            fontSize: 14,
          }}
        >
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};

export default StudentLeaveRequestPage;

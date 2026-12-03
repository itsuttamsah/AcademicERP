import React, { useEffect, useMemo, useState, useRef } from "react";
import { Edit, Trash2 } from "lucide-react";
import AlertModal from "../../../../components/AlertModal";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../context/TeacherContext";
import { TableEditButton, TableDeleteButton } from "../../../../components/ui/Button";

const formatDateOnly = (value?: string | Date | null) => {
  if (!value) return "--";

  const raw = typeof value === "string" ? value.trim() : value.toISOString();
  if (!raw) return "--";

  const match = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (match) {
    return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
  }

  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw;
  return dt.toISOString().slice(0, 10);
};

const HomeworkList: React.FC<{ onAddClick?: () => void; onEdit?: (homework: any) => void }> = ({ onAddClick, onEdit }) => {
  const { token } = useTeacher();
  const [homeworks, setHomeworks] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [showPerPage, setShowPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [isEntriesOpen, setIsEntriesOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [deleteModal, setDeleteModal] = useState<{ show: boolean; homeworkId?: number; title?: string }>({ show: false });

  // Fetch homeworks on component mount or when tab changes
  useEffect(() => {
    const fetchHomeworks = async () => {
      if (!token) return;
      setLoading(true);
      try {
        const res = await fetch(`${API_URL}/api/homework`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          setHomeworks(await res.json());
        }
      } catch (error) {
        console.error("Failed to load homeworks", error);
      } finally {
        setLoading(false);
      }
    };

    fetchHomeworks();
  }, [token]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsEntriesOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filtered = useMemo(() => {
    return homeworks.filter((h) =>
      h.title?.toLowerCase().includes(search.toLowerCase()) ||
      h.subject_name?.toLowerCase().includes(search.toLowerCase()) ||
      h.class_name?.toLowerCase().includes(search.toLowerCase())
    );
  }, [homeworks, search]);

  const totalPages = Math.ceil(filtered.length / showPerPage);
  const paginatedData = filtered.slice((currentPage - 1) * showPerPage, currentPage * showPerPage);

  const handleDelete = async () => {
    if (!deleteModal.homeworkId) return;
    try {
      const res = await fetch(`${API_URL}/api/homework/${deleteModal.homeworkId}`, {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        setHomeworks(homeworks.filter(h => h.id !== deleteModal.homeworkId));
        setDeleteModal({ show: false });
      } else {
        setDeleteModal({ show: false });
        alert("Failed to delete homework");
      }
    } catch (err) {
      console.error("Failed to delete homework:", err);
      setDeleteModal({ show: false });
      alert("Error deleting homework");
    }
  };

  return (
    <>
      <div style={{ padding: "20px" }}>
        <div className="tbl-controls">
        <div className="tbl-controls-left">
          <div className="show-entries-segmented" style={{ overflow: "visible" }}>
            <div className="prefix">Show</div>
            <div
              className="dropdown-wrap"
              ref={dropdownRef}
              onClick={() => setIsEntriesOpen(!isEntriesOpen)}
              style={{ cursor: "pointer" }}
            >
              <div className="display">
                <span className="val">{showPerPage}</span>
                <span className="icon">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="6 9 12 15 18 9"></polyline>
                  </svg>
                </span>
                <span className="suffix">entries</span>
              </div>
              {isEntriesOpen && (
                <div
                  style={{
                    position: "absolute",
                    top: "100%",
                    left: "-1px",
                    right: "-1px",
                    zIndex: 100,
                    background: "#fff",
                    border: "1px solid #cbd5e1",
                    borderRadius: "0 0 2px 2px",
                    boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)",
                    padding: "0",
                  }}
                >
                  {[10, 25, 50, 100].map((n) => (
                    <div
                      key={n}
                      style={{
                        padding: "8px 12px",
                        fontSize: "13px",
                        cursor: "pointer",
                        color: showPerPage === n ? "#fff" : "#1e293b",
                        background: showPerPage === n ? "#64748b" : "transparent",
                        transition: "background 0.1s",
                      }}
                      onMouseEnter={(e) => {
                        if (showPerPage !== n) {
                          e.currentTarget.style.background = "#f1f5f9";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (showPerPage !== n) {
                          e.currentTarget.style.background = "transparent";
                        }
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowPerPage(n);
                        setCurrentPage(1);
                        setIsEntriesOpen(false);
                      }}
                    >
                      {n}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="tbl-search">
            <input
              type="text"
              placeholder="Search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
            />
            <div className="tbl-search-icon">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"></circle>
                <path d="m21 21-4.35-4.35"></path>
              </svg>
            </div>
          </div>
        </div>

        <button className="btn-add" onClick={onAddClick}>
          + Add Homework
        </button>
      </div>

      {loading ? (
        <div style={{ padding: "40px 20px", textAlign: "center", color: "#64748b" }}>
          Loading homeworks...
        </div>
      ) : paginatedData.length === 0 ? (
        <div style={{ padding: "60px 20px", textAlign: "center" }}>
          <div style={{ fontSize: 16, fontWeight: 600, color: "#1e293b", marginBottom: 8 }}>
            No homework found
          </div>
          <div style={{ fontSize: 13, color: "#64748b", marginBottom: 16 }}>
            Looks like you haven't added any homework yet.
          </div>
          <button className="btn-add" onClick={onAddClick}>
            + Add Homework
          </button>
        </div>
      ) : (
        <>
          <div className="data-table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>HOMEWORK DATE</th>
                  <th>CLASS/SECTION</th>
                  <th>SUBJECT</th>
                  <th>LESSON/TOPIC</th>
                  <th>DESCRIPTION</th>
                  <th>DEADLINE</th>
                  <th>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {paginatedData.map((hw) => (
                  <tr key={hw.id}>
                    <td>{formatDateOnly(hw.assigned_date)}</td>
                    <td>{hw.class_name}{hw.section_name ? ` - ${hw.section_name}` : ""}</td>
                    <td style={{ fontWeight: 600 }}>{hw.subject_name}</td>
                    <td>{hw.topic || "--"}</td>
                    <td style={{ maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {hw.title}
                    </td>
                    <td>{formatDateOnly(hw.due_date)}</td>
                    <td>
                      <div className="tbl-action-btns" style={{ justifyContent: "center" }}>
                        <TableEditButton
                          icon={Edit}
                          title="Edit homework"
                          onClick={() => onEdit?.(hw)}
                        />
                        <TableDeleteButton
                          icon={Trash2}
                          title="Delete homework"
                          onClick={() => setDeleteModal({ show: true, homeworkId: hw.id, title: hw.title })}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="tbl-footer">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>
                Showing {(currentPage - 1) * showPerPage + 1} to {Math.min(currentPage * showPerPage, filtered.length)} of {filtered.length} entries
              </span>
              <div className="pagination">
                <button
                  className="pagination-btn"
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                  disabled={currentPage === 1}
                >
                  Previous
                </button>
                <button className="pagination-btn active">
                  {currentPage}
                </button>
                <button
                  className="pagination-btn"
                  onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                  disabled={currentPage === totalPages || totalPages === 0}
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </>
      )}
      </div>

      <AlertModal
        show={deleteModal.show}
        title="Delete Homework"
        message={`Are you sure you want to delete "${deleteModal.title}"? This action cannot be undone.`}
        type="danger"
        onClose={() => setDeleteModal({ show: false })}
        onConfirm={handleDelete}
        confirmText="Delete"
        cancelText="Cancel"
        showCancel={true}
      />
    </>
  );
};

export default HomeworkList;

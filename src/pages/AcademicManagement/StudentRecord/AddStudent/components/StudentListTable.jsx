import React from "react";
import { Edit, Edit3, Trash2, Info } from "lucide-react";
import Button, {
  TableEditButton,
  TableDeleteButton,
} from "../../../../../components/ui/Button";
import { TableSpinner } from "../../../../../components/ui/Spinner";
import API_URL from "../../../../../config/api";

function studentPlaceholderPhoto(gender) {
  const key = (gender || "").toLowerCase().trim();
  return ["female", "f", "girl", "girls", "woman", "women"].includes(key)
    ? "/assets/Student-Girl-Icon.png"
    : "/assets/Student-Boy-Icon.png";
}

const StudentListTable = ({
  loading,
  filters,
  paginatedStudents,
  sections,
  onEdit,
  onDelete,
  onDetailClick,
  onPhotoClick,
}) => {
  return (
    <div className="data-table-wrap">
      <div
        style={{
          overflowX: "auto",
          overflowY: "auto",
          maxHeight: "calc(100vh - 310px)",
        }}
        className="data-table-container"
      >
        <table className="data-table" style={{ margin: 0 }}>
          <thead>
            <tr>
              <th
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 20,
                  background: "#f8fafc",
                  width: "115px",
                  textAlign: "center",
                }}
              >
                ACTION
              </th>
              <th
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 20,
                  background: "#f8fafc",
                  minWidth: "120px",
                  whiteSpace: "nowrap",
                }}
              >
                REGD NO.
              </th>
              <th
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 20,
                  background: "#f8fafc",
                  minWidth: "70px",
                  whiteSpace: "nowrap",
                }}
              >
                STD ID
              </th>
              <th
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 20,
                  background: "#f8fafc",
                  minWidth: "160px",
                  whiteSpace: "nowrap",
                }}
              >
                CLASS
              </th>
              <th
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 20,
                  background: "#f8fafc",
                  whiteSpace: "nowrap",
                }}
              >
                SECTION
              </th>
              <th
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 20,
                  background: "#f8fafc",
                  whiteSpace: "nowrap",
                }}
              >
                ROLL NO.
              </th>
              <th
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 20,
                  background: "#f8fafc",
                  minWidth: "220px",
                  whiteSpace: "nowrap",
                }}
              >
                NAME
              </th>
              <th
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 20,
                  background: "#f8fafc",
                  whiteSpace: "nowrap",
                }}
              >
                GENDER
              </th>
              <th
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 20,
                  background: "#f8fafc",
                  minWidth: "100px",
                  whiteSpace: "nowrap",
                }}
              >
                DOB(B.S)
              </th>
              <th
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 20,
                  background: "#f8fafc",
                  minWidth: "100px",
                  whiteSpace: "nowrap",
                }}
              >
                DOB(A.D)
              </th>
              <th
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 20,
                  background: "#f8fafc",
                  minWidth: "200px",
                  whiteSpace: "nowrap",
                }}
              >
                FATHER'S NAME
              </th>
              <th
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 20,
                  background: "#f8fafc",
                  whiteSpace: "nowrap",
                }}
              >
                FATHER'S CONTACT
              </th>
              <th
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 20,
                  background: "#f8fafc",
                  minWidth: "200px",
                  whiteSpace: "nowrap",
                }}
              >
                ADDRESS
              </th>
              {filters.showPhoto && (
                <th
                  style={{
                    position: "sticky",
                    top: 0,
                    zIndex: 20,
                    background: "#f8fafc",
                    width: "70px",
                    textAlign: "center",
                  }}
                >
                  PHOTO
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <TableSpinner colSpan={filters.showPhoto ? 14 : 13} text="Loading students..." />
            ) : !filters.classId ? (
              <tr>
                <td
                  colSpan={filters.showPhoto ? 14 : 13}
                  style={{
                    textAlign: "center",
                    padding: "40px",
                    color: "#9ca3af",
                    fontStyle: "italic",
                  }}
                >
                  Please select a class from the dropdown above to view students
                </td>
              </tr>
            ) : paginatedStudents.length === 0 ? (
              <tr>
                <td
                  colSpan={filters.showPhoto ? 14 : 13}
                  style={{
                    textAlign: "center",
                    padding: "40px",
                    color: "#999",
                  }}
                >
                  No records found in this class
                </td>
              </tr>
            ) : (
              paginatedStudents.map((s) => (
                <tr key={s.id}>
                  <td style={{ textAlign: "center" }}>
                    <div
                      className="tbl-action-btns"
                      style={{ justifyContent: "center" }}
                    >
                      <TableEditButton
                        icon={Edit}
                        onClick={() => onEdit(s)}
                        title="Edit"
                      />
                      <TableDeleteButton
                        icon={Trash2}
                        onClick={() => onDelete(s)}
                        title="Delete"
                      />
                      <Button
                        variant="outline"
                        size="icon"
                        icon={Info}
                        onClick={() => onDetailClick(s)}
                        title="View Details"
                        style={{
                          width: "26px",
                          height: "26px",
                          color: "#64748b",
                          padding: "4px",
                        }}
                      />
                    </div>
                  </td>
                  <td>{s.registration_no || "—"}</td>
                  <td style={{ textAlign: "center" }}>{s.id}</td>
                  <td
                    style={{
                      textAlign: "center",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {s.class_name || "—"}
                  </td>
                  <td>
                    {s.sectionName ||
                      sections.find(
                        (sec) => sec.id?.toString() === s.section_id?.toString(),
                      )?.name ||
                      sections.find(
                        (sec) => sec.id?.toString() === s.section_id?.toString(),
                      )?.section_name ||
                      "—"}
                  </td>
                  <td style={{ textAlign: "center" }}>
                    {s.roll_no || "—"}
                  </td>
                  <td
                    style={{
                      fontWeight: 500,
                      color: "var(--primary)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {s.first_name} {s.last_name}
                  </td>
                  <td>{s.gender}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {s.dob_bs ? s.dob_bs.split("T")[0].split(" ")[0] : "—"}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {s.dob_ad ? s.dob_ad.split("T")[0].split(" ")[0] : "—"}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {s.father_name || "—"}
                  </td>
                  <td>{s.father_contact || "—"}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {s.perm_address || "—"}
                  </td>
                  {filters.showPhoto && (
                    <td style={{ textAlign: "center" }}>
                      <div
                        className="photo-cell-interactive"
                        onClick={(e) => onPhotoClick(e, s)}
                        style={{
                          width: "28px",
                          height: "28px",
                          margin: "0 auto",
                          position: "relative",
                          cursor: "pointer",
                          borderRadius: "6px",
                          overflow: "hidden",
                          border: "1px solid #e5e7eb",
                        }}
                      >
                        {s.photo ? (
                          <img
                            src={
                              s.photo.startsWith("http")
                                ? s.photo
                                : `${API_URL}/uploads/students/${s.photo}`
                            }
                            className="img-thumb"
                            alt="S"
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                            onError={(e) => {
                              const target = e.currentTarget;
                              target.onerror = null;
                              target.src = studentPlaceholderPhoto(s.gender);
                            }}
                          />
                        ) : (
                          <img
                            src={studentPlaceholderPhoto(s.gender)}
                            alt="Student Placeholder"
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                          />
                        )}
                        <div className="photo-hover-overlay">
                          <Edit3 size={12} color="#fff" />
                        </div>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default StudentListTable;

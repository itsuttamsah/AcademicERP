import React, { useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw, Save } from "lucide-react";
import apiClient from "@/utils/apiClient";
import { useSchedule } from "@/context/ScheduleContext";
import SearchableSelect from "@/components/SearchableSelect";
import TableControls from "@/components/TableControls";
import AlertModal from "@/components/AlertModal";
import Button from "@/components/ui/Button";
import { TableSpinner } from "@/components/ui/Spinner";
import FeeMappingTable from "../components/FeeMappingTable";
import { confirmDialog } from "@/components/ConfirmDialog";

const SORT_OPTIONS = [
  { value: "roll", label: "Roll No." },
  { value: "name", label: "Student Name" },
];

const FeeExceptionsTab = ({ academicYearId, isReadOnly, onDataLoaded }) => {
  const { assignedSections, students: roster = [] } = useSchedule();
  const [groups, setGroups] = useState([]),
    [assigned, setAssigned] = useState([]);
  const [classSectionKey, setClassSectionKey] = useState(""),
    [sortBy, setSortBy] = useState("roll");
  const [searchTerm, setSearchTerm] = useState(""),
    [entries, setEntries] = useState(10),
    [currentPage, setCurrentPage] = useState(1);
  const [changes, setChanges] = useState({}),
    [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState({ show: false });
  const controlsRowRef = useRef(null);
  const showAlert = (type, title, message) =>
    setAlert({ show: true, type, title, message });

  const classSectionOptions = useMemo(() => {
    const seen = new Set();
    return (assignedSections || [])
      .reduce((result, section) => {
        const value = `${section.class_id}-${section.section_id || ""}`;
        if (seen.has(value)) return result;
        seen.add(value);
        result.push({
          value,
          label: section.section_name
            ? `${section.class_name} - ${section.section_name}`
            : section.class_name,
          classOrder: Number(section.class_id) || Number.MAX_SAFE_INTEGER,
          sectionName: section.section_name || "",
        });
        return result;
      }, [])
      .sort((a, b) => {
        if (a.classOrder !== b.classOrder) return a.classOrder - b.classOrder;
        return (a.sectionName || a.label).localeCompare(b.sectionName || b.label);
      });
  }, [assignedSections]);

  useEffect(() => {
    if (classSectionKey && classSectionOptions.length > 0) {
      const exists = classSectionOptions.some((opt) => opt.value === classSectionKey);
      if (!exists) setClassSectionKey("");
    }
  }, [classSectionOptions, classSectionKey]);

  const [classId, sectionId] = classSectionKey
    ? classSectionKey.split("-")
    : [null, null];

  useEffect(() => {
    const element = controlsRowRef.current;
    if (!element) return undefined;
    const update = () =>
      document.documentElement.style.setProperty(
        "--feemapping-controls-height",
        `${element.offsetHeight}px`,
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const load = async () => {
      if (!academicYearId) return;
      setLoading(true);
      try {
        const [groupData, assignedData] = await Promise.all([
          apiClient.get("/api/fee-item-groups"),
          apiClient.get(`/api/fee-item-groups/assigned/list?academic_year=${academicYearId}`),
        ]);
        setGroups(groupData || []);
        setAssigned(assignedData || []);
        setChanges({});
        onDataLoaded?.(
          (groupData || []).length,
          new Date().toLocaleString("en-GB"),
          "Admin",
        );
      } catch (error) {
        showAlert("danger", "Error", error.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [academicYearId]);

  const visibleStudents = useMemo(() => {
    const assignedById = new Map(
      assigned.map((row) => [Number(row.student_id), row]),
    );
    const term = searchTerm.trim().toLowerCase();
    return roster
      .filter(
        (student) =>
          String(student.class_id) === String(classId) &&
          (!sectionId ||
            String(student.section_id || "") === String(sectionId)),
      )
      .map((student) => ({
        ...student,
        assignedGroupIds:
          changes[student.id] ||
          assignedById.get(Number(student.id))?.group_ids ||
          [],
      }))
      .filter(
        (student) =>
          !term ||
          `${student.first_name} ${student.middle_name || ""} ${student.last_name || ""} ${student.roll_no || ""}`
            .toLowerCase()
            .includes(term),
      )
      .sort((a, b) =>
        sortBy === "name"
          ? `${a.first_name} ${a.last_name || ""}`.localeCompare(
              `${b.first_name} ${b.last_name || ""}`,
            )
          : (Number(a.roll_no) || Number.MAX_SAFE_INTEGER) -
            (Number(b.roll_no) || Number.MAX_SAFE_INTEGER),
      );
  }, [roster, assigned, changes, classId, sectionId, searchTerm, sortBy]);

  const pageCount =
    entries === 999999
      ? 1
      : Math.max(1, Math.ceil(visibleStudents.length / Number(entries)));
  const pageStudents =
    entries === 999999
      ? visibleStudents
      : visibleStudents.slice(
          (currentPage - 1) * Number(entries),
          currentPage * Number(entries),
        );

  const toggleGroup = (studentId, groupId, checked) => {
    const existing =
      changes[studentId] ||
      assigned.find((row) => Number(row.student_id) === Number(studentId))
        ?.group_ids ||
      [];
    const next = checked
      ? [...new Set([...existing, groupId])]
      : existing.filter((id) => Number(id) !== Number(groupId));
    setChanges((previous) => ({ ...previous, [studentId]: next }));
  };

  const handleSave = async () => {
    const ids = Object.keys(changes);
    if (!ids.length)
      return showAlert(
        "info",
        "Nothing to Save",
        "No fee exception assignments were changed.",
      );
    setSaving(true);
    try {
      await Promise.all(
        ids.map((studentId) =>
          apiClient.post(
            `/api/fee-item-groups/student/${studentId}?academic_year=${academicYearId}`,
            {
              academic_year: academicYearId,
              tags: changes[studentId].map((group_id) => ({
                group_id,
                remarks: "",
              })),
            }
          )
        )
      );
      showAlert(
        "success",
        "Saved!",
        "Fee exception assignments saved successfully.",
      );
      setChanges({});
    } catch (error) {
      showAlert("danger", "Save Failed", error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (await confirmDialog("Discard all unsaved fee exception changes?"))
      setChanges({});
  };

  if (!academicYearId)
    return (
      <div style={{ padding: "40px", textAlign: "center", color: "#64748b" }}>
        Select an academic year above to manage fee exceptions.
      </div>
    );

  return (
    <div
      className="fee-exceptions-tab"
      style={{ display: "flex", flexDirection: "column", height: "100%" }}
    >
      <div
        ref={controlsRowRef}
        className="feemapping-controls-sticky"
        style={{
          background: "#fff",
          zIndex: 100,
          padding: "0 0 0px",
          marginBottom: "0px",
        }}
      >
        <div style={{ display: "flex", gap: "16px", paddingBottom: "4px" }}>
          <div
            style={{
              width: "220px",
              fontSize: "12px",
              color: "#475569",
              fontWeight: "600",
            }}
          >
            Class - Section
          </div>
          <div
            style={{
              width: "150px",
              fontSize: "12px",
              color: "#475569",
              fontWeight: "600",
            }}
          >
            Sort by
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            paddingBottom: "2px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ width: "220px" }}>
            <SearchableSelect
              options={classSectionOptions}
              value={classSectionKey}
              onChange={(value) => {
                setClassSectionKey(value);
                setCurrentPage(1);
              }}
              placeholder="Select a class and section..."
            />
          </div>
          <div style={{ width: "150px" }}>
            <SearchableSelect
              options={SORT_OPTIONS}
              value={sortBy}
              onChange={(value) => {
                setSortBy(value);
                setCurrentPage(1);
              }}
              placeholder="Select..."
            />
          </div>
        </div>
        <TableControls
          searchValue={searchTerm}
          onSearchChange={(value) => {
            setSearchTerm(value);
            setCurrentPage(1);
          }}
          showEntries={entries}
          onEntriesChange={(value) => {
            setEntries(value);
            setCurrentPage(1);
          }}
          hideAdd={true}
          hideExport={true}
          hidePrint={true}
          rightControls={
            <>
              <Button
                type="button"
                onClick={handleReset}
                disabled={saving || isReadOnly || !classSectionKey}
                variant="outline"
                style={{
                  opacity: saving || isReadOnly || !classSectionKey ? 0.6 : 1,
                }}
              >
                <RefreshCw size={15} /> Reset
              </Button>
              <Button
                type="button"
                onClick={handleSave}
                disabled={saving || isReadOnly || !classSectionKey}
                variant="primary"
                style={{
                  opacity: saving || isReadOnly || !classSectionKey ? 0.6 : 1,
                }}
              >
                <Save size={15} /> {saving ? "Saving..." : "Save"}
              </Button>
            </>
          }
        />
      </div>
      <FeeMappingTable
        style={{ border: "1px solid #e2e8f0", borderRadius: "4px", height: "58.5vh" }}
      >
        <table
          className="data-table"
          style={{
            borderCollapse: "separate",
            borderSpacing: 0,
            width: "100%",
          }}
        >
          <thead>
            <tr>
              <th
                className="sticky-col"
                style={{
                  position: "sticky",
                  top: 0,
                  left: 0,
                  zIndex: 30,
                  background: "#f8fafc",
                  width: "130px",
                }}
              >
                ADM
              </th>
              <th
                className="sticky-col"
                style={{
                  position: "sticky",
                  top: 0,
                  left: "130px",
                  zIndex: 30,
                  background: "#f8fafc",
                  width: "240px",
                }}
              >
                Student Name
              </th>
              <th
                className="sticky-col"
                style={{
                  position: "sticky",
                  top: 0,
                  left: "370px",
                  zIndex: 30,
                  background: "#f8fafc",
                  width: "90px",
                  textAlign: "center",
                }}
              >
                Roll No
              </th>
              <th
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 20,
                  background: "#f8fafc",
                }}
              >
                Class-Section
              </th>
              {groups.map((group) => (
                <th
                  key={group.id}
                  style={{
                    position: "sticky",
                    top: 0,
                    zIndex: 20,
                    textAlign: "center",
                    background: "#f8fafc",
                    minWidth: "120px",
                  }}
                >
                  {group.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!classSectionKey ? (
              <tr>
                <td
                  colSpan={groups.length + 4}
                  style={{
                    textAlign: "center",
                    padding: "30px",
                    color: "#94a3b8",
                  }}
                >
                  Select a class-section to view students.
                </td>
              </tr>
            ) : loading ? (
              <TableSpinner colSpan={groups.length + 4} text="Loading fee exceptions..." />
            ) : !pageStudents.length ? (
              <tr>
                <td
                  colSpan={groups.length + 4}
                  style={{
                    textAlign: "center",
                    padding: "30px",
                    color: "#94a3b8",
                  }}
                >
                  No students found.
                </td>
              </tr>
            ) : (
              pageStudents.map((student) => (
                <tr key={student.id} style={{ height: "37.3px" }}>
                  <td
                    className="sticky-col"
                    style={{
                      position: "sticky",
                      left: 0,
                      zIndex: 10,
                      background: "#fff",
                      width: "130px",
                    }}
                  >
                    {student.registration_no || student.id}
                  </td>
                  <td
                    className="sticky-col"
                    style={{
                      position: "sticky",
                      left: "130px",
                      zIndex: 10,
                      background: "#fff",
                      fontWeight: 600,
                    }}
                  >
                    {[
                      student.first_name,
                      student.middle_name,
                      student.last_name,
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  </td>
                  <td
                    className="sticky-col"
                    style={{
                      position: "sticky",
                      left: "370px",
                      zIndex: 10,
                      background: "#fff",
                      color: "#64748b",
                      textAlign: "center",
                    }}
                  >
                    {student.roll_no || "-"}
                  </td>
                  <td>
                    {[student.class_name, student.section_name]
                      .filter(Boolean)
                      .join(" - ") || "-"}
                  </td>
                  {groups.map((group) => (
                    <td key={group.id} style={{ textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={(student.assignedGroupIds || []).some(
                          (id) => Number(id) === Number(group.id),
                        )}
                        disabled={isReadOnly}
                        onChange={(event) =>
                          toggleGroup(
                            student.id,
                            group.id,
                            event.target.checked,
                          )
                        }
                      />
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </FeeMappingTable>
      {pageCount > 1 && (
        <div
          style={{ padding: "12px 4px", color: "#64748b", fontSize: "13px" }}
        >
          Showing {(currentPage - 1) * Number(entries) + 1} to{" "}
          {Math.min(currentPage * Number(entries), visibleStudents.length)} of{" "}
          {visibleStudents.length} Entries
        </div>
      )}
      <AlertModal
        show={alert.show}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert({ show: false })}
      />
    </div>
  );
};

export default FeeExceptionsTab;

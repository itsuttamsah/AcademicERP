import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useSchedule } from "../../../../context/ScheduleContext";
import TabNavigation from "../../../../components/TabNavigation";
import AlertModal from "../../../../components/AlertModal";
import DetailsModal from "../../../../components/DetailsModal";
import DataTableFooter from "../../../../components/DataTableFooter";
import API_URL from "../../../../config/api";

import StudentListControls from "./components/StudentListControls";
import StudentListTable from "./components/StudentListTable";
import StudentPhotoModal from "./components/StudentPhotoModal";

const TABS = [
  { label: "ADMISSION", path: "/student/add" },
  { label: "QUICK ADMISSION", path: "/student/quick-add" },
  { label: "STUDENT LIST", path: "/student/list" },
  { label: "FAMILY", path: "/student/family" },
];

const COLUMNS = [
  { key: "registration_no", label: "REGD NO." },
  { key: "id", label: "ID" },
  { key: "class_name", label: "CLASS" },
  { key: "section_name", label: "SECTION" },
  { key: "roll_no", label: "ROLL NO." },
  { key: "name", label: "NAME" },
  { key: "gender", label: "GENDER" },
  { key: "dob_bs", label: "DOB(B.S)" },
  { key: "dob_ad", label: "DOB(A.D)" },
  { key: "father_name", label: "FATHER'S NAME" },
  { key: "father_contact", label: "FATHER'S CONTACT" },
  { key: "perm_address", label: "ADDRESS" },
];

const ViewStudentList = () => {
  const navigate = useNavigate();
  const { classes, sections, activeYear } = useSchedule();

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);

  // Photo Management State
  const [photoTarget, setPhotoTarget] = useState(null);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const photoInputRef = useRef(null);

  // Detail Modal State
  const [detailTarget, setDetailTarget] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // Alert State
  const [alertConfig, setAlertConfig] = useState({
    show: false,
    title: "",
    message: "",
    type: "info",
    onConfirm: null,
    confirmText: "Okay",
    showCancel: false,
  });

  const [filters, setFilters] = useState(() => {
    try {
      const saved = sessionStorage.getItem("student_list_filters");
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error("Failed to parse saved filters", e);
    }
    return {
      classId: "",
      sectionIds: [],
      showPhoto: false,
      search: "",
      entriesPerPage: 10,
      currentPage: 1,
    };
  });

  useEffect(() => {
    sessionStorage.setItem("student_list_filters", JSON.stringify(filters));
  }, [filters]);

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const token =
        localStorage.getItem("erp_token") ||
        localStorage.getItem("token") ||
        localStorage.getItem("erp_teacher_token");
      const yearParam = activeYear
        ? `?academic_year=${encodeURIComponent(activeYear)}`
        : "";
      const res = await fetch(`${API_URL}/api/students${yearParam}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (res.status === 401 || res.status === 403) {
        console.warn("Unauthorized / session expired when fetching students.");
        setStudents([]);
        return;
      }

      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        const data = await res.json();
        setStudents(data);
      }
    } catch (err) {
      console.error("Failed to fetch students from API:", err);
      setAlertConfig({
        show: true,
        title: "Network Error",
        message: "Failed to load students. Please refresh the page.",
        type: "danger",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [activeYear]); // eslint-disable-line react-hooks/exhaustive-deps

  // Available sections for the selected class
  const availableSections = useMemo(() => {
    if (!filters.classId) return [];
    const usedIds = [
      ...new Set(
        students
          .filter((s) => {
            const effectiveClassId = s.hist_class_id ?? s.class_id;
            return (
              effectiveClassId?.toString() === filters.classId?.toString() &&
              s.section_id &&
              s.section_id !== "0"
            );
          })
          .map(
            (s) => s.hist_section_id?.toString() ?? s.section_id?.toString(),
          ),
      ),
    ];
    return (sections || [])
      .filter((s) => usedIds.includes(s.id?.toString()))
      .map((s) => ({
        value: s.id?.toString() || "",
        label: s.name || s.section_name || "Unnamed Section",
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [filters.classId, sections, students]);

  const handleClassChange = (val) => {
    setFilters((prev) => ({
      ...prev,
      classId: val,
      sectionIds: [],
      currentPage: 1,
    }));
  };

  // Filter Logic
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const effectiveClassId = s.hist_class_id ?? s.class_id;
      if (
        filters.classId &&
        effectiveClassId?.toString() !== filters.classId?.toString()
      )
        return false;

      if (
        filters.sectionIds.length > 0 &&
        !filters.sectionIds
          .map((id) => id?.toString())
          .includes(s.section_id?.toString())
      )
        return false;

      if (filters.search) {
        const search = filters.search.toLowerCase();
        const fullName = `${s.first_name} ${s.last_name}`.toLowerCase();
        const regNo = (s.registration_no || "").toString().toLowerCase();
        const sysId = (s.id || "").toString().toLowerCase();

        return (
          fullName.includes(search) ||
          regNo.includes(search) ||
          sysId.includes(search)
        );
      }

      return true;
    });
  }, [
    students,
    filters.classId,
    filters.sectionIds,
    filters.search,
    activeYear,
  ]);

  const sortedStudents = useMemo(() => {
    return [...filteredStudents].sort((a, b) => {
      const ra = parseInt(a.roll_no) || 9999;
      const rb = parseInt(b.roll_no) || 9999;
      return ra - rb;
    });
  }, [filteredStudents]);

  const totalPages = Math.ceil(sortedStudents.length / filters.entriesPerPage);
  const paginatedStudents = sortedStudents.slice(
    (filters.currentPage - 1) * filters.entriesPerPage,
    filters.currentPage * filters.entriesPerPage,
  );

  const handleEdit = (student) => {
    navigate("/student/add", { state: { editStudentId: student.id } });
  };

  const handleDelete = async (student) => {
    setAlertConfig({
      show: true,
      title: "Confirm Delete",
      message: `Are you sure you want to delete student "${student.first_name} ${student.last_name}"? This action cannot be undone.`,
      type: "danger",
      confirmText: "Yes, Delete",
      showCancel: true,
      onConfirm: async () => {
        try {
          const token = localStorage.getItem("erp_token");
          const res = await fetch(`${API_URL}/api/students/${student.id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            window.dispatchEvent(new Event("erp_data_changed"));
            setStudents((prev) => prev.filter((s) => s.id !== student.id));
          } else {
            console.error("Failed to delete student");
          }
        } catch (err) {
          console.error("Delete Student Error:", err);
        }
      },
    });
  };

  const handlePhotoClick = (e, student) => {
    e.stopPropagation();
    setPhotoTarget(student);
    setIsPhotoModalOpen(true);
  };

  const handleDetailClick = (student) => {
    setDetailTarget(student);
    setIsDetailModalOpen(true);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !photoTarget) return;

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append("photo", file);

      const token = localStorage.getItem("erp_token");
      const res = await fetch(
        `${API_URL}/api/students/${photoTarget.id}/upload-photo`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        },
      );

      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        const data = await res.json();
        setStudents((prev) =>
          prev.map((s) =>
            s.id === photoTarget.id ? { ...s, photo: data.photo } : s,
          ),
        );
        setIsPhotoModalOpen(false);
      } else {
        const err = await res.json();
        setAlertConfig({
          show: true,
          title: "Upload Failed",
          message: err.error || "Failed to upload photo",
          type: "danger",
        });
      }
    } catch (err) {
      console.error(err);
      setAlertConfig({
        show: true,
        title: "Error",
        message: "Connection to server failed",
        type: "danger",
      });
    } finally {
      setUploading(false);
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  };

  const handleRemovePhoto = async () => {
    if (!photoTarget) return;
    try {
      setUploading(true);
      const token = localStorage.getItem("erp_token");
      const res = await fetch(
        `${API_URL}/api/students/${photoTarget.id}/remove-photo`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (res.ok) {
        window.dispatchEvent(new Event("erp_data_changed"));
        setStudents((prev) =>
          prev.map((s) =>
            s.id === photoTarget.id ? { ...s, photo: null } : s,
          ),
        );
        setIsPhotoModalOpen(false);
      } else {
        const err = await res.json();
        setAlertConfig({
          show: true,
          title: "Error",
          message: err.error || "Failed to remove photo",
          type: "danger",
        });
      }
    } catch (err) {
      console.error(err);
      setAlertConfig({
        show: true,
        title: "Error",
        message: "Failed to remove photo",
        type: "danger",
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="module-container">
      <TabNavigation tabs={TABS} />

      <div className="sub-tab-content" style={{ padding: "0px 20px 0 20px" }}>
        <StudentListControls
          classes={classes}
          availableSections={availableSections}
          filters={filters}
          onClassChange={handleClassChange}
          onSectionChange={(val) =>
            setFilters((prev) => ({
              ...prev,
              sectionIds: val,
              currentPage: 1,
            }))
          }
          onShowPhotoToggle={(e) =>
            setFilters((prev) => ({
              ...prev,
              showPhoto: e.target.checked,
            }))
          }
          onSearchChange={(val) =>
            setFilters((prev) => ({ ...prev, search: val, currentPage: 1 }))
          }
          onEntriesChange={(val) =>
            setFilters((prev) => ({
              ...prev,
              entriesPerPage: Number(val),
              currentPage: 1,
            }))
          }
          sortedStudents={sortedStudents}
          columns={COLUMNS}
        />

        <StudentListTable
          loading={loading}
          filters={filters}
          paginatedStudents={paginatedStudents}
          sections={sections}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onDetailClick={handleDetailClick}
          onPhotoClick={handlePhotoClick}
        />

        <DataTableFooter
          pagination={
            filters.classId
              ? {
                  current: filters.currentPage,
                  total: totalPages,
                  perPage: filters.entriesPerPage,
                  onChange: (page) =>
                    setFilters((prev) => ({ ...prev, currentPage: page })),
                }
              : null
          }
          total={filters.classId ? sortedStudents.length : 0}
          rowsCount={filters.classId ? paginatedStudents.length : 0}
        />

        <AlertModal
          show={alertConfig.show}
          title={alertConfig.title}
          message={alertConfig.message}
          type={alertConfig.type}
          showCancel={alertConfig.showCancel}
          confirmText={alertConfig.confirmText}
          onClose={() => setAlertConfig({ ...alertConfig, show: false })}
          onConfirm={alertConfig.onConfirm}
        />

        <DetailsModal
          show={isDetailModalOpen}
          student={detailTarget}
          onClose={() => setIsDetailModalOpen(false)}
        />

        <StudentPhotoModal
          isOpen={isPhotoModalOpen}
          onClose={() => setIsPhotoModalOpen(false)}
          photoTarget={photoTarget}
          uploading={uploading}
          photoInputRef={photoInputRef}
          onFileUpload={handleFileUpload}
          onRemovePhoto={handleRemovePhoto}
        />

        <style>{`
          .alert-modal-overlay {
            position: fixed; inset: 0; background: rgba(0,0,0,0.5); backdrop-filter: blur(2px);
            display: flex; align-items: center; justify-content: center; z-index: 5000;
          }
          .alert-modal {
            background: white; border-radius: 8px; width: 400px; overflow: hidden;
            box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04);
          }
          .alert-modal-header {
            padding: 20px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px;
          }
          .alert-modal-header.warning { background: var(--primary); }
          .alert-modal-header.success { background: var(--primary); }
          .alert-modal-header.info { background: var(--primary); }
          .alert-modal-header.danger { background: var(--red); }
          .alert-modal-header h3 { margin: 0; font-size: 16px; font-weight: 700; color: white; }
          .alert-modal-body { padding: 24px 20px; color: #4b5563; font-size: 14px; text-align: center; }
          .alert-modal-actions {
            padding: 16px 20px; background: #f9fafb; display: flex; justify-content: center;
          }
          .photo-hover-overlay {
            position: absolute; inset: 0; background: rgba(0,0,0,0.4);
            display: flex; align-items: center; justify-content: center;
            opacity: 0; transition: opacity 0.2s;
          }
          .photo-cell-interactive:hover .photo-hover-overlay {
            opacity: 1;
          }
          .photo-modal-overlay {
            position: fixed;
            inset: 0;
            background: rgba(0,0,0,0.5);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 5000;
            backdrop-filter: blur(2px);
          }
          .photo-modal {
            background: #fff;
            border-radius: 12px;
            box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1);
            overflow: hidden;
            animation: modalSlideUp 0.3s ease-out;
          }
          @keyframes modalSlideUp {
            from { transform: translateY(20px); opacity: 0; }
            to { transform: translateY(0); opacity: 1; }
          }
          .photo-modal-header {
            padding: 16px 20px;
            border-bottom: 1px solid #f1f5f9;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .photo-modal-header h3 { font-size: 16px; font-weight: 700; color: #1e293b; margin: 0; }
          .photo-modal-close { background: none; border: none; color: #94a3b8; cursor: pointer; padding: 4px; border-radius: 4px; transition: all 0.2s; }
          .photo-modal-close:hover { background: #f1f5f9; color: #475569; }
          .photo-circle-frame { border-radius: 50%; overflow: hidden; position: relative; display: flex; align-items: center; justify-content: center; background: #f8fafc; }
          .photo-circle-frame img { width: 100%; height: 100%; object-fit: cover; }
          .photo-circle-placeholder { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; }
        `}</style>
      </div>
    </div>
  );
};

export default ViewStudentList;

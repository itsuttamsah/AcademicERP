import React, { useState, useEffect, useMemo } from 'react';
import { Info, X } from 'lucide-react';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import SearchableSelect from '../../../components/SearchableSelect';
import { TableEditButton } from '../../../components/ui/Button';
import API_URL from '../../../config/api';
import { useTeacher } from '../../context/TeacherContext';
import { useSchedule } from '../../../context/ScheduleContext';
import { exportToCSV, exportToExcel } from '../../../utils/exportUtils';
import { exportToPDF } from '../../../utils/pdfUtils';
import { printData } from '../../../utils/printUtils';

interface TeacherItem {
  id: number | string;
  employee_id?: string | number;
  employee_code?: string;
  employeeCode?: string;
  code?: string;
  name?: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  gender?: string;
  designation?: string;
  department?: string;
  category?: string;
  email?: string;
  personal_email?: string;
  office_email?: string;
  phone?: string;
  contact_no?: string;
  contactNo?: string;
  mobile_no?: string;
  contact_number?: string;
  qualification?: string;
  joining_date?: string;
  photo?: string;
  status?: string;
  perm_address?: string;
  perm_street?: string;
  perm_ward?: string | number;
  address?: string;
}

const getPhotoSrc = (photo?: string | null) => {
  if (!photo || photo === 'null' || photo === 'undefined') return null;
  const p = String(photo).trim();
  if (p.startsWith('http://') || p.startsWith('https://')) return p;
  if (p.startsWith('data:')) {
    const comma = p.indexOf(',');
    if (comma > 5 && p.length - comma > 500) return p;
    return null;
  }
  if (p.startsWith('/')) return `${API_URL}${p}`;
  return `${API_URL}/uploads/teachers/${p}`;
};

const employeePlaceholderPhoto = (gender?: string) => {
  const key = (gender || '').toLowerCase().trim();
  return ['female', 'f', 'woman', 'women'].includes(key)
    ? '/assets/Employee-Female-Icon.png'
    : '/assets/Employee-Male-Icon.png';
};

export const TeacherEmployeeDirectoryPage: React.FC = () => {
  const { token } = useTeacher();
  const { teachers: contextTeachers } = useSchedule() as any;

  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [infoModal, setInfoModal] = useState<{ show: boolean; data: TeacherItem | null }>({
    show: false,
    data: null,
  });

  // Fetch teachers
  useEffect(() => {
    let isMounted = true;
    const fetchTeachers = async () => {
      setLoading(true);
      try {
        const authToken =
          token ||
          localStorage.getItem('erp_token') ||
          sessionStorage.getItem('erp_token_override');
        const res = await fetch(`${API_URL}/api/teachers?exclude_left=1`, {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        });
        if (res.ok) {
          const data = await res.json();
          const activeOnly = (Array.isArray(data) ? data : []).filter(
            (t: any) => String(t.status || '').toLowerCase() !== 'left'
          );
          if (isMounted) setTeachers(activeOnly);
        } else if (contextTeachers && Array.isArray(contextTeachers)) {
          if (isMounted) setTeachers(contextTeachers.filter((t: any) => String(t.status || '').toLowerCase() !== 'left'));
        }
      } catch (err) {
        console.error('Failed to fetch teachers:', err);
        if (contextTeachers && Array.isArray(contextTeachers) && isMounted) {
          setTeachers(contextTeachers);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchTeachers();
    return () => {
      isMounted = false;
    };
  }, [token, contextTeachers]);

  // Unique categories / departments options for SearchableSelect
  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    teachers.forEach((t) => {
      const dept = t.department || t.category;
      if (dept && dept.trim()) {
        set.add(dept.trim());
      }
    });
    const opts = Array.from(set).sort().map((c) => ({ value: c, label: c }));
    return [{ value: '', label: 'All Departments' }, ...opts];
  }, [teachers]);

  // Filtered teachers list
  const filtered = useMemo(() => {
    return teachers.filter((t) => {
      const name = t.first_name
        ? `${t.first_name} ${t.middle_name || ''} ${t.last_name || ''}`.trim()
        : t.name || '';
      const code = t.employee_code || t.employeeCode || t.code || String(t.employee_id || t.id || '');
      const dept = t.department || t.category || '';
      const designation = t.designation || '';
      const email = t.email || t.personal_email || t.office_email || '';
      const phone = t.contact_no || t.contactNo || t.phone || t.mobile_no || '';

      const matchesSearch =
        !search ||
        name.toLowerCase().includes(search.toLowerCase()) ||
        code.toLowerCase().includes(search.toLowerCase()) ||
        dept.toLowerCase().includes(search.toLowerCase()) ||
        designation.toLowerCase().includes(search.toLowerCase()) ||
        email.toLowerCase().includes(search.toLowerCase()) ||
        phone.includes(search);

      const matchesCategory =
        !selectedCategory || dept.toLowerCase() === selectedCategory.toLowerCase();

      return matchesSearch && matchesCategory;
    });
  }, [teachers, search, selectedCategory]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / entries));
  const displayedRows = useMemo(() => {
    const start = (currentPage - 1) * entries;
    return filtered.slice(start, start + entries);
  }, [filtered, currentPage, entries]);

  // Export metadata
  const exportColumns = [
    { key: 'employee_code', label: 'EMPLOYEE ID' },
    { key: 'name', label: 'NAME' },
    { key: 'department', label: 'DEPARTMENT' },
    { key: 'designation', label: 'DESIGNATION' },
    { key: 'contact_no', label: 'CONTACT NO' },
    { key: 'email', label: 'EMAIL' },
  ];

  const exportData = useMemo(() => {
    return filtered.map((r) => ({
      employee_code: r.employee_code || r.employeeCode || r.code || r.id || '—',
      name: r.first_name
        ? `${r.first_name} ${r.middle_name || ''} ${r.last_name || ''}`.trim()
        : r.name || '—',
      department: r.department || r.category || '—',
      designation: r.designation || '—',
      contact_no: r.contact_no || r.contactNo || r.phone || r.mobile_no || '—',
      email: r.email || r.personal_email || r.office_email || '—',
    }));
  }, [filtered]);

  // Standard columns matching the Medhavan project design
  const columns = [
    {
      key: 'action',
      label: 'ACTION',
      align: 'center',
      width: 80,
      render: (row: TeacherItem) => (
        <div className="tbl-action-btns" style={{ justifyContent: 'center' }}>
          <TableEditButton
            icon={Info}
            onClick={() => setInfoModal({ show: true, data: row })}
            title="View Info"
            style={{ color: '#0ea5e9', background: '#e0f2fe' }}
          />
        </div>
      ),
    },
    {
      key: 'photo',
      label: 'PHOTO',
      align: 'center',
      width: 70,
      render: (r: TeacherItem) => (
        <div
          className="tbl-photo-circle"
          style={{
            width: 36,
            height: 36,
            borderRadius: '50%',
            margin: '0 auto',
            overflow: 'hidden',
            border: '1px solid #e5e7eb',
            background: '#f3f4f6',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {(() => {
            const src = getPhotoSrc(r.photo);
            return src ? (
              <img
                src={src}
                alt="P"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                onError={(e) => {
                  const target = e.currentTarget;
                  target.onerror = null;
                  target.src = employeePlaceholderPhoto(r.gender);
                }}
              />
            ) : (
              <img
                src={employeePlaceholderPhoto(r.gender)}
                alt="Employee Placeholder"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            );
          })()}
        </div>
      ),
    },
    {
      key: 'employee_code',
      label: 'EMPLOYEE ID',
      render: (r: TeacherItem) => r.employee_code || r.employeeCode || r.code || r.id || '—',
    },
    {
      key: 'name',
      label: 'NAME',
      render: (r: TeacherItem) =>
        r.first_name
          ? `${r.first_name} ${r.middle_name || ''} ${r.last_name || ''}`.trim()
          : r.name || '—',
    },
    {
      key: 'department',
      label: 'DEPARTMENT',
      render: (r: TeacherItem) => r.department || r.category || '—',
    },
    {
      key: 'designation',
      label: 'DESIGNATION',
      render: (r: TeacherItem) => r.designation || '—',
    },
    {
      key: 'contact_no',
      label: 'CONTACT NO',
      render: (r: TeacherItem) => r.contact_no || r.contactNo || r.phone || r.mobile_no || '—',
    },
    {
      key: 'email',
      label: 'EMAIL',
      render: (r: TeacherItem) => r.email || r.personal_email || r.office_email || '—',
    },
  ];

  return (
    <div className="module-container">
      <div className="form-section">
        <TableControls
          hideAdd={true}
          searchValue={search}
          onSearchChange={(val: string) => {
            setSearch(val);
            setCurrentPage(1);
          }}
          showEntries={entries}
          onEntriesChange={(val: number) => {
            setEntries(val);
            setCurrentPage(1);
          }}
          extraControls={
            <div style={{ width: 220 }}>
              <SearchableSelect
                options={categoryOptions}
                value={selectedCategory}
                onChange={(val: string) => {
                  setSelectedCategory(val);
                  setCurrentPage(1);
                }}
                placeholder="All Departments"
              />
            </div>
          }
          data={exportData}
          columns={exportColumns}
          title="Employee Directory"
          onExcel={() => exportToExcel(exportData, exportColumns, 'Employee_Directory')}
          onCSV={() => exportToCSV(exportData, exportColumns, 'Employee_Directory')}
          onPdf={() => exportToPDF(exportData, exportColumns, 'Employee_Directory')}
          onPrint={() => printData(exportData, exportColumns, 'Employee_Directory')}
        />

        <DataTable
          columns={columns}
          rows={displayedRows}
          showActions={false}
          showFooter={true}
          pagination={{
            current: currentPage,
            total: totalPages,
            perPage: entries,
            onChange: setCurrentPage,
          }}
          totalCount={filtered.length}
          loading={loading}
          emptyMessage="No employees found"
          stickyHeader={true}
          maxHeight="calc(100vh - 280px)"
        />
      </div>

      {/* Info Details Modal matching project standard modal */}
      {infoModal.show && infoModal.data && (
        <div
          className="photo-modal-overlay"
          onClick={() => setInfoModal({ show: false, data: null })}
        >
          <div
            className="photo-modal"
            style={{ maxWidth: 540 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="photo-modal-header">
              <h3 style={{ margin: 0, color: '#1e293b' }}>
                {infoModal.data.first_name
                  ? `${infoModal.data.first_name} ${infoModal.data.middle_name || ''} ${infoModal.data.last_name || ''}`.trim()
                  : infoModal.data.name || 'Employee Details'}
              </h3>
              <button
                className="photo-modal-close"
                onClick={() => setInfoModal({ show: false, data: null })}
              >
                <X size={16} />
              </button>
            </div>
            <div style={{ padding: '20px' }}>
              <div
                style={{
                  display: 'flex',
                  gap: '20px',
                  alignItems: 'flex-start',
                  marginBottom: '16px',
                }}
              >
                <div
                  style={{
                    width: 90,
                    height: 90,
                    borderRadius: '50%',
                    overflow: 'hidden',
                    flexShrink: 0,
                    border: '2px solid #e2e8f0',
                    background: '#f1f5f9',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {(() => {
                    const p = infoModal.data.photo;
                    const src = getPhotoSrc(p);
                    return src ? (
                      <img
                        src={src}
                        alt="Employee"
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                        }}
                        onError={(e) => {
                          const target = e.currentTarget;
                          target.onerror = null;
                          target.src = employeePlaceholderPhoto(infoModal.data?.gender);
                        }}
                      />
                    ) : (
                      <img
                        src={employeePlaceholderPhoto(infoModal.data.gender)}
                        alt="Employee Placeholder"
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                        }}
                      />
                    );
                  })()}
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'auto 1fr',
                    rowGap: '6px',
                    columnGap: '12px',
                    fontSize: '13px',
                    flex: 1,
                  }}
                >
                  <span style={{ color: '#64748b', fontWeight: 600 }}>Employee ID</span>
                  <span>
                    {infoModal.data.employee_code ||
                      infoModal.data.employeeCode ||
                      infoModal.data.code ||
                      infoModal.data.id ||
                      '—'}
                  </span>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>Department</span>
                  <span>{infoModal.data.department || infoModal.data.category || '—'}</span>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>Designation</span>
                  <span>{infoModal.data.designation || '—'}</span>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>Contact</span>
                  <span>
                    {infoModal.data.contact_no ||
                      infoModal.data.contactNo ||
                      infoModal.data.phone ||
                      infoModal.data.mobile_no ||
                      '—'}
                  </span>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>Email</span>
                  <span>
                    {infoModal.data.personal_email ||
                      infoModal.data.office_email ||
                      infoModal.data.email ||
                      '—'}
                  </span>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>Qualification</span>
                  <span>{infoModal.data.qualification || '—'}</span>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>Joining Date</span>
                  <span>{infoModal.data.joining_date || '—'}</span>
                </div>
              </div>
            </div>

            <div
              className="photo-modal-actions"
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                padding: '12px 20px',
                borderTop: '1px solid #e2e8f0',
                background: '#f8fafc',
              }}
            >
              <button
                type="button"
                className="btn-outline"
                onClick={() => setInfoModal({ show: false, data: null })}
                style={{
                  padding: '6px 16px',
                  borderRadius: 4,
                  border: '1px solid #cbd5e1',
                  background: '#fff',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#475569',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Embedded modal styling fallback if page css not loaded */}
      <style>{`
        .photo-modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          backdrop-filter: blur(2px);
        }
        .photo-modal {
          background: #fff;
          border-radius: 8px;
          width: 90%;
          max-width: 500px;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
          overflow: hidden;
          animation: modalFadeIn 0.2s ease-out;
        }
        .photo-modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px 20px;
          border-bottom: 1px solid #e2e8f0;
        }
        .photo-modal-close {
          background: none;
          border: none;
          color: #94a3b8;
          cursor: pointer;
          padding: 4px;
          border-radius: 4px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
        }
        .photo-modal-close:hover {
          background: #f1f5f9;
          color: #475569;
        }
        @keyframes modalFadeIn {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  );
};

export default TeacherEmployeeDirectoryPage;

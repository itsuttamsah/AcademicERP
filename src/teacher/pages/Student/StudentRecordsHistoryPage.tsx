import React, { useState, useEffect, useMemo } from 'react';
import { 
  MessageSquare, Edit2, Trash2, Eye, X, BookOpen, 
  FileText, Award, AlertTriangle
} from 'lucide-react';
import SearchableSelect from '../../../components/SearchableSelect';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import API_URL from '../../../config/api.js';
import { useTeacher } from '../../context/TeacherContext';
import NepaliDate from 'nepali-date-converter';
import Button, { TableEditButton, TableDeleteButton } from '../../../components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { confirmDialog, alertDialog } from '@/components/ConfirmDialog';

const BS_MONTHS = ['Baisakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashwin', 'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'];

const formatNepaliDate = (isoString: string) => {
  if (!isoString) return '—';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '—';
    const nd = new NepaliDate(d);
    const yyyy = nd.getYear();
    const monthName = BS_MONTHS[nd.getMonth()] || '';
    const dd = String(nd.getDate()).padStart(2, '0');
    
    const hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const h12 = hours % 12 || 12;

    return `${dd} ${monthName} ${yyyy}, ${h12}:${minutes} ${ampm}`;
  } catch (e) {
    return '—';
  }
};

const CATEGORIES = [
  { value: 'all', label: 'All Categories' },
  { value: 'general', label: 'General' },
  { value: 'academic', label: 'Academic' },
  { value: 'behavior', label: 'Behavior' },
  { value: 'achievement', label: 'Achievement' },
  { value: 'concern', label: 'Concern' },
];

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  general: { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' },
  academic: { bg: '#eff6ff', text: '#2563eb', border: '#bfdbfe' },
  behavior: { bg: '#fffbeb', text: '#d97706', border: '#fde68a' },
  achievement: { bg: '#ecfdf5', text: '#059669', border: '#a7f3d0' },
  concern: { bg: '#fef2f2', text: '#dc2626', border: '#fecaca' },
};

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'student_name', label: 'Student Name (A-Z)' },
  { value: 'category', label: 'Category' },
];

const StudentRecordsHistoryPage: React.FC = () => {
  const { token } = useTeacher();
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  const [remarks, setRemarks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [classSections, setClassSections] = useState<any[]>([]);
  const [selectedCS, setSelectedCS] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  // Search & Pagination
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Modals
  const [viewRemark, setViewRemark] = useState<any>(null);
  const [editRemark, setEditRemark] = useState<any>(null);
  const [form, setForm] = useState({ remark: '', category: 'general', subject_id: '' });
  const [subjects, setSubjects] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const showMsg = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 3500); };

  // Fetch all remarks by this teacher
  const fetchAllRemarks = () => {
    setLoading(true);
    fetch(`${API_URL}/api/teacher-portal/remarks`, { headers })
      .then(r => r.ok ? r.json() : [])
      .then(data => setRemarks(data))
      .catch(() => setRemarks([]))
      .finally(() => setLoading(false));
  };

  // Fetch teaching classes for filter
  useEffect(() => {
    fetch(`${API_URL}/api/teacher-portal/my-teaching-classes`, { headers })
      .then(r => r.ok ? r.json() : [])
      .then(data => setClassSections(data))
      .catch(() => setClassSections([]));

    fetchAllRemarks();
  }, []);

  // Compute options for Class-Section dropdown
  const csOptions = useMemo(() => {
    const list = [{ value: 'all', label: 'All Classes' }];
    classSections.forEach(cs => {
      list.push({
        value: `${cs.class_id}|${cs.section_id || ''}`,
        label: cs.class_name + (cs.section_name ? ` - ${cs.section_name}` : ''),
      });
    });
    return list;
  }, [classSections]);

  // Compute options for Subjects dropdown based on fetched remarks
  const subjectOptions = useMemo(() => {
    const map = new Map<string, string>();
    remarks.forEach(r => {
      if (r.subject_id && r.subject_name) {
        map.set(String(r.subject_id), r.subject_name);
      }
    });
    const list = [{ value: 'all', label: 'All Subjects' }];
    map.forEach((name, id) => {
      list.push({ value: id, label: name });
    });
    return list;
  }, [remarks]);

  // Fetch subjects for edit form if selected class changes
  const fetchSubjectsForClass = (classId: string, sectionId: string) => {
    const qs = new URLSearchParams({ class_id: classId, ...(sectionId ? { section_id: sectionId } : {}) });
    fetch(`${API_URL}/api/teacher-portal/my-subjects?${qs}`, { headers })
      .then(r => r.ok ? r.json() : [])
      .then(data => setSubjects(data));
  };

  // Open Edit modal
  const openEditModal = (r: any) => {
    setEditRemark(r);
    setForm({
      remark: r.remark || '',
      category: r.category || 'general',
      subject_id: r.subject_id ? String(r.subject_id) : '',
    });
    if (r.class_id) {
      fetchSubjectsForClass(String(r.class_id), r.section_id ? String(r.section_id) : '');
    }
  };

  // Save Edit
  const handleSaveEdit = async () => {
    if (!editRemark || !form.remark.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/api/teacher-portal/remarks/${editRemark.id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          remark: form.remark,
          category: form.category,
          subject_id: form.subject_id,
        })
      });
      if (res.ok) {
        showMsg('Remark updated successfully!');
        setEditRemark(null);
        if (viewRemark && viewRemark.id === editRemark.id) {
          setViewRemark({ ...viewRemark, remark: form.remark, category: form.category, subject_id: form.subject_id });
        }
        fetchAllRemarks();
        window.dispatchEvent(new Event('erp_data_changed'));
      } else {
        const d = await res.json().catch(() => ({}));
        showMsg(d.error || 'Failed to update remark');
      }
    } finally {
      setSaving(false);
    }
  };

  // Delete Remark
  const handleDelete = async (id: number) => {
    if (!await confirmDialog('Are you sure you want to delete this student remark record?')) return;
    try {
      const res = await fetch(`${API_URL}/api/teacher-portal/remarks/${id}`, {
        method: 'DELETE',
        headers
      });
      if (res.ok) {
        showMsg('Remark record deleted.');
        if (viewRemark && viewRemark.id === id) setViewRemark(null);
        fetchAllRemarks();
        window.dispatchEvent(new Event('erp_data_changed'));
      } else {
        showMsg('Failed to delete remark');
      }
    } catch {
      showMsg('Error deleting remark');
    }
  };

  // Summary counts
  const categoryCounts = useMemo(() => {
    const counts = { total: remarks.length, general: 0, academic: 0, behavior: 0, achievement: 0, concern: 0 };
    remarks.forEach(r => {
      const cat = (r.category || 'general').toLowerCase();
      if (cat in counts) (counts as any)[cat]++;
    });
    return counts;
  }, [remarks]);

  // Filtered and sorted list
  const filteredRemarks = useMemo(() => {
    let list = [...remarks];

    // Class Section filter
    if (selectedCS !== 'all') {
      const [classId, sectionId] = selectedCS.split('|');
      list = list.filter(r => String(r.class_id) === String(classId) && (sectionId ? String(r.section_id) === String(sectionId) : true));
    }

    // Category filter
    if (selectedCategory !== 'all') {
      list = list.filter(r => (r.category || '').toLowerCase() === selectedCategory.toLowerCase());
    }

    // Subject filter
    if (selectedSubject !== 'all') {
      list = list.filter(r => String(r.subject_id) === String(selectedSubject));
    }

    // Search query
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(r =>
        `${r.student_first || ''} ${r.student_last || ''}`.toLowerCase().includes(q) ||
        String(r.roll_no || '').includes(q) ||
        String(r.student_id || '').includes(q) ||
        (r.remark || '').toLowerCase().includes(q) ||
        (r.subject_name || '').toLowerCase().includes(q) ||
        (r.class_name || '').toLowerCase().includes(q)
      );
    }

    // Sorting
    list.sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      if (sortBy === 'student_name') {
        const nameA = `${a.student_first} ${a.student_last}`;
        const nameB = `${b.student_first} ${b.student_last}`;
        return nameA.localeCompare(nameB);
      }
      if (sortBy === 'category') {
        return (a.category || '').localeCompare(b.category || '');
      }
      // default: newest
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    return list.map(r => ({
      ...r,
      student_full_name: `${r.student_first || 'Student'} ${r.student_last || ''}`.trim(),
      class_sec_display: `${r.class_name || 'Class'}${r.section_name ? ` - ${r.section_name}` : ''}`,
      date_formatted: formatNepaliDate(r.created_at)
    }));
  }, [remarks, selectedCS, selectedCategory, selectedSubject, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredRemarks.length / entries));
  const displayedRemarks = filteredRemarks.slice((currentPage - 1) * entries, currentPage * entries);

  // Columns definition for DataTable
  const columns = [
    {
      key: 'date_formatted',
      label: 'Date & Time',
      width: 170,
      render: (r: any) => (
        <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 500 }}>
          {r.date_formatted}
        </span>
      )
    },
    {
      key: 'student_info',
      label: 'Student Details',
      width: 220,
      render: (r: any) => (
        <div>
          <div style={{ fontWeight: 600, color: '#1e293b', fontSize: '13px' }}>
            {r.student_full_name}
          </div>
          <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', gap: 8, marginTop: 2 }}>
            <span>Roll No: <strong>{r.roll_no || '—'}</strong></span>
            <span>|</span>
            <span>{r.class_sec_display}</span>
          </div>
        </div>
      )
    },
    {
      key: 'subject_name',
      label: 'Subject',
      width: 150,
      render: (r: any) => (
        <span style={{ fontWeight: 500, color: '#334155', fontSize: '12.5px' }}>
          {r.subject_name || 'General'}
        </span>
      )
    },
    {
      key: 'category',
      label: 'Category',
      width: 130,
      render: (r: any) => {
        const cat = (r.category || 'general').toLowerCase();
        const style = CATEGORY_COLORS[cat] || CATEGORY_COLORS.general;
        return (
          <span style={{
            fontSize: '11px',
            fontWeight: 700,
            padding: '3px 10px',
            borderRadius: '12px',
            backgroundColor: style.bg,
            color: style.text,
            border: `1px solid ${style.border}`,
            textTransform: 'uppercase',
            letterSpacing: '0.4px',
            display: 'inline-block'
          }}>
            {r.category || 'General'}
          </span>
        );
      }
    },
    {
      key: 'remark',
      label: 'Remark Content',
      render: (r: any) => {
        const snippet = r.remark.length > 85 ? `${r.remark.substring(0, 85)}...` : r.remark;
        return (
          <div style={{ fontSize: '13px', color: '#334155', lineHeight: '1.5' }}>
            {snippet}
            {r.remark.length > 85 && (
              <button
                onClick={() => setViewRemark(r)}
                style={{
                  background: 'none', border: 'none', color: '#2563eb', 
                  fontSize: '11.5px', fontWeight: 600, cursor: 'pointer', marginLeft: 6,
                  padding: 0, textDecoration: 'underline'
                }}
              >
                Read full
              </button>
            )}
          </div>
        );
      }
    },
    {
      key: 'actions',
      label: 'Actions',
      width: 110,
      align: 'center' as const,
      render: (r: any) => (
        <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
          <button
            onClick={() => setViewRemark(r)}
            className="tbl-btn-view"
            title="View Details"
            style={{ padding: '5px 7px', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', cursor: 'pointer', color: '#475569' }}
          >
            <Eye size={14} />
          </button>
          <TableEditButton
            icon={Edit2}
            onClick={() => openEditModal(r)}
            title="Edit Remark"
          />
          <TableDeleteButton
            icon={Trash2}
            onClick={() => handleDelete(r.id)}
            title="Delete Remark"
          />
        </div>
      )
    }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>

      {/* ── TOP STATS BAR ── */}
      <div style={{ padding: '16px 20px 0', background: '#f8fafc' }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: 12,
          marginBottom: 16
        }}>
          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ background: '#eff6ff', color: '#2563eb', padding: 8, borderRadius: 6 }}>
              <FileText size={20} />
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Total Records</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#1e293b' }}>{categoryCounts.total}</div>
            </div>
          </div>

          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ background: '#ecfdf5', color: '#059669', padding: 8, borderRadius: 6 }}>
              <Award size={20} />
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Achievements</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#059669' }}>{categoryCounts.achievement}</div>
            </div>
          </div>

          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ background: '#eff6ff', color: '#3b82f6', padding: 8, borderRadius: 6 }}>
              <BookOpen size={20} />
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Academic</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#2563eb' }}>{categoryCounts.academic}</div>
            </div>
          </div>

          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ background: '#fffbeb', color: '#d97706', padding: 8, borderRadius: 6 }}>
              <MessageSquare size={20} />
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Behavior</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#d97706' }}>{categoryCounts.behavior}</div>
            </div>
          </div>

          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ background: '#fef2f2', color: '#dc2626', padding: 8, borderRadius: 6 }}>
              <AlertTriangle size={20} />
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Concerns</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#dc2626' }}>{categoryCounts.concern}</div>
            </div>
          </div>
        </div>

        {/* Notification message */}
        {msg && (
          <div style={{ marginBottom: 12, padding: '10px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 6, color: '#16a34a', fontSize: 13, fontWeight: 500 }}>
            {msg}
          </div>
        )}

        {/* ── STICKY CONTROLS BAR ── */}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <div style={{ minWidth: 200, flex: 1 }}>
            <label style={{ fontSize: 11.5, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
              Class - Section
            </label>
            <SearchableSelect
              options={csOptions}
              value={selectedCS}
              onChange={(v: any) => { setSelectedCS(v); setCurrentPage(1); }}
              placeholder="All classes..."
            />
          </div>

          <div style={{ minWidth: 170, flex: 1 }}>
            <label style={{ fontSize: 11.5, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
              Subject
            </label>
            <SearchableSelect
              options={subjectOptions}
              value={selectedSubject}
              onChange={(v: any) => { setSelectedSubject(v); setCurrentPage(1); }}
              placeholder="All subjects..."
            />
          </div>

          <div style={{ minWidth: 160, flex: 1 }}>
            <label style={{ fontSize: 11.5, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
              Category
            </label>
            <SearchableSelect
              options={CATEGORIES}
              value={selectedCategory}
              onChange={(v: any) => { setSelectedCategory(v); setCurrentPage(1); }}
              placeholder="All categories..."
            />
          </div>

          <div style={{ minWidth: 160, flex: 1 }}>
            <label style={{ fontSize: 11.5, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
              Sort By
            </label>
            <SearchableSelect
              options={SORT_OPTIONS}
              value={sortBy}
              onChange={(v: any) => { setSortBy(v); setCurrentPage(1); }}
              placeholder="Sort by..."
            />
          </div>
        </div>

        {/* Table Export & Search Controls */}
        <TableControls
          hideAdd
          searchValue={search}
          onSearchChange={(v: string) => { setSearch(v); setCurrentPage(1); }}
          showEntries={entries}
          onEntriesChange={(v: number) => { setEntries(v); setCurrentPage(1); }}
          data={displayedRemarks}
          filename="student_remarks_master_history.csv"
        />
      </div>

      {/* ── MAIN TABLE AREA ── */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '0 20px 20px' }}>
        <style>{`
          .sticky-header-table .data-table thead th {
            position: sticky;
            top: 0;
            z-index: 5;
            background: #f8fafc;
          }
        `}</style>
        {loading ? (
          <Spinner container text="Loading remarks records..." />
        ) : (
          <div className="sticky-header-table">
            <DataTable
              columns={columns}
              rows={displayedRemarks}
              showActions={false}
              showFooter={true}
              pagination={{
                current: currentPage,
                total: totalPages,
                perPage: entries,
                onChange: setCurrentPage
              }}
              totalCount={filteredRemarks.length}
            />
          </div>
        )}
      </div>

      {/* ── VIEW DETAIL MODAL ── */}
      {viewRemark && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(3px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#fff', borderRadius: 12, width: '100%', maxWidth: '560px', overflow: 'hidden', boxShadow: '0 20px 40px rgba(0,0,0,0.25)' }}>
            <div style={{ padding: '16px 20px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <MessageSquare size={20} style={{ color: '#2563eb' }} />
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#1e293b' }}>
                  Student Remark Details
                </h3>
              </div>
              <button onClick={() => setViewRemark(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: 20 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 16, background: '#f8fafc', padding: 14, borderRadius: 8, border: '1px solid #e2e8f0' }}>
                <div>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>STUDENT NAME</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#1e293b', marginTop: 2 }}>{viewRemark.student_full_name}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>ROLL NO / CLASS</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#334155', marginTop: 2 }}>
                    Roll: {viewRemark.roll_no || '—'} | {viewRemark.class_sec_display}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>SUBJECT</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#334155', marginTop: 2 }}>{viewRemark.subject_name || 'General'}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>CATEGORY</div>
                  <div style={{ marginTop: 4 }}>
                    <span style={{
                      fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 10,
                      background: (CATEGORY_COLORS[viewRemark.category?.toLowerCase()] || CATEGORY_COLORS.general).bg,
                      color: (CATEGORY_COLORS[viewRemark.category?.toLowerCase()] || CATEGORY_COLORS.general).text,
                      border: `1px solid ${(CATEGORY_COLORS[viewRemark.category?.toLowerCase()] || CATEGORY_COLORS.general).border}`,
                      textTransform: 'uppercase'
                    }}>
                      {viewRemark.category || 'General'}
                    </span>
                  </div>
                </div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 6 }}>
                  REMARK CONTENT
                </label>
                <div style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 8, padding: 14, fontSize: 14, color: '#1e293b', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                  {viewRemark.remark}
                </div>
              </div>

              <div style={{ fontSize: 11.5, color: '#94a3b8', fontWeight: 500, marginBottom: 20 }}>
                Logged on: {viewRemark.date_formatted}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <Button
                  variant="outline"
                  onClick={() => handleDelete(viewRemark.id)}
                  style={{ color: '#dc2626', borderColor: '#fecaca' }}
                >
                  Delete
                </Button>
                <Button
                  variant="primary"
                  onClick={() => { const r = viewRemark; setViewRemark(null); openEditModal(r); }}
                >
                  Edit Remark
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── EDIT REMARK MODAL ── */}
      {editRemark && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(3px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#fff', borderRadius: 12, width: '100%', maxWidth: '520px', overflow: 'hidden', boxShadow: '0 20px 40px rgba(0,0,0,0.25)' }}>
            <div style={{ padding: '16px 20px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#1e293b' }}>
                Edit Remark for {editRemark.student_full_name}
              </h3>
              <button onClick={() => setEditRemark(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: 20 }}>
              {subjects.length > 0 && (
                <div style={{ marginBottom: 14 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>Subject</label>
                  <SearchableSelect
                    options={subjects.map(s => ({ value: String(s.id), label: s.subject_name }))}
                    value={form.subject_id}
                    onChange={(v: any) => setForm(prev => ({ ...prev, subject_id: v }))}
                    placeholder="Select subject..."
                  />
                </div>
              )}

              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>Category</label>
                <SearchableSelect
                  options={CATEGORIES.filter(c => c.value !== 'all')}
                  value={form.category}
                  onChange={(v: any) => setForm(prev => ({ ...prev, category: v }))}
                  placeholder="Select category..."
                />
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>Remark</label>
                <textarea
                  value={form.remark}
                  onChange={e => setForm(prev => ({ ...prev, remark: e.target.value }))}
                  rows={4}
                  style={{ width: '100%', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 10px', fontSize: 13.5, fontFamily: 'inherit', resize: 'vertical', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <Button variant="outline" onClick={() => setEditRemark(null)}>Cancel</Button>
                <Button variant="primary" onClick={handleSaveEdit} disabled={saving || !form.remark.trim()}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default StudentRecordsHistoryPage;

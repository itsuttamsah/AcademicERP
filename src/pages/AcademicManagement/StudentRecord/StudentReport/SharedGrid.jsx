import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
} from 'react';
import SearchableSelect from '../../../../components/SearchableSelect';
import API_URL from '../../../../config/api';
import AlertModal from '../../../../components/AlertModal';
import { useSchedule } from '../../../../context/ScheduleContext';
import AdvancedDataGrid from '../../../../components/table/AdvancedDataGrid';
import { PlusCircle, RotateCcw } from 'lucide-react';
import Button from '../../../../components/ui/Button';

/**
 * Student Report SharedGrid
 * Powered by Tier 3 AdvancedDataGrid (with live Excel column resizing,
 * pinning, density toggle, and persistent preferences).
 */
const SharedGrid = ({
  columns,
  prefKey,
  fetchStatus = 'active',
  isSummary = false,
  rowFilter = null,
}) => {
  const { classes, sections, assignedSections, activeYear } = useSchedule();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showAgePopup, setShowAgePopup] = useState(false);

  // Filter bar controls
  const [filters, setFilters] = useState({
    classId: '',
    sectionId: '',
    caste: '',
    house: '',
    studentType: '',
    medium: '',
  });

  const [alert, setAlert] = useState({
    show: false,
    title: '',
    message: '',
    type: 'info',
  });

  // Fetch students for active status & academic year
  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('erp_token');
      const yearParam = activeYear ? `&academic_year=${encodeURIComponent(activeYear)}` : '';
      const res = await fetch(`${API_URL}/api/students?status=${fetchStatus}${yearParam}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setStudents(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Fetch failed', e);
      setAlert({
        show: true,
        title: 'Error',
        message: 'Could not load student records. Please try again.',
        type: 'danger',
      });
    } finally {
      setLoading(false);
    }
  }, [fetchStatus, activeYear]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  // Distinct filter options
  const castes = useMemo(() => [...new Set(students.map((s) => s.caste).filter(Boolean))], [students]);
  const houses = useMemo(() => [...new Set(students.map((s) => s.house_name).filter(Boolean))], [students]);
  const types = useMemo(() => [...new Set(students.map((s) => s.student_type).filter(Boolean))], [students]);
  const mediums = useMemo(() => [...new Set(students.map((s) => s.medium).filter(Boolean))], [students]);

  const availSections = useMemo(() => {
    if (!filters.classId || filters.classId === 'all') return [];
    return sections
      .filter((s) =>
        assignedSections.some(
          (as) =>
            (as.class_id || as.classId)?.toString() === filters.classId &&
            (as.section_id || as.sectionId) === s.id
        )
      )
      .map((s) => ({
        value: s.id.toString(),
        label: s.name || s.section_name,
      }));
  }, [filters.classId, sections, assignedSections]);

  // Format student records with resolved fields
  const formattedStudents = useMemo(() => {
    return students.map((s) => {
      const roll = s.hist_roll_no || s.roll_no || '';
      const className = s.class_name || '';
      const sectionName = s.section_name || '';
      const fullName = `${s.first_name || ''} ${s.last_name || ''}`.trim() || s.name || '';

      return {
        ...s,
        name: fullName,
        class_sec: className && sectionName ? `${className}/${sectionName}` : className,
        class_name: className,
        section_name: sectionName,
        roll_no: roll,
        is_new_student: s.is_new_student ? 'Yes' : 'No',
        physical_disability: s.physical_disability ? 'Yes' : 'No',
      };
    });
  }, [students]);

  // Apply high-level tab & filter bar filters
  const filteredData = useMemo(() => {
    return formattedStudents.filter((s) => {
      if (rowFilter && !rowFilter(s)) return false;

      const effectiveClassId = s.hist_class_id ?? s.class_id;
      if (filters.classId && filters.classId !== 'all' && effectiveClassId?.toString() !== filters.classId) {
        return false;
      }

      const effectiveSectionId = s.hist_section_id ?? s.section_id;
      if (filters.sectionId && filters.sectionId !== 'all' && effectiveSectionId?.toString() !== filters.sectionId) {
        return false;
      }

      if (isSummary) {
        if (filters.caste && filters.caste !== 'all' && s.caste !== filters.caste) return false;
        if (filters.house && filters.house !== 'all' && s.house_name !== filters.house) return false;
        if (filters.studentType && filters.studentType !== 'all' && s.student_type !== filters.studentType) return false;
        if (filters.medium && filters.medium !== 'all' && s.medium !== filters.medium) return false;
      }

      return true;
    });
  }, [formattedStudents, filters, rowFilter, isSummary]);

  return (
    <div
      className="sub-tab-content"
      style={{
        padding: '16px 20px 0 20px',
        fontFamily: '"IBM Plex Sans", sans-serif',
        background: '#fff',
        minHeight: 'calc(100vh - 100px)',
      }}
    >
      <AlertModal {...alert} onClose={() => setAlert({ ...alert, show: false })} />

      {/* ── Top Filter Bar ───────────────────────────────────────── */}
      <div
        style={{
          background: '#fff',
          borderBottom: '1px solid #e2e8f0',
          paddingBottom: '16px',
          marginBottom: '10px',
          position: 'sticky',
          top: 0,
          zIndex: 90,
        }}
      >
        {isSummary ? (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: '15px', marginBottom: '6px' }}>
              {['Class', 'Section', 'Caste', 'House', 'StudentType', 'Medium'].map((l) => (
                <span key={l} style={{ fontSize: '13px', fontWeight: '600', color: '#4b5563' }}>
                  {l}
                </span>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: '15px' }}>
              <SearchableSelect
                options={[{ value: 'all', label: 'All' }, ...classes.map((c) => ({ value: c.id.toString(), label: c.name || c.class_name }))]}
                value={filters.classId}
                onChange={(v) => setFilters((p) => ({ ...p, classId: v, sectionId: '' }))}
                placeholder="All Classes"
              />
              <SearchableSelect
                options={[{ value: 'all', label: 'All' }, ...availSections]}
                value={filters.sectionId}
                onChange={(v) => setFilters((p) => ({ ...p, sectionId: v }))}
                placeholder="All Sections"
              />
              <SearchableSelect
                options={[{ value: 'all', label: 'All' }, ...castes.map((c) => ({ value: c, label: c }))]}
                value={filters.caste}
                onChange={(v) => setFilters((p) => ({ ...p, caste: v }))}
                placeholder="All Castes"
              />
              <SearchableSelect
                options={[{ value: 'all', label: 'All' }, ...houses.map((h) => ({ value: h, label: h }))]}
                value={filters.house}
                onChange={(v) => setFilters((p) => ({ ...p, house: v }))}
                placeholder="All Houses"
              />
              <SearchableSelect
                options={[{ value: 'all', label: 'All' }, ...types.map((t) => ({ value: t, label: t }))]}
                value={filters.studentType}
                onChange={(v) => setFilters((p) => ({ ...p, studentType: v }))}
                placeholder="All Types"
              />
              <SearchableSelect
                options={[{ value: 'all', label: 'All' }, ...mediums.map((m) => ({ value: m, label: m }))]}
                value={filters.medium}
                onChange={(v) => setFilters((p) => ({ ...p, medium: v }))}
                placeholder="All Mediums"
              />
            </div>
          </>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '220px 220px auto 1fr', gap: '15px', alignItems: 'end' }}>
            <div>
              <label style={{ fontSize: '13px', fontWeight: '600', display: 'block', marginBottom: '6px' }}>Class</label>
              <SearchableSelect
                options={[{ value: 'all', label: 'All Classes' }, ...classes.map((c) => ({ value: c.id.toString(), label: c.name || c.class_name }))]}
                value={filters.classId}
                onChange={(v) => setFilters((p) => ({ ...p, classId: v, sectionId: '' }))}
                placeholder="All Classes"
              />
            </div>
            <div>
              <label style={{ fontSize: '13px', fontWeight: '600', display: 'block', marginBottom: '6px' }}>Section</label>
              <SearchableSelect
                options={[{ value: 'all', label: 'All Sections' }, ...availSections]}
                value={filters.sectionId}
                onChange={(v) => setFilters((p) => ({ ...p, sectionId: v }))}
                placeholder="All Sections"
              />
            </div>
            <Button
              variant="outline"
              size="md"
              icon={RotateCcw}
              onClick={fetchStudents}
              loading={loading}
              title="Refresh student records"
            >
              Reload
            </Button>
          </div>
        )}
      </div>

      {/* ── AdvancedDataGrid (Tier 3 Engine) ───────────────────────── */}
      <AdvancedDataGrid
        columns={columns}
        data={filteredData}
        loading={loading}
        prefKey={prefKey || 'student_report_adv_grid'}
        title="Student_Report"
        enableColumnResizing={true}
        enableColumnPinning={true}
        enableColumnHiding={true}
        enableExport={true}
        extraToolbarRight={
          isSummary ? (
            <Button
              variant="outline"
              size="md"
              icon={PlusCircle}
              onClick={() => setShowAgePopup(true)}
              style={{ color: '#0583ad' }}
            >
              Add Range
            </Button>
          ) : null
        }
      />

      {/* Optional Age Range Popup */}
      {showAgePopup && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.5)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div style={{ background: '#fff', padding: '24px', borderRadius: '8px', width: '380px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
            <h3 style={{ marginTop: 0, marginBottom: '16px', borderBottom: '1px solid #eee', paddingBottom: '10px' }}>
              Add Age Range
            </h3>
            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: '600' }}>Title</label>
              <input
                type="text"
                style={{ width: '100%', padding: '8px', border: '1px solid #ddd', borderRadius: '4px', boxSizing: 'border-box' }}
                placeholder="e.g. 5-10 Years"
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '18px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: '600' }}>Min Age</label>
                <input type="number" style={{ width: '100%', padding: '8px', border: '1px solid #ddd', borderRadius: '4px', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontSize: '13px', fontWeight: '600' }}>Max Age</label>
                <input type="number" style={{ width: '100%', padding: '8px', border: '1px solid #ddd', borderRadius: '4px', boxSizing: 'border-box' }} />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <Button variant="outline" onClick={() => setShowAgePopup(false)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={() => setShowAgePopup(false)}>
                Save Range
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SharedGrid;

import React, { useState, useEffect } from 'react';
import { BookOpen, Users, ChevronRight } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import EditableTable from '@/components/table/EditableTable';
import Button from '@/components/ui/Button';
import { apiClient } from '@/utils/apiClient';

const CLASS_ORDER = [
  'Play Group', 'Nursery', 'L.K.G', 'LKG', 'U.K.G', 'UKG',
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6',
  'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12',
];

const sortByRoll = (students) =>
  [...students].sort((a, b) => {
    const rollA = String(a.roll_no ?? '').trim();
    const rollB = String(b.roll_no ?? '').trim();
    if (!rollA && !rollB) return Number(a.student_id) - Number(b.student_id);
    if (!rollA) return 1;
    if (!rollB) return -1;
    return (
      Number(rollA) - Number(rollB) ||
      rollA.localeCompare(rollB, undefined, { numeric: true }) ||
      String(a.student_name || '').localeCompare(String(b.student_name || ''))
    );
  });

/* ─── table columns ─────────────────────────────────────────── */
const tableColumns = [
  { key: 'student_name', label: 'Student Name', render: (row) => row.student_name },
  { key: 'registration_no', label: 'Reg. No.', width: 130, align: 'center', render: (row) => row.registration_no },
  { key: 'opening_amount', label: 'Opening Amount (Rs.)', width: 190, align: 'right',
    editable: true, type: 'number', min: 0, placeholder: '0' },
  { key: 'remarks', label: 'Remarks', editable: true, placeholder: 'Optional remark' },
];

/* ═══════════════════════════════════════════════════════════════ */
const FeeItemWiseTab = ({ academicYear }) => {
  const [classSections, setClassSections] = useState([]);
  const [feeItems, setFeeItems] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedFeeItemId, setSelectedFeeItemId] = useState('');
  const [studentsData, setStudentsData] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '' });

  const showAlert = (type, title, message) => setAlertModal({ show: true, type, title, message });
  const closeAlert = () => setAlertModal((p) => ({ ...p, show: false }));

  /* ── dropdowns ── */
  useEffect(() => {
    const load = async () => {
      try {
        const [classesArr, sectionsArr, fiData] = await Promise.all([
          apiClient.get('/api/classes').catch(() => []),
          apiClient.get('/api/sections/assignments').catch(() => []),
          apiClient.get('/api/fee-items').catch(() => []),
        ]);
        const fiArr = Array.isArray(fiData) ? fiData : (fiData?.items || []);

        const sorted = (Array.isArray(classesArr) ? classesArr : []).sort((a, b) => {
          const ai = CLASS_ORDER.indexOf(a.name);
          const bi = CLASS_ORDER.indexOf(b.name);
          return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
        });

        const combined = [];
        sorted.forEach((c) => {
          const secs = (Array.isArray(sectionsArr) ? sectionsArr : []).filter(
            (sa) => sa.class_id === c.id,
          );
          if (secs.length > 0)
            secs.forEach((sa) =>
              combined.push({ value: `${c.id}_${sa.section_id}`, label: `${c.name} - ${sa.section_name}` }),
            );
          else combined.push({ value: `${c.id}_`, label: c.name });
        });

        setClassSections(combined);
        setFeeItems(fiArr.map((f) => ({ value: String(f.id), label: f.fee_head_name })));
      } catch { /* silent */ }
    };
    load();
  }, []);

  /* ── load students ── */
  const handleLoad = async () => {
    if (!selectedClassId || !selectedFeeItemId) {
      showAlert('danger', 'Required', 'Please select both Class – Section and Fee Item.');
      return;
    }
    setLoadingStudents(true);
    const [cId, sId] = selectedClassId.split('_');
    const params = { class_id: cId };
    if (sId && sId !== 'null') params.section_id = sId;
    if (academicYear) params.academic_year = academicYear;
    try {
      const data = await apiClient.get(`/api/student-opening/fee-item/${selectedFeeItemId}`, { params });
      setStudentsData(sortByRoll(Array.isArray(data) ? data : []));
    } catch {
      setStudentsData([]);
    } finally {
      setLoadingStudents(false);
    }
  };

  /* ── cell edits ── */
  const handleCellChange = (rowId, columnKey, value) => {
    setStudentsData((prev) =>
      prev.map((row) =>
        row.student_id === rowId ? { ...row, [columnKey]: value } : row,
      ),
    );
  };

  /* ── save ── */
  const handleSave = async () => {
    if (!selectedFeeItemId || studentsData.length === 0) return;
    setSaving(true);
    try {
      await apiClient.post('/api/student-opening/fee-item', {
        fee_item_id: selectedFeeItemId,
        students: studentsData,
        academic_year: academicYear,
      });
      showAlert('success', 'Saved!', 'Opening balances saved for all listed students.');
    } catch (err) {
      showAlert('danger', 'Error', err.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const selectedFeeItemLabel =
    feeItems.find((f) => f.value === selectedFeeItemId)?.label || '';
  const selectedClassLabel =
    classSections.find((c) => c.value === selectedClassId)?.label || '';

  const hasData = studentsData.length > 0;

  /* ═══════════════════════════════════════════════════════════════ */
  return (
    <>
      <AlertModal
        show={alertModal.show}
        type={alertModal.type}
        title={alertModal.title}
        message={alertModal.message}
        onClose={closeAlert}
      />

      {/* ── Filter bar ───────────────────────────────────────────── */}
      <div style={{ padding: '16px 20px 0 20px' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr auto',
            gap: '16px',
            alignItems: 'end',
          }}
        >
          <div className="form-group">
            <label>
              Class – Section <span className="req">*</span>
            </label>
            <SearchableSelect
              options={classSections}
              value={selectedClassId}
              onChange={setSelectedClassId}
              placeholder="Select Class – Section"
            />
          </div>

          <div className="form-group">
            <label>
              Fee Item <span className="req">*</span>
            </label>
            <SearchableSelect
              options={feeItems}
              value={selectedFeeItemId}
              onChange={setSelectedFeeItemId}
              placeholder="Select Fee Item"
            />
          </div>

          <div style={{ paddingBottom: '1px' }}>
            <Button
              type="button"
              variant="outline"
              onClick={handleLoad}
              disabled={loadingStudents}
              style={{ height: '38px', minWidth: '130px' }}
            >
              {loadingStudents ? 'Loading…' : 'Load Students'}
            </Button>
          </div>
        </div>
      </div>

      {/* ── Content ──────────────────────────────────────────────── */}
      {hasData ? (
        <div style={{ padding: '14px 20px 20px 20px' }}>

          {/* Info banner */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '10px 16px',
              marginBottom: '12px',
              background: 'linear-gradient(135deg, #fefce8 0%, #fef9c3 100%)',
              border: '1px solid #fde68a',
              borderRadius: '8px',
            }}
          >
            <BookOpen size={16} color="#b45309" />
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1 }}>
              <span style={{ fontSize: '12px', color: '#92400e', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Fee Item
              </span>
              <ChevronRight size={12} color="#a16207" />
              <span style={{ fontSize: '13px', fontWeight: 700, color: '#78350f' }}>
                {selectedFeeItemLabel}
              </span>
              {selectedClassLabel && (
                <>
                  <span style={{ color: '#a16207', fontSize: '12px', margin: '0 2px' }}>·</span>
                  <span style={{ fontSize: '13px', color: '#92400e' }}>{selectedClassLabel}</span>
                </>
              )}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background: '#fef08a',
                border: '1px solid #fde047',
                borderRadius: '20px',
                padding: '3px 10px',
                fontSize: '12px',
                fontWeight: 600,
                color: '#713f12',
                whiteSpace: 'nowrap',
              }}
            >
              <Users size={12} />
              {studentsData.length} student{studentsData.length !== 1 ? 's' : ''}
            </div>
          </div>

          {/* Table */}
          <EditableTable
            className="student-opening-editable-table"
            columns={tableColumns}
            data={studentsData}
            rowKey="student_id"
            onCellChange={handleCellChange}
            loading={loadingStudents}
            emptyMessage="No students found."
          />

          {/* Save footer */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              alignItems: 'center',
              gap: '12px',
              marginTop: '14px',
              paddingTop: '14px',
              borderTop: '1px solid #e2e8f0',
            }}
          >
            <span style={{ fontSize: '12px', color: '#64748b' }}>
              {studentsData.length} record{studentsData.length !== 1 ? 's' : ''} ready to save
            </span>
            <Button
              type="button"
              variant="primary"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? 'Saving…' : 'Save Opening Balances'}
            </Button>
          </div>
        </div>

      ) : loadingStudents ? null : (
        /* ── Empty state ─────────────────────────────────────────── */
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '64px 20px',
            gap: '12px',
          }}
        >
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              background: '#f1f5f9',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BookOpen size={26} color="#94a3b8" />
          </div>
          <div style={{ fontSize: '15px', fontWeight: 600, color: '#475569', textAlign: 'center' }}>
            Select a Class and Fee Item, then click &ldquo;Load Students&rdquo;
          </div>
          <div style={{ fontSize: '13px', color: '#94a3b8', textAlign: 'center', maxWidth: '340px' }}>
            All students in the selected class will appear for bulk opening-balance entry.
          </div>
        </div>
      )}
    </>
  );
};

export default FeeItemWiseTab;

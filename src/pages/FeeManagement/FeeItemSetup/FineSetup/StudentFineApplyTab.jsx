import React, { useState, useEffect } from 'react';
import { Trash2 } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import AlertModal from '@/components/AlertModal';
import ConfirmModal from '@/components/ConfirmModal';
import NepaliDate from 'nepali-date-converter';
import NepaliDatePicker from '@/components/NepaliDatePicker';
import { useSchedule } from '@/context/ScheduleContext';
import Button, { TableDeleteButton } from '@/components/ui/Button';
import { TableSpinner } from '@/components/ui/Spinner';
import { apiClient } from '@/utils/apiClient';

const getTodayBs = () => {
  const t = new NepaliDate();
  return `${t.getYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

const initialForm = {
  student_id: '',
  fine_id: '',
  amount: '',
  days_count: '',
  base_amount: '',
  academic_year: '',
  applied_date: getTodayBs(),
  remarks: ''
};

const StudentFineApplyTab = () => {
  const { selectedYearObj } = useSchedule();
  const [classSections, setClassSections] = useState([]);
  const [students, setStudents] = useState([]);
  const [finesMaster, setFinesMaster] = useState([]);
  const [studentFines, setStudentFines] = useState([]);

  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');

  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadingFines, setLoadingFines] = useState(false);

  const [alertModal, setAlertModal] = useState({ show: false, type: 'success', title: '', message: '' });
  const showAlert = (type, title, message) => setAlertModal({ show: true, type, title, message });
  const closeAlert = () => setAlertModal((prev) => ({ ...prev, show: false }));
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, row: null });

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    setForm(previous => ({ ...previous, academic_year: selectedYearObj?.year_name || '' }));
  }, [selectedYearObj]);

  const fetchInitialData = async () => {
    try {
      const [classesArr, sectionsArr, finesData] = await Promise.all([
        apiClient.get('/api/classes').catch(() => []),
        apiClient.get('/api/sections').catch(() => []),
        apiClient.get('/api/fee-fines/master').catch(() => [])
      ]);

      const combined = [];
      const sortedClasses = (Array.isArray(classesArr) ? classesArr : []).sort((a, b) => (
        (Number(a.order_no) || Number.MAX_SAFE_INTEGER) - (Number(b.order_no) || Number.MAX_SAFE_INTEGER)
        || String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true })
      ));
      const sectionAssigns = Array.isArray(sectionsArr) ? sectionsArr : [];

      sortedClasses.forEach(c => {
        const sectionsForClass = sectionAssigns.filter(sa => sa.class_id === c.id);
        if (sectionsForClass.length > 0) {
          sectionsForClass.forEach(sa => {
            combined.push({ value: `${c.id}_${sa.section_id}`, label: `${c.name}-${sa.section_name}` });
          });
        } else {
          combined.push({ value: `${c.id}_`, label: `${c.name}` });
        }
      });
      setClassSections(combined);

      setFinesMaster(Array.isArray(finesData) ? finesData.filter(f => f.is_active) : []);
    } catch (err) {
      console.error('Error fetching initial data:', err);
    }
  };

  useEffect(() => {
    if (selectedClassId) {
      const [cId, sId] = selectedClassId.split('_');
      fetchStudents(cId, sId);
    } else {
      setStudents([]);
      setSelectedStudentId('');
    }
  }, [selectedClassId]);

  useEffect(() => {
    if (selectedStudentId) {
      fetchStudentFines(selectedStudentId);
      setForm(prev => ({ ...prev, student_id: selectedStudentId }));
    } else {
      setStudentFines([]);
      setForm(prev => ({ ...prev, student_id: '' }));
    }
  }, [selectedStudentId]);

  const fetchStudents = async (classId, sectionId) => {
    setLoadingStudents(true);
    try {
      const params = { class_id: classId };
      if (sectionId && sectionId !== 'null' && sectionId !== 'undefined') {
        params.section_id = sectionId;
      }
      const data = await apiClient.get('/api/students', { params });
      const stdList = Array.isArray(data) ? data : (data?.students || []);
      setStudents(stdList.map(s => ({
        value: String(s.id),
        label: `${s.first_name || ''} ${s.last_name || ''} (${s.registration_no})`
      })));
    } catch (err) {
      console.error(err);
      setStudents([]);
    } finally {
      setLoadingStudents(false);
    }
  };

  const fetchStudentFines = async (studentId) => {
    setLoadingFines(true);
    try {
      const params = {
        student_id: studentId,
        ...(selectedYearObj?.year_name ? { academic_year: selectedYearObj.year_name } : {})
      };
      const data = await apiClient.get('/api/fee-fines/student-fines', { params });
      setStudentFines(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setStudentFines([]);
    } finally {
      setLoadingFines(false);
    }
  };

  const handleFineChange = (fineId) => {
    const selectedFine = finesMaster.find(f => String(f.id) === String(fineId));
    setForm(prev => ({
      ...prev,
      fine_id: fineId,
      amount: selectedFine?.fine_type === 'Flat' ? String(selectedFine.amount) : '',
      days_count: '',
      base_amount: ''
    }));
  };

  const handleReset = () => {
    setForm({
      ...initialForm,
      student_id: selectedStudentId
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const selectedFine = finesMaster.find(f => String(f.id) === String(form.fine_id));
    const calculatedAmount = selectedFine?.fine_type === 'PerDay'
      ? Number(selectedFine.amount || 0) * Number(form.days_count || 0)
      : selectedFine?.fine_type === 'Percentage'
        ? Number(selectedFine.amount || 0) * Number(form.base_amount || 0) / 100
        : Number(form.amount);
    if (!form.student_id || !form.fine_id || !Number.isFinite(calculatedAmount) || calculatedAmount <= 0 || !form.applied_date) {
      showAlert('danger', 'Validation Error', 'Please fill all required fields.');
      return;
    }

    setSaving(true);
    try {
      await apiClient.post('/api/fee-fines/student-fines', form);
      showAlert('success', 'Fine Applied', 'Fine applied to student successfully.');
      handleReset();
      fetchStudentFines(selectedStudentId);
    } catch (err) {
      showAlert('danger', 'Error', err.message || 'Failed to apply fine.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    const id = confirmModal.row?.id;
    setConfirmModal({ isOpen: false, row: null });
    if (!id) return;

    try {
      await apiClient.delete(`/api/fee-fines/student-fines/${id}`);
      showAlert('success', 'Deleted', 'Fine record removed successfully.');
      fetchStudentFines(selectedStudentId);
    } catch (err) {
      showAlert('danger', 'Error', err.message);
    }
  };

  const fineOptions = finesMaster.map(f => ({ value: String(f.id), label: `${f.name} (${f.fine_type})` }));

  return (
    <>
      <AlertModal show={alertModal.show} type={alertModal.type} title={alertModal.title} message={alertModal.message} onClose={closeAlert} />
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title="Remove Student Fine"
        message="Are you sure you want to delete this fine record? It will be permanently removed from this student's ledger."
        type="danger"
        confirmLabel="Yes, Delete"
        cancelLabel="Cancel"
        onConfirm={confirmDelete}
        onClose={() => setConfirmModal({ isOpen: false, row: null })}
      />

      <div className="form-section">
        <form onSubmit={handleSave}>
          <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr 1fr', marginBottom: '20px', alignItems: 'end' }}>
            <div className="form-group">
              <label>Class - Section <span style={{ color: 'red' }}>*</span></label>
              <SearchableSelect 
                options={classSections}
                value={selectedClassId}
                onChange={setSelectedClassId}
                placeholder="Select Class"
              />
            </div>
            
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label>Student <span style={{ color: 'red' }}>*</span> {loadingStudents && <span style={{ color: 'var(--primary)', fontSize: '12px' }}>(Loading...)</span>}</label>
              <SearchableSelect 
                options={students}
                value={selectedStudentId}
                onChange={setSelectedStudentId}
                placeholder="Select Student"
                disabled={!selectedClassId || loadingStudents}
              />
            </div>

            <div className="form-group">
              <label>Date <span style={{ color: 'red' }}>*</span></label>
              <NepaliDatePicker
                value={form.applied_date}
                onChange={(v) => setForm(prev => ({ ...prev, applied_date: v }))}
              />
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label>Fine Type <span style={{ color: 'red' }}>*</span></label>
              <SearchableSelect 
                options={fineOptions}
                value={form.fine_id}
                onChange={handleFineChange}
                placeholder="Select Fine"
                disabled={!selectedStudentId}
              />
            </div>

            {finesMaster.find(f => String(f.id) === String(form.fine_id))?.fine_type === 'PerDay' && (
              <div className="form-group">
                <label>Days Count <span style={{ color: 'red' }}>*</span></label>
                <input type="number" min="1" step="1" value={form.days_count} onChange={(e) => setForm(prev => ({ ...prev, days_count: e.target.value }))} placeholder="e.g. 5" required />
              </div>
            )}

            {finesMaster.find(f => String(f.id) === String(form.fine_id))?.fine_type === 'Percentage' && (
              <div className="form-group">
                <label>Base Amount <span style={{ color: 'red' }}>*</span></label>
                <input type="number" min="0.01" step="0.01" value={form.base_amount} onChange={(e) => setForm(prev => ({ ...prev, base_amount: e.target.value }))} placeholder="e.g. 10000" required />
              </div>
            )}

            <div className="form-group">
              <label>Amount <span style={{ color: 'red' }}>*</span></label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={form.amount || (() => { const fine = finesMaster.find(f => String(f.id) === String(form.fine_id)); if (fine?.fine_type === 'PerDay') return Number(fine.amount || 0) * Number(form.days_count || 0); if (fine?.fine_type === 'Percentage') return Number(fine.amount || 0) * Number(form.base_amount || 0) / 100; return ''; })()}
                onChange={(e) => setForm(prev => ({ ...prev, amount: e.target.value }))}
                placeholder="0.00"
                required
                disabled={!form.fine_id || ['PerDay', 'Percentage'].includes(finesMaster.find(f => String(f.id) === String(form.fine_id))?.fine_type)}
              />
            </div>

            <div className="form-group" style={{ gridColumn: 'span 3' }}>
              <label>Remarks</label>
              <input
                type="text"
                value={form.remarks}
                onChange={(e) => setForm(prev => ({ ...prev, remarks: e.target.value }))}
                placeholder="e.g. Broken library book shelf, late payment, etc."
                disabled={!selectedStudentId}
              />
            </div>
          </div>

          <div className="form-btn-row text-right" style={{ marginTop: '20px' }}>
            <Button type="button" variant="outline" onClick={handleReset} disabled={!selectedStudentId}>Reset</Button>
            <Button type="submit" variant="primary" disabled={saving || !selectedStudentId || !form.fine_id}>
              {saving ? 'Applying...' : 'Apply Fine'}
            </Button>
          </div>
        </form>

        {selectedStudentId && (
          <div style={{ marginTop: '30px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#334155', marginBottom: '12px' }}>Levied Fines for Student</h3>
            <div className="data-table-wrap" style={{ marginTop: 0 }}>
              <div className="data-table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '60px', textAlign: 'center' }}>S.No.</th>
                      <th>Fine Name</th>
                      <th>Fine Type</th>
                      <th>Amount</th>
                      <th>Applied Date</th>
                      <th>Remarks</th>
                      <th style={{ width: '120px', textAlign: 'center' }}>Status</th>
                      <th style={{ width: '80px', textAlign: 'center' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingFines ? (
                      <TableSpinner colSpan={8} text="Loading student fine records..." />
                    ) : studentFines.length === 0 ? (
                      <tr><td colSpan={8} style={{ textAlign: 'center', padding: '20px', color: '#64748b' }}>No fines levied on this student.</td></tr>
                    ) : (
                      studentFines.map((sf, index) => (
                        <tr key={sf.id} style={{ background: index % 2 === 0 ? 'var(--white)' : '#f8fafc' }}>
                          <td style={{ textAlign: 'center' }}>{index + 1}</td>
                          <td style={{ fontWeight: 500 }}>{sf.fine_name}</td>
                          <td>{sf.fine_type}</td>
                          <td style={{ fontWeight: 600 }}>
                            {sf.fine_type === 'Percentage' ? `${sf.amount}%` : `Rs. ${sf.amount}`}
                          </td>
                          <td>{sf.applied_date ? sf.applied_date.split('T')[0] : '—'}</td>
                          <td style={{ color: '#64748b', fontSize: '12px' }}>{sf.remarks || '—'}</td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{
                              display: 'inline-block', padding: '4px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase',
                              background: sf.status === 'paid' ? '#dcfce7' : sf.status === 'waived' ? '#f1f5f9' : '#fee2e2',
                              color: sf.status === 'paid' ? '#16a34a' : sf.status === 'waived' ? '#475569' : '#dc2626'
                            }}>
                              {sf.status}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {sf.status === 'unpaid' ? (
                              <TableDeleteButton
                                icon={Trash2}
                                title="Delete fine"
                                onClick={() => setConfirmModal({ isOpen: true, row: sf })}
                              />
                            ) : (
                              <span style={{ fontSize: '11px', color: '#94a3b8' }}>LOCKED</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default StudentFineApplyTab;

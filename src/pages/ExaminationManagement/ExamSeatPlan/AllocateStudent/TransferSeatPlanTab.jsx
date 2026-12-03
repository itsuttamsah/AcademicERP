import React, { useState, useEffect } from 'react';
import {
  ArrowRight, RefreshCcw, CheckCircle2, AlertTriangle,
  Building2, Users, Armchair, ArrowLeftRight, ShieldCheck
} from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import ConfirmModal from '@/components/ConfirmModal';
import AlertModal from '@/components/AlertModal';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import Button from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';

// ── Small info card ───────────────────────────────────────────────────────────
const SideCard = ({ label, examOptions, shiftOptions, examId, shiftId, onExamChange, onShiftChange, rooms, loading }) => (
  <div style={{ flex: 1, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
    <div style={{ padding: '12px 16px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', fontWeight: 600, fontSize: '13px', color: '#475569', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
      {label}
    </div>
    <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="form-group" style={{ marginBottom: 0 }}>
        <label style={lbl}>Select Exam</label>
        <SearchableSelect options={examOptions} value={examId} onChange={onExamChange} placeholder="-- Select Exam --" menuPortalTarget={document.body} />
      </div>
      <div className="form-group" style={{ marginBottom: 0 }}>
        <label style={lbl}>Select Shift</label>
        <SearchableSelect options={shiftOptions} value={shiftId} onChange={onShiftChange} placeholder="-- Select Shift --" menuPortalTarget={document.body} />
      </div>

      {/* Room Summary */}
      {examId && shiftId && (
        <div style={{ marginTop: '4px' }}>
          {loading ? (
            <Spinner container text="Loading rooms…" />
          ) : rooms.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '20px', color: '#f59e0b', fontSize: '13px', background: '#fffbeb', borderRadius: '6px', border: '1px solid #fde68a' }}>
              ⚠ No rooms found for this exam/shift
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {rooms.map(r => (
                <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '13px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#334155', fontWeight: 500 }}>
                    <Armchair size={14} color="#64748b" />
                    {r.room_no}
                  </div>
                  <div style={{ display: 'flex', gap: '10px', fontSize: '12px', color: '#64748b' }}>
                    <span style={{ background: '#dbeafe', color: '#1d4ed8', padding: '2px 8px', borderRadius: '10px', fontWeight: 500 }}>
                      {r.capacity} seats
                    </span>
                    {r.allocation_count > 0 && (
                      <span style={{ background: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: '10px', fontWeight: 500 }}>
                        {r.allocation_count} assigned
                      </span>
                    )}
                  </div>
                </div>
              ))}
              <div style={{ marginTop: '4px', fontSize: '12px', color: '#64748b', textAlign: 'right' }}>
                {rooms.length} room(s) · {rooms.reduce((a, r) => a + (r.allocation_count || 0), 0)} students assigned
              </div>
            </div>
          )}
        </div>
      )}

      {(!examId || !shiftId) && (
        <div style={{ textAlign: 'center', padding: '24px', color: '#cbd5e1' }}>
          <Building2 size={32} color="#e2e8f0" />
          <p style={{ margin: '10px 0 0', fontSize: '13px' }}>Select exam & shift to preview rooms</p>
        </div>
      )}
    </div>
  </div>
);

const lbl = { fontSize: '12px', fontWeight: 600, color: '#64748b', marginBottom: '4px', display: 'block' };

// ── Main Component ────────────────────────────────────────────────────────────
const TransferSeatPlanTab = () => {
  const { activeYear } = useSchedule();

  const [examOptions, setExamOptions] = useState([]);
  const [allShiftOptions, setAllShiftOptions] = useState([]);

  // Source
  const [fromExam, setFromExam] = useState('');
  const [fromShift, setFromShift] = useState('');
  const [fromShiftOptions, setFromShiftOptions] = useState([]);
  const [fromRooms, setFromRooms] = useState([]);
  const [fromLoading, setFromLoading] = useState(false);

  // Target
  const [toExam, setToExam] = useState('');
  const [toShift, setToShift] = useState('');
  const [toShiftOptions, setToShiftOptions] = useState([]);
  const [toRooms, setToRooms] = useState([]);
  const [toLoading, setToLoading] = useState(false);

  const [transferring, setTransferring] = useState(false);
  const [result, setResult] = useState(null); // last transfer result
  const [modal, setModal] = useState({ show: false });
  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'success' });

  // Load exams + shifts
  useEffect(() => {
    (async () => {
      try {
        const [eRes, sRes] = await Promise.all([
          apiClient.get(`/api/exam-types?academic_year=${activeYear || ''}`),
          apiClient.get('/api/exam-shifts')
        ]);
        setExamOptions(eRes.map(e => ({ value: e.id.toString(), label: e.display_name || e.name })));
        setAllShiftOptions(sRes.map(s => ({ value: s.id.toString(), label: s.name })));
      } catch (_) {}
    })();
  }, [activeYear]);

  // Load planned shifts for a given exam
  const loadPlannedShifts = async (examId, setOptions, resetShift) => {
    resetShift('');
    if (!examId || allShiftOptions.length === 0) { setOptions([]); return; }
    try {
      const plans = await apiClient.get(`/api/exam-seat-plan/shift-plans?exam_id=${examId}`);
      const ids = new Set(plans.map(p => String(p.shift_id)));
      setOptions(allShiftOptions.filter(o => ids.has(String(o.value))));
    } catch (_) { setOptions([]); }
  };

  useEffect(() => { loadPlannedShifts(fromExam, setFromShiftOptions, setFromShift); }, [fromExam, allShiftOptions]);
  useEffect(() => { loadPlannedShifts(toExam, setToShiftOptions, setToShift); }, [toExam, allShiftOptions]);

  // Load rooms for a side
  const loadRooms = async (examId, shiftId, setRooms, setLoading) => {
    if (!examId || !shiftId) { setRooms([]); return; }
    setLoading(true);
    try {
      const data = await apiClient.get(`/api/exam-seat-plan/exam-rooms-full?exam_id=${examId}&shift_id=${shiftId}`);
      setRooms(data);
    } catch (_) { setRooms([]); }
    setLoading(false);
  };

  useEffect(() => { loadRooms(fromExam, fromShift, setFromRooms, setFromLoading); }, [fromExam, fromShift]);
  useEffect(() => { loadRooms(toExam, toShift, setToRooms, setToLoading); }, [toExam, toShift]);

  const canTransfer = fromExam && fromShift && toExam && toShift
    && !(fromExam === toExam && fromShift === toShift)
    && fromRooms.length > 0 && toRooms.length > 0;

  const handleTransfer = () => {
    setModal({
      show: true,
      title: 'Confirm Transfer Seat Plan',
      message: `This will copy all student seat allocations from the source exam/shift into the target exam/shift (matched by room number). Existing target allocations will be overwritten. Continue?`
    });
  };

  const doTransfer = async () => {
    setModal({ show: false });
    setTransferring(true);
    setResult(null);
    try {
      const data = await apiClient.post('/api/exam-seat-plan/transfer-seat-plan', {
        from_exam_id: fromExam,
        from_shift_id: fromShift,
        to_exam_id: toExam,
        to_shift_id: toShift
      });
      setResult(data);
      setAlert({ show: true, title: 'Transfer Complete', message: data.message, type: 'success' });
      // Refresh target rooms
      loadRooms(toExam, toShift, setToRooms, setToLoading);
    } catch (err) {
      setAlert({ show: true, title: 'Error', message: err.message, type: 'danger' });
    }
    setTransferring(false);
  };

  const sameSelection = fromExam && fromShift && fromExam === toExam && fromShift === toShift;

  return (
    <div className="animate-fadeIn" style={{ padding: 'var(--page-padding)' }}>
      <AlertModal show={alert.show} title={alert.title} message={alert.message} type={alert.type} onClose={() => setAlert(a => ({ ...a, show: false }))} />
      <ConfirmModal isOpen={modal.show} title={modal.title} message={modal.message} type="warning"
        onClose={() => setModal({ show: false })} onConfirm={doTransfer} />

      {/* Header */}
      <div style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
          <ArrowLeftRight size={20} color="#0ea5e9" />
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: 'var(--text-mid)' }}>Transfer Seat Plan</h3>
        </div>
        <p style={{ margin: 0, color: '#64748b', fontSize: '13px' }}>
          Copy student seat allocations from one exam shift to another. Rooms are matched by their room number.
        </p>
      </div>

      {/* Warning if same selection */}
      {sameSelection && (
        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '6px', padding: '10px 14px', fontSize: '13px', color: '#92400e', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertTriangle size={16} /> Source and target cannot be the same exam + shift.
        </div>
      )}

      {/* Two-panel layout */}
      <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start', marginBottom: '20px' }}>
        <SideCard
          label="📤 Source (From)"
          examOptions={examOptions}
          shiftOptions={fromShiftOptions}
          examId={fromExam} shiftId={fromShift}
          onExamChange={setFromExam} onShiftChange={setFromShift}
          rooms={fromRooms} loading={fromLoading}
        />

        {/* Arrow divider */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 8px 0', gap: '6px', minWidth: '48px' }}>
          <div style={{ width: '40px', height: '40px', background: 'linear-gradient(135deg, #0ea5e9, #06b6d4)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(14,165,233,0.3)' }}>
            <ArrowRight size={20} color="#fff" />
          </div>
          <span style={{ fontSize: '10px', color: '#94a3b8', textAlign: 'center', lineHeight: 1.3 }}>COPY<br/>TO</span>
        </div>

        <SideCard
          label="📥 Target (To)"
          examOptions={examOptions}
          shiftOptions={toShiftOptions}
          examId={toExam} shiftId={toShift}
          onExamChange={setToExam} onShiftChange={setToShift}
          rooms={toRooms} loading={toLoading}
        />
      </div>

      {/* Transfer Summary */}
      {canTransfer && !sameSelection && (
        <div style={{ background: 'linear-gradient(135deg, #f0fdfa, #ecfeff)', border: '1px solid #a5f3fc', borderRadius: '10px', padding: '16px 20px', marginBottom: '20px' }}>
          <div style={{ fontSize: '13px', fontWeight: 600, color: '#0e7490', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ShieldCheck size={15} /> Transfer Summary
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', textAlign: 'center' }}>
            <div>
              <div style={{ fontSize: '22px', fontWeight: 700, color: '#0891b2' }}>{fromRooms.length}</div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>Source Rooms</div>
            </div>
            <div>
              <div style={{ fontSize: '22px', fontWeight: 700, color: '#0891b2' }}>
                {fromRooms.reduce((a, r) => a + (r.allocation_count || 0), 0)}
              </div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>Students to Transfer</div>
            </div>
            <div>
              <div style={{ fontSize: '22px', fontWeight: 700, color: '#0891b2' }}>{toRooms.length}</div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>Target Rooms</div>
            </div>
          </div>

          {/* Room name matching preview */}
          <div style={{ marginTop: '14px', borderTop: '1px solid #a5f3fc', paddingTop: '12px', fontSize: '12px', color: '#0e7490' }}>
            <strong>Room Matching:</strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
              {fromRooms.map(fr => {
                const matched = toRooms.some(tr => tr.room_no.toLowerCase().trim() === fr.room_no.toLowerCase().trim());
                return (
                  <span key={fr.id} style={{ padding: '3px 10px', borderRadius: '10px', fontSize: '11px', fontWeight: 500, background: matched ? '#dcfce7' : '#fee2e2', color: matched ? '#15803d' : '#dc2626', border: `1px solid ${matched ? '#86efac' : '#fca5a5'}` }}>
                    {fr.room_no} {matched ? '✓' : '✗'}
                  </span>
                );
              })}
            </div>
            {fromRooms.some(fr => !toRooms.some(tr => tr.room_no.toLowerCase().trim() === fr.room_no.toLowerCase().trim())) && (
              <p style={{ margin: '8px 0 0', color: '#b45309', fontSize: '11px' }}>
                ⚠ Rooms marked ✗ don't have a matching room in the target shift and will be skipped.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Last result */}
      {result && (
        <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: '8px', padding: '14px 18px', marginBottom: '20px', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
          <CheckCircle2 size={20} color="#16a34a" style={{ flexShrink: 0, marginTop: '1px' }} />
          <div>
            <div style={{ fontWeight: 600, color: '#15803d', fontSize: '14px', marginBottom: '4px' }}>Transfer Successful</div>
            <div style={{ fontSize: '13px', color: '#166534' }}>{result.message}</div>
            {result.skipped_rooms?.length > 0 && (
              <div style={{ marginTop: '6px', fontSize: '12px', color: '#b45309' }}>
                Skipped (no matching target room): {result.skipped_rooms.join(', ')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Action Button */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant="primary"
          onClick={handleTransfer}
          disabled={!canTransfer || sameSelection || transferring}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '200px', justifyContent: 'center', height: '40px' }}
        >
          {transferring ? (
            <>
              <span style={{ display: 'inline-block', width: '15px', height: '15px', border: '2px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
              Transferring…
            </>
          ) : (
            <>
              <ArrowRight size={16} />
              Transfer Seat Plan
            </>
          )}
        </Button>
      </div>
    </div>
  );
};

export default TransferSeatPlanTab;

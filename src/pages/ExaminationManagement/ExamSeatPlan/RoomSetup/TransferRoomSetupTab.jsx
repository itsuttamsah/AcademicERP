import React, { useState, useEffect } from 'react';
import { 
  Building2, CheckCircle2, AlertTriangle, RefreshCcw, ArrowRight,
  ShieldCheck, Copy, ClipboardPaste, Users, Monitor
} from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import ConfirmModal from '@/components/ConfirmModal';
import AlertModal from '@/components/AlertModal';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import { Spinner } from '@/components/ui/Spinner';

const TransferRoomSetupTab = () => {
  const { activeYear } = useSchedule();
  const [loading, setLoading] = useState(false);
  const [examOptions, setExamOptions] = useState([]);
  const [shiftOptions, setShiftOptions] = useState([]);
  const [sourceShiftOptions, setSourceShiftOptions] = useState([]);
  const [targetShiftOptions, setTargetShiftOptions] = useState([]);
  
  // Source State
  const [fromExam, setFromExam] = useState('');
  const [fromShift, setFromShift] = useState('');
  const [sourceRooms, setSourceRooms] = useState([]);
  const [sourceLoading, setSourceLoading] = useState(false);

  // Target State
  const [toExam, setToExam] = useState('');
  const [toShift, setToShift] = useState('');
  const [targetRooms, setTargetRooms] = useState([]);
  const [targetLoading, setTargetLoading] = useState(false);

  const [modal, setModal] = useState({ show: false, title: '', message: '', action: null });
  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'success' });

  // Load Initial Lookups
  useEffect(() => {
    (async () => {
      try {
        const [eRes, sRes] = await Promise.all([
          apiClient.get(`/api/exam-types?academic_year=${activeYear || ''}`),
          apiClient.get('/api/exam-shifts')
        ]);
        setExamOptions(eRes.map(e => ({ value: e.id.toString(), label: e.display_name || e.name })));
        setShiftOptions(sRes.map(s => ({ value: s.id.toString(), label: s.name })));
      } catch (err) { console.error('Failed to load filters'); }
    })();
  }, [activeYear]);

  const loadPlannedShifts = async (examId, setOptions, setSelectedShift) => {
    setSelectedShift('');
    if (!examId) {
      setOptions([]);
      return;
    }

    try {
      const plans = await apiClient.get(`/api/exam-seat-plan/shift-plans?exam_id=${examId}`);
      const plannedShiftIds = new Set(plans.map(plan => String(plan.shift_id)));
      setOptions(shiftOptions.filter(option => plannedShiftIds.has(String(option.value))));
    } catch (err) {
      console.error('Failed to load planned shifts');
      setOptions([]);
    }
  };

  useEffect(() => {
    loadPlannedShifts(fromExam, setSourceShiftOptions, setFromShift);
  }, [fromExam, shiftOptions]);

  useEffect(() => {
    loadPlannedShifts(toExam, setTargetShiftOptions, setToShift);
  }, [toExam, shiftOptions]);

  // Fetch Source Rooms Preview
  useEffect(() => {
    if (!fromExam || !fromShift) { setSourceRooms([]); return; }
    (async () => {
      setSourceLoading(true);
      try {
        const data = await apiClient.get(`/api/exam-seat-plan/rooms?exam_id=${fromExam}&shift_id=${fromShift}`);
        setSourceRooms(data);
      } finally { setSourceLoading(false); }
    })();
  }, [fromExam, fromShift]);

  // Fetch Target Rooms
  useEffect(() => {
    if (!toExam || !toShift) { setTargetRooms([]); return; }
    (async () => {
      setTargetLoading(true);
      try {
        const data = await apiClient.get(`/api/exam-seat-plan/rooms?exam_id=${toExam}&shift_id=${toShift}`);
        setTargetRooms(data);
      } finally { setTargetLoading(false); }
    })();
  }, [toExam, toShift]);

  const handleTransfer = () => {
    if (!fromExam || !fromShift || !toExam || !toShift) {
      setAlert({ show: true, title: 'Attention', message: 'Please select both source and target configurations.', type: 'warning' });
      return;
    }
    if (fromExam === toExam && fromShift === toShift) {
      setAlert({ show: true, title: 'Invalid Selection', message: 'Source and Target cannot be identical.', type: 'danger' });
      return;
    }
    if (sourceRooms.length === 0) {
      setAlert({ show: true, title: 'No Data', message: 'The source shift has no room setup to transfer.', type: 'danger' });
      return;
    }

    setModal({
      show: true,
      title: 'Authorize Data Transfer',
      message: `You are about to duplicate ${sourceRooms.length} rooms. Existing rooms in the target shift will be replaced.`,
      action: async () => {
        setLoading(true);
        try {
          await apiClient.post('/api/exam-seat-plan/rooms/transfer', { fromExam, fromShift, toExam, toShift });
          window.dispatchEvent(new Event('erp_data_changed'));
          setAlert({ show: true, title: 'Transfer Complete', message: 'Configuration synchronized successfully!', type: 'success' });
          const targetData = await apiClient.get(`/api/exam-seat-plan/rooms?exam_id=${toExam}&shift_id=${toShift}`);
          setTargetRooms(targetData);
        } catch (err) { setAlert({ show: true, title: 'Error', message: 'A server error occurred.', type: 'danger' }); }
        finally { setLoading(false); setModal(p => ({ ...p, show: false })); }
      }
    });
  };

  return (
    <div className="module-container animate-fadeIn transfer-room-setup" style={styles.container}>
      <AlertModal show={alert.show} title={alert.title} message={alert.message} type={alert.type} onClose={() => setAlert({ ...alert, show: false })} />
      <ConfirmModal isOpen={modal.show} onClose={() => setModal(p => ({ ...p, show: false }))} onConfirm={modal.action} title={modal.title} message={modal.message} type="warning" />

      <div style={styles.content}>
        <div style={styles.header}>
          <h2 style={styles.mainTitle}>Transfer room configuration</h2>
          <p style={styles.subtitle}>Reuse a proven room layout for another exam shift in a few steps.</p>
          <div style={styles.visualFlow} aria-hidden="true">
            <div style={{ ...styles.visualNode, ...styles.sourceNode }}><Monitor size={25} /><Users size={13} /></div>
            <div style={styles.flowLine}><ArrowRight size={20} /><span>SYNC</span></div>
            <div style={{ ...styles.visualNode, ...styles.targetNode }}><Monitor size={25} /><Users size={13} /></div>
          </div>
        </div>

        <div className="board" style={styles.board}>
          
          {/* SOURCE CARD */}
          <div style={{ ...styles.card, ...styles.sourceCard }}>
            <div style={styles.cardHeader}>
              <div style={styles.stepBadge}>01</div>
              <div><span style={styles.cardKicker}>COPY FROM</span><h3 style={styles.cardTitle}>Source configuration</h3></div>
            </div>
            
            <div className="cardBody" style={styles.cardBody}>
              <div className="form-group" style={styles.fg}>
                <label style={styles.label}>Exam type</label>
                <SearchableSelect options={examOptions} value={fromExam} onChange={setFromExam} placeholder="Choose exam type" menuPortalTarget={document.body} />
              </div>
              <div className="form-group" style={styles.fg}>
                <label style={styles.label}>Shift</label>
                <SearchableSelect options={sourceShiftOptions} value={fromShift} onChange={setFromShift} placeholder={fromExam ? 'Choose planned shift' : 'Select exam first'} menuPortalTarget={document.body} disabled={!fromExam} />
              </div>

              <div style={styles.selectionBox}>
                {sourceLoading ? (
                  <div style={styles.loadingText}>Fetching Data...</div>
                ) : !fromExam || !fromShift ? (
                  <span style={styles.placeholderText}>Source Selection</span>
                ) : sourceRooms.length === 0 ? (
                  <div style={styles.emptyText}>No Configuration Found</div>
                ) : (
                  <div className="summaryInfo" style={styles.summaryInfo}>
                    <div style={{ ...styles.summaryItem, ...styles.sourceSummary }}>
                      <Building2 size={16} />
                      <span>{sourceRooms.length} Rooms</span>
                    </div>
                    <div style={styles.summaryItem}>
                      <ShieldCheck size={16} />
                      <span>{sourceRooms.reduce((acc, r) => acc + (r.capacity || 0), 0)} Capacity</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* TARGET CARD */}
          <div style={{ ...styles.card, ...styles.targetCard }}>
            <div style={styles.cardHeader}>
              <div style={styles.stepBadge}>02</div>
              <div><span style={styles.cardKicker}>COPY TO</span><h3 style={styles.cardTitle}>Target destination</h3></div>
            </div>
            
            <div className="cardBody" style={styles.cardBody}>
              <div className="form-group" style={styles.fg}>
                <label style={styles.label}>Exam type</label>
                <SearchableSelect options={examOptions} value={toExam} onChange={setToExam} placeholder="Choose target exam" menuPortalTarget={document.body} />
              </div>
              <div className="form-group" style={styles.fg}>
                <label style={styles.label}>Shift</label>
                <SearchableSelect options={targetShiftOptions} value={toShift} onChange={setToShift} placeholder={toExam ? 'Choose planned shift' : 'Select exam first'} menuPortalTarget={document.body} disabled={!toExam} />
              </div>

              <div style={styles.selectionBox}>
                {targetLoading ? (
                  <div style={styles.loadingText}>Analyzing...</div>
                ) : !toExam || !toShift ? (
                  <span style={styles.placeholderText}>Target Selection</span>
                ) : targetRooms.length === 0 ? (
                  <div style={styles.readyText}>Target is Empty</div>
                ) : (
                  <div style={styles.warningText}>
                    <AlertTriangle size={16} />
                    <span>Contains {targetRooms.length} Rooms</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div style={styles.actionSection}>
          <div className="actionNote" style={styles.actionNote}>
            <AlertTriangle size={16} /> <span>Existing rooms in the destination will be replaced.</span>
          </div>
          <button 
            className="completeBtn"
            style={{
               ...styles.completeBtn,
               ...(loading || !fromExam || !fromShift || !toExam || !toShift ? styles.btnDisabled : {})
            }}
            onClick={handleTransfer}
            disabled={loading || !fromExam || !fromShift || !toExam || !toShift}
          >
            {loading ? (
              <Spinner size="sm" text="Transferring configuration..." inline color="currentColor" />
            ) : (
              <><Copy size={18} /><span>Transfer room setup</span></>
            )}
          </button>
        </div>

      </div>
    </div>
  );
};

const styles = {
  container: { background: 'linear-gradient(135deg, #f8fbfc 0%, #ffffff 58%, #f0fdfa 100%)', minHeight: '80vh', padding: '30px 24px 48px' },
  content: { maxWidth: '1080px', margin: '0 auto' },
  
  header: { textAlign: 'center', marginBottom: '34px' },
  eyebrow: { display: 'inline-flex', alignItems: 'center', gap: '7px', color: '#0f766e', fontSize: '11px', fontWeight: '800', letterSpacing: '1.4px', marginBottom: '10px' },
  mainTitle: { fontSize: '30px', lineHeight: 1.15, fontWeight: '800', color: '#12343b', margin: '0 0 9px', fontFamily: 'Poppins, sans-serif' },
  subtitle: { color: '#64748b', fontSize: '15px', margin: '0 auto 22px', maxWidth: '520px' },
  visualFlow: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '18px' },
  visualNode: { 
    width: '62px', height: '54px', border: '1px solid #cbd5e1', borderRadius: '12px', background: '#fff',
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px', boxShadow: '0 5px 14px rgba(15, 118, 110, .1)'
  },
  sourceNode: { color: '#0f766e', borderColor: '#99f6e4' },
  targetNode: { color: '#0284c7', borderColor: '#bae6fd' },
  flowLine: { display: 'flex', alignItems: 'center', gap: '5px', color: '#0f766e', fontSize: '10px', fontWeight: '800', letterSpacing: '1px' },

  board: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '22px', marginBottom: '28px', alignItems: 'stretch' },
  card: { background: '#fff', borderRadius: '14px', border: '1px solid #dbe5e8', boxShadow: '0 16px 35px rgba(15, 45, 52, .08)', overflow: 'hidden' },
  sourceCard: { borderTop: '3px solid #0f766e' },
  targetCard: { borderTop: '3px solid #0284c7' },
  cardHeader: { padding: '18px 22px', background: '#f8fbfb', display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid #edf2f3' },
  stepBadge: { width: '30px', height: '30px', display: 'grid', placeItems: 'center', borderRadius: '9px', background: '#dff7f1', color: '#0f766e', fontSize: '12px', fontWeight: '800' },
  cardKicker: { display: 'block', color: '#94a3b8', fontSize: '10px', letterSpacing: '1.2px', fontWeight: '800', marginBottom: '2px' },
  cardTitle: { margin: 0, fontSize: '18px', fontWeight: '700', color: '#16343b', fontFamily: 'Poppins, sans-serif' },
  cardBody: { padding: '24px' },
  fg: { marginBottom: '18px' },
  label: { fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '7px', display: 'block' },

  selectionBox: { 
    minHeight: '104px', background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: '10px',
    display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '15px'
  },
  placeholderText: { color: '#94a3b8', fontSize: '13px' },
  loadingText: { color: '#0583ad', fontWeight: '600', fontSize: '14px' },
  emptyText: { color: '#64748b', fontSize: '14px', fontWeight: '500' },
  readyText: { color: '#10b981', fontSize: '14px', fontWeight: '600' },
  warningText: { display: 'flex', alignItems: 'center', gap: '8px', color: '#f59e0b', fontSize: '14px', fontWeight: '600' },
  
  summaryInfo: { width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' },
  summaryItem: { display: 'flex', alignItems: 'center', gap: '7px', color: '#334155', fontSize: '13px', fontWeight: '600' },
  sourceSummary: { color: '#0f766e' },

  actionSection: { textAlign: 'center' },
  actionNote: { display: 'inline-flex', alignItems: 'center', gap: '7px', color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '999px', padding: '7px 13px', fontSize: '12px', fontWeight: '600', marginBottom: '14px' },
  completeBtn: { 
    height: '48px', 
    padding: '0 28px', 
    background: '#0f766e', 
    color: '#fff', 
    borderRadius: '10px', 
    border: 'none', 
    fontSize: '14px', 
    fontWeight: '700', 
    cursor: 'pointer', 
    display: 'inline-flex', 
    alignItems: 'center', 
    gap: '12px',
    boxShadow: '0 8px 18px rgba(15, 118, 110, .2)',
    transition: 'background 0.2s'
  },
  btnDisabled: { background: '#cbd5e1', cursor: 'not-allowed', boxShadow: 'none' }
};

export default TransferRoomSetupTab;

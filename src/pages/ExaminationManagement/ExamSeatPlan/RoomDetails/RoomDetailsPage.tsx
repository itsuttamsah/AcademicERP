import { useState, useEffect } from 'react';
import { Building2, Printer, AlertCircle, Maximize2, Minimize2 } from 'lucide-react';
import SearchableSelect from "@/components/SearchableSelect";
import AlertModal from "@/components/AlertModal";
import ConfirmModal from "@/components/ConfirmModal";
import ExportMenu from "@/components/ExportMenu";
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import Button from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
type OptionItem = { value: string; label: string };
type RoomItem = { id: number; room_no: string; capacity: number };
type ClassSectionItem = { class_section_id: number; class_name: string; section_name?: string; total_students: number };

type AlertState = { show: boolean; title: string; message: string; type: 'success' | 'danger' | 'warning' };

type AllocationMap = Record<string, number>;

const RoomDetailsPage = () => {
  const { activeYear } = useSchedule();
  const [examId, setExamId] = useState('');
  const [shiftId, setShiftId] = useState('');

  const [examOptions, setExamOptions] = useState<OptionItem[]>([]);
  const [shiftOptions, setShiftOptions] = useState<OptionItem[]>([]);

  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [classSections, setClassSections] = useState<ClassSectionItem[]>([]);
  const [allocation, setAllocation] = useState<AllocationMap>({}); // { "csId_roomId": count }
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [alert, setAlert] = useState<AlertState>({ show: false, title: '', message: '', type: 'success' });
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [isTableExpanded, setIsTableExpanded] = useState(false);

  // Initial Data Load (Exams & Shifts)
  useEffect(() => {
    (async () => {
      try {
        const [eRes, sRes] = await Promise.all([
          apiClient.get(`/api/exam-types?academic_year=${activeYear || ''}`),
          apiClient.get('/api/exam-shifts')
        ]);
        setExamOptions(eRes.map((e: any) => ({ value: e.id.toString(), label: e.name })));
        setShiftOptions(sRes.map((s: any) => ({ value: s.id.toString(), label: s.name })));
      } catch (err) { console.error('Lookup load failed'); }
    })();
  }, []);

  // Load Rooms, ClassSections and Existing Allocations when Exam + Shift selected
  useEffect(() => {
    if (!examId || !shiftId) {
      setRooms([]);
      setClassSections([]);
      setAllocation({});
      return;
    }

    (async () => {
      setLoading(true);
      setLoadError('');
      try {
        const [roomsData, csData, details] = await Promise.all([
          apiClient.get(`/api/exam-seat-plan/rooms?exam_id=${examId}&shift_id=${shiftId}`),
          apiClient.get(`/api/exam-seat-plan/shift-class-sections?exam_id=${examId}&shift_id=${shiftId}`),
          apiClient.get(`/api/exam-seat-plan/room-details?exam_id=${examId}&shift_id=${shiftId}`)
        ]);

        setRooms(Array.isArray(roomsData) ? roomsData : []);
        setClassSections(Array.isArray(csData) ? csData : []);

        const newAlloc = {};
        if (Array.isArray(details)) {
          details.forEach(d => {
            newAlloc[`${d.class_section_id}_${d.room_id}`] = d.student_count;
          });
        }
        setAllocation(newAlloc);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load data';
        setLoadError(message);
      } finally {
        setLoading(false);
      }
    })();
  }, [examId, shiftId]);

  const getCellMaxAllowed = (csId, roomId) => {
    const cs = classSections.find(item => item.class_section_id === csId);
    const room = rooms.find(item => item.id === roomId);
    if (!cs || !room) return null;


    const rowTotalWithoutCurrent = rooms.reduce((sum, r) => {
      const key = `${csId}_${r.id}`;
      return sum + (r.id === roomId ? 0 : (allocation[key] || 0));
    }, 0);

    const roomTotalWithoutCurrent = classSections.reduce((sum, item) => {
      const key = `${item.class_section_id}_${roomId}`;
      return sum + (item.class_section_id === csId ? 0 : (allocation[key] || 0));
    }, 0);

    const remainingByRow = cs.total_students - rowTotalWithoutCurrent;
    const remainingByRoom = room.capacity - roomTotalWithoutCurrent;
    return Math.max(0, Math.min(remainingByRow, remainingByRoom));
  };

  const handleInputChange = (csId, roomId, value) => {
    const num = parseInt(value, 10);
    const val = isNaN(num) ? 0 : num;
    const maxAllowed = getCellMaxAllowed(csId, roomId);
    const cs = classSections.find(item => item.class_section_id === csId);
    const room = rooms.find(item => item.id === roomId);

    if (maxAllowed !== null) {
      if (val < 0) return;
      if (val > maxAllowed) {
        const messageParts: string[] = [];
        if (cs) messageParts.push(`Cannot allocate more than ${cs.total_students} students for ${cs.class_name}${cs.section_name ? `-${cs.section_name}` : ''}.`);
        if (room) messageParts.push(`Room ${room.room_no} capacity is ${room.capacity}.`);
        setAlert({ show: true, title: 'Allocation limit reached', message: messageParts.join(' '), type: 'danger' });
        return;
      }
    }

    setAllocation(prev => ({ ...prev, [`${csId}_${roomId}`]: val }));
  };

  const handleReset = () => {
    setConfirmResetOpen(true);
  };

  const confirmReset = () => {
    setAllocation({});
    setConfirmResetOpen(false);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    if (!rooms.length || !classSections.length) {
      setAlert({ show: true, title: 'No data', message: 'No room details available to export.', type: 'danger' });
      return;
    }

    const headers = ['Class-Sec\\Room No', ...rooms.map((_, index) => `Room No. ${index + 1}`), 'Total'];
    const rows = classSections.map(cs => {
      const rowTotal = rooms.reduce((sum, r) => sum + (allocation[`${cs.class_section_id}_${r.id}`] || 0), 0);
      return [
        `${cs.class_name}${cs.section_name ? `-${cs.section_name}` : ''}`,
        ...rooms.map(r => allocation[`${cs.class_section_id}_${r.id}`] || 0),
        rowTotal
      ];
    });

    const roomTotals = rooms.map(r => classSections.reduce((sum, cs) => sum + (allocation[`${cs.class_section_id}_${r.id}`] || 0), 0));
    const totalAllocated = roomTotals.reduce((sum, value) => sum + value, 0);
    rows.push(['Total Allocated', ...roomTotals, totalAllocated]);

    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `room-details-${examId}-${shiftId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    setAlert({ show: true, title: 'Not available', message: 'Excel export is not supported for Room Details yet.', type: 'warning' });
  };

  const handleExportPDF = () => {
    setAlert({ show: true, title: 'Not available', message: 'PDF export is not supported for Room Details yet.', type: 'warning' });
  };

  const handleSave = async () => {
    if (!examId || !shiftId) return;

    // Validation: Check if row totals exceed available students
    for (const cs of classSections) {
      let rowTotal = 0;
      rooms.forEach(r => {
        rowTotal += allocation[`${cs.class_section_id}_${r.id}`] || 0;
      });
      if (rowTotal > cs.total_students) {
        setAlert({
          show: true,
          title: 'Validation Error',
          message: `Total allocated students (${rowTotal}) for ${cs.class_name}${cs.section_name ? `-${cs.section_name}` : ''} exceeds total available students (${cs.total_students}).`,
          type: 'danger'
        });
        return;
      }
    }
    // Build array to save
    const details: any[] = [];
    classSections.forEach(cs => {
      rooms.forEach(r => {
        const count = allocation[`${cs.class_section_id}_${r.id}`] || 0;
        if (count > 0) {
          details.push({
            class_section_id: cs.class_section_id,
            room_id: r.id,
            student_count: count
          });
        }
      });
    });

    try {
      await apiClient.post('/api/exam-seat-plan/room-details', { exam_id: examId, shift_id: shiftId, details });
      window.dispatchEvent(new Event('erp_data_changed'));
      setAlert({ show: true, title: 'Success', message: 'Room details saved successfully!', type: 'success' });
    } catch (err: any) {
      setAlert({ show: true, title: 'Error', message: err.message, type: 'danger' });
    }
  };

  const handleAutoFill = () => {
    if (!rooms.length || !classSections.length) return;

    // Build a fresh allocation map
    const newAlloc: AllocationMap = {};

    // Track remaining capacity per room
    const roomRemaining: Record<number, number> = {};
    rooms.forEach(r => { roomRemaining[r.id] = r.capacity; });

    // Process each class-section in order
    classSections.forEach(cs => {
      let studentsLeft = cs.total_students;

      // Fill rooms in order until all students placed
      for (let i = 0; i < rooms.length && studentsLeft > 0; i++) {
        const room = rooms[i];
        const available = roomRemaining[room.id];
        if (available <= 0) continue;

        const toPlace = Math.min(studentsLeft, available);
        newAlloc[`${cs.class_section_id}_${room.id}`] = toPlace;
        roomRemaining[room.id] -= toPlace;
        studentsLeft -= toPlace;
      }
    });

    setAllocation(newAlloc);
    setAlert({
      show: true,
      title: 'Auto Fill Complete',
      message: `Students have been automatically distributed across ${rooms.length} rooms. Review and adjust if needed, then click Save.`,
      type: 'success'
    });
  };

  const roomTotals = rooms.map(r => classSections.reduce((sum, cs) => sum + (allocation[`${cs.class_section_id}_${r.id}`] || 0), 0));
  const totalAllocated = roomTotals.reduce((sum, value) => sum + value, 0);
  const selectedExamName = examOptions.find(option => option.value === examId)?.label || 'Not selected';
  const selectedShiftName = shiftOptions.find(option => option.value === shiftId)?.label || 'Not selected';

  return (
    <div className={`module-container animate-fadeIn room-details-page${isTableExpanded ? ' room-details-page-expanded' : ''}`}>
      <AlertModal show={alert.show} title={alert.title} message={alert.message} type={alert.type} onClose={() => setAlert({ ...alert, show: false })} onConfirm={() => { }} />
      <ConfirmModal
        isOpen={confirmResetOpen}
        title="Reset Room Details"
        message="Are you sure you want to reset all room details? This will clear all entered allocations."
        type="warning"
        confirmLabel="Yes, reset"
        cancelLabel="Cancel"
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={confirmReset}
      />

      {/* Header & Controls */}
      <div className="room-details-controls" style={{ width: '100%', boxSizing: 'border-box', marginBottom: '5px' }}>
        <div style={{ display: 'flex', width: '100%', boxSizing: 'border-box', gap: '20px', flexWrap: 'wrap', alignItems: 'flex-end', padding: '0 5px' }}>
          <div style={{ width: '280px', flex: 'none' }}>
            <label style={{ display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '6px', fontWeight: '500' }}>Select Exam</label>
            <SearchableSelect options={examOptions as any} value={examId} onChange={setExamId} placeholder="Choose Examination..." />
          </div>
          <div style={{ width: '280px', flex: 'none' }}>
            <label style={{ display: 'block', fontSize: '13px', color: '#64748b', marginBottom: '6px', fontWeight: '500' }}>Select Shift</label>
            <SearchableSelect options={shiftOptions as any} value={shiftId} onChange={setShiftId} placeholder="Select Shift" />
          </div>
          <div style={{ marginLeft: 'auto', marginRight: '5px', display: 'flex', gap: '10px', alignItems: 'flex-end', flexShrink: 0 }}>
            <ExportMenu
              onCSV={handleExportCSV}
              onExcel={handleExportExcel}
              onPDF={handleExportPDF}
            />
            <button type="button" className="tbl-icon-btn" title="Print" onClick={handlePrint}>
              <Printer size={16} />
            </button>
            <Button type="button" variant="outline" onClick={handleReset}>
              Reset
            </Button>
            <Button
              type="button"
              variant="primary"
              style={{ background: '#0d9488', borderColor: '#0d9488' }}
              onClick={handleAutoFill}
              disabled={!rooms.length || !classSections.length}
              title="Automatically distribute students across rooms based on capacity"
            >
              ⚡ Auto Fill
            </Button>
            <Button type="button" variant="primary" onClick={handleSave}>
              Save
            </Button>
            <button
              type="button"
              className="btn btn-outline room-details-expand-button"
              onClick={() => setIsTableExpanded(true)}
              title="Expand table workspace"
              aria-label="Expand table workspace"
            >
              <Maximize2 size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="room-details-table-workspace" style={{ overflowX: 'auto' }}>
        {isTableExpanded && (
          <button
            type="button"
            className="btn btn-outline room-details-collapse-button"
            onClick={() => setIsTableExpanded(false)}
            title="Exit expanded table workspace"
            aria-label="Exit expanded table workspace"
          >
            <Minimize2 size={16} />
          </button>
        )}
        <div className="room-details-expanded-header">
          <div className="room-details-expanded-context">
            <div>
              <span>EXAM TYPE</span>
              <strong>{selectedExamName}</strong>
            </div>
            <div>
              <span>SHIFT</span>
              <strong>{selectedShiftName}</strong>
            </div>
          </div>
          <div className="room-details-expanded-actions">
            <Button type="button" variant="outline" onClick={handleReset}>Reset</Button>
            <Button type="button" variant="primary" onClick={handleSave}>Save</Button>
          </div>
        </div>
        {loading ? (
          <Spinner container text="Loading data..." />
        ) : (!examId || !shiftId) ? (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: '#94a3b8' }}>
            <Building2 size={48} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
            <p>Please select an Exam and Shift to view room details.</p>
          </div>
        ) : loadError ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#ef4444' }}>
            <strong>Unable to load room details.</strong><br />
            {loadError}
          </div>
        ) : rooms.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
            No Room Setup Found
          </div>
        ) : (
          <>
            <div className="room-details-table-meta" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', gap: '16px', flexWrap: 'wrap' }}>
              <div style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>
                Room Details for selected Exam & Shift
              </div>
              <div style={{ fontSize: '13px', color: '#475569' }}>
                {rooms.length} room{rooms.length === 1 ? '' : 's'} configured
              </div>
            </div>
            <div className="data-table-container room-details-matrix-container">
            <table className="data-table room-details-matrix">
              <thead>
                <tr>
                  <th>
                    Class-Sec\Room No
                  </th>
                  {rooms.map((r, index) => (
                    <th key={r.id} style={{ textAlign: 'center' }}>
                      Room No. {index + 1}
                      <span style={{ display: 'block', fontSize: '11px', color: '#0583ad', fontWeight: 500, marginTop: '2px' }}>
                        ({r.capacity} seats)
                      </span>
                    </th>
                  ))}
                  <th style={{ textAlign: 'center' }}>
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {classSections.length > 0 ? classSections.map(cs => {
                  const rowTotal = rooms.reduce((sum, r) => sum + (allocation[`${cs.class_section_id}_${r.id}`] || 0), 0);
                  const isOverLimit = rowTotal > cs.total_students;

                  return (
                    <tr key={cs.class_section_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ fontWeight: '500', color: '#334155' }}>
                        {cs.class_name}{cs.section_name ? `-${cs.section_name}` : ''}
                        <span style={{ fontWeight: 400, color: '#64748b', marginLeft: '4px' }}>({cs.total_students})</span>
                        {(() => {
                          const unallocated = cs.total_students - rowTotal;
                          if (unallocated === 0) return <span style={{ display: 'block', fontSize: '11px', color: '#16a34a', fontWeight: 500 }}>✓ Fully assigned</span>;
                          if (unallocated > 0) return <span style={{ display: 'block', fontSize: '11px', color: '#f59e0b', fontWeight: 500 }}>{unallocated} left to assign</span>;
                          return null;
                        })()}
                      </td>
                      {rooms.map(r => {
                        const count = allocation[`${cs.class_section_id}_${r.id}`] || '';
                        return (
                          <td key={r.id} style={{ textAlign: 'center' }}>
                            <input
                              type="number"
                              min="0"
                              max={getCellMaxAllowed(cs.class_section_id, r.id) ?? undefined}
                              value={count}
                              onChange={(e) => handleInputChange(cs.class_section_id, r.id, e.target.value)}
                              style={{
                                width: '60px',
                                padding: '6px',
                                textAlign: 'center',
                                border: '1px solid #cbd5e1',
                                borderRadius: '4px',
                                outline: 'none'
                              }}
                            />
                          </td>
                        );
                      })}
                      <td style={{ textAlign: 'center', fontWeight: '600', color: isOverLimit ? '#ef4444' : '#0583ad' }}>
                        {rowTotal}
                        {isOverLimit && <AlertCircle size={14} style={{ display: 'inline', marginLeft: '4px', verticalAlign: 'middle' }} />}
                      </td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan={rooms.length + 2} style={{ padding: '28px 12px', textAlign: 'center', color: '#64748b' }}>
                      No class-section rows available for this shift. Configure exam shift plan classes to view the allocation matrix.
                    </td>
                  </tr>
                )}
                <tr className="room-details-total-row" style={{ background: '#f8fafc', fontWeight: 'bold' }}>
                  <td style={{ color: '#334155' }}>Total Allocated</td>
                  {roomTotals.map((colTotal, index) => {
                    const room = rooms[index];
                    const remaining = room ? room.capacity - colTotal : 0;
                    return (
                      <td key={`room-total-${index}`} style={{ textAlign: 'center', color: '#334155' }}>
                        {colTotal}
                        {room && (
                          <span style={{ display: 'block', fontSize: '11px', color: remaining < 0 ? '#ef4444' : '#64748b', fontWeight: 400 }}>
                            {remaining >= 0 ? `${remaining} left` : `${Math.abs(remaining)} over`}
                          </span>
                        )}
                      </td>
                    );
                  })}
                  <td style={{ textAlign: 'center', color: '#0583ad' }}>
                    {totalAllocated}
                  </td>
                </tr>
              </tbody>
            </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default RoomDetailsPage;
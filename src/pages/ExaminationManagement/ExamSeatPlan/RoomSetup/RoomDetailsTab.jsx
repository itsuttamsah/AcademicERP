import React, { useState, useEffect } from 'react';
import SearchableSelect from '@/components/SearchableSelect';
import { alertDialog } from '@/components/ConfirmDialog';
import { Save } from 'lucide-react';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';
import Button from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
const RoomDetailsTab = () => {
  const { activeYear } = useSchedule();
  // Exam & shift selection state
  const [exams, setExams] = useState([]);
  const [selectedExam, setSelectedExam] = useState('');
  const [shifts, setShifts] = useState([]);
  const [selectedShift, setSelectedShift] = useState('');

  // Data for the matrix
  const [rooms, setRooms] = useState([]); // [{id, room_no, capacity, capacities: {sectionId: number}}]
  const [sections, setSections] = useState([]); // [{id, label}]
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Fetch exams and shifts on mount
  useEffect(() => {
    const fetchDropdowns = async () => {
      try {
        const [eData, sData] = await Promise.all([
          apiClient.get(`/api/exam-types?academic_year=${activeYear || ''}`),
          apiClient.get('/api/exam-shifts')
        ]);
        
        setExams(eData.map(e => ({ value: e.id.toString(), label: e.display_name || e.name })));
        setShifts(sData.map(s => ({ value: s.id.toString(), label: s.name })));
      } catch (e) {
        console.error('Failed to load dropdowns', e);
      }
    };
    fetchDropdowns();
  }, [activeYear]);

  // Fetch rooms, sections, and shift-plans when a shift is chosen
  useEffect(() => {
    if (!selectedExam || !selectedShift) {
      setRooms([]);
      setSections([]);
      return;
    }
    
    const fetchData = async () => {
      setLoading(true);
      try {
        const [roomsData, pairings, shiftPlans] = await Promise.all([
          apiClient.get(`/api/exam-seat-plan/rooms?exam_id=${selectedExam}&shift_id=${selectedShift}`),
          apiClient.get('/api/students/active-pairings'),
          apiClient.get(`/api/exam-seat-plan/shift-plans?exam_id=${selectedExam}`)
        ]);
        
        // Find the active shift plan to get allowed class IDs
        const currentPlan = shiftPlans.find(p => p.shift_id.toString() === selectedShift.toString());
        const validClassIds = currentPlan ? currentPlan.class_ids.map(Number) : [];
        
        // Filter pairings to only include classes assigned to this shift
        const filteredPairings = pairings.filter(p => validClassIds.includes(Number(p.class_id)));
        
        const sectionsData = filteredPairings.map(p => ({
          id: `${p.class_id}_${p.section_id || ''}`,
          name: p.sectionName && p.sectionName !== 'No Section' ? `${p.className} - ${p.sectionName}` : p.className,
        }));
        
        const roomsWithCaps = roomsData.map(r => ({
          ...r,
          capacities: r.capacities || {}
        }));
        
        setSections(sectionsData);
        setRooms(roomsWithCaps);
      } catch (e) {
        console.error('Failed to load rooms/sections', e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [selectedExam, selectedShift]);

  const handleCapacityChange = (roomId, sectionId, value) => {
    setRooms(prev =>
      prev.map(r =>
        r.id === roomId
          ? { ...r, capacities: { ...r.capacities, [sectionId]: Number(value) } }
          : r
      )
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiClient.put('/api/rooms/details', { exam_id: selectedExam, shift_id: selectedShift, rooms });
      await alertDialog('Saved successfully!', { type: 'success' });
    } catch (e) {
      console.error('Save error', e);
      await alertDialog('Error saving data', { type: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  // Helper to compute totals
  const computeSectionTotal = (sectionId) =>
    rooms.reduce((sum, r) => sum + (r.capacities[sectionId] || 0), 0);
  const computeRoomTotal = (room) =>
    sections.reduce((sum, s) => sum + (room.capacities[s.id] || 0), 0);
  const computeGrandTotal = () =>
    rooms.reduce((sum, r) => sum + computeRoomTotal(r), 0);

  return (
    <div className="animate-fadeIn">
      <div style={{ padding: '5px 20px 0 20px', boxSizing: 'border-box', width: '100%' }}>
        <h2 style={{ fontSize: '18px', fontWeight: 'bold', color: 'var(--text-mid)', marginBottom: '20px' }}>
          Room Details-Assign Students
        </h2>

        {/* Exam & Shift selectors row */}
        <div style={{ display: 'flex', width: '100%', boxSizing: 'border-box', gap: '20px', alignItems: 'flex-end', marginBottom: '25px', padding: '0 5px' }}>
          <div className="form-group" style={{ width: '280px', flex: 'none', marginBottom: 0 }}>
            <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', marginBottom: '4px', display: 'block' }}>Select Exam</label>
            <SearchableSelect 
              options={exams} 
              value={selectedExam} 
              onChange={val => { setSelectedExam(val); setSelectedShift(''); }}
              placeholder="-- Select Exam --"
              menuPortalTarget={document.body}
            />
          </div>

          <div className="form-group" style={{ width: '280px', flex: 'none', marginBottom: 0 }}>
            <label style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', marginBottom: '4px', display: 'block' }}>Select Shift</label>
            <SearchableSelect 
              options={shifts} 
              value={selectedShift} 
              onChange={val => setSelectedShift(val)}
              placeholder="-- Select Shift --"
              menuPortalTarget={document.body}
            />
          </div>
        </div>

        {/* Matrix – shown when shift selected */}
        {loading ? (
          <Spinner container text="Loading matrix data..." />
        ) : selectedShift && rooms.length > 0 && sections.length > 0 ? (
          <>
            <div className="table-responsive" style={{ border: '1px solid #e2e8f0', borderRadius: '8px', marginBottom: '20px' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ minWidth: '150px' }}>Class‑Section \\ Room</th>
                    {rooms.map(room => (
                      <th key={room.id} style={{ textAlign: 'center', minWidth: '100px' }}>
                        {room.room_no}
                      </th>
                    ))}
                    <th style={{ textAlign: 'center', minWidth: '80px' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {sections.map(section => (
                    <tr key={section.id}>
                      <td style={{ fontWeight: '500', color: '#334155' }}>
                        {section.name}
                      </td>
                      {rooms.map(room => (
                        <td key={room.id} style={{ textAlign: 'center', padding: '6px' }}>
                          <input
                            type="number"
                            min="0"
                            value={room.capacities[section.id] ?? ''}
                            onChange={e => handleCapacityChange(room.id, section.id, e.target.value)}
                            style={{ 
                              width: '60px', 
                              height: '32px', 
                              textAlign: 'center', 
                              border: '1px solid #cbd5e1', 
                              borderRadius: '4px',
                              outline: 'none'
                            }}
                          />
                        </td>
                      ))}
                      <td style={{ textAlign: 'center', fontWeight: '600', color: '#0ea5e9' }}>
                        {computeSectionTotal(section.id)}
                      </td>
                    </tr>
                  ))}
                  {/* Grand total row */}
                  <tr style={{ background: '#f8fafc' }}>
                    <td style={{ fontWeight: 'bold', color: '#0f172a' }}>Total</td>
                    {rooms.map(room => (
                      <td key={room.id} style={{ textAlign: 'center', fontWeight: 'bold', color: '#0f172a' }}>
                        {computeRoomTotal(room)}
                      </td>
                    ))}
                    <td style={{ textAlign: 'center', fontWeight: 'bold', color: '#0f172a' }}>
                      {computeGrandTotal()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '20px' }}>
              <Button 
                variant="primary" 
                icon={Save}
                onClick={handleSave} 
                disabled={saving}
              >
                {saving ? 'Saving…' : 'Save Changes'}
              </Button>
            </div>
          </>
        ) : selectedShift ? (
          <div style={{ padding: '50px', textAlign: 'center', color: '#94a3b8' }}>
            No rooms or valid class-sections found for this shift. Ensure rooms are added and shift plans are configured.
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default RoomDetailsTab;


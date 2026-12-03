import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import SearchableSelect from '../../components/SearchableSelect';
import NepaliDatePicker from '../../components/NepaliDatePicker';
import API_URL from '../../config/api';
import { getAuthToken } from '../../utils/authUtils';
import { useSchedule } from '../../context/ScheduleContext';
import './Transportation.css';
import Button from '../../components/ui/Button';

const headers = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${getAuthToken()}` });
const empty = { student_id: '', academic_year: '', route_id: '', pickup_stop_id: '', dropoff_stop_id: '', service_type: 'Two-way', monthly_fee: '', start_date: '', end_date: '', status: 'Active', remarks: '' };

const StudentAssignmentFormPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { activeYear } = useSchedule();
  const editing = Boolean(id);

  const [form, setForm] = useState(empty);
  const [students, setStudents] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [stops, setStops] = useState([]);
  const [classSectionFilter, setClassSectionFilter] = useState('');
  const [message, setMessage] = useState('');

  const setField = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));

  const makeClassSectionKey = (student) => {
    const classId = student?.class_id ?? '';
    const sectionId = student?.section_id ?? '';
    const className = student?.class_name || student?.className || student?.class || '';
    const sectionName = student?.section_name || student?.sectionName || student?.section || '';
    if (classId || sectionId) return `${String(classId)}|${String(sectionId)}`;
    if (className || sectionName) return `${className}|${sectionName}`;
    return '';
  };

  const classSectionOptions = useMemo(() => {
    const unique = new Map();
    students.forEach((student) => {
      const key = makeClassSectionKey(student);
      if (!key) return;
      const className = student?.class_name || student?.className || student?.class || 'Unassigned';
      const sectionName = student?.section_name || student?.sectionName || student?.section || '';
      const label = sectionName ? `${className}-${sectionName}` : className;
      if (!unique.has(key)) unique.set(key, { value: key, label });
    });

    const sortedOptions = Array.from(unique.values()).sort((first, second) => first.label.localeCompare(second.label, undefined, { numeric: true, sensitivity: 'base' }));
    return [{ value: '', label: 'All' }, ...sortedOptions];
  }, [students]);

  const filteredStudents = useMemo(() => {
    if (!classSectionFilter) return students;
    return students.filter((student) => makeClassSectionKey(student) === classSectionFilter);
  }, [classSectionFilter, students]);

  useEffect(() => {
    Promise.all([
      fetch(`${API_URL}/api/students?status=all`, { headers: headers() }),
      fetch(`${API_URL}/api/transportation/routes`, { headers: headers() }),
    ])
      .then(async ([studentResponse, routeResponse]) => {
        const studentData = studentResponse.ok ? await studentResponse.json() : [];
        const routeData = routeResponse.ok ? await routeResponse.json() : [];
        setStudents(Array.isArray(studentData) ? studentData : []);
        setRoutes(Array.isArray(routeData) ? routeData : []);

        if (!editing && activeYear) {
          setForm((previous) => ({ ...previous, academic_year: String(activeYear) }));
        }

        if (editing) {
          const response = await fetch(`${API_URL}/api/transportation/assignments`, { headers: headers() });
          const assignments = response.ok ? await response.json() : [];
          const current = assignments.find((item) => String(item.id) === String(id));
          if (current) {
            setForm({
              ...empty,
              ...current,
              academic_year: current.academic_year || activeYear || '',
              student_id: String(current.student_id),
              route_id: String(current.route_id),
              pickup_stop_id: current.pickup_stop_id ? String(current.pickup_stop_id) : '',
              dropoff_stop_id: current.dropoff_stop_id ? String(current.dropoff_stop_id) : '',
            });
          }
        }
      })
      .catch(() => setMessage('Could not load assignment data.'));
  }, [activeYear, editing, id]);

  useEffect(() => {
    if (!editing && activeYear) {
      setForm((previous) => ({ ...previous, academic_year: String(activeYear) }));
    }
  }, [activeYear, editing]);

  useEffect(() => {
    if (!students.length || !form.student_id) return;
    const selectedStudent = students.find((student) => String(student.id) === String(form.student_id));
    if (selectedStudent && !classSectionFilter) {
      setClassSectionFilter(makeClassSectionKey(selectedStudent));
    }
  }, [classSectionFilter, form.student_id, students]);

  useEffect(() => {
    if (!classSectionFilter) return;
    const currentStudentIsVisible = filteredStudents.some((student) => String(student.id) === String(form.student_id));
    if (form.student_id && !currentStudentIsVisible) {
      setField('student_id', '');
    }
  }, [classSectionFilter, filteredStudents, form.student_id]);

  useEffect(() => {
    if (!form.route_id) { setStops([]); return; }
    fetch(`${API_URL}/api/transportation/routes/${form.route_id}/stops`, { headers: headers() })
      .then((response) => response.ok ? response.json() : [])
      .then((data) => setStops(Array.isArray(data) ? data : []));
  }, [form.route_id]);

  const save = async (event) => {
    event.preventDefault();
    const response = await fetch(`${API_URL}/api/transportation/assignments${editing ? `/${id}` : ''}`, {
      method: editing ? 'PUT' : 'POST',
      headers: headers(),
      body: JSON.stringify({ ...form, academic_year: activeYear || form.academic_year }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { setMessage(result.error || 'Could not save assignment.'); return; }
    navigate('/transportation/students');
  };

  const handlePickupChange = (value) => {
    setField('pickup_stop_id', value);
    if (value) {
      const selectedStop = stops.find((s) => String(s.id) === String(value));
      if (selectedStop) {
        const fare = form.service_type === 'One-way' && Number(selectedStop.one_way_fare) > 0
          ? selectedStop.one_way_fare
          : selectedStop.fare_amount;
        if (fare && Number(fare) > 0) setField('monthly_fee', fare);
      }
    }
  };

  const handleServiceTypeChange = (value) => {
    setField('service_type', value);
    if (form.pickup_stop_id) {
      const selectedStop = stops.find((s) => String(s.id) === String(form.pickup_stop_id));
      if (selectedStop) {
        const fare = value === 'One-way' && Number(selectedStop.one_way_fare) > 0
          ? selectedStop.one_way_fare
          : selectedStop.fare_amount;
        if (fare && Number(fare) > 0) setField('monthly_fee', fare);
      }
    }
  };

  const studentOptions = filteredStudents.map((student) => ({
    value: String(student.id),
    label: `${student.first_name || ''} ${student.last_name || ''}`.trim() + ` - ${student.registration_no || student.id}`,
  }));

  const stopOptions = stops.map((stop) => {
    const fareInfo = Number(stop.fare_amount || 0) > 0
      ? ` (2-Way: Rs. ${Number(stop.fare_amount).toLocaleString()}${Number(stop.one_way_fare || 0) > 0 ? `, 1-Way: Rs. ${Number(stop.one_way_fare).toLocaleString()}` : ''})`
      : '';
    return { value: String(stop.id), label: `${stop.stop_name}${fareInfo}` };
  });

  return (
    <div className="module-container transportation-page">
      <div className="form-section transportation-form-page">
        <form onSubmit={save}>
          <div className="form-row">
            <div className="form-group">
              <label>Class-Section</label>
              <SearchableSelect
                options={classSectionOptions}
                value={classSectionFilter}
                onChange={(value) => setClassSectionFilter(value)}
                placeholder="All"
              />
            </div>

            <div className="form-group" style={{ flex: 2 }}>
              <label>Student<span className="req">*</span></label>
              <SearchableSelect
                options={studentOptions}
                value={String(form.student_id)}
                onChange={(value) => setField('student_id', value)}
                placeholder="Select Student"
              />
            </div>

            <div className="form-group">
              <label>Route<span className="req">*</span></label>
              <SearchableSelect
                options={routes.map((route) => ({ value: String(route.id), label: `${route.route_name} (${route.route_code})` }))}
                value={String(form.route_id)}
                onChange={(value) => {
                  setField('route_id', value);
                  setField('pickup_stop_id', '');
                  setField('dropoff_stop_id', '');
                }}
                placeholder="Select Route"
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Pickup Stop</label>
              <SearchableSelect
                options={stopOptions}
                value={String(form.pickup_stop_id)}
                onChange={handlePickupChange}
                placeholder="Select Stop"
              />
            </div>
            <div className="form-group">
              <label>Drop-off Stop</label>
              <SearchableSelect
                options={stopOptions}
                value={String(form.dropoff_stop_id)}
                onChange={(value) => setField('dropoff_stop_id', value)}
                placeholder="Select Stop"
              />
            </div>
            <div className="form-group">
              <label>Service Type</label>
              <SearchableSelect
                options={['Two-way', 'One-way'].map((value) => ({ value, label: value }))}
                value={form.service_type}
                onChange={handleServiceTypeChange}
              />
            </div>
            <div className="form-group">
              <label>Monthly Fee<span className="req">*</span></label>
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={form.monthly_fee}
                onChange={(event) => setField('monthly_fee', event.target.value)}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Start Date</label>
              <NepaliDatePicker value={form.start_date} onChange={(value) => setField('start_date', value)} />
            </div>
            <div className="form-group">
              <label>End Date</label>
              <NepaliDatePicker value={form.end_date} onChange={(value) => setField('end_date', value)} />
            </div>
            <div className="form-group">
              <label>Status</label>
              <SearchableSelect
                options={['Active', 'Inactive'].map((value) => ({ value, label: value }))}
                value={form.status}
                onChange={(value) => setField('status', value)}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group" style={{ flex: 1 }}>
              <label>Remarks</label>
              <textarea value={form.remarks} onChange={(event) => setField('remarks', event.target.value)} rows={3} />
            </div>
          </div>

          {message && <div className="form-message error">{message}</div>}

          <div className="form-btn-row">
            <button type="button" className="btn btn-success" onClick={() => navigate('/transportation/students')}>
              Back To List
            </button>
            <Button type="submit" variant="primary">
              {editing ? 'Update Assignment' : 'Save Assignment'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StudentAssignmentFormPage;

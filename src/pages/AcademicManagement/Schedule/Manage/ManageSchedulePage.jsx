import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Routes, Route, Navigate, NavLink } from 'react-router-dom';
import { Plus, Edit, Trash2, X, Check, ChevronDown } from 'lucide-react';
import API_URL from '../../../../config/api';
import TabNavigation from '../../../../components/TabNavigation';
import TableControls from '../../../../components/TableControls';
import DataTable from '../../../../components/DataTable';
import SearchableSelect from '../../../../components/SearchableSelect';
import AlertModal from '../../../../components/AlertModal';
import ConfirmModal from '../../../../components/ConfirmModal';

import { getAuthToken } from '../../../../utils/authUtils';
import Button from '../../../../components/ui/Button';
// ─── Tabs ────────────────────────────────────────────────────────────────────
const TABS = [
  { label: 'CLASS SHIFT', path: '/schedule/manage/shift' },
  { label: 'PERIOD MANAGEMENT', path: '/schedule/manage/periods' },
  { label: 'TEACHER WISE QUOTA', path: '/schedule/manage/quota' },
  { label: 'CLASS SCHEDULE', path: '/schedule/manage/class-schedule' },
  { label: 'TEACHER SCHEDULE', path: '/schedule/manage/teacher-schedule' },
];

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const tok = () => getAuthToken();
const authH = () => ({ Authorization: `Bearer ${tok()}` });
const jsonH = () => ({ Authorization: `Bearer ${tok()}`, 'Content-Type': 'application/json' });

// ════════════════════════════════════════════════════════════════════════════════
// TAB 1 — CLASS SHIFT
// ════════════════════════════════════════════════════════════════════════════════
const emptyShift = {
  name: '', first_weekly_off: '', second_weekly_off: '',
  start_time: '', end_time: '', no_of_break: 0,
  absent_notification_time: '', late_notification_time: '', for_online: false, is_active: true
};

const ClassShiftTab = () => {
  const [view, setView] = useState('list');
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyShift);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [page, setPage] = useState(1);
  const [alert, setAlert] = useState({ show: false });
  const [confirm, setConfirm] = useState({ show: false });

  useEffect(() => { fetchShifts(); }, []);

  const fetchShifts = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/api/class-shifts`, { headers: authH() });
      if (r.ok) setShifts(await r.json());
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const showAlert = (title, message, type = 'danger') =>
    setAlert({ show: true, title, message, type });

  const handleSave = async () => {
    if (!form.name.trim()) return showAlert('Required', 'Shift name is required.');
    if (!form.start_time || !form.end_time) return showAlert('Required', 'Start and End time are required.');
    try {
      const url = editing ? `${API_URL}/api/class-shifts/${editing}` : `${API_URL}/api/class-shifts`;
      const method = editing ? 'PUT' : 'POST';
      const r = await fetch(url, { method, headers: jsonH(), body: JSON.stringify(form) });
      if (r.ok) { await fetchShifts(); setView('list'); setForm(emptyShift); setEditing(null); }
      else showAlert('Error', (await r.json()).error || 'Failed to save.');
    } catch (e) { showAlert('Error', 'Network error.'); }
  };

  const handleEdit = (row) => {
    setForm({ ...row, for_online: !!row.for_online, is_active: !!row.is_active });
    setEditing(row.id); setView('form');
  };

  const handleDelete = (row) => {
    setConfirm({
      show: true,
      title: 'Delete Shift',
      message: `Are you sure you want to delete "${row.name}"?`,
      onConfirm: async () => {
        const r = await fetch(`${API_URL}/api/class-shifts/${row.id}`, { method: 'DELETE', headers: authH() });
        if (r.ok) fetchShifts();
        else showAlert('Error', 'Could not delete this shift.');
      }
    });
  };

  const filtered = shifts.filter(s => s.name?.toLowerCase().includes(search.toLowerCase()));
  const totalPages = Math.ceil(filtered.length / entries);
  const displayed = filtered.slice((page - 1) * entries, page * entries);

  const columns = [
    { key: '_sno', label: 'S.NO.', align: 'center', width: 60, render: (_, i) => (page - 1) * entries + i + 1 },
    { key: 'name', label: 'NAME', align: 'left' },
    { key: 'start_time', label: 'START TIME', align: 'center' },
    { key: 'end_time', label: 'END TIME', align: 'center' },
    {
      key: '_dur', label: 'TIME DURATION (M)', align: 'center', render: row => {
        if (!row.start_time || !row.end_time) return '-';
        const [sh, sm] = row.start_time.split(':').map(Number);
        const [eh, em] = row.end_time.split(':').map(Number);
        return Math.max(0, (eh * 60 + em) - (sh * 60 + sm));
      }
    },
    { key: 'no_of_break', label: 'NO OF BREAK', align: 'center' },
    {
      key: '_woff', label: 'WEEKLY OFF DAY', align: 'center',
      render: row => [row.first_weekly_off, row.second_weekly_off].filter(Boolean).join(', ') || '-'
    },
    {
      key: 'for_online', label: 'FOR ONLINE', align: 'center',
      render: row => row.for_online ? <span className="status-badge active">Yes</span> : <span className="status-badge inactive">No</span>
    },
    {
      key: 'is_active', label: 'IS ACTIVE', align: 'center',
      render: row => <span className={`status-badge ${row.is_active ? 'active' : 'inactive'}`}>{row.is_active ? 'Active' : 'Inactive'}</span>
    },
  ];

  if (view === 'form') return (
    <>
      <div className="form-section">
        <div className="form-row" style={{ gap: 15, marginBottom: 15 }}>
          <div className="form-group" style={{ flex: 2 }}>
            <label>Name <span className="req">*</span></label>
            <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Enter shift name" />
          </div>
          <div className="form-group" style={{ flex: 1.5 }}>
            <label>First Weekly Day Off</label>
            <SearchableSelect
              value={form.first_weekly_off}
              options={DAYS.map(d => ({ value: d, label: d }))}
              placeholder="Select day"
              hideSearch
              onChange={val => setForm({ ...form, first_weekly_off: val })}
            />
          </div>
          <div className="form-group" style={{ flex: 1.5 }}>
            <label>Second Weekly Day Off</label>
            <SearchableSelect
              value={form.second_weekly_off}
              options={DAYS.map(d => ({ value: d, label: d }))}
              placeholder="Select day"
              hideSearch
              onChange={val => setForm({ ...form, second_weekly_off: val })}
            />
          </div>
        </div>

        <div className="form-row" style={{ gap: 15, marginBottom: 15 }}>
          <div className="form-group" style={{ flex: 1 }}>
            <label>Start Time <span className="req">*</span></label>
            <input type="time" value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} />
          </div>
          <div className="form-group" style={{ flex: 1 }}>
            <label>End Time <span className="req">*</span></label>
            <input type="time" value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })} />
          </div>
          <div className="form-group" style={{ flex: 1 }}>
            <label>No. of Break</label>
            <input type="number" min={0} value={form.no_of_break} onChange={e => setForm({ ...form, no_of_break: parseInt(e.target.value) || 0 })} />
          </div>
          <div className="form-group" style={{ flex: 1 }}>
            <label>Absent Notification Time</label>
            <input type="time" value={form.absent_notification_time || ''} onChange={e => setForm({ ...form, absent_notification_time: e.target.value })} />
          </div>
          <div className="form-group" style={{ flex: 1 }}>
            <label>Late Notification Time</label>
            <input type="time" value={form.late_notification_time || ''} onChange={e => setForm({ ...form, late_notification_time: e.target.value })} />
          </div>
        </div>

        <div className="form-row" style={{ gap: 30, marginBottom: 15, paddingTop: 4 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', margin: 0 }}>
            <input type="checkbox" checked={form.for_online} style={{ width: 16, height: 16 }}
              onChange={e => setForm({ ...form, for_online: e.target.checked })} />
            <span style={{ fontSize: 13, color: '#1f2937' }}>For Online Class</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', margin: 0 }}>
            <input type="checkbox" checked={form.is_active} style={{ width: 16, height: 16 }}
              onChange={e => setForm({ ...form, is_active: e.target.checked })} />
            <span style={{ fontSize: 13, color: '#1f2937' }}>Is Active</span>
          </label>
        </div>

        <div className="form-btn-row">
          <button className="btn btn-success" onClick={() => { setView('list'); setForm(emptyShift); setEditing(null); }}>Back To List</button>
          <Button variant="outline" onClick={() => setForm(emptyShift)}>Reset</Button>
          <Button variant="primary" onClick={handleSave}>Save</Button>
        </div>
      </div>
      <AlertModal {...alert} onClose={() => setAlert({ show: false })} />
    </>
  );

  return (
    <>
      <div style={{ padding: '5px 20px 0' }}>
        <TableControls
          addButtonLabel="+ Add Class Shift"
          onAddClick={() => { setForm(emptyShift); setEditing(null); setView('form'); }}
          searchValue={search}
          onSearchChange={v => { setSearch(v); setPage(1); }}
          showEntries={entries}
          onEntriesChange={v => { setEntries(v); setPage(1); }}
          data={filtered} columns={columns} title="Class_Shifts"
        />
        <DataTable
          columns={columns} rows={displayed}
          onEdit={handleEdit} onDelete={handleDelete}
          totalCount={filtered.length}
          pagination={{ current: page, total: totalPages, perPage: entries, onChange: setPage }}
        />
      </div>
      <AlertModal {...alert} onClose={() => setAlert({ show: false })} />
      <ConfirmModal isOpen={confirm.show} title={confirm.title} message={confirm.message} onConfirm={confirm.onConfirm} confirmLabel="Delete" onClose={() => setConfirm({ show: false })} />
    </>
  );
};


// ════════════════════════════════════════════════════════════════════════════════
// TAB 2 — PERIOD MANAGEMENT
// ════════════════════════════════════════════════════════════════════════════════
function timeToMins(t) {
  if (!t) return 0;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}
function minsToTime(m) {
  const h = Math.floor(m / 60), mm = m % 60;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

const PeriodManagementTab = () => {
  const [view, setView] = useState('list');
  const [shifts, setShifts] = useState([]);
  const [summary, setSummary] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [page, setPage] = useState(1);
  const [alert, setAlert] = useState({ show: false });
  const [confirm, setConfirm] = useState({ show: false });

  // Form state
  const [selShift, setSelShift] = useState('');
  const [eachDuration, setEachDuration] = useState(45);
  const [noOfPeriod, setNoOfPeriod] = useState(8);
  const [customMode, setCustomMode] = useState(false);
  const [periods, setPeriods] = useState([]);
  const [breakConfig, setBreakConfig] = useState([]);

  useEffect(() => { fetchShifts(); fetchSummary(); }, []);

  const fetchShifts = async () => {
    const r = await fetch(`${API_URL}/api/class-shifts`, { headers: authH() });
    if (r.ok) setShifts(await r.json());
  };
  const fetchSummary = async () => {
    setLoading(true);
    const r = await fetch(`${API_URL}/api/class-periods/summary`, { headers: authH() });
    if (r.ok) setSummary(await r.json());
    setLoading(false);
  };

  const showAlert = (title, message, type = 'danger') => setAlert({ show: true, title, message, type });

  // Build period rows whenever shift / duration / count / breaks change
  useEffect(() => {
    if (!selShift || !eachDuration || !noOfPeriod) { setPeriods([]); return; }
    const shift = shifts.find(s => String(s.id) === String(selShift));
    if (!shift) return;

    let cursor = timeToMins(shift.start_time);
    const rows = [];
    for (let i = 1; i <= noOfPeriod; i++) {
      const brk = breakConfig.find(b => b.after_period === i - 1);
      if (brk && i > 1) cursor += brk.duration;
      const start = minsToTime(cursor);
      const dur = customMode ? (rows[i - 1]?.duration || eachDuration) : eachDuration;
      cursor += dur;
      rows.push({ period_no: i, start_time: start, end_time: minsToTime(cursor), duration_minutes: dur, is_break: 0, break_label: '' });
    }
    setPeriods(rows);
  }, [selShift, eachDuration, noOfPeriod, customMode, breakConfig, shifts]);

  const handleSave = async () => {
    if (!selShift) return showAlert('Required', 'Please select a shift.');
    if (!periods.length) return showAlert('Required', 'No periods to save.');
    const all = [];
    periods.forEach(p => {
      const brk = breakConfig.find(b => String(b.after_period) === String(p.period_no));
      all.push({ ...p, period_no: all.length + 1, is_break: 0 });
      if (brk) all.push({ period_no: all.length + 1, start_time: p.end_time, end_time: minsToTime(timeToMins(p.end_time) + brk.duration), duration_minutes: brk.duration, is_break: 1, break_label: 'Break' });
    });
    const r = await fetch(`${API_URL}/api/class-periods/shift/${selShift}`, {
      method: 'POST', headers: jsonH(), body: JSON.stringify({ periods: all })
    });
    if (r.ok) { await fetchSummary(); setView('list'); }
    else showAlert('Error', 'Failed to save periods.');
  };

  const handleDelete = (row) => {
    setConfirm({
      show: true, title: 'Delete Periods',
      message: `Delete all periods for "${row.shift_name}"?`,
      onConfirm: async () => {
        const r = await fetch(`${API_URL}/api/class-periods/shift/${row.shift_id}`, { method: 'DELETE', headers: authH() });
        if (r.ok) fetchSummary();
        else showAlert('Error', 'Could not delete.');
      }
    });
  };

  const shift = shifts.find(s => String(s.id) === String(selShift));
  const noOfBreak = shift ? (shift.no_of_break || 0) : 0;

  const filtered = summary.filter(s => s.shift_name?.toLowerCase().includes(search.toLowerCase()));
  const totalPages = Math.ceil(filtered.length / entries);
  const displayed = filtered.slice((page - 1) * entries, page * entries);

  const columns = [
    { key: '_sno', label: 'S.NO.', align: 'center', width: 60, render: (_, i) => (page - 1) * entries + i + 1 },
    { key: 'shift_name', label: 'SHIFT NAME', align: 'left' },
    { key: 'no_of_period', label: 'NO. OF PERIOD', align: 'center' },
  ];

  if (view === 'form') return (
    <>
      <div className="form-section">
        <div className="form-row" style={{ gap: 15, marginBottom: 15 }}>
          <div className="form-group" style={{ flex: 1.5 }}>
            <label>Shift <span className="req">*</span></label>
            <SearchableSelect
              value={selShift}
              options={shifts.map(s => ({ value: s.id, label: s.name }))}
              placeholder="Select Shift"
              hideSearch
              onChange={val => { setSelShift(val); setBreakConfig([]); }}
            />
          </div>
          {!customMode && (
            <div className="form-group" style={{ flex: 1 }}>
              <label>Each Period Duration (In Min)</label>
              <input type="number" min={1} value={eachDuration}
                onChange={e => setEachDuration(parseInt(e.target.value) || 45)} />
            </div>
          )}
          <div className="form-group" style={{ flex: 1 }}>
            <label>No. of Period</label>
            <input type="number" min={1} max={20} value={noOfPeriod}
              onChange={e => setNoOfPeriod(parseInt(e.target.value) || 8)} />
          </div>
          <div className="form-group" style={{ flex: 1, justifyContent: 'flex-end', paddingTop: 22 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', margin: 0 }}>
              <div
                onClick={() => setCustomMode(c => !c)}
                style={{
                  width: 40, height: 22, borderRadius: 11, background: customMode ? 'var(--primary)' : '#cbd5e1',
                  position: 'relative', cursor: 'pointer', transition: 'background .2s', flexShrink: 0
                }}>
                <div style={{
                  position: 'absolute', top: 3, left: customMode ? 20 : 3,
                  width: 16, height: 16, borderRadius: '50%', background: '#fff', transition: 'left .2s'
                }} />
              </div>
              <span style={{ fontSize: 12.5, color: '#475569' }}>Custom Duration</span>
            </label>
          </div>
        </div>

        {/* Break config rows */}
        {selShift && noOfBreak > 0 && (
          <div style={{ marginBottom: 15 }}>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 8 }}>Break Configuration</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              {Array.from({ length: noOfBreak }, (_, i) => {
                const bc = breakConfig[i] || { after_period: '', duration: 10 };
                return (
                  <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                    <div className="form-group" style={{ width: 170, marginBottom: 0 }}>
                      <label style={{ fontSize: 12, marginBottom: 4 }}>Break {i + 1} – After Period</label>
                      <input type="number" min={0} max={noOfPeriod} value={bc.after_period}
                        onChange={e => {
                          const copy = [...breakConfig];
                          copy[i] = { ...bc, after_period: parseInt(e.target.value) || 0 };
                          setBreakConfig(copy);
                        }} />
                    </div>
                    <div className="form-group" style={{ width: 150, marginBottom: 0 }}>
                      <label style={{ fontSize: 12, marginBottom: 4 }}>Time Duration (Min)</label>
                      <input type="number" min={1} value={bc.duration}
                        onChange={e => {
                          const copy = [...breakConfig];
                          copy[i] = { ...bc, duration: parseInt(e.target.value) || 10 };
                          setBreakConfig(copy);
                        }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Period preview table */}
        {periods.length > 0 && (
          <div style={{ overflowX: 'auto', marginBottom: 16 }}>
            <table className="data-table" style={{ minWidth: 500 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'center' }}>PERIOD</th>
                  <th style={{ textAlign: 'center' }}>START TIME</th>
                  <th style={{ textAlign: 'center' }}>END TIME</th>
                  <th style={{ textAlign: 'center' }}>TIME DURATION (M)</th>
                </tr>
              </thead>
              <tbody>
                {periods.map((p, i) => (
                  <tr key={i}>
                    <td style={{ textAlign: 'center' }}>Period {p.period_no}</td>
                    <td style={{ textAlign: 'center' }}>{p.start_time}</td>
                    <td style={{ textAlign: 'center' }}>{p.end_time}</td>
                    <td style={{ textAlign: 'center' }}>
                      {customMode
                        ? <input type="number" min={1} value={p.duration_minutes} style={{ width: 70, textAlign: 'center' }}
                          onChange={e => {
                            const copy = [...periods];
                            copy[i] = { ...copy[i], duration_minutes: parseInt(e.target.value) || 0 };
                            // recalc end time
                            const start = timeToMins(copy[i].start_time);
                            copy[i].end_time = minsToTime(start + copy[i].duration_minutes);
                            // shift subsequent periods
                            for (let j = i + 1; j < copy.length; j++) {
                              copy[j].start_time = copy[j - 1].end_time;
                              copy[j].end_time = minsToTime(timeToMins(copy[j].start_time) + copy[j].duration_minutes);
                            }
                            setPeriods(copy);
                          }}
                        />
                        : p.duration_minutes}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="form-btn-row">
          <button className="btn btn-success" onClick={() => { setView('list'); setSelShift(''); setBreakConfig([]); }}>Back To List</button>
          <Button variant="outline" onClick={() => { setSelShift(''); setBreakConfig([]); setPeriods([]); }}>Reset</Button>
          <Button variant="primary" onClick={handleSave}>Save</Button>
        </div>
      </div>
      <AlertModal {...alert} onClose={() => setAlert({ show: false })} />
    </>
  );

  return (
    <>
      <div style={{ padding: '5px 20px 0' }}>
        <TableControls
          addButtonLabel="+ Add Period"
          onAddClick={() => { setSelShift(''); setBreakConfig([]); setPeriods([]); setView('form'); }}
          searchValue={search}
          onSearchChange={v => { setSearch(v); setPage(1); }}
          showEntries={entries}
          onEntriesChange={v => { setEntries(v); setPage(1); }}
          data={filtered} columns={columns} title="Period_Summary"
        />
        <DataTable
          columns={columns} rows={displayed}
          onEdit={row => { setSelShift(row.shift_id); setView('form'); }}
          onDelete={handleDelete}
          totalCount={filtered.length}
          pagination={{ current: page, total: totalPages, perPage: entries, onChange: setPage }}
        />
      </div>
      <AlertModal {...alert} onClose={() => setAlert({ show: false })} />
      <ConfirmModal isOpen={confirm.show} title={confirm.title} message={confirm.message} onConfirm={confirm.onConfirm} confirmLabel="Delete" onClose={() => setConfirm({ show: false })} />
    </>
  );
};


// ════════════════════════════════════════════════════════════════════════════════
// TAB 3 — TEACHER WISE QUOTA
// ════════════════════════════════════════════════════════════════════════════════
const TeacherQuotaTab = () => {
  const [view, setView] = useState('list');
  const [quotas, setQuotas] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [filterDept, setFilterDept] = useState('');
  const [filterDesig, setFilterDesig] = useState('');
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [page, setPage] = useState(1);
  const [alert, setAlert] = useState({ show: false });

  // Add quota form
  const [formDept, setFormDept] = useState('');
  const [formRows, setFormRows] = useState([]);

  useEffect(() => { fetchDepts(); fetchDesig(); }, []);

  const fetchDepts = async () => {
    const r = await fetch(`${API_URL}/api/teacher-quotas/departments`, { headers: authH() });
    if (r.ok) setDepartments(await r.json());
  };
  const fetchDesig = async () => {
    const r = await fetch(`${API_URL}/api/teacher-quotas/designations`, { headers: authH() });
    if (r.ok) setDesignations(await r.json());
  };
  const fetchQuotas = async () => {
    const params = new URLSearchParams();
    if (filterDept) params.set('department', filterDept);
    if (filterDesig) params.set('designation', filterDesig);
    const r = await fetch(`${API_URL}/api/teacher-quotas?${params}`, { headers: authH() });
    if (r.ok) setQuotas(await r.json());
  };

  const loadFormRows = async () => {
    const params = new URLSearchParams();
    if (formDept) params.set('department', formDept);
    const r = await fetch(`${API_URL}/api/teacher-quotas?${params}`, { headers: authH() });
    if (r.ok) setFormRows(await r.json());
  };

  const handleSaveBulk = async () => {
    const payload = formRows.map(r => ({
      teacher_id: r.teacher_id,
      weekly_quota: r.weekly_quota || 0,
      sunday: r.sunday || 0, monday: r.monday || 0, tuesday: r.tuesday || 0,
      wednesday: r.wednesday || 0, thursday: r.thursday || 0,
      friday: r.friday || 0, saturday: r.saturday || 0,
      can_block: r.can_block || 0
    }));
    const res = await fetch(`${API_URL}/api/teacher-quotas/bulk`, {
      method: 'POST', headers: jsonH(), body: JSON.stringify({ quotas: payload })
    });
    if (res.ok) { await fetchQuotas(); setView('list'); }
    else setAlert({ show: true, title: 'Error', message: 'Failed to save quotas.', type: 'danger' });
  };

  const updateRow = (i, field, val) => {
    const copy = [...formRows];
    copy[i] = { ...copy[i], [field]: isNaN(+val) ? val : +val };
    setFormRows(copy);
  };

  const filtered = quotas.filter(q => {
    const name = `${q.first_name || ''} ${q.last_name || ''}`.toLowerCase();
    return name.includes(search.toLowerCase()) || (q.employee_code || '').toLowerCase().includes(search.toLowerCase());
  });
  const totalPages = Math.ceil(filtered.length / entries);
  const displayed = filtered.slice((page - 1) * entries, page * entries);

  const columns = [
    { key: 'employee_code', label: 'EMP. CODE', align: 'center' },
    { key: '_name', label: 'NAME', render: row => `${row.first_name || ''} ${row.middle_name || ''} ${row.last_name || ''}`.trim() },
    { key: 'department', label: 'DEPARTMENT' },
    { key: 'designation', label: 'DESIGNATION' },
    { key: 'weekly_quota', label: 'WEEKLY QUOTA', align: 'center' },
    { key: '_assigned', label: 'ASSIGNED PERIOD', align: 'center', render: () => '-' },
    { key: '_remaining', label: 'REMAINING', align: 'center', render: row => row.weekly_quota || 0 },
    {
      key: 'emp_status', label: 'EMP. STATUS', align: 'center',
      render: row => <span className={`status-badge ${row.emp_status === 'Active' ? 'active' : 'inactive'}`}>{row.emp_status || '-'}</span>
    },
    {
      key: 'can_block', label: 'CAN BLOCK', align: 'center',
      render: row => row.can_block ? <Check size={15} color="var(--primary)" /> : '-'
    },
  ];

  if (view === 'form') return (
    <>
      <div className="form-section">
        <div className="form-row" style={{ gap: 15, marginBottom: 15, alignItems: 'flex-end' }}>
          <div className="form-group" style={{ flex: 1.5 }}>
            <label>Department</label>
            <SearchableSelect
              value={formDept}
              options={departments.map(d => ({ value: d, label: d }))}
              placeholder="Select Department"
              hideSearch
              onChange={setFormDept}
            />
          </div>
          <div className="form-group" style={{ flex: 'none', marginBottom: 0 }}>
            <Button variant="primary" onClick={loadFormRows} style={{ marginTop: 4 }}>Load</Button>
          </div>
        </div>

        {formRows.length > 0 && (
          <div style={{ overflowX: 'auto', marginBottom: 16 }}>
            <table className="data-table" style={{ minWidth: 900 }}>
              <thead>
                <tr>
                  {['EMP. CODE', 'NAME', 'DEPARTMENT', 'DESIGNATION', 'CAN BLOCK', 'WEEKLY', 'SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(h => (
                    <th key={h} style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {formRows.map((row, i) => (
                  <tr key={row.teacher_id}>
                    <td style={{ textAlign: 'center' }}>{row.employee_code}</td>
                    <td>{`${row.first_name || ''} ${row.last_name || ''}`.trim()}</td>
                    <td>{row.department}</td>
                    <td>{row.designation}</td>
                    <td style={{ textAlign: 'center' }}>
                      <input type="checkbox" checked={!!row.can_block}
                        onChange={e => updateRow(i, 'can_block', e.target.checked ? 1 : 0)} />
                    </td>
                    {['weekly_quota', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].map(f => (
                      <td key={f} style={{ textAlign: 'center' }}>
                        <input type="number" min={0} value={row[f] || 0}
                          onChange={e => updateRow(i, f, e.target.value)}
                          style={{ width: 52, textAlign: 'center' }} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="form-btn-row">
          <button className="btn btn-success" onClick={() => { setView('list'); setFormRows([]); setFormDept(''); }}>Back To List</button>
          <Button variant="outline" onClick={() => { setFormRows([]); setFormDept(''); }}>Reset</Button>
          <Button variant="primary" onClick={handleSaveBulk}>Save</Button>
        </div>
      </div>
      <AlertModal {...alert} onClose={() => setAlert({ show: false })} />
    </>
  );

  return (
    <>
      <div style={{ padding: '5px 20px 0' }}>
        {/* Filter row */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 14, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="form-group" style={{ width: 200, marginBottom: 0 }}>
            <label style={{ fontSize: 12, marginBottom: 4 }}>Department</label>
            <SearchableSelect
              value={filterDept}
              options={departments.map(d => ({ value: d, label: d }))}
              placeholder="All Departments"
              hideSearch
              onChange={setFilterDept}
            />
          </div>
          <div className="form-group" style={{ width: 200, marginBottom: 0 }}>
            <label style={{ fontSize: 12, marginBottom: 4 }}>Designation</label>
            <SearchableSelect
              value={filterDesig}
              options={designations.map(d => ({ value: d, label: d }))}
              placeholder="All Designations"
              hideSearch
              onChange={setFilterDesig}
            />
          </div>
          <Button variant="primary" onClick={fetchQuotas}>Load</Button>
        </div>

        <TableControls
          addButtonLabel="+ Add Quota"
          onAddClick={() => { setFormRows([]); setFormDept(''); setView('form'); }}
          searchValue={search}
          onSearchChange={v => { setSearch(v); setPage(1); }}
          showEntries={entries}
          onEntriesChange={v => { setEntries(v); setPage(1); }}
          data={filtered} columns={columns} title="Teacher_Quotas"
        />
        <DataTable
          columns={columns} rows={displayed}
          showActions={false}
          totalCount={filtered.length}
          pagination={{ current: page, total: totalPages, perPage: entries, onChange: setPage }}
        />
      </div>
      <AlertModal {...alert} onClose={() => setAlert({ show: false })} />
    </>
  );
};


// ════════════════════════════════════════════════════════════════════════════════
// TAB 4 — CLASS SCHEDULE
// ════════════════════════════════════════════════════════════════════════════════
const ClassScheduleTab = () => {
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);

  const [selClass, setSelClass] = useState('');
  const [selSection, setSelSection] = useState('');
  const [selShift, setSelShift] = useState('');
  const [schedule, setSchedule] = useState({});   // { "Monday_1": { subject_id, teacher_id, optionals:[] } }
  const [allDay, setAllDay] = useState({});   // period_id -> bool
  const [optModal, setOptModal] = useState(null); // { day, period_id, periodLabel }
  const [alert, setAlert] = useState({ show: false });
  const [confirm, setConfirm] = useState({ show: false });

  useEffect(() => { fetchClasses(); fetchShifts(); fetchSubjects(); fetchTeachers(); }, []);

  // The selected shift can mark 1-2 weekly off days (e.g. Sunday, or Sunday +
  // Saturday). Those days shouldn't appear as schedulable rows/columns in the
  // grid below — only DAYS filtered down to the shift's actual working days.
  const activeShift = shifts.find(s => String(s.id) === String(selShift));
  const workingDays = DAYS.filter(
    d => d !== activeShift?.first_weekly_off && d !== activeShift?.second_weekly_off
  );

  // Some classes genuinely have no sections at all — for those, a section
  // must NOT be required to build/save a schedule. Only classes that
  // actually have sections should force picking one.
  const classHasSections = sections.length > 0;
  const sectionSatisfied = !!selSection || !classHasSections;

  // When class changes: reset section, shift, periods, schedule
  useEffect(() => {
    if (selClass) {
      fetchSections(selClass);
    } else {
      setSections([]);
    }
    setSelSection('');
    setSelShift('');
    setPeriods([]);
    setSchedule({});
    setAllDay({});
  }, [selClass]);

  // When section changes: clear old schedule then load new one
  useEffect(() => {
    setSchedule({});
    setAllDay({});
    setSelShift('');
    setPeriods([]);
    if (selClass && sectionSatisfied) {
      fetchScheduleFor(selClass, selSection || null);
    }
  }, [selSection, selClass, classHasSections]);

  // When shift changes: reload periods
  useEffect(() => {
    if (selShift) fetchPeriods(selShift);
    else setPeriods([]);
  }, [selShift]);

  const fetchClasses = async () => { const r = await fetch(`${API_URL}/api/classes`, { headers: authH() }); if (r.ok) setClasses(await r.json()); };
  const fetchSections = async (cid) => {
    try {
      const r = await fetch(`${API_URL}/api/sections/assignments`, { headers: authH() });
      if (!r.ok) throw new Error('Failed to load sections');
      const data = await r.json();
      const unique = [];
      const seen = new Set();
      for (const row of data) {
        if (String(row.class_id) !== String(cid) || !row.section_id) continue;
        if (seen.has(row.section_id)) continue;
        seen.add(row.section_id);
        unique.push({ id: row.section_id, name: row.section_name });
      }
      setSections(unique);
    } catch (e) {
      console.error('fetchSections error', e);
      setSections([]);
      setAlert({ show: true, title: 'Error', message: 'Failed to load sections', type: 'danger' });
    }
  };
  const fetchShifts = async () => { const r = await fetch(`${API_URL}/api/class-shifts`, { headers: authH() }); if (r.ok) setShifts(await r.json()); };
  const fetchPeriods = async (sid) => { const r = await fetch(`${API_URL}/api/class-periods?shift_id=${sid}`, { headers: authH() }); if (r.ok) setPeriods((await r.json()).filter(p => !p.is_break)); };
  const fetchSubjects = async () => { const r = await fetch(`${API_URL}/api/subjects`, { headers: authH() }); if (r.ok) setSubjects(await r.json()); };
  const fetchTeachers = async () => { const r = await fetch(`${API_URL}/api/teachers`, { headers: authH() }); if (r.ok) setTeachers(await r.json()); };

  // Takes classId & sectionId as params to avoid stale closure bugs.
  // sectionId may legitimately be null/empty for classes with no sections.
  const fetchScheduleFor = async (classId, sectionId) => {
    if (!classId) return;
    try {
      const sectionParam = sectionId ? `&section_id=${sectionId}` : '';
      const r = await fetch(`${API_URL}/api/class-schedules?class_id=${classId}${sectionParam}`, { headers: authH() });
      if (!r.ok) { setSchedule({}); return; }
      const data = await r.json();
      if (!data || (!data.entries?.length && !data.shift_id)) {
        setSchedule({});
        return;
      }
      const map = {};
      (data.entries || []).forEach(e => {
        const key = `${e.day_name}_${e.period_id}`;
        const opts = (data.optionals || []).filter(o => o.entry_id === e.id);
        map[key] = { subject_id: e.subject_id, teacher_id: e.teacher_id, optionals: opts };
      });
      setSchedule(map);
      // Auto-select the saved shift (triggers period load via useEffect)
      if (data.shift_id) {
        setSelShift(data.shift_id);
      }
    } catch (e) {
      console.error('fetchScheduleFor error', e);
      setSchedule({});
      setAlert({ show: true, title: 'Error', message: 'Failed to load schedule', type: 'danger' });
    }
  };

  // If user selects class+section (or a sectionless class) and no saved
  // shift, auto-select first available shift to show grid
  useEffect(() => {
    if (!selClass || !sectionSatisfied) return;
    if (selShift || periods.length > 0) return;
    if (shifts && shifts.length > 0) {
      setSelShift(shifts[0].id);
    }
  }, [selClass, selSection, sectionSatisfied, shifts, selShift, periods.length]);

  const cellKey = (day, pid) => `${day}_${pid}`;

  const setCell = (day, pid, field, val) => {
    const key = cellKey(day, pid);
    setSchedule(prev => ({ ...prev, [key]: { ...(prev[key] || { optionals: [] }), [field]: val } }));
  };

  // "All Day" fill: fills same period across all working days. Copies from the first populated day.
  const handleAllDay = (pid, checked) => {
    setAllDay(prev => ({ ...prev, [pid]: checked }));
    if (checked) {
      const sourceDay = workingDays.find(day => !!schedule[cellKey(day, pid)]?.subject_id);
      if (!sourceDay) return; // nothing to copy
      const firstCell = schedule[cellKey(sourceDay, pid)] || {};
      workingDays.forEach(day => {
        if (day !== sourceDay) {
          setCell(day, pid, 'subject_id', firstCell.subject_id || null);
          setCell(day, pid, 'teacher_id', firstCell.teacher_id || null);
          setCell(day, pid, 'optionals', firstCell.optionals || []);
        }
      });
    }
  };

  // Get subjects already used in a given day (except current period)
  const usedSubjectsInDay = (day, currentPid) =>
    periods
      .filter(p => p.id !== currentPid)
      .map(p => schedule[cellKey(day, p.id)]?.subject_id)
      .filter(Boolean);

  const handleSave = async () => {
    if (!selClass || !sectionSatisfied || !selShift) return setAlert({ show: true, title: 'Required', message: 'Please select Class' + (classHasSections ? ', Section' : '') + ' and Shift.', type: 'danger' });
    const entries = [], optionals = [];
    workingDays.forEach(day => {
      periods.forEach(p => {
        const cell = schedule[cellKey(day, p.id)] || {};
        entries.push({ day_name: day, period_id: p.id, subject_id: cell.subject_id || null, teacher_id: cell.teacher_id || null, is_optional: 0 });
        (cell.optionals || []).forEach(o => optionals.push({ day_name: day, period_id: p.id, subject_id: o.subject_id, teacher_id: o.teacher_id }));
      });
    });
    const r = await fetch(`${API_URL}/api/class-schedules`, {
      method: 'POST', headers: jsonH(),
      body: JSON.stringify({ class_id: selClass, section_id: selSection || null, shift_id: selShift, entries, optionals })
    });
    if (r.ok) setAlert({ show: true, title: 'Saved', message: 'Schedule saved successfully.', type: 'success' });
    else setAlert({ show: true, title: 'Error', message: 'Failed to save schedule.', type: 'danger' });
  };

  const handleDelete = () => {
    setConfirm({
      show: true, title: 'Delete Schedule',
      message: 'Are you sure you want to delete this class schedule?',
      onConfirm: async () => {
        const sectionParam = selSection ? `&section_id=${selSection}` : '';
        const r = await fetch(`${API_URL}/api/class-schedules?class_id=${selClass}${sectionParam}`, { method: 'DELETE', headers: authH() });
        if (r.ok) { setSchedule({}); setSelShift(''); }
      }
    });
  };

  // Optional subjects modal
  const OptionalModal = () => {
    if (!optModal) return null;
    const { day, period_id, periodLabel } = optModal;
    const key = cellKey(day, period_id);
    const cell = schedule[key] || { optionals: [] };
    const opts = cell.optionals || [];

    // When "All Day" is active for this period, any optional-subject change
    // made for one day should mirror across every other working day of that
    // same period — matching how Subject/Teacher already behave under All Day.
    const applyOptionals = (newOpts) => {
      setSchedule(prev => {
        const next = { ...prev, [key]: { ...cell, optionals: newOpts } };
        if (allDay[period_id]) {
          workingDays.forEach(d => {
            if (d === day) return;
            const otherKey = cellKey(d, period_id);
            next[otherKey] = { ...(prev[otherKey] || { optionals: [] }), optionals: newOpts };
          });
        }
        return next;
      });
    };

    const addOpt = () => {
      applyOptionals([...opts, { subject_id: '', teacher_id: '' }]);
    };
    const removeOpt = (i) => {
      applyOptionals(opts.filter((_, idx) => idx !== i));
    };
    const updateOpt = (i, field, val) => {
      const newOpts = [...opts];
      newOpts[i] = { ...newOpts[i], [field]: val };
      applyOptionals(newOpts);
    };

    return (
      <div style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999
      }} onClick={() => setOptModal(null)}>
        <div onClick={e => e.stopPropagation()} style={{
          background: '#fff',
          borderRadius: 8,
          width: 620,
          maxWidth: '95vw',
          maxHeight: '80vh',
          boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
          display: 'flex',
          flexDirection: 'column',
          /* NO overflow:hidden here — lets dropdowns escape the modal */
        }}>
          {/* Header */}
          <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '13px 18px', borderBottom: '1px solid #e5e7eb', flexShrink: 0
          }}>
            <span style={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>
              Optional Subject ({day} – {periodLabel})
            </span>
            <button onClick={() => setOptModal(null)} style={{
              background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8',
              display: 'flex', alignItems: 'center', padding: 4, borderRadius: 4,
              transition: 'color .15s'
            }}><X size={18} /></button>
          </div>

          {/* Body — scrollable */}
          <div style={{ padding: '14px 18px', overflowY: 'auto', flex: 1 }}>

            {/* Row-based layout instead of table — avoids overflow clipping */}
            {/* Column headers */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 48px',
              gap: 8,
              marginBottom: 6,
              padding: '0 2px'
            }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Subject Name</div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Teacher</div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', textAlign: 'center' }}>Del</div>
            </div>

            {/* Divider */}
            <div style={{ borderTop: '1px solid #e5e7eb', marginBottom: 8 }} />

            {/* Empty state */}
            {opts.length === 0 && (
              <div style={{
                textAlign: 'center', color: '#94a3b8', fontSize: 13,
                padding: '20px 0', fontStyle: 'italic'
              }}>
                No optional subjects added yet.
              </div>
            )}

            {/* Rows */}
            {opts.map((o, i) => (
              <div key={i} style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 48px',
                gap: 8,
                alignItems: 'center',
                marginBottom: 8,
                padding: '6px 8px',
                background: i % 2 === 0 ? '#f8fafc' : '#fff',
                borderRadius: 5,
                border: '1px solid #e5e7eb'
              }}>
                {/* Subject dropdown */}
                <div style={{ position: 'relative', zIndex: 100 - i }}>
                  <SearchableSelect
                    value={o.subject_id}
                    options={subjects.map(s => ({ value: s.id, label: s.name || s.subject_name }))}
                    placeholder="Select Subject"
                    onChange={val => updateOpt(i, 'subject_id', val)}
                  />
                </div>

                {/* Teacher dropdown */}
                <div style={{ position: 'relative', zIndex: 100 - i }}>
                  <SearchableSelect
                    value={o.teacher_id}
                    options={teachers.map(t => ({ value: t.id, label: `${t.first_name || ''} ${t.last_name || ''}`.trim() }))}
                    placeholder="Select Teacher"
                    onChange={val => updateOpt(i, 'teacher_id', val)}
                  />
                </div>

                {/* Delete */}
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <button
                    onClick={() => removeOpt(i)}
                    title="Remove row"
                    style={{
                      background: '#fef2f2', border: '1px solid #fecaca',
                      color: '#ef4444', borderRadius: 4, width: 30, height: 30,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      cursor: 'pointer', flexShrink: 0
                    }}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}

            {/* Add row button */}
            <div style={{ marginTop: opts.length > 0 ? 10 : 4 }}>
              <Button
                variant="primary"
                onClick={addOpt}
                style={{ fontSize: 12, padding: '6px 16px', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Plus size={13} />
                Add Optional
              </Button>
            </div>
          </div>

          {/* Footer */}
          <div style={{
            padding: '10px 18px', borderTop: '1px solid #e5e7eb',
            display: 'flex', justifyContent: 'flex-end', flexShrink: 0
          }}>
            <Button
              variant="outline"
              onClick={() => setOptModal(null)}
              style={{ fontSize: 13 }}>
              Close
            </Button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <div style={{ padding: '5px 20px 0' }}>
        {/* Top filters */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="form-group" style={{ width: 190, marginBottom: 0 }}>
            <label style={{ fontSize: 12, marginBottom: 4 }}>Class</label>
            <SearchableSelect
              value={selClass}
              options={classes.map(c => ({ value: c.id, label: c.name }))}
              placeholder="Select Class"
              onChange={setSelClass}
            />
          </div>
          <div className="form-group" style={{ width: 190, marginBottom: 0 }}>
            <label style={{ fontSize: 12, marginBottom: 4 }}>Section</label>
            <SearchableSelect
              value={selSection}
              options={sections.map(s => ({ value: s.id, label: s.name }))}
              placeholder={selClass && !classHasSections ? 'No sections for this class' : 'Select Section'}
              onChange={setSelSection}
              disabled={!!selClass && !classHasSections}
            />
          </div>
          <div className="form-group" style={{ width: 190, marginBottom: 0 }}>
            <label style={{ fontSize: 12, marginBottom: 4 }}>Shift</label>
            <SearchableSelect
              value={selShift}
              options={shifts.map(s => ({ value: s.id, label: s.name }))}
              placeholder="Select Shift"
              onChange={setSelShift}
            />
          </div>
          <Button variant="primary" onClick={handleSave}>Save</Button>
          <Button variant="danger" onClick={handleDelete} style={{ background: '#ef4444', color: '#fff' }}>
            Delete Class Schedule
          </Button>
        </div>

        {/* Schedule Grid */}
        {periods.length > 0 ? (
          <div style={{ overflowX: 'auto', overflowY: 'visible', marginBottom: 20 }}>
            <table style={{ borderCollapse: 'collapse', minWidth: 900, width: '100%', fontSize: 13, position: 'relative' }}>
              <thead>
                <tr>
                  <th rowSpan={2} style={thStyle}>DAYS / PERIOD</th>
                  {periods.map(p => (
                    <th key={p.id} colSpan={3} style={{ ...thStyle, borderBottom: '1px solid #e2e8f0' }}>
                      Period {p.period_no}
                      <div style={{ fontSize: 10, fontWeight: 400, color: '#94a3b8' }}>{p.start_time}–{p.end_time}</div>
                    </th>
                  ))}
                </tr>
                <tr>
                  {periods.map(p => (
                    <React.Fragment key={p.id}>
                      <th style={thStyle}>SUBJECT</th>
                      <th style={thStyle}>TEACHER</th>
                      <th style={thStyle}>OPT.</th>
                    </React.Fragment>
                  ))}
                </tr>
              </thead>
              <tbody>
                {/* All Day row */}
                <tr style={{ background: '#f8fafc' }}>
                  <td style={tdStyle}>
                    <span style={{ fontSize: 12.5, fontWeight: 600, color: '#475569' }}>All Day</span>
                  </td>
                  {periods.map(p => (
                    <td key={p.id} colSpan={3} style={{ ...tdStyle, textAlign: 'center' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                        <input type="checkbox" checked={!!allDay[p.id]} style={{ width: 15, height: 15 }}
                          onChange={e => handleAllDay(p.id, e.target.checked)} />
                        <span style={{ fontSize: 12.5 }}>All Day</span>
                      </label>
                    </td>
                  ))}
                </tr>
                {workingDays.map(day => (
                  <tr key={day}>
                    <td style={{ ...tdStyle, fontWeight: 600, color: '#374151', whiteSpace: 'nowrap' }}>{day}</td>
                    {periods.map(p => {
                      const key = cellKey(day, p.id);
                      const cell = schedule[key] || { subject_id: '', teacher_id: '', optionals: [] };
                      const used = usedSubjectsInDay(day, p.id);
                      const subjectOpts = subjects
                        .filter(s => !used.includes(s.id) || s.id === cell.subject_id)
                        .map(s => ({ value: s.id, label: s.name || s.subject_name }));
                      const teacherOpts = teachers.map(t => ({ value: t.id, label: `${t.first_name || ''} ${t.last_name || ''}`.trim() }));
                      return (
                        <React.Fragment key={p.id}>
                          <td style={{ ...tdStyle, minWidth: 180 }}>
                            <SearchableSelect
                              value={cell.subject_id || ''}
                              options={subjectOpts}
                              placeholder="Subject"
                              onChange={val => {
                                setCell(day, p.id, 'subject_id', val);
                                if (allDay[p.id]) {
                                  workingDays.forEach(d => { if (d !== day) setCell(d, p.id, 'subject_id', val); });
                                }
                              }}
                            />
                          </td>
                          <td style={{ ...tdStyle, minWidth: 180 }}>
                            <SearchableSelect
                              value={cell.teacher_id || ''}
                              options={teacherOpts}
                              placeholder="Teacher"
                              onChange={val => {
                                setCell(day, p.id, 'teacher_id', val);
                                if (allDay[p.id]) {
                                  workingDays.forEach(d => { if (d !== day) setCell(d, p.id, 'teacher_id', val); });
                                }
                              }}
                            />
                          </td>
                          <td style={{ ...tdStyle, textAlign: 'center' }}>
                            <button
                              onClick={() => setOptModal({ day, period_id: p.id, periodLabel: `Period ${p.period_no}` })}
                              title="Optional Subjects"
                              style={{
                                background: (cell.optionals || []).length > 0 ? 'var(--primary)' : '#e2e8f0',
                                color: (cell.optionals || []).length > 0 ? '#fff' : '#64748b',
                                border: 'none', borderRadius: 5, padding: '6px 10px',
                                fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap'
                              }}>
                              {(cell.optionals || []).length > 0 ? `${cell.optionals.length} Opt.` : '+ Opt.'}
                            </button>
                          </td>
                        </React.Fragment>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          selClass && sectionSatisfied
            ? <div style={{ padding: '30px 0', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
              Select a shift to load the schedule grid.
            </div>
            : <div style={{ padding: '30px 0', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
              Select Class and Section to begin.
            </div>
        )}
      </div>

      <OptionalModal />
      <AlertModal {...alert} onClose={() => setAlert({ show: false })} />
      <ConfirmModal isOpen={confirm.show} title={confirm.title} message={confirm.message} onConfirm={confirm.onConfirm} confirmLabel="Delete" onClose={() => setConfirm({ show: false })} />
    </>
  );
};

const thStyle = {
  background: '#f1f5f9',
  padding: '12px 14px',
  border: '1px solid #e2e8f0',
  fontWeight: 600,
  fontSize: 13,
  color: '#475569',
  textAlign: 'center',
  whiteSpace: 'nowrap',
};
const tdStyle = {
  padding: '10px 12px',
  border: '1px solid #e2e8f0',
  verticalAlign: 'middle',
};


// ════════════════════════════════════════════════════════════════════════════════
// PLACEHOLDER TABS (Assign Role & Schedule Report)
// ════════════════════════════════════════════════════════════════════════════════
const PlaceholderTab = ({ label }) => (
  <div style={{ padding: '40px 20px', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
    {label} — coming soon.
  </div>
);

// ════════════════════════════════════════════════════════════════════════════════
// ASSIGN ROLE PAGE
// ════════════════════════════════════════════════════════════════════════════════
const ASSIGN_ROLE_TABS = [
  { label: 'ASSIGN CLASS TEACHER', path: '/schedule/assign-role/class-teacher' },
  { label: 'ASSIGN HOD', path: '/schedule/assign-role/hod' },
  { label: 'COORDINATOR/INCHARGE', path: '/schedule/assign-role/coordinator' },
];

export const AssignRolePage = () => (
  <div className="module-container">
    <TabNavigation tabs={ASSIGN_ROLE_TABS} />
    <div className="sub-tab-content" style={{ padding: '5px 20px 0' }}>
      <Routes>
        <Route index element={<Navigate to="class-teacher" replace />} />
        <Route path="class-teacher" element={<PlaceholderTab label="Assign Class Teacher" />} />
        <Route path="hod" element={<PlaceholderTab label="Assign HOD" />} />
        <Route path="coordinator" element={<PlaceholderTab label="Coordinator / Incharge" />} />
      </Routes>
    </div>
  </div>
);

// ════════════════════════════════════════════════════════════════════════════════
// SCHEDULE REPORT PAGE
// ════════════════════════════════════════════════════════════════════════════════
const REPORT_TABS = [
  { label: 'CLASS WISE', path: '/schedule/report/class-wise' },
  { label: 'ALL CLASS SCHEDULE', path: '/schedule/report/all-class' },
  { label: 'TEACHER WISE SCHEDULE', path: '/schedule/report/teacher-wise' },
  { label: 'CLASS SCHEDULE STATUS', path: '/schedule/report/status' },
  { label: 'VACANT (FREE) TEACHER', path: '/schedule/report/vacant' },
  { label: 'HOD LIST', path: '/schedule/report/hod-list' },
];

export const ScheduleReportPage = () => (
  <div className="module-container">
    <TabNavigation tabs={REPORT_TABS} />
    <div className="sub-tab-content" style={{ padding: '5px 20px 0' }}>
      <Routes>
        <Route index element={<Navigate to="class-wise" replace />} />
        <Route path="class-wise" element={<PlaceholderTab label="Class Wise Schedule" />} />
        <Route path="all-class" element={<PlaceholderTab label="All Class Schedule" />} />
        <Route path="teacher-wise" element={<PlaceholderTab label="Teacher Wise Schedule" />} />
        <Route path="status" element={<PlaceholderTab label="Class Schedule Status" />} />
        <Route path="vacant" element={<PlaceholderTab label="Vacant (Free) Teacher" />} />
        <Route path="hod-list" element={<PlaceholderTab label="HOD List" />} />
      </Routes>
    </div>
  </div>
);

// ════════════════════════════════════════════════════════════════════════════════
// TAB 5 — TEACHER SCHEDULE
// ════════════════════════════════════════════════════════════════════════════════
const TeacherScheduleTab = () => {
  const [shifts, setShifts] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [selShift, setSelShift] = useState('');
  const [selDay, setSelDay] = useState('Sunday');
  const [grid, setGrid] = useState({}); // { `${teacher_id}_${period_id}`: { cs_key: '', subject_id: '', co_teacher_id: '' } }
  
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState({ show: false });
  const [confirm, setConfirm] = useState({ show: false });

  useEffect(() => {
    fetchShifts();
    fetchTeachers();
    fetchClassesAndSections();
    fetchSubjects();
  }, []);

  useEffect(() => {
    if (selShift && selDay) {
      fetchPeriods(selShift);
      fetchTeacherSchedule(selShift, selDay);
    } else {
      setPeriods([]);
      setGrid({});
    }
  }, [selShift, selDay]);

  const fetchShifts = async () => {
    try {
      const r = await fetch(`${API_URL}/api/class-shifts`, { headers: authH() });
      if (r.ok) setShifts(await r.json());
    } catch (e) { console.error(e); }
  };

  const fetchTeachers = async () => {
    try {
      const r = await fetch(`${API_URL}/api/teachers`, { headers: authH() });
      if (r.ok) {
        const data = await r.json();
        setTeachers((data || []).filter(t => (t.status || 'active') === 'active'));
      }
    } catch (e) { console.error(e); }
  };

  const fetchSubjects = async () => {
    try {
      const r = await fetch(`${API_URL}/api/subjects`, { headers: authH() });
      if (r.ok) setSubjects(await r.json());
    } catch (e) { console.error(e); }
  };

  const fetchClassesAndSections = async () => {
    try {
      const [cRes, sRes] = await Promise.all([
        fetch(`${API_URL}/api/classes`, { headers: authH() }),
        fetch(`${API_URL}/api/sections/assignments`, { headers: authH() }),
      ]);
      if (cRes.ok) setClasses(await cRes.json());
      if (sRes.ok) setSections(await sRes.json());
    } catch (e) { console.error(e); }
  };

  const fetchPeriods = async (shiftId) => {
    try {
      const r = await fetch(`${API_URL}/api/class-periods?shift_id=${shiftId}`, { headers: authH() });
      if (r.ok) {
        const data = await r.json();
        setPeriods((data || []).filter(p => !p.is_break));
      }
    } catch (e) { console.error(e); }
  };

  const fetchTeacherSchedule = async (shiftId, dayName) => {
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/api/class-schedules/by-shift?shift_id=${shiftId}&day_name=${dayName}`, { headers: authH() });
      if (r.ok) {
        const { entries = [], optionals = [] } = await r.json();
        const newGrid = {};

        // Populate main entries
        entries.forEach(e => {
          if (!e.teacher_id || !e.period_id) return;
          const key = `${e.teacher_id}_${e.period_id}`;
          const csKey = `${e.class_id}|${e.section_id || ''}`;
          newGrid[key] = {
            cs_key: csKey,
            subject_id: e.subject_id ? String(e.subject_id) : '',
            co_subject_id: ''
          };
        });

        // Populate optional / co-subjects
        optionals.forEach(opt => {
          if (!opt.period_id) return;
          const csKey = `${opt.class_id}|${opt.section_id || ''}`;
          Object.entries(newGrid).forEach(([k, v]) => {
            const [tId, pId] = k.split('_');
            if (pId === String(opt.period_id) && v.cs_key === csKey && opt.subject_id) {
              newGrid[k].co_subject_id = String(opt.subject_id);
            }
          });
        });

        setGrid(newGrid);
      }
    } catch (e) {
      console.error('fetchTeacherSchedule error:', e);
    } finally {
      setLoading(false);
    }
  };

  // Build list of Class-Section options
  const csOptions = useMemo(() => {
    const list = [];
    classes.forEach(c => {
      const classSecs = (sections || []).filter(s => String(s.class_id) === String(c.id));
      if (classSecs.length > 0) {
        const seenSecs = new Set();
        classSecs.forEach(s => {
          if (!s.section_id || seenSecs.has(s.section_id)) return;
          seenSecs.add(s.section_id);
          list.push({
            value: `${c.id}|${s.section_id}`,
            label: `${c.name}-${s.section_name}`,
            class_id: c.id,
            section_id: s.section_id,
          });
        });
      } else {
        // Class with no sections
        list.push({
          value: `${c.id}|`,
          label: c.name,
          class_id: c.id,
          section_id: null,
        });
      }
    });
    return list;
  }, [classes, sections]);

  // Handle Cell Value Change
  const updateCell = (teacherId, periodId, field, val) => {
    const key = `${teacherId}_${periodId}`;
    setGrid(prev => ({
      ...prev,
      [key]: {
        ...(prev[key] || { cs_key: '', subject_id: '', co_subject_id: '' }),
        [field]: val,
      }
    }));
  };

  // Save Schedule
  const handleSave = async () => {
    if (!selShift) {
      return setAlert({ show: true, title: 'Required', message: 'Please select a Shift first.', type: 'danger' });
    }
    setSaving(true);
    try {
      const r = await fetch(`${API_URL}/api/class-schedules/save-teacher-schedule`, {
        method: 'POST',
        headers: jsonH(),
        body: JSON.stringify({
          shift_id: selShift,
          day_name: selDay,
          grid
        })
      });
      if (r.ok) {
        setAlert({ show: true, title: 'Schedule Saved', message: 'Teacher schedule routine saved to database successfully.', type: 'success' });
      } else {
        const err = await r.json().catch(() => ({}));
        setAlert({ show: true, title: 'Error', message: err.error || 'Failed to save schedule', type: 'danger' });
      }
    } catch (e) {
      console.error('handleSave error:', e);
      setAlert({ show: true, title: 'Error', message: 'Network error while saving schedule.', type: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  // Delete / Reset Schedule Grid
  const handleDelete = () => {
    setConfirm({
      show: true,
      title: 'Clear Teacher Schedule',
      message: 'Are you sure you want to clear all assignments for the selected shift?',
      onConfirm: () => {
        setGrid({});
        setAlert({ show: true, title: 'Cleared', message: 'Schedule grid cleared.', type: 'success' });
      }
    });
  };

  return (
    <>
      <div style={{ padding: '5px 20px 0' }}>
        {/* Top filters */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="form-group" style={{ width: 190, marginBottom: 0 }}>
            <label style={{ fontSize: 12, marginBottom: 4 }}>Shift</label>
            <SearchableSelect
              value={selShift}
              options={shifts.map(s => ({ value: String(s.id), label: s.name }))}
              placeholder="Select Shift"
              onChange={val => setSelShift(val)}
            />
          </div>

          <div className="form-group" style={{ width: 190, marginBottom: 0 }}>
            <label style={{ fontSize: 12, marginBottom: 4 }}>Day</label>
            <SearchableSelect
              value={selDay}
              options={DAYS.map(d => ({ value: d, label: d }))}
              placeholder="Select Day"
              onChange={val => setSelDay(val)}
              hideSearch
            />
          </div>

          <Button variant="primary" onClick={handleSave} disabled={saving || !selShift}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
          <Button variant="danger" onClick={handleDelete} style={{ background: '#ef4444', color: '#fff' }}>
            Delete Teacher Schedule
          </Button>
        </div>

      {/* ── Table Schedule Grid (Teachers x Periods) ────────────────────────── */}
      {!selShift ? (
        <div style={{ padding: '50px', textAlign: 'center', color: '#94a3b8', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', fontSize: '13.5px' }}>
          Please select a <strong>Shift</strong> to load the teacher schedule matrix.
        </div>
      ) : periods.length === 0 ? (
        <div style={{ padding: '50px', textAlign: 'center', color: '#94a3b8', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', fontSize: '13.5px' }}>
          No non-break periods configured for this shift.
        </div>
      ) : (
        <div style={{ background: '#fff', border: '1.5px solid #cbd5e1', borderRadius: '8px', overflowX: 'auto' }}>
          <table style={{ width: '100%', minWidth: `${300 + periods.length * 200}px`, borderCollapse: 'collapse', fontSize: '12px' }}>
            <thead>
              <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #cbd5e1' }}>
                <th style={{ padding: '12px 16px', borderRight: '1px solid #cbd5e1', textAlign: 'left', minWidth: '220px', color: '#334155', fontWeight: 700, fontSize: '13px', position: 'sticky', left: 0, background: '#f1f5f9', zIndex: 4 }}>
                  Teacher Name
                </th>
                {periods.map(period => (
                  <th key={period.id} style={{ padding: '10px 12px', borderRight: '1px solid #cbd5e1', textAlign: 'center', minWidth: '200px', color: '#334155', fontWeight: 700 }}>
                    <div>{period.name || `Period ${period.period_no}`}</div>
                    <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 400, marginTop: '2px' }}>
                      {period.start_time?.substring(0, 5)} - {period.end_time?.substring(0, 5)}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {teachers.length === 0 ? (
                <tr>
                  <td colSpan={periods.length + 1} style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
                    No teachers found.
                  </td>
                </tr>
              ) : (
                teachers.map((teacher, tIdx) => (
                  <tr key={teacher.id} style={{ borderBottom: '1px solid #e2e8f0', background: tIdx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                    
                    {/* Teacher Name (Sticky Left Column) */}
                    <td style={{ padding: '12px 16px', borderRight: '1px solid #cbd5e1', fontWeight: '700', color: '#0f172a', position: 'sticky', left: 0, background: tIdx % 2 === 0 ? '#ffffff' : '#f8fafc', zIndex: 3 }}>
                      <div>{teacher.first_name} {teacher.last_name}</div>
                      <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 400, marginTop: '2px' }}>{teacher.employee_code || teacher.department || ''}</div>
                    </td>

                    {/* Period Cells */}
                    {periods.map(period => {
                      const cellKey = `${teacher.id}_${period.id}`;
                      const cellVal = grid[cellKey] || { cs_key: '', subject_id: '', co_subject_id: '' };

                      // CONFLICT PREVENTION LOGIC:
                      // Find all Class-Section keys assigned to ANY OTHER teacher in this same period column
                      const assignedInThisPeriod = new Set();
                      Object.entries(grid).forEach(([k, v]) => {
                        const [tId, pId] = k.split('_');
                        if (pId === String(period.id) && String(tId) !== String(teacher.id) && v.cs_key) {
                          assignedInThisPeriod.add(v.cs_key);
                        }
                      });

                      // Filter out Class-Sections already taken by another teacher in this period column
                      const filteredCsOptions = csOptions.filter(
                        opt => !assignedInThisPeriod.has(opt.value) || opt.value === cellVal.cs_key
                      );

                      const subjectOptions = subjects.map(sub => ({ value: String(sub.id), label: sub.subject_name }));

                      return (
                        <td key={period.id} style={{ padding: '8px 10px', borderRight: '1px solid #e2e8f0', verticalAlign: 'top' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            
                            {/* Class-Section Dropdown */}
                            <SearchableSelect
                              options={filteredCsOptions}
                              value={cellVal.cs_key}
                              onChange={val => updateCell(teacher.id, period.id, 'cs_key', val)}
                              placeholder="Assign Class-Sec"
                            />

                            {/* Main Subject Dropdown */}
                            {cellVal.cs_key && (
                              <SearchableSelect
                                options={subjectOptions}
                                value={cellVal.subject_id}
                                onChange={val => updateCell(teacher.id, period.id, 'subject_id', val)}
                                placeholder="Select Subject"
                              />
                            )}

                            {/* Optional Co-Subject Dropdown */}
                            {cellVal.cs_key && (
                              <SearchableSelect
                                options={subjectOptions.filter(sub => sub.value !== cellVal.subject_id)}
                                value={cellVal.co_subject_id}
                                onChange={val => updateCell(teacher.id, period.id, 'co_subject_id', val)}
                                placeholder="Opt. Co-Subject"
                              />
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        )}
      </div>

      <AlertModal {...alert} onClose={() => setAlert({ show: false })} />
      <ConfirmModal isOpen={confirm.show} title={confirm.title} message={confirm.message} onConfirm={confirm.onConfirm} confirmLabel="Delete" onClose={() => setConfirm({ show: false })} />
    </>
  );
};

// ════════════════════════════════════════════════════════════════════════════════
// MANAGE SCHEDULE PAGE (default export)
// ════════════════════════════════════════════════════════════════════════════════
const ManageSchedulePage = () => (
  <div className="module-container">
    <TabNavigation tabs={TABS} />
    <div className="sub-tab-content" style={{ padding: 0 }}>
      <Routes>
        <Route index element={<Navigate to="shift" replace />} />
        <Route path="shift" element={<ClassShiftTab />} />
        <Route path="periods" element={<PeriodManagementTab />} />
        <Route path="quota" element={<TeacherQuotaTab />} />
        <Route path="class-schedule" element={<ClassScheduleTab />} />
        <Route path="teacher-schedule" element={<TeacherScheduleTab />} />
      </Routes>
    </div>
  </div>
);

export default ManageSchedulePage;
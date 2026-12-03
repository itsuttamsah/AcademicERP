import { useState, useEffect, useCallback, useMemo } from 'react';
import { Save, Printer, Download, X } from 'lucide-react';
import html2pdf from 'html2pdf.js';
import API_URL, { resolveAssetUrl } from '../../config/api';
import { getAuthToken } from '../../utils/authUtils';
import SearchableSelect from '../../components/SearchableSelect';
import NepaliDatePicker from '../../components/NepaliDatePicker';
import TableControls from '../../components/TableControls';
import DataTable from '../../components/DataTable';
import ConfirmModal from '../../components/ConfirmModal';
import Button from '../../components/ui/Button';
import { useSchedule } from '../../context/ScheduleContext';
import './Transportation.css';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${getAuthToken()}`,
});

const emptyPass = {
  student_id: '',
  assignment_id: '',
  academic_year: '',
  pass_no: '',
  route_id: '',
  pickup_stop_id: '',
  service_type: 'Two-way',
  issue_date: '',
  valid_from: '',
  valid_until: '',
  pass_type: 'Monthly',
  status: 'Active',
  remarks: '',
};

const PASS_TYPES = ['Monthly', 'Quarterly', 'Annual'];

// ── Load /BusPass.png as base64 for html2canvas reliable rendering ─────────
let cachedBusPassBase64 = null;
async function getBusPassBase64() {
  if (cachedBusPassBase64) return cachedBusPassBase64;
  try {
    const res = await fetch('/BusPass.png');
    const blob = await res.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        cachedBusPassBase64 = reader.result;
        resolve(reader.result);
      };
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    return '/BusPass.png';
  }
}

// ── Build Bus Pass PDF HTML (A4 landscape, 4 per page 2×2, using BusPass.png template) ─
function buildBusPassPDF(passes, schoolInfo, activeYear, bgDataUrl = '/BusPass.png') {
  const schoolPhone = schoolInfo?.phone || schoolInfo?.contact || '';

  const renderPass = (pass) => {
    const classSec = [pass.class_name, pass.section_name].filter(Boolean).join('-');
    const photoSrc = pass.student_photo ? resolveAssetUrl(pass.student_photo) : null;
    const studentName = (pass.student_name || '').toUpperCase();
    const fatherName = (pass.father_name || '—').toUpperCase();
    const contactNo = pass.contact_no || schoolPhone || '—';
    const validUntil = pass.valid_until || (activeYear ? `${activeYear}-12-30` : '—');
    const pickupStop = (pass.pickup_stop_name || '—').toUpperCase();
    const dropoffStop = (pass.dropoff_stop_name || pass.pickup_stop_name || '—').toUpperCase();
    const busNo = (pass.bus_no || pass.route_code || '—').toUpperCase();

    return `
      <div class="pass-card" style="background-image: url('${bgDataUrl}');">
        <!-- Left Side: Student & Route Information -->
        <div class="pass-details-box">
          <table class="pass-info-table">
            <tr>
              <td class="pass-lbl">Name</td>
              <td class="pass-sep">:</td>
              <td class="pass-val">${studentName}</td>
            </tr>
            <tr>
              <td class="pass-lbl">Class</td>
              <td class="pass-sep">:</td>
              <td class="pass-val">${classSec.toUpperCase() || '—'}</td>
            </tr>
            <tr>
              <td class="pass-lbl">Father’s Name</td>
              <td class="pass-sep">:</td>
              <td class="pass-val">${fatherName}</td>
            </tr>
            <tr>
              <td class="pass-lbl">Contact No.</td>
              <td class="pass-sep">:</td>
              <td class="pass-val">${contactNo}</td>
            </tr>
            <tr>
              <td class="pass-lbl">Valid Up To</td>
              <td class="pass-sep">:</td>
              <td class="pass-val">${validUntil}</td>
            </tr>
            <tr>
              <td class="pass-lbl">Pick Up Stop</td>
              <td class="pass-sep">:</td>
              <td class="pass-val">${pickupStop}</td>
            </tr>
            <tr>
              <td class="pass-lbl">Drop Up Stop</td>
              <td class="pass-sep">:</td>
              <td class="pass-val">${dropoffStop}</td>
            </tr>
            <tr>
              <td class="pass-lbl">Bus No</td>
              <td class="pass-sep">:</td>
              <td class="pass-val">${busNo}</td>
            </tr>
          </table>
        </div>

        <!-- Right Side: Student Photo Box -->
        <div class="pass-photo-frame">
          ${photoSrc
            ? `<img src="${photoSrc}" alt="${pass.student_name || ''}" class="pass-student-img" crossorigin="anonymous" />`
            : `<div class="pass-photo-placeholder">
                 <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#008fa0" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                   <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                   <circle cx="12" cy="7" r="4"></circle>
                 </svg>
               </div>`
          }
        </div>
      </div>`;
  };

  const pages = [];
  for (let i = 0; i < passes.length; i += 4) {
    const chunk = passes.slice(i, i + 4);
    const isLast = (i + 4) >= passes.length;
    pages.push(`<div class="page" style="${isLast ? '' : 'page-break-after:always;'}">${chunk.map(renderPass).join('')}</div>`);
  }

  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Student Bus Passes</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
    body { background:#fff; font-family:Arial, Helvetica, sans-serif; }
    @page { size:A4 landscape; margin:0; }
    .page {
      width: 297mm;
      height: 210mm;
      overflow: hidden;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      grid-template-rows: repeat(2, 1fr);
      background: #fff;
      padding: 10mm 12mm;
      gap: 8mm 10mm;
      box-sizing: border-box;
      align-content: center;
      justify-items: center;
    }
    .pass-card {
      width: 132mm;
      height: 84mm;
      position: relative;
      background-size: 100% 100%;
      background-position: center;
      background-repeat: no-repeat;
      overflow: hidden;
      border-radius: 4px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.08);
    }
    .pass-details-box {
      position: absolute;
      left: 7%;
      top: 34%;
      width: 59%;
      bottom: 12%;
      display: flex;
      align-items: center;
    }
    .pass-info-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    .pass-info-table tr {
      height: 6.2mm;
    }
    .pass-info-table td {
      vertical-align: middle;
      padding: 0;
    }
    .pass-lbl {
      width: 32%;
      font-weight: 800;
      font-size: 8.5pt;
      color: #000;
      white-space: nowrap;
      font-family: Arial, Helvetica, sans-serif;
    }
    .pass-sep {
      width: 4%;
      font-weight: 800;
      font-size: 8.5pt;
      color: #000;
      text-align: center;
      font-family: Arial, Helvetica, sans-serif;
    }
    .pass-val {
      width: 64%;
      font-weight: 800;
      font-size: 8.5pt;
      color: #000;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      padding-left: 4px;
      font-family: Arial, Helvetica, sans-serif;
      letter-spacing: 0.2px;
    }
    .pass-photo-frame {
      position: absolute;
      right: 10.5%;
      top: 34.5%;
      width: 22.5%;
      height: 49%;
      border: 2px solid #008fa0;
      background: #fff;
      overflow: hidden;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .pass-student-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .pass-photo-placeholder {
      width: 100%;
      height: 100%;
      background: #f0fdfa;
      display: flex;
      align-items: center;
      justify-content: center;
    }
  </style></head><body>${pages.join('')}</body></html>`;
}

// ── Main Page Component ─────────────────────────────────────────────────────
const TransportPassPage = () => {
  const { activeYear, schoolInfo } = useSchedule();
  const [passes, setPasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [stops, setStops] = useState([]);
  const [assignments, setAssignments] = useState([]);

  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [message, setMessage] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyPass);

  const [deleteModal, setDeleteModal] = useState({ show: false, row: null });
  const [generating, setGenerating] = useState(false);
  const [showPdfPreview, setShowPdfPreview] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [pdfTitle, setPdfTitle] = useState('');

  const loadPasses = useCallback(async () => {
    try {
      const qs = activeYear ? `?academic_year=${encodeURIComponent(activeYear)}` : '';
      const res = await fetch(`${API_URL}/api/transportation/passes${qs}`, { headers: authHeaders() });
      if (res.ok) setPasses(await res.json());
    } catch (err) {
      console.error('Failed to load bus passes:', err);
    }
  }, [activeYear]);

  const loadMeta = useCallback(async () => {
    try {
      const qs = activeYear ? `?academic_year=${encodeURIComponent(activeYear)}` : '';
      const [sRes, rRes, aRes] = await Promise.all([
        fetch(`${API_URL}/api/students?status=all`, { headers: authHeaders() }),
        fetch(`${API_URL}/api/transportation/routes`, { headers: authHeaders() }),
        fetch(`${API_URL}/api/transportation/assignments${qs}`, { headers: authHeaders() }),
      ]);
      if (sRes.ok) setStudents(await sRes.json());
      if (rRes.ok) setRoutes(await rRes.json());
      if (aRes.ok) setAssignments(await aRes.json());
    } catch (err) {
      console.error('Failed to load meta:', err);
    }
  }, [activeYear]);

  const loadStops = useCallback(async (routeId) => {
    if (!routeId) { setStops([]); return; }
    try {
      const res = await fetch(`${API_URL}/api/transportation/routes/${routeId}/stops`, { headers: authHeaders() });
      if (res.ok) setStops(await res.json());
    } catch (err) {
      console.error('Failed to load stops:', err);
    }
  }, []);

  useEffect(() => { loadPasses(); }, [loadPasses]);
  useEffect(() => { loadMeta(); }, [loadMeta]);
  useEffect(() => { loadStops(form.route_id); }, [form.route_id, loadStops]);

  const setField = (key, val) => setForm(prev => ({ ...prev, [key]: val }));

  // ONLY students who are assigned to transport for the active academic year
  const assignedStudentOptions = useMemo(() => {
    const activeAssignments = assignments.filter(
      a => a.status === 'Active' && (!activeYear || a.academic_year === String(activeYear))
    );

    const map = new Map();
    activeAssignments.forEach(a => {
      const cls = [a.class_name, a.section_name].filter(Boolean).join('-');
      const details = [
        a.registration_no ? `Reg: ${a.registration_no}` : '',
        cls,
        a.route_name ? `Route: ${a.route_name}` : ''
      ].filter(Boolean).join(' · ');

      map.set(String(a.student_id), {
        value: String(a.student_id),
        label: `${a.student_name} (${details})`,
      });
    });

    // If editing a pass and the student isn't in activeAssignments, ensure they are selectable
    if (editingId && form.student_id && !map.has(String(form.student_id))) {
      const s = students.find(st => String(st.id) === String(form.student_id));
      if (s) {
        map.set(String(s.id), {
          value: String(s.id),
          label: `${s.first_name} ${s.last_name || ''} (${s.registration_no || ''})`,
        });
      }
    }

    return Array.from(map.values());
  }, [assignments, activeYear, editingId, form.student_id, students]);

  const routeOptions = useMemo(() =>
    routes.map(r => ({ value: String(r.id), label: `${r.route_name} (${r.route_code || ''})` })),
  [routes]);

  const stopOptions = useMemo(() =>
    stops.map(s => ({ value: String(s.id), label: s.stop_name })),
  [stops]);

  // Handle student select and auto-populate assignment info
  const handleStudentChange = (studentId) => {
    setForm(prev => {
      const updated = { ...prev, student_id: studentId, academic_year: String(activeYear || '') };
      const asgn = assignments.find(
        a => String(a.student_id) === String(studentId) && (!activeYear || a.academic_year === String(activeYear))
      );
      if (asgn) {
        updated.assignment_id = String(asgn.id);
        updated.route_id = String(asgn.route_id || '');
        updated.pickup_stop_id = String(asgn.pickup_stop_id || '');
        updated.service_type = asgn.service_type || 'Two-way';
      }
      return updated;
    });
  };

  const handleAddNew = () => {
    setForm({
      ...emptyPass,
      academic_year: String(activeYear || ''),
    });
    setEditingId(null);
    setShowForm(true);
    setMessage('');
  };

  const handleEdit = (row) => {
    setEditingId(row.id);
    setForm({
      student_id: String(row.student_id || ''),
      assignment_id: String(row.assignment_id || ''),
      academic_year: row.academic_year || String(activeYear || ''),
      pass_no: row.pass_no || '',
      route_id: String(row.route_id || ''),
      pickup_stop_id: String(row.pickup_stop_id || ''),
      service_type: row.service_type || 'Two-way',
      issue_date: row.issue_date || '',
      valid_from: row.valid_from || '',
      valid_until: row.valid_until || '',
      pass_type: row.pass_type || 'Monthly',
      status: row.status || 'Active',
      remarks: row.remarks || '',
    });
    setShowForm(true);
    setMessage('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const yearToSave = form.academic_year || String(activeYear || '');
    if (!form.student_id || !form.valid_from || !form.valid_until) {
      setMessage('Student, Valid From, and Valid Until dates are required.');
      return;
    }

    const payload = { ...form, academic_year: yearToSave };
    const url = editingId ? `${API_URL}/api/transportation/passes/${editingId}` : `${API_URL}/api/transportation/passes`;
    try {
      const res = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(data.error || 'Failed to save bus pass.');
        return;
      }
      setShowForm(false);
      setEditingId(null);
      setForm(emptyPass);
      loadPasses();
    } catch (err) {
      setMessage('Network error. Failed to save bus pass.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteModal.row?.id) return;
    try {
      const res = await fetch(`${API_URL}/api/transportation/passes/${deleteModal.row.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      setDeleteModal({ show: false, row: null });
      if (res.ok) loadPasses();
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  // ── Generate Bus Pass PDF (same pattern as AdmitCard) ─────────────────────
  const handlePrintPass = async (singlePass = null) => {
    const passList = singlePass ? [singlePass] : passes.filter(p => p.status === 'Active');
    if (passList.length === 0) { alert('No bus passes to print.'); return; }
    setGenerating(true);
    try {
      const bgDataUrl = await getBusPassBase64();
      const htmlContent = buildBusPassPDF(passList, schoolInfo, activeYear, bgDataUrl);
      const wrapper = document.createElement('div');
      wrapper.style.cssText = 'visibility:hidden;overflow:hidden;height:0;';
      const container = document.createElement('div');
      container.style.cssText = 'visibility:visible;';
      container.innerHTML = htmlContent;
      wrapper.appendChild(container);
      document.body.appendChild(wrapper);
      const savedX = window.scrollX, savedY = window.scrollY;
      const blob = await html2pdf()
        .set({
          margin: 0,
          filename: singlePass
            ? `Bus_Pass_${(singlePass.student_name || 'pass').replace(/\s/g, '_')}.pdf`
            : `Bus_Passes_${activeYear || ''}.pdf`,
          image: { type: 'jpeg', quality: 1 },
          html2canvas: { scale: 3, useCORS: true, logging: false, scrollX: 0, scrollY: 0 },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
          pagebreak: { mode: 'css' },
        })
        .from(container)
        .outputPdf('blob');
      window.scrollTo(savedX, savedY);
      document.body.removeChild(wrapper);
      const url = URL.createObjectURL(blob);
      setPdfUrl(url);
      setPdfTitle(singlePass ? `Bus Pass — ${singlePass.student_name}` : `All Active Bus Passes — ${activeYear || ''}`);
      setShowPdfPreview(true);
    } catch (err) {
      console.error('PDF generation error:', err);
      alert('Failed to generate PDF. Please try again.');
    }
    setGenerating(false);
  };

  const closePdf = () => {
    setShowPdfPreview(false);
    if (pdfUrl?.startsWith('blob:')) URL.revokeObjectURL(pdfUrl);
    setPdfUrl(null);
  };

  const filtered = useMemo(() =>
    passes.filter(p =>
      `${p.student_name || ''} ${p.registration_no || ''} ${p.pass_no || ''} ${p.route_name || ''} ${p.class_name || ''}`
        .toLowerCase()
        .includes(search.toLowerCase())
    ),
  [passes, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / entries));
  const rows = filtered.slice((currentPage - 1) * entries, currentPage * entries);

  const columns = [
    {
      key: 'pass_no',
      label: 'PASS NO.',
      width: 140,
      render: (row) => <strong style={{ color: '#0f766e' }}>{row.pass_no}</strong>,
    },
    {
      key: 'student_name',
      label: 'STUDENT',
      width: 220,
      render: (row) => (
        <div>
          <strong style={{ color: '#0f172a' }}>{row.student_name}</strong>
          {row.registration_no && (
            <div style={{ fontSize: 11, color: '#64748b' }}>Reg: {row.registration_no}</div>
          )}
        </div>
      ),
    },
    {
      key: 'class_section',
      label: 'CLASS',
      width: 110,
      render: (row) => (row.class_name ? `${row.class_name}${row.section_name ? `-${row.section_name}` : ''}` : '-'),
    },
    {
      key: 'route_name',
      label: 'ROUTE / STOP',
      render: (row) => (
        <div>
          <div style={{ fontWeight: 500 }}>{row.route_name || '-'}</div>
          {row.pickup_stop_name && (
            <div style={{ fontSize: 11, color: '#64748b' }}>Stop: {row.pickup_stop_name}</div>
          )}
        </div>
      ),
    },
    { key: 'service_type', label: 'SERVICE', width: 100 },
    { key: 'pass_type', label: 'TYPE', width: 100 },
    { key: 'valid_from', label: 'VALID FROM', width: 115 },
    { key: 'valid_until', label: 'VALID UNTIL', width: 115 },
    {
      key: 'status',
      label: 'STATUS',
      width: 110,
      align: 'center',
      render: (row) => (
        <span className={`status-badge ${row.status === 'Active' ? 'active' : 'inactive'}`}>
          {row.status}
        </span>
      ),
    },
  ];

  // Form View: Dedicated form page matching StudentAssignmentFormPage & VehicleExpensePage
  if (showForm) {
    return (
      <div className="module-container transportation-page">
        <div className="form-section transportation-form-page">
          <form onSubmit={handleSave}>
            <div className="form-row">
              <div className="form-group" style={{ flex: 2 }}>
                <label>Assigned Transport Student<span className="req">*</span></label>
                <SearchableSelect
                  options={assignedStudentOptions}
                  value={String(form.student_id)}
                  onChange={handleStudentChange}
                  placeholder={
                    assignedStudentOptions.length > 0
                      ? 'Select Student (Enrolled in Bus Service)'
                      : `No active bus assignments found for year ${activeYear || ''}`
                  }
                />
              </div>

              <div className="form-group" style={{ flex: 1 }}>
                <label>Pass No. <span style={{ color: '#64748b', fontWeight: 400 }}>(Auto-generated if blank)</span></label>
                <input
                  placeholder="e.g. BP-00001"
                  value={form.pass_no}
                  onChange={(e) => setField('pass_no', e.target.value)}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Route</label>
                <SearchableSelect
                  options={[{ value: '', label: '— Select Route —' }, ...routeOptions]}
                  value={String(form.route_id || '')}
                  onChange={(v) => {
                    setField('route_id', v);
                    setField('pickup_stop_id', '');
                  }}
                  placeholder="Select Route"
                />
              </div>

              <div className="form-group">
                <label>Pickup Stop</label>
                <SearchableSelect
                  options={[{ value: '', label: '— Select Stop —' }, ...stopOptions]}
                  value={String(form.pickup_stop_id || '')}
                  onChange={(v) => setField('pickup_stop_id', v)}
                  placeholder="Select Pickup Stop"
                />
              </div>

              <div className="form-group">
                <label>Service Type</label>
                <SearchableSelect
                  options={['Two-way', 'One-way'].map((v) => ({ value: v, label: v }))}
                  value={form.service_type}
                  onChange={(v) => setField('service_type', v)}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Pass Type</label>
                <SearchableSelect
                  options={PASS_TYPES.map((t) => ({ value: t, label: t }))}
                  value={form.pass_type}
                  onChange={(v) => setField('pass_type', v)}
                />
              </div>

              <div className="form-group">
                <label>Issue Date</label>
                <NepaliDatePicker
                  value={form.issue_date}
                  onChange={(v) => setField('issue_date', v)}
                />
              </div>

              <div className="form-group">
                <label>Valid From<span className="req">*</span></label>
                <NepaliDatePicker
                  value={form.valid_from}
                  onChange={(v) => setField('valid_from', v)}
                />
              </div>

              <div className="form-group">
                <label>Valid Until<span className="req">*</span></label>
                <NepaliDatePicker
                  value={form.valid_until}
                  onChange={(v) => setField('valid_until', v)}
                />
              </div>
            </div>

            <div className="form-row">
              {editingId && (
                <div className="form-group" style={{ maxWidth: 220 }}>
                  <label>Status</label>
                  <SearchableSelect
                    options={['Active', 'Expired', 'Cancelled', 'Lost'].map((s) => ({ value: s, label: s }))}
                    value={form.status}
                    onChange={(v) => setField('status', v)}
                  />
                </div>
              )}

              <div className="form-group" style={{ flex: 1 }}>
                <label>Remarks</label>
                <input
                  placeholder="Optional notes or remarks"
                  value={form.remarks}
                  onChange={(e) => setField('remarks', e.target.value)}
                />
              </div>
            </div>

            {message && (
              <div style={{ marginBottom: 12, color: '#dc2626', fontSize: 13, fontWeight: 500 }}>
                {message}
              </div>
            )}

            <div className="form-btn-row">
              <button
                type="button"
                className="btn btn-success"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  setForm(emptyPass);
                }}
              >
                Back To List
              </button>
              <Button type="button" variant="outline" onClick={() => setForm({ ...emptyPass, academic_year: String(activeYear || '') })}>
                Reset
              </Button>
              <Button type="submit" variant="primary">
                <Save size={14} /> {editingId !== null ? 'Update Pass' : 'Issue Pass'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // ── Table + PDF Preview View (like AdmitCard) ───────────────────────────────
  return (
    <div className="module-container transportation-page">
      <div className="sub-tab-content transportation-content">
        <TableControls
          addButtonLabel="+ Issue Bus Pass"
          onAddClick={handleAddNew}
          searchValue={search}
          onSearchChange={(val) => { setSearch(val); setCurrentPage(1); }}
          showEntries={entries}
          onEntriesChange={(val) => { setEntries(val); setCurrentPage(1); }}
          data={filtered}
          columns={columns}
          title="Student_Bus_Passes"
        />

        {/* Print All Active Passes button row */}
        {passes.filter(p => p.status === 'Active').length > 0 && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10, marginTop: -6 }}>
            <button
              className="btn btn-success"
              style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}
              onClick={() => handlePrintPass(null)}
              disabled={generating}
            >
              <Printer size={14} />
              {generating ? 'Generating PDF...' : `Print All Active Passes (${passes.filter(p => p.status === 'Active').length})`}
            </button>
          </div>
        )}

        <DataTable
          columns={columns}
          rows={rows}
          onEdit={handleEdit}
          onDelete={(row) => setDeleteModal({ show: true, row })}
          extraActions={[
            {
              label: generating ? 'Generating...' : 'Print Pass',
              icon: <Printer size={13} />,
              onClick: (row) => handlePrintPass(row),
            },
          ]}
          totalCount={filtered.length}
          pagination={{
            current: currentPage,
            total: totalPages,
            perPage: entries,
            onChange: setCurrentPage,
          }}
          stickyHeader={true}
          stickyTop="calc(var(--app-header-height) + 40px)"
        />

        {/* Embedded PDF Preview — identical pattern to AdmitCard */}
        {showPdfPreview && pdfUrl && (
          <div style={{ marginTop: 24, border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
            {/* Dark header bar */}
            <div style={{ background: '#0f172a', color: '#fff', padding: '12px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1 }}>
                <div
                  onClick={closePdf}
                  style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: '50%', background: 'rgba(255,255,255,0.1)' }}
                >
                  <X size={16} />
                </div>
                <span style={{ fontWeight: 600, fontSize: 15 }}>{pdfTitle}</span>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  onClick={() => { const a = document.createElement('a'); a.href = pdfUrl; a.download = pdfTitle.replace(/[^a-z0-9]/gi, '_') + '.pdf'; a.click(); }}
                  style={pdfBtnStyle}
                >
                  <Download size={14} /> Download PDF
                </button>
                <button
                  onClick={() => window.open(pdfUrl, '_blank')}
                  style={{ ...pdfBtnStyle, background: '#0ea5e9' }}
                >
                  <Printer size={14} /> Print Now
                </button>
              </div>
            </div>
            {/* Iframe viewport */}
            <div style={{ height: 680, background: '#334155' }}>
              <iframe src={pdfUrl} style={{ width: '100%', height: '100%', border: 'none' }} title="Bus Pass PDF" />
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={deleteModal.show}
        onClose={() => setDeleteModal({ show: false, row: null })}
        onConfirm={confirmDelete}
        title="Delete Bus Pass"
        message={`Are you sure you want to delete bus pass "${deleteModal.row?.pass_no || ''}" for student "${deleteModal.row?.student_name || ''}"?`}
        type="danger"
        confirmLabel="Delete Now"
      />
    </div>
  );
};

const pdfBtnStyle = {
  display: 'flex', alignItems: 'center', gap: 8,
  padding: '6px 14px', borderRadius: 4, border: '1px solid rgba(255,255,255,0.2)',
  color: '#fff', fontSize: 12.5, fontWeight: 600, cursor: 'pointer',
  background: 'rgba(255,255,255,0.1)',
};

export default TransportPassPage;

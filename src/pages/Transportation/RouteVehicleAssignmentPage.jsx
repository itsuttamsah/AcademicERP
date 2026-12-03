import React, { useEffect, useState, useMemo } from 'react';
import { Plus, Save } from 'lucide-react';
import API_URL from '../../config/api';
import { getAuthToken } from '../../utils/authUtils';
import SearchableSelect from '../../components/SearchableSelect';
import TableControls from '../../components/TableControls';
import DataTable from '../../components/DataTable';
import ConfirmModal from '../../components/ConfirmModal';
import Button from '../../components/ui/Button';
import './Transportation.css';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${getAuthToken()}`,
});

const emptyForm = {
  route_id: '',
  vehicle_id: '',
  driver_id: '',
  helper_id: '',
  status: 'Active',
  remarks: '',
};

const RouteVehicleAssignmentPage = () => {
  const [assignments, setAssignments] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [staff, setStaff] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editIndex, setEditIndex] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [message, setMessage] = useState('');
  const [modal, setModal] = useState({
    show: false,
    row: null,
  });

  const loadData = async () => {
    try {
      const [aRes, rRes, vRes, sRes] = await Promise.all([
        fetch(`${API_URL}/api/transportation/route-assignments`, { headers: authHeaders() }),
        fetch(`${API_URL}/api/transportation/routes`, { headers: authHeaders() }),
        fetch(`${API_URL}/api/transportation/vehicles`, { headers: authHeaders() }),
        fetch(`${API_URL}/api/teachers?status=active`, { headers: authHeaders() }),
      ]);
      if (aRes.ok) setAssignments(await aRes.json());
      if (rRes.ok) setRoutes(await rRes.json());
      if (vRes.ok) setVehicles(await vRes.json());
      if (sRes.ok) setStaff(await sRes.json());
    } catch (err) {
      console.error('Failed to load route assignments:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const setField = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  const handleAddNew = () => {
    setForm(emptyForm);
    setEditIndex(null);
    setShowForm(true);
    setMessage('');
  };

  const handleEdit = (row) => {
    setForm({
      route_id: String(row.route_id || ''),
      vehicle_id: String(row.vehicle_id || ''),
      driver_id: row.driver_id ? String(row.driver_id) : '',
      helper_id: row.helper_id ? String(row.helper_id) : '',
      status: row.status || 'Active',
      remarks: row.remarks || '',
    });
    setEditIndex(row.id);
    setShowForm(true);
    setMessage('');
  };

  const handleDelete = (row) => {
    setModal({
      show: true,
      row,
    });
  };

  const confirmDelete = async () => {
    if (!modal.row?.id) return;
    try {
      const res = await fetch(`${API_URL}/api/transportation/route-assignments/${modal.row.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (res.ok) {
        setAssignments((prev) => prev.filter((a) => a.id !== modal.row.id));
      }
    } catch (err) {
      console.error('Delete failed:', err);
    } finally {
      setModal({ show: false, row: null });
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.route_id || !form.vehicle_id) {
      setMessage('Please select both a route and a vehicle.');
      return;
    }

    try {
      const url = editIndex
        ? `${API_URL}/api/transportation/route-assignments/${editIndex}`
        : `${API_URL}/api/transportation/route-assignments`;
      const res = await fetch(url, {
        method: editIndex ? 'PUT' : 'POST',
        headers: authHeaders(),
        body: JSON.stringify(form),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(result.error || 'Could not save assignment.');
        return;
      }

      setShowForm(false);
      setEditIndex(null);
      setForm(emptyForm);
      loadData();
    } catch (err) {
      setMessage(err.message || 'Failed to save route assignment.');
    }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return assignments.filter((a) =>
      `${a.route_name || ''} ${a.route_code || ''} ${a.vehicle_no || ''} ${a.vehicle_model || ''} ${a.driver_name || ''} ${a.helper_name || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [assignments, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / entries));
  const displayedRows = filtered.slice((currentPage - 1) * entries, currentPage * entries);

  const routeOpts = routes.map((r) => ({
    value: String(r.id),
    label: `${r.route_name} (${r.route_code})`,
  }));

  const vehicleOpts = vehicles
    .filter((v) => v.status !== 'Retired')
    .map((v) => ({
      value: String(v.id),
      label: `${v.vehicle_no}${v.model ? ` — ${v.model}` : ''} (${v.status})`,
    }));

  const driversList = useMemo(() => {
    const matched = staff.filter((s) =>
      /driver/i.test(`${s.designation || ''} ${s.department || ''}`)
    );
    if (matched.length > 0) return matched;
    const nonTeaching = staff.filter((s) => String(s.is_teaching || '').toLowerCase() === 'no');
    return nonTeaching.length > 0 ? nonTeaching : staff;
  }, [staff]);

  const driverOpts = useMemo(() => [
    { value: '', label: '— None —' },
    ...driversList.map((s) => ({
      value: String(s.id),
      label: `${s.first_name || ''} ${s.last_name || ''}`.trim(),
    })),
  ], [driversList]);

  const helpersList = useMemo(() => {
    const matched = staff.filter((s) =>
      /helper|conductor|cleaner|attendant/i.test(`${s.designation || ''} ${s.department || ''}`)
    );
    if (matched.length > 0) return matched;
    const nonTeaching = staff.filter((s) => String(s.is_teaching || '').toLowerCase() === 'no');
    return nonTeaching.length > 0 ? nonTeaching : staff;
  }, [staff]);

  const helperOpts = useMemo(() => [
    { value: '', label: '— None —' },
    ...helpersList.map((s) => ({
      value: String(s.id),
      label: `${s.first_name || ''} ${s.last_name || ''}`.trim(),
    })),
  ], [helpersList]);

  const columns = [
    {
      key: 'route_name',
      label: 'ROUTE',
      width: 220,
      render: (row) => (
        <div>
          <strong style={{ color: '#0f172a' }}>{row.route_name}</strong>
          <div style={{ fontSize: 11, color: '#64748b' }}>{row.route_code}</div>
        </div>
      ),
    },
    {
      key: 'vehicle_no',
      label: 'VEHICLE',
      width: 200,
      render: (row) => (
        <div>
          <strong style={{ color: '#0f172a' }}>{row.vehicle_no}</strong>
          {row.vehicle_model && (
            <span style={{ fontSize: 12, color: '#475569' }}> — {row.vehicle_model}</span>
          )}
          <div style={{ fontSize: 11, color: '#64748b' }}>
            Capacity: {row.capacity ? `${row.capacity} seats` : '-'}
          </div>
        </div>
      ),
    },
    {
      key: 'driver_name',
      label: 'DRIVER',
      width: 190,
      render: (row) => (
        <div>
          <div style={{ fontWeight: 500 }}>{row.driver_name?.trim() || '—'}</div>
          {row.driver_contact && (
            <div style={{ fontSize: 11, color: '#64748b' }}>{row.driver_contact}</div>
          )}
        </div>
      ),
    },
    {
      key: 'helper_name',
      label: 'HELPER / CONDUCTOR',
      width: 170,
      render: (row) => row.helper_name?.trim() || '—',
    },
    {
      key: 'assigned_students',
      label: 'STUDENTS',
      align: 'center',
      width: 100,
      render: (row) => (
        <span style={{ fontWeight: 600, color: '#0f766e' }}>{row.assigned_students || 0}</span>
      ),
    },
    {
      key: 'status',
      label: 'STATUS',
      align: 'center',
      width: 110,
      render: (row) => (
        <span className={`status-badge ${row.status === 'Active' ? 'active' : 'inactive'}`}>
          {row.status}
        </span>
      ),
    },
  ];

  if (showForm) {
    return (
      <div className="module-container transportation-page">
        <div className="form-section transportation-form-page">
          <form onSubmit={handleSave}>
            <div className="form-row">
              <div className="form-group">
                <label>
                  Route<span className="req">*</span>
                </label>
                <SearchableSelect
                  options={routeOpts}
                  value={form.route_id}
                  onChange={(v) => setField('route_id', v)}
                  placeholder="Select Route"
                />
              </div>

              <div className="form-group">
                <label>
                  Vehicle<span className="req">*</span>
                </label>
                <SearchableSelect
                  options={vehicleOpts}
                  value={form.vehicle_id}
                  onChange={(v) => setField('vehicle_id', v)}
                  placeholder="Select Vehicle"
                />
              </div>

              <div className="form-group">
                <label>Status</label>
                <SearchableSelect
                  options={['Active', 'Inactive'].map((v) => ({ value: v, label: v }))}
                  value={form.status}
                  onChange={(v) => setField('status', v)}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Driver</label>
                <SearchableSelect
                  options={driverOpts}
                  value={form.driver_id}
                  onChange={(v) => setField('driver_id', v)}
                  placeholder="Select Driver (optional)"
                />
              </div>

              <div className="form-group">
                <label>Helper / Conductor</label>
                <SearchableSelect
                  options={helperOpts}
                  value={form.helper_id}
                  onChange={(v) => setField('helper_id', v)}
                  placeholder="Select Helper (optional)"
                />
              </div>
            </div>

            <div className="form-group">
              <label>Remarks</label>
              <textarea
                rows={2}
                value={form.remarks}
                onChange={(e) => setField('remarks', e.target.value)}
                placeholder="Optional notes or remarks regarding this route-vehicle assignment"
              />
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
                  setEditIndex(null);
                  setForm(emptyForm);
                }}
              >
                Back To List
              </button>
              <Button type="button" variant="outline" onClick={() => setForm(emptyForm)}>
                Reset
              </Button>
              <Button type="submit" variant="primary">
                <Save size={14} /> {editIndex !== null ? 'Update' : 'Save'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="module-container transportation-page">
      <div className="sub-tab-content transportation-content">
        <div className="transportation-table-controls">
          <TableControls
            addButtonLabel="+ Add Assignment"
            onAddClick={handleAddNew}
            searchValue={search}
            onSearchChange={(val) => {
              setSearch(val);
              setCurrentPage(1);
            }}
            showEntries={entries}
            onEntriesChange={(val) => {
              setEntries(val);
              setCurrentPage(1);
            }}
            data={filtered}
            columns={columns}
            title="Route_Vehicle_Setup"
          />
        </div>

        <DataTable
          columns={columns}
          rows={displayedRows}
          onEdit={handleEdit}
          onDelete={handleDelete}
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
      </div>

      <ConfirmModal
        isOpen={modal.show}
        onClose={() => setModal({ show: false, row: null })}
        onConfirm={confirmDelete}
        title="Remove Route Assignment"
        message={`Are you sure you want to remove the assignment for route "${modal.row?.route_name || ''}" with vehicle "${modal.row?.vehicle_no || ''}"?`}
        type="danger"
        confirmLabel="Remove Now"
      />
    </div>
  );
};

export default RouteVehicleAssignmentPage;

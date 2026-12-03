import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Plus, Save } from 'lucide-react';
import API_URL from '../../config/api';
import { getAuthToken } from '../../utils/authUtils';
import SearchableSelect from '../../components/SearchableSelect';
import NepaliDatePicker from '../../components/NepaliDatePicker';
import TableControls from '../../components/TableControls';
import DataTable from '../../components/DataTable';
import ConfirmModal from '../../components/ConfirmModal';
import Button from '../../components/ui/Button';
import './Transportation.css';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${getAuthToken()}`,
});

const blankMaint = {
  vehicle_id: '',
  service_date: '',
  service_type: '',
  odometer_reading: '',
  service_center: '',
  cost: '',
  description: '',
  invoice_no: '',
  status: 'Completed',
};

const blankFuel = {
  vehicle_id: '',
  log_date: '',
  fuel_type: 'Diesel',
  quantity_liters: '',
  rate_per_liter: '',
  total_cost: '',
  odometer_reading: '',
  fuel_station: '',
  slip_no: '',
  remarks: '',
};

const SERVICE_TYPES = [
  'Oil Change',
  'Tyre Change',
  'Brake Service',
  'Engine Repair',
  'Battery Replacement',
  'Body Repair',
  'Washing/Cleaning',
  'General Servicing',
  'Inspection',
  'Other',
];

const FUEL_TYPES = ['Diesel', 'Petrol', 'CNG', 'Electric'];

const VehicleExpensePage = () => {
  const [tab, setTab] = useState('maintenance'); // 'maintenance' | 'fuel'
  const [vehicles, setVehicles] = useState([]);
  const [filterVehicle, setFilterVehicle] = useState('');

  // Maintenance state
  const [maintenanceLogs, setMaintenanceLogs] = useState([]);
  const [maintForm, setMaintForm] = useState(blankMaint);
  const [editingMaintId, setEditingMaintId] = useState(null);
  const [showMaintForm, setShowMaintForm] = useState(false);

  // Fuel state
  const [fuelLogs, setFuelLogs] = useState([]);
  const [fuelForm, setFuelForm] = useState(blankFuel);
  const [editingFuelId, setEditingFuelId] = useState(null);
  const [showFuelForm, setShowFuelForm] = useState(false);

  // Shared table state
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [message, setMessage] = useState('');
  const [modal, setModal] = useState({ show: false, row: null, type: 'maintenance' });

  const loadVehicles = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/transportation/vehicles`, { headers: authHeaders() });
      if (res.ok) setVehicles(await res.json());
    } catch (err) {
      console.error('Failed to load vehicles:', err);
    }
  }, []);

  const loadMaintenance = useCallback(async () => {
    try {
      const qs = filterVehicle ? `?vehicle_id=${filterVehicle}` : '';
      const res = await fetch(`${API_URL}/api/transportation/maintenance${qs}`, { headers: authHeaders() });
      if (res.ok) setMaintenanceLogs(await res.json());
    } catch (err) {
      console.error('Failed to load maintenance logs:', err);
    }
  }, [filterVehicle]);

  const loadFuel = useCallback(async () => {
    try {
      const qs = filterVehicle ? `?vehicle_id=${filterVehicle}` : '';
      const res = await fetch(`${API_URL}/api/transportation/fuel${qs}`, { headers: authHeaders() });
      if (res.ok) setFuelLogs(await res.json());
    } catch (err) {
      console.error('Failed to load fuel logs:', err);
    }
  }, [filterVehicle]);

  useEffect(() => { loadVehicles(); }, [loadVehicles]);
  useEffect(() => { loadMaintenance(); }, [loadMaintenance]);
  useEffect(() => { loadFuel(); }, [loadFuel]);

  const vehicleOptsWithAll = useMemo(() => [
    { value: '', label: 'All Vehicles' },
    ...vehicles.filter((v) => v.status !== 'Retired').map((v) => ({
      value: String(v.id),
      label: `${v.vehicle_no}${v.model ? ` — ${v.model}` : ''}`,
    })),
  ], [vehicles]);

  const vehicleSelectOptions = useMemo(() =>
    vehicles.filter((v) => v.status !== 'Retired').map((v) => ({
      value: String(v.id),
      label: `${v.vehicle_no}${v.model ? ` — ${v.model}` : ''}`,
    })),
  [vehicles]);

  // Maintenance handlers
  const handleAddMaintenance = () => {
    setMaintForm({ ...blankMaint, vehicle_id: filterVehicle || '' });
    setEditingMaintId(null);
    setShowMaintForm(true);
    setMessage('');
  };

  const handleEditMaintenance = (row) => {
    setMaintForm({
      vehicle_id: String(row.vehicle_id || ''),
      service_date: row.service_date || '',
      service_type: row.service_type || '',
      odometer_reading: row.odometer_reading !== null && row.odometer_reading !== undefined ? String(row.odometer_reading) : '',
      service_center: row.service_center || '',
      cost: row.cost !== null && row.cost !== undefined ? String(row.cost) : '',
      description: row.description || '',
      invoice_no: row.invoice_no || '',
      status: row.status || 'Completed',
    });
    setEditingMaintId(row.id);
    setShowMaintForm(true);
    setMessage('');
  };

  const saveMaintenance = async (e) => {
    e.preventDefault();
    if (!maintForm.vehicle_id || !maintForm.service_date || !maintForm.service_type) {
      setMessage('Please fill in all required fields (Vehicle, Service Date, Service Type).');
      return;
    }
    try {
      const url = editingMaintId
        ? `${API_URL}/api/transportation/maintenance/${editingMaintId}`
        : `${API_URL}/api/transportation/maintenance`;
      const res = await fetch(url, {
        method: editingMaintId ? 'PUT' : 'POST',
        headers: authHeaders(),
        body: JSON.stringify(maintForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(data.error || 'Failed to save maintenance log.');
        return;
      }
      setShowMaintForm(false);
      setEditingMaintId(null);
      setMaintForm(blankMaint);
      loadMaintenance();
    } catch (err) {
      setMessage(err.message || 'Error saving maintenance log.');
    }
  };

  // Fuel handlers
  const handleAddFuel = () => {
    setFuelForm({ ...blankFuel, vehicle_id: filterVehicle || '' });
    setEditingFuelId(null);
    setShowFuelForm(true);
    setMessage('');
  };

  const handleEditFuel = (row) => {
    setFuelForm({
      vehicle_id: String(row.vehicle_id || ''),
      log_date: row.log_date || '',
      fuel_type: row.fuel_type || 'Diesel',
      quantity_liters: row.quantity_liters !== null && row.quantity_liters !== undefined ? String(row.quantity_liters) : '',
      rate_per_liter: row.rate_per_liter !== null && row.rate_per_liter !== undefined ? String(row.rate_per_liter) : '',
      total_cost: row.total_cost !== null && row.total_cost !== undefined ? String(row.total_cost) : '',
      odometer_reading: row.odometer_reading !== null && row.odometer_reading !== undefined ? String(row.odometer_reading) : '',
      fuel_station: row.fuel_station || '',
      slip_no: row.slip_no || '',
      remarks: row.remarks || '',
    });
    setEditingFuelId(row.id);
    setShowFuelForm(true);
    setMessage('');
  };

  const saveFuel = async (e) => {
    e.preventDefault();
    if (!fuelForm.vehicle_id || !fuelForm.log_date || !fuelForm.quantity_liters || !fuelForm.rate_per_liter) {
      setMessage('Please fill in all required fields (Vehicle, Date, Quantity, Rate).');
      return;
    }
    const payload = { ...fuelForm };
    if (!payload.total_cost) {
      payload.total_cost = (Number(payload.quantity_liters) * Number(payload.rate_per_liter)).toFixed(2);
    }
    try {
      const url = editingFuelId
        ? `${API_URL}/api/transportation/fuel/${editingFuelId}`
        : `${API_URL}/api/transportation/fuel`;
      const res = await fetch(url, {
        method: editingFuelId ? 'PUT' : 'POST',
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(data.error || 'Failed to save fuel log.');
        return;
      }
      setShowFuelForm(false);
      setEditingFuelId(null);
      setFuelForm(blankFuel);
      loadFuel();
    } catch (err) {
      setMessage(err.message || 'Error saving fuel log.');
    }
  };

  const confirmDelete = async () => {
    if (!modal.row?.id) return;
    try {
      const endpoint = modal.type === 'maintenance'
        ? `${API_URL}/api/transportation/maintenance/${modal.row.id}`
        : `${API_URL}/api/transportation/fuel/${modal.row.id}`;
      const res = await fetch(endpoint, { method: 'DELETE', headers: authHeaders() });
      if (res.ok) {
        if (modal.type === 'maintenance') loadMaintenance();
        else loadFuel();
      }
    } catch (err) {
      console.error('Delete failed:', err);
    } finally {
      setModal({ show: false, row: null, type: 'maintenance' });
    }
  };

  // Filtered rows & pagination
  const filteredMaintenance = useMemo(() => {
    const q = search.toLowerCase();
    return maintenanceLogs.filter((m) =>
      `${m.vehicle_no || ''} ${m.vehicle_model || ''} ${m.service_type || ''} ${m.service_center || ''} ${m.invoice_no || ''} ${m.service_date || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [maintenanceLogs, search]);

  const filteredFuel = useMemo(() => {
    const q = search.toLowerCase();
    return fuelLogs.filter((f) =>
      `${f.vehicle_no || ''} ${f.vehicle_model || ''} ${f.fuel_station || ''} ${f.slip_no || ''} ${f.log_date || ''} ${f.fuel_type || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [fuelLogs, search]);

  const activeRows = tab === 'maintenance' ? filteredMaintenance : filteredFuel;
  const totalPages = Math.max(1, Math.ceil(activeRows.length / entries));
  const displayedRows = activeRows.slice((currentPage - 1) * entries, currentPage * entries);

  // Column definitions
  const maintenanceColumns = [
    {
      key: 'vehicle_no',
      label: 'VEHICLE',
      width: 170,
      render: (row) => (
        <div>
          <strong style={{ color: '#0f172a' }}>{row.vehicle_no}</strong>
          {row.vehicle_model && (
            <div style={{ fontSize: 11, color: '#64748b' }}>{row.vehicle_model}</div>
          )}
        </div>
      ),
    },
    { key: 'service_date', label: 'DATE', width: 110 },
    { key: 'service_type', label: 'SERVICE TYPE', width: 160 },
    {
      key: 'odometer_reading',
      label: 'ODOMETER',
      width: 120,
      render: (row) => (row.odometer_reading ? `${Number(row.odometer_reading).toLocaleString()} km` : '-'),
    },
    { key: 'service_center', label: 'SERVICE CENTER', width: 170, render: (row) => row.service_center || '-' },
    {
      key: 'cost',
      label: 'COST (RS.)',
      width: 130,
      align: 'right',
      render: (row) => Number(row.cost || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }),
    },
    { key: 'invoice_no', label: 'INVOICE', width: 120, render: (row) => row.invoice_no || '-' },
    {
      key: 'status',
      label: 'STATUS',
      align: 'center',
      width: 120,
      render: (row) => (
        <span className={`status-badge ${row.status === 'Completed' ? 'active' : 'inactive'}`}>
          {row.status}
        </span>
      ),
    },
  ];

  const fuelColumns = [
    {
      key: 'vehicle_no',
      label: 'VEHICLE',
      width: 170,
      render: (row) => (
        <div>
          <strong style={{ color: '#0f172a' }}>{row.vehicle_no}</strong>
          {row.vehicle_model && (
            <div style={{ fontSize: 11, color: '#64748b' }}>{row.vehicle_model}</div>
          )}
        </div>
      ),
    },
    { key: 'log_date', label: 'DATE', width: 110 },
    { key: 'fuel_type', label: 'FUEL TYPE', width: 110 },
    {
      key: 'quantity_liters',
      label: 'QUANTITY (L)',
      width: 120,
      align: 'right',
      render: (row) => `${Number(row.quantity_liters || 0).toFixed(2)} L`,
    },
    {
      key: 'rate_per_liter',
      label: 'RATE / L (RS.)',
      width: 130,
      align: 'right',
      render: (row) => Number(row.rate_per_liter || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }),
    },
    {
      key: 'total_cost',
      label: 'TOTAL (RS.)',
      width: 130,
      align: 'right',
      render: (row) => Number(row.total_cost || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }),
    },
    {
      key: 'odometer_reading',
      label: 'ODOMETER',
      width: 120,
      render: (row) => (row.odometer_reading ? `${Number(row.odometer_reading).toLocaleString()} km` : '-'),
    },
    { key: 'fuel_station', label: 'STATION / SLIP', width: 170, render: (row) => row.fuel_station || row.slip_no || '-' },
  ];

  const renderTabs = () => (
    <div className="tab-nav">
      <button
        type="button"
        className={`tab-nav-link${tab === 'maintenance' ? ' active' : ''}`}
        onClick={() => {
          setTab('maintenance');
          setShowMaintForm(false);
          setShowFuelForm(false);
          setCurrentPage(1);
          setSearch('');
          setMessage('');
        }}
      >
        Maintenance Logs
      </button>
      <button
        type="button"
        className={`tab-nav-link${tab === 'fuel' ? ' active' : ''}`}
        onClick={() => {
          setTab('fuel');
          setShowMaintForm(false);
          setShowFuelForm(false);
          setCurrentPage(1);
          setSearch('');
          setMessage('');
        }}
      >
        Fuel Logs
      </button>
    </div>
  );

  // Form View: Maintenance
  if (showMaintForm) {
    return (
      <div className="module-container transportation-page">
        {renderTabs()}
        <div className="form-section transportation-form-page">
          <form onSubmit={saveMaintenance}>
            <div className="form-row">
              <div className="form-group">
                <label>Vehicle<span className="req">*</span></label>
                <SearchableSelect
                  options={vehicleSelectOptions}
                  value={maintForm.vehicle_id}
                  onChange={(v) => setMaintForm((p) => ({ ...p, vehicle_id: v }))}
                  placeholder="Select Vehicle"
                />
              </div>
              <div className="form-group">
                <label>Service Date<span className="req">*</span></label>
                <NepaliDatePicker
                  value={maintForm.service_date}
                  onChange={(v) => setMaintForm((p) => ({ ...p, service_date: v }))}
                />
              </div>
              <div className="form-group">
                <label>Service Type<span className="req">*</span></label>
                <SearchableSelect
                  options={SERVICE_TYPES.map((t) => ({ value: t, label: t }))}
                  value={maintForm.service_type}
                  onChange={(v) => setMaintForm((p) => ({ ...p, service_type: v }))}
                  placeholder="Select Type"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Cost (Rs.)<span className="req">*</span></label>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="e.g. 4500"
                  value={maintForm.cost}
                  onChange={(e) => setMaintForm((p) => ({ ...p, cost: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>Odometer Reading (km)</label>
                <input
                  type="number"
                  min="0"
                  placeholder="e.g. 52400"
                  value={maintForm.odometer_reading}
                  onChange={(e) => setMaintForm((p) => ({ ...p, odometer_reading: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>Status</label>
                <SearchableSelect
                  options={['Completed', 'In Progress', 'Scheduled'].map((v) => ({ value: v, label: v }))}
                  value={maintForm.status}
                  onChange={(v) => setMaintForm((p) => ({ ...p, status: v }))}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Service Center / Workshop</label>
                <input
                  placeholder="e.g. AutoCare Workshop"
                  value={maintForm.service_center}
                  onChange={(e) => setMaintForm((p) => ({ ...p, service_center: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>Invoice / Bill No.</label>
                <input
                  placeholder="e.g. INV-2081-042"
                  value={maintForm.invoice_no}
                  onChange={(e) => setMaintForm((p) => ({ ...p, invoice_no: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-group">
              <label>Work Description / Remarks</label>
              <textarea
                rows={2}
                placeholder="Details of parts replaced or servicing performed..."
                value={maintForm.description}
                onChange={(e) => setMaintForm((p) => ({ ...p, description: e.target.value }))}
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
                  setShowMaintForm(false);
                  setEditingMaintId(null);
                  setMaintForm(blankMaint);
                }}
              >
                Back To List
              </button>
              <Button type="button" variant="outline" onClick={() => setMaintForm(blankMaint)}>
                Reset
              </Button>
              <Button type="submit" variant="primary">
                <Save size={14} /> {editingMaintId !== null ? 'Update Record' : 'Save Record'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Form View: Fuel
  if (showFuelForm) {
    return (
      <div className="module-container transportation-page">
        {renderTabs()}
        <div className="form-section transportation-form-page">
          <form onSubmit={saveFuel}>
            <div className="form-row">
              <div className="form-group">
                <label>Vehicle<span className="req">*</span></label>
                <SearchableSelect
                  options={vehicleSelectOptions}
                  value={fuelForm.vehicle_id}
                  onChange={(v) => setFuelForm((p) => ({ ...p, vehicle_id: v }))}
                  placeholder="Select Vehicle"
                />
              </div>
              <div className="form-group">
                <label>Date<span className="req">*</span></label>
                <NepaliDatePicker
                  value={fuelForm.log_date}
                  onChange={(v) => setFuelForm((p) => ({ ...p, log_date: v }))}
                />
              </div>
              <div className="form-group">
                <label>Fuel Type</label>
                <SearchableSelect
                  options={FUEL_TYPES.map((t) => ({ value: t, label: t }))}
                  value={fuelForm.fuel_type}
                  onChange={(v) => setFuelForm((p) => ({ ...p, fuel_type: v }))}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Quantity (Liters)<span className="req">*</span></label>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="e.g. 45"
                  value={fuelForm.quantity_liters}
                  onChange={(e) => {
                    const q = e.target.value;
                    const total = q && fuelForm.rate_per_liter ? (Number(q) * Number(fuelForm.rate_per_liter)).toFixed(2) : fuelForm.total_cost;
                    setFuelForm((p) => ({ ...p, quantity_liters: q, total_cost: total || '' }));
                  }}
                />
              </div>
              <div className="form-group">
                <label>Rate / Liter (Rs.)<span className="req">*</span></label>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="e.g. 175"
                  value={fuelForm.rate_per_liter}
                  onChange={(e) => {
                    const r = e.target.value;
                    const total = r && fuelForm.quantity_liters ? (Number(fuelForm.quantity_liters) * Number(r)).toFixed(2) : fuelForm.total_cost;
                    setFuelForm((p) => ({ ...p, rate_per_liter: r, total_cost: total || '' }));
                  }}
                />
              </div>
              <div className="form-group">
                <label>Total Cost (Rs.)<span className="req">*</span></label>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Auto-calculated"
                  value={fuelForm.total_cost}
                  onChange={(e) => setFuelForm((p) => ({ ...p, total_cost: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Odometer Reading (km)</label>
                <input
                  type="number"
                  min="0"
                  placeholder="e.g. 52400"
                  value={fuelForm.odometer_reading}
                  onChange={(e) => setFuelForm((p) => ({ ...p, odometer_reading: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>Fuel Station</label>
                <input
                  placeholder="e.g. Nepal Oil Station, Narayangarh"
                  value={fuelForm.fuel_station}
                  onChange={(e) => setFuelForm((p) => ({ ...p, fuel_station: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>Slip / Receipt No.</label>
                <input
                  placeholder="e.g. SLIP-102"
                  value={fuelForm.slip_no}
                  onChange={(e) => setFuelForm((p) => ({ ...p, slip_no: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-group">
              <label>Remarks</label>
              <textarea
                rows={2}
                placeholder="Optional notes..."
                value={fuelForm.remarks}
                onChange={(e) => setFuelForm((p) => ({ ...p, remarks: e.target.value }))}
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
                  setShowFuelForm(false);
                  setEditingFuelId(null);
                  setFuelForm(blankFuel);
                }}
              >
                Back To List
              </button>
              <Button type="button" variant="outline" onClick={() => setFuelForm(blankFuel)}>
                Reset
              </Button>
              <Button type="submit" variant="primary">
                <Save size={14} /> {editingFuelId !== null ? 'Update Record' : 'Save Record'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Table View (Default)
  return (
    <div className="module-container transportation-page">
      {renderTabs()}

      <div className="sub-tab-content transportation-content">
        {/* Vehicle filter and controls toolbar */}
        <div className="transportation-table-controls" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 220 }}>
            <SearchableSelect
              options={vehicleOptsWithAll}
              value={filterVehicle}
              onChange={(v) => { setFilterVehicle(v || ''); setCurrentPage(1); }}
              placeholder="Filter by Vehicle"
            />
          </div>
          <div style={{ flex: 1 }}>
            <TableControls
              addButtonLabel={tab === 'maintenance' ? '+ Add Maintenance' : '+ Add Fuel Record'}
              onAddClick={tab === 'maintenance' ? handleAddMaintenance : handleAddFuel}
              searchValue={search}
              onSearchChange={(val) => { setSearch(val); setCurrentPage(1); }}
              showEntries={entries}
              onEntriesChange={(val) => { setEntries(val); setCurrentPage(1); }}
              data={activeRows}
              columns={tab === 'maintenance' ? maintenanceColumns : fuelColumns}
              title={tab === 'maintenance' ? 'Vehicle_Maintenance_Logs' : 'Vehicle_Fuel_Logs'}
            />
          </div>
        </div>

        <DataTable
          columns={tab === 'maintenance' ? maintenanceColumns : fuelColumns}
          rows={displayedRows}
          onEdit={(row) => (tab === 'maintenance' ? handleEditMaintenance(row) : handleEditFuel(row))}
          onDelete={(row) => setModal({ show: true, row, type: tab })}
          totalCount={activeRows.length}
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
        onClose={() => setModal({ show: false, row: null, type: 'maintenance' })}
        onConfirm={confirmDelete}
        title={`Delete ${modal.type === 'maintenance' ? 'Maintenance' : 'Fuel'} Record`}
        message={`Are you sure you want to delete this ${modal.type} record for vehicle "${modal.row?.vehicle_no || ''}"?`}
        type="danger"
        confirmLabel="Delete Now"
      />
    </div>
  );
};

export default VehicleExpensePage;

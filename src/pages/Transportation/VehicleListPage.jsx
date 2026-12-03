import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import TableControls from '../../components/TableControls';
import DataTable from '../../components/DataTable';
import ConfirmModal from '../../components/ConfirmModal';
import API_URL from '../../config/api';
import { getAuthToken } from '../../utils/authUtils';
import './Transportation.css';

const headers = () => ({ Authorization: `Bearer ${getAuthToken()}` });

const VehicleListPage = () => {
  const navigate = useNavigate();
  const [vehicles, setVehicles] = useState([]);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState({ show: false, row: null });
  const load = async () => { const response = await fetch(`${API_URL}/api/transportation/vehicles`, { headers: headers() }); if (response.ok) setVehicles(await response.json()); };
  useEffect(() => { load().catch(console.error); }, []);
  const filtered = useMemo(() => vehicles.filter((vehicle) => `${vehicle.vehicle_no} ${vehicle.registration_no || ''} ${vehicle.vehicle_type || ''} ${vehicle.model || ''}`.toLowerCase().includes(search.toLowerCase())), [vehicles, search]);
  const columns = [
    { key: 'vehicle_no', label: 'VEHICLE NO.', width: 150 },
    { key: 'registration_no', label: 'REGISTRATION NO.', width: 170 },
    { key: 'vehicle_type', label: 'VEHICLE TYPE', width: 150 },
    { key: 'model', label: 'MAKE / MODEL' },
    { key: 'capacity', label: 'CAPACITY', width: 100, align: 'center' },
    { key: 'status', label: 'STATUS', width: 130, align: 'center', render: (row) => <span className={`status-badge ${row.status === 'Retired' ? 'inactive' : 'active'}`}>{row.status}</span> },
  ];
  const remove = async () => { const response = await fetch(`${API_URL}/api/transportation/vehicles/${modal.row.id}`, { method: 'DELETE', headers: headers() }); setModal({ show: false, row: null }); if (response.ok) load(); };
  const totalPages = Math.max(1, Math.ceil(filtered.length / entries));
  const rows = filtered.slice((page - 1) * entries, page * entries);
  return <div className="module-container transportation-page"><div className="sub-tab-content transportation-content"><TableControls addButtonLabel="+ Add Vehicle" onAddClick={() => navigate('/transportation/vehicles/add')} searchValue={search} onSearchChange={(value) => { setSearch(value); setPage(1); }} showEntries={entries} onEntriesChange={(value) => { setEntries(value); setPage(1); }} data={filtered} columns={columns} title="Vehicles" /><DataTable columns={columns} rows={rows} onEdit={(row) => navigate(`/transportation/vehicles/${row.id}/edit`)} onDelete={(row) => setModal({ show: true, row })} totalCount={filtered.length} pagination={{ current: page, total: totalPages, perPage: entries, onChange: setPage }} stickyHeader stickyTop="calc(var(--app-header-height) + 40px)" /></div><ConfirmModal isOpen={modal.show} onClose={() => setModal({ show: false, row: null })} onConfirm={remove} title="Delete Vehicle" message={`Are you sure you want to delete "${modal.row?.vehicle_no || ''}"? This action cannot be undone.`} type="danger" confirmLabel="Delete Now" /></div>;
};
export default VehicleListPage;

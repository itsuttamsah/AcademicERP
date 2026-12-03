import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import TableControls from '../../components/TableControls';
import DataTable from '../../components/DataTable';
import ConfirmModal from '../../components/ConfirmModal';
import API_URL from '../../config/api';
import { getAuthToken } from '../../utils/authUtils';
import './Transportation.css';

const headers = () => ({ Authorization: `Bearer ${getAuthToken()}` });

const RoutesStopsListPage = () => {
  const navigate = useNavigate();
  const [routes, setRoutes] = useState([]);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [modal, setModal] = useState({ show: false, row: null });

  const loadRoutes = async () => {
    const response = await fetch(`${API_URL}/api/transportation/routes`, { headers: headers() });
    if (response.ok) setRoutes(await response.json());
  };
  useEffect(() => { loadRoutes().catch(console.error); }, []);

  const filtered = routes.filter((route) => `${route.route_code} ${route.route_name} ${route.start_point || ''} ${route.end_point || ''}`.toLowerCase().includes(search.toLowerCase()));
  const totalPages = Math.max(1, Math.ceil(filtered.length / entries));
  const displayed = filtered.slice((currentPage - 1) * entries, currentPage * entries);
  const columns = [
    { key: 'route_code', label: 'ROUTE CODE', width: 130 },
    { key: 'route_name', label: 'ROUTE NAME', width: 220 },
    { key: 'direction', label: 'DIRECTION', width: 120 },
    { key: 'start_point', label: 'START POINT' },
    { key: 'end_point', label: 'END POINT' },
    { key: 'stop_count', label: 'STOPS', align: 'center', width: 90 },
    { key: 'status', label: 'STATUS', align: 'center', width: 100, render: (row) => <span className={`status-badge ${row.status === 'Active' ? 'active' : 'inactive'}`}>{row.status}</span> },
  ];

  const deleteRoute = async () => {
    const response = await fetch(`${API_URL}/api/transportation/routes/${modal.row.id}`, { method: 'DELETE', headers: headers() });
    setModal({ show: false, row: null });
    if (response.ok) loadRoutes();
  };

  return <div className="module-container transportation-page"><div className="sub-tab-content transportation-content"><div className="transportation-table-controls"><TableControls addButtonLabel="+ Add Route" onAddClick={() => navigate('/transportation/routes/add')} searchValue={search} onSearchChange={(value) => { setSearch(value); setCurrentPage(1); }} showEntries={entries} onEntriesChange={(value) => { setEntries(value); setCurrentPage(1); }} data={filtered} columns={columns} title="Routes_Stops" /></div><DataTable columns={columns} rows={displayed} onEdit={(row) => navigate(`/transportation/routes/${row.id}/edit`)} onDelete={(row) => setModal({ show: true, row })} totalCount={filtered.length} pagination={{ current: currentPage, total: totalPages, perPage: entries, onChange: setCurrentPage }} stickyHeader stickyTop="calc(var(--app-header-height) + 40px)" /></div><ConfirmModal isOpen={modal.show} onClose={() => setModal({ show: false, row: null })} onConfirm={deleteRoute} title="Delete Route" message={`Are you sure you want to delete "${modal.row?.route_name || ''}"? This action cannot be undone.`} type="danger" confirmLabel="Delete Now" /></div>;
};

export default RoutesStopsListPage;

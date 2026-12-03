import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import TableControls from '../../components/TableControls';
import DataTable from '../../components/DataTable';
import ConfirmModal from '../../components/ConfirmModal';
import API_URL from '../../config/api';
import { getAuthToken } from '../../utils/authUtils';
import './Transportation.css';

const headers = () => ({ Authorization: `Bearer ${getAuthToken()}` });

const StudentAssignmentListPage = () => {
  const navigate = useNavigate();
  const [assignments, setAssignments] = useState([]);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState({ show: false, row: null });
  const load = async () => { const response = await fetch(`${API_URL}/api/transportation/assignments`, { headers: headers() }); if (response.ok) setAssignments(await response.json()); };
  useEffect(() => { load().catch(console.error); }, []);

  const getClassSection = (row) => {
    const className = row.class_name || row.className || row.class || '';
    const sectionName = row.section_name || row.sectionName || row.section || '';
    if (className && sectionName) return `${className}-${sectionName}`;
    if (className) return className;
    if (sectionName) return sectionName;
    return '-';
  };

  const filtered = useMemo(() => assignments.filter((assignment) => `${assignment.student_name} ${assignment.registration_no || ''} ${assignment.route_name || ''} ${getClassSection(assignment)}`.toLowerCase().includes(search.toLowerCase())), [assignments, search]);
  const columns = [
    { key: 'student_name', label: 'STUDENT', width: 210 },
    { key: 'registration_no', label: 'REGISTRATION NO.', width: 140 },
    { key: 'class_section', label: 'CLASS-SECTION', render: (row) => getClassSection(row) },
    { key: 'route_name', label: 'ROUTE' },
    { key: 'service_type', label: 'SERVICE', width: 100 },
    { key: 'monthly_fee', label: 'MONTHLY FEE', width: 120, align: 'right', render: (row) => Number(row.monthly_fee || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }) },
    { key: 'status', label: 'STATUS', width: 110, align: 'center', render: (row) => <span className={`status-badge ${row.status === 'Active' ? 'active' : 'inactive'}`}>{row.status}</span> },
  ];
  const remove = async () => { const response = await fetch(`${API_URL}/api/transportation/assignments/${modal.row.id}`, { method: 'DELETE', headers: headers() }); setModal({ show: false, row: null }); if (response.ok) load(); };
  const totalPages = Math.max(1, Math.ceil(filtered.length / entries));
  const rows = filtered.slice((page - 1) * entries, page * entries);
  return <div className="module-container transportation-page"><div className="sub-tab-content transportation-content"><TableControls addButtonLabel="+ Add Assignment" onAddClick={() => navigate('/transportation/students/add')} searchValue={search} onSearchChange={(value) => { setSearch(value); setPage(1); }} showEntries={entries} onEntriesChange={(value) => { setEntries(value); setPage(1); }} data={filtered} columns={columns} title="Student_Transport_Assignments" /><DataTable columns={columns} rows={rows} onEdit={(row) => navigate(`/transportation/students/${row.id}/edit`)} onDelete={(row) => setModal({ show: true, row })} totalCount={filtered.length} pagination={{ current: page, total: totalPages, perPage: entries, onChange: setPage }} stickyHeader stickyTop="calc(var(--app-header-height) + 40px)" /></div><ConfirmModal isOpen={modal.show} onClose={() => setModal({ show: false, row: null })} onConfirm={remove} title="Delete Assignment" message={`Are you sure you want to delete the transport assignment for "${modal.row?.student_name || ''}"?`} type="danger" confirmLabel="Delete Now" /></div>;
};
export default StudentAssignmentListPage;

import React, { useEffect, useMemo, useState } from 'react';
import TableControls from '../../components/TableControls';
import DataTable from '../../components/DataTable';
import { Spinner } from '../../components/ui/Spinner';
import API_URL from '../../config/api';
import { getAuthToken } from '../../utils/authUtils';
import './Transportation.css';

const TransportStaffListPage = () => {
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/api/teachers?status=active`, { headers: { Authorization: `Bearer ${getAuthToken()}` } })
      .then((response) => response.ok ? response.json() : [])
      .then((data) => setEmployees(Array.isArray(data) ? data : []))
      .catch(() => setEmployees([]))
      .finally(() => setLoading(false));
  }, []);

  const staff = useMemo(() => employees.filter((employee) => {
    const nonTeaching = String(employee.is_teaching || '').toLowerCase() === 'no';
    const transportStaff = /transport/i.test(`${employee.department || ''} ${employee.designation || ''}`);
    return nonTeaching && transportStaff;
  }), [employees]);

  const filtered = useMemo(() => staff.filter((employee) => `${employee.first_name || ''} ${employee.last_name || ''} ${employee.employee_code || employee.emp_code || ''} ${employee.department || ''} ${employee.designation || ''} ${employee.contact_no || ''}`.toLowerCase().includes(search.toLowerCase())), [staff, search]);
  const columns = [
    { key: 'employee_name', label: 'EMPLOYEE', render: (row) => `${row.first_name || ''} ${row.last_name || ''}`.trim() || '-' },
    { key: 'employee_code', label: 'EMPLOYEE CODE', render: (row) => row.employee_code || row.emp_code || '-' },
    { key: 'department', label: 'DEPARTMENT' },
    { key: 'designation', label: 'DESIGNATION' },
    { key: 'contact_no', label: 'CONTACT' },
    { key: 'is_teaching', label: 'TEACHING', align: 'center', render: () => 'No' },
  ];
  const totalPages = Math.max(1, Math.ceil(filtered.length / entries));
  const rows = filtered.slice((page - 1) * entries, page * entries);

  return <div className="module-container transportation-page"><div className="sub-tab-content transportation-content"><TableControls hideAdd searchValue={search} onSearchChange={(value) => { setSearch(value); setPage(1); }} showEntries={entries} onEntriesChange={(value) => { setEntries(value); setPage(1); }} data={filtered} columns={columns} title="Transport_Staff" />{loading ? <Spinner container text="Loading transport staff..." /> : <DataTable columns={columns} rows={rows} showActions={false} totalCount={filtered.length} pagination={{ current: page, total: totalPages, perPage: entries, onChange: setPage }} stickyHeader stickyTop="calc(var(--app-header-height) + 40px)" />}</div></div>;
};

export default TransportStaffListPage;

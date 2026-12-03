import React, { useEffect, useMemo, useState } from 'react';
import TableControls from '../../components/TableControls';
import DataTable from '../../components/DataTable';
import SearchableSelect from '../../components/SearchableSelect';
import API_URL from '../../config/api';
import { getAuthToken } from '../../utils/authUtils';
import './Transportation.css';

const headers = () => ({ Authorization: `Bearer ${getAuthToken()}` });

const REPORT_TYPES = [
  { value: 'all',          label: 'All Assignments' },
  { value: 'route-wise',   label: 'Route-wise'      },
  { value: 'vehicle-wise', label: 'Vehicle-wise'    },
];

const TransportationReportPage = () => {
  const [assignments, setAssignments] = useState([]);
  const [routes,      setRoutes]      = useState([]);
  const [vehicles,    setVehicles]    = useState([]);
  const [reportType,  setReportType]  = useState('all');
  const [routeId,     setRouteId]     = useState('');
  const [vehicleId,   setVehicleId]   = useState('');
  const [search,      setSearch]      = useState('');
  const [entries,     setEntries]     = useState(10);
  const [page,        setPage]        = useState(1);

  const loadAll = async () => {
    try {
      const [aRes, rRes, vRes] = await Promise.all([
        fetch(`${API_URL}/api/transportation/assignments`, { headers: headers() }),
        fetch(`${API_URL}/api/transportation/routes`,      { headers: headers() }),
        fetch(`${API_URL}/api/transportation/vehicles`,    { headers: headers() }),
      ]);
      if (aRes.ok) setAssignments(await aRes.json());
      if (rRes.ok) setRoutes(await rRes.json());
      if (vRes.ok) setVehicles(await vRes.json());
    } catch (err) {
      console.error('Failed to load transportation data:', err);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const getClassSection = (row) => {
    const c = row.class_name   || row.className   || row.class   || '';
    const s = row.section_name || row.sectionName || row.section || '';
    if (c && s) return `${c}-${s}`;
    return c || s || '-';
  };

  const routeOptions = useMemo(() => [
    { value: '', label: 'All Routes' },
    ...routes.map(r => ({ value: String(r.id), label: r.route_name }))
  ], [routes]);

  const vehicleOptions = useMemo(() => [
    { value: '', label: 'All Vehicles' },
    ...vehicles.map(v => ({ value: String(v.id), label: `${v.vehicle_no || v.vehicle_number || ''} ${v.model ? `(${v.model})` : ''}`.trim() }))
  ], [vehicles]);

  const filtered = useMemo(() => {
    let rows = [...assignments];
    if (reportType === 'route-wise'   && routeId)   rows = rows.filter(a => String(a.route_id)   === String(routeId));
    if (reportType === 'vehicle-wise' && vehicleId) rows = rows.filter(a => String(a.vehicle_id) === String(vehicleId));
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter(a =>
        `${a.student_name || ''} ${a.registration_no || ''} ${a.route_name || ''} ${a.vehicle_number || ''} ${getClassSection(a)}`.toLowerCase().includes(q)
      );
    }
    return rows;
  }, [assignments, reportType, routeId, vehicleId, search]);

  const columns = [
    { key: 'student_name',    label: 'STUDENT',         width: 200 },
    { key: 'registration_no', label: 'REG. NO.',        width: 130 },
    { key: 'class_section',   label: 'CLASS-SECTION',   width: 130, render: (row) => getClassSection(row) },
    { key: 'route_name',      label: 'ROUTE'                       },
    { key: 'stop_name',       label: 'STOP', render: (row) => row.pickup_stop_name || row.dropoff_stop_name || row.stop_name || '-' },
    { key: 'service_type',    label: 'SERVICE',         width: 100 },
    {
      key: 'monthly_fee', label: 'MONTHLY FEE', width: 120, align: 'right',
      render: (row) => Number(row.monthly_fee || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }),
    },
    {
      key: 'status', label: 'STATUS', width: 100, align: 'center',
      render: (row) => (
        <span className={`status-badge ${row.status === 'Active' ? 'active' : 'inactive'}`}>
          {row.status}
        </span>
      ),
    },
  ];

  const totalPages = Math.max(1, Math.ceil(filtered.length / entries));
  const pageRows   = filtered.slice((page - 1) * entries, page * entries);

  const extraControls = (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      <div style={{ width: 170 }}>
        <SearchableSelect
          options={REPORT_TYPES}
          value={reportType}
          onChange={val => {
            setReportType(val || 'all');
            setRouteId('');
            setVehicleId('');
            setPage(1);
          }}
          placeholder="Select Type"
          hideSearch
        />
      </div>

      {reportType === 'route-wise' && (
        <div style={{ width: 200 }}>
          <SearchableSelect
            options={routeOptions}
            value={routeId}
            onChange={val => {
              setRouteId(val || '');
              setPage(1);
            }}
            placeholder="All Routes"
          />
        </div>
      )}

      {reportType === 'vehicle-wise' && (
        <div style={{ width: 220 }}>
          <SearchableSelect
            options={vehicleOptions}
            value={vehicleId}
            onChange={val => {
              setVehicleId(val || '');
              setPage(1);
            }}
            placeholder="All Vehicles"
          />
        </div>
      )}
    </div>
  );

  return (
    <div className="module-container transportation-page">
      <div className="sub-tab-content transportation-content">
        <TableControls
          hideAdd
          searchValue={search}
          onSearchChange={(val) => { setSearch(val); setPage(1); }}
          showEntries={entries}
          onEntriesChange={(val) => { setEntries(val); setPage(1); }}
          data={filtered}
          columns={columns}
          title="Transportation_Report"
          extraControls={extraControls}
        />
        <DataTable
          columns={columns}
          rows={pageRows}
          showActions={false}
          totalCount={filtered.length}
          pagination={{ current: page, total: totalPages, perPage: entries, onChange: setPage }}
          stickyHeader
          stickyTop="calc(var(--app-header-height) + 40px)"
        />
      </div>
    </div>
  );
};

export default TransportationReportPage;

import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bus,
  MapPin,
  Users,
  UserCheck,
  AlertTriangle,
  ShieldAlert,
  Fuel,
  Wrench,
  DollarSign,
  Gauge,
  ArrowRight,
  Plus,
  RefreshCw,
  Clock,
  CheckCircle2,
  Calendar,
  Phone,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import API_URL from '../../config/api';
import { getAuthToken } from '../../utils/authUtils';
import Button from '../../components/ui/Button';
import './Transportation.css';

const headers = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${getAuthToken()}`,
});

const PIE_COLORS = ['#0f766e', '#0284c7', '#f59e0b', '#ef4444', '#8b5cf6'];

const TransportationDashboardPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [routes, setRoutes] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [routeAssignments, setRouteAssignments] = useState([]);
  const [maintenance, setMaintenance] = useState([]);
  const [fuel, setFuel] = useState([]);
  const [staff, setStaff] = useState([]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rRes, vRes, aRes, traRes, mRes, fRes, sRes] = await Promise.all([
        fetch(`${API_URL}/api/transportation/routes`, { headers: headers() }),
        fetch(`${API_URL}/api/transportation/vehicles`, { headers: headers() }),
        fetch(`${API_URL}/api/transportation/assignments`, { headers: headers() }),
        fetch(`${API_URL}/api/transportation/route-assignments`, { headers: headers() }),
        fetch(`${API_URL}/api/transportation/maintenance`, { headers: headers() }),
        fetch(`${API_URL}/api/transportation/fuel`, { headers: headers() }),
        fetch(`${API_URL}/api/teachers?status=active`, { headers: headers() }),
      ]);

      if (rRes.ok) setRoutes(await rRes.json());
      if (vRes.ok) setVehicles(await vRes.json());
      if (aRes.ok) setAssignments(await aRes.json());
      if (traRes.ok) setRouteAssignments(await traRes.json());
      if (mRes.ok) setMaintenance(await mRes.json());
      if (fRes.ok) setFuel(await fRes.json());
      if (sRes.ok) {
        const teachers = await sRes.json();
        const transportStaff = teachers.filter(
          (t) =>
            String(t.is_teaching || '').toLowerCase() === 'no' &&
            /transport|driver|conductor|helper/i.test(`${t.department || ''} ${t.designation || ''}`)
        );
        setStaff(transportStaff);
      }
    } catch (err) {
      console.error('Failed to load transportation dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  // ── Metrics Calculation ───────────────────────────────────────────────────
  const activeRoutes = useMemo(
    () => routes.filter((r) => r.status === 'Active'),
    [routes]
  );
  const activeVehicles = useMemo(
    () => vehicles.filter((v) => v.status !== 'Retired'),
    [vehicles]
  );
  const activeAssignments = useMemo(
    () => assignments.filter((a) => a.status === 'Active'),
    [assignments]
  );

  const totalCapacity = useMemo(
    () => activeVehicles.reduce((sum, v) => sum + (Number(v.capacity) || 0), 0),
    [activeVehicles]
  );

  const totalMonthlyRevenue = useMemo(
    () => activeAssignments.reduce((sum, a) => sum + (Number(a.monthly_fee) || 0), 0),
    [activeAssignments]
  );

  const occupancyPercent = totalCapacity > 0
    ? Math.min(100, Math.round((activeAssignments.length / totalCapacity) * 100))
    : 0;

  const totalFuelSpend = useMemo(
    () => fuel.reduce((sum, f) => sum + (Number(f.total_cost) || 0), 0),
    [fuel]
  );

  const totalMaintenanceSpend = useMemo(
    () => maintenance.reduce((sum, m) => sum + (Number(m.cost) || 0), 0),
    [maintenance]
  );

  // ── Document Expiry Alerts ────────────────────────────────────────────────
  const expiryAlerts = useMemo(() => {
    const alerts = [];
    const today = new Date().toISOString().slice(0, 10);

    vehicles.forEach((v) => {
      if (v.status === 'Retired') return;
      const checks = [
        { type: 'Insurance', date: v.insurance_expiry },
        { type: 'Fitness Certificate', date: v.fitness_expiry },
        { type: 'Road Tax', date: v.tax_expiry },
      ];

      checks.forEach((c) => {
        if (!c.date) return;
        const diffDays = Math.ceil(
          (new Date(c.date).getTime() - new Date(today).getTime()) /
            (1000 * 60 * 60 * 24)
        );

        if (diffDays < 0) {
          alerts.push({
            vehicle_no: v.vehicle_no,
            model: v.model,
            docType: c.type,
            date: c.date,
            status: 'Expired',
            days: Math.abs(diffDays),
            severity: 'danger',
          });
        } else if (diffDays <= 30) {
          alerts.push({
            vehicle_no: v.vehicle_no,
            model: v.model,
            docType: c.type,
            date: c.date,
            status: 'Expiring Soon',
            days: diffDays,
            severity: 'warning',
          });
        }
      });
    });

    return alerts;
  }, [vehicles]);

  // ── Chart Data ────────────────────────────────────────────────────────────
  const routeOccupancyData = useMemo(() => {
    return routes.slice(0, 8).map((r) => {
      const assignedCount = assignments.filter(
        (a) => a.route_id === r.id && a.status === 'Active'
      ).length;
      const assignment = routeAssignments.find((ra) => ra.route_id === r.id);
      const vehicle = vehicles.find((v) => v.id === assignment?.vehicle_id);
      const cap = Number(vehicle?.capacity) || 0;

      return {
        name: r.route_name.length > 14 ? r.route_name.slice(0, 12) + '...' : r.route_name,
        fullName: r.route_name,
        Assigned: assignedCount,
        Capacity: cap,
      };
    });
  }, [routes, assignments, routeAssignments, vehicles]);

  const vehicleStatusData = useMemo(() => {
    const counts = { Assigned: 0, Available: 0, 'Under Maintenance': 0, Retired: 0 };
    vehicles.forEach((v) => {
      if (counts[v.status] !== undefined) counts[v.status]++;
      else counts.Available++;
    });

    return Object.entries(counts)
      .filter(([_, count]) => count > 0)
      .map(([name, value]) => ({ name, value }));
  }, [vehicles]);

  const serviceTypeData = useMemo(() => {
    let twoWay = 0;
    let oneWay = 0;
    activeAssignments.forEach((a) => {
      if (a.service_type === 'One-way') oneWay++;
      else twoWay++;
    });
    return [
      { name: 'Two-Way Service', value: twoWay },
      { name: 'One-Way Service', value: oneWay },
    ];
  }, [activeAssignments]);

  return (
    <div className="module-container transportation-page" style={{ height: '100%', overflow: 'auto' }}>
      <div className="transportation-content" style={{ paddingBottom: 30 }}>
        {/* Top Header Banner */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 20,
            background: 'linear-gradient(135deg, #093958 0%, #0583ad 100%)',
            borderRadius: 8,
            padding: '20px 24px',
            color: '#ffffff',
            boxShadow: '0 4px 14px rgba(5, 131, 173, 0.15)',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Bus size={28} color="#99f6e4" />
              <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#ffffff' }}>
                Transportation Operations Dashboard
              </h1>
            </div>
            <p style={{ margin: '6px 0 0', color: '#ccfbf1', fontSize: 13, opacity: 0.9 }}>
              Live fleet allocations, passenger occupancy, document compliance, and expense telemetry.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button
              variant="outline"
              onClick={loadAll}
              style={{
                background: 'rgba(255, 255, 255, 0.15)',
                color: '#fff',
                border: '1px solid rgba(255, 255, 255, 0.3)',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <RefreshCw size={14} className={loading ? 'spin-anim' : ''} /> Refresh
            </Button>
            <button
              className="btn btn-success"
              onClick={() => navigate('/transportation/students/add')}
              style={{
                background: '#10b981',
                borderColor: '#10b981',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 14px',
                borderRadius: 4,
                color: '#fff',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Plus size={14} /> Assign Student
            </button>
          </div>
        </div>

        {/* ── KPI Stat Cards ── */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 14,
            marginBottom: 22,
          }}
        >
          {/* Card 1: Active Routes */}
          <div
            onClick={() => navigate('/transportation/routes')}
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: '16px 18px',
              cursor: 'pointer',
              transition: 'transform 0.15s, box-shadow 0.15s',
              borderLeft: '4px solid #0f766e',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
                Active Routes
              </span>
              <div style={{ background: '#f0fdfa', padding: 8, borderRadius: 6 }}>
                <MapPin size={18} color="#0f766e" />
              </div>
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, color: '#0f172a', marginTop: 8 }}>
              {loading ? '...' : activeRoutes.length}
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
              Across {routes.reduce((acc, r) => acc + (Number(r.stop_count) || 0), 0)} bus stops
            </div>
          </div>

          {/* Card 2: Vehicles Fleet */}
          <div
            onClick={() => navigate('/transportation/vehicles')}
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: '16px 18px',
              cursor: 'pointer',
              borderLeft: '4px solid #0284c7',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
                Total Fleet
              </span>
              <div style={{ background: '#f0f9ff', padding: 8, borderRadius: 6 }}>
                <Bus size={18} color="#0284c7" />
              </div>
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, color: '#0f172a', marginTop: 8 }}>
              {loading ? '...' : activeVehicles.length}
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
              {vehicles.filter((v) => v.status === 'Assigned').length} assigned to active routes
            </div>
          </div>

          {/* Card 3: Student Commuters */}
          <div
            onClick={() => navigate('/transportation/students')}
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: '16px 18px',
              cursor: 'pointer',
              borderLeft: '4px solid #8b5cf6',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
                Commuters
              </span>
              <div style={{ background: '#f5f3ff', padding: 8, borderRadius: 6 }}>
                <Users size={18} color="#8b5cf6" />
              </div>
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, color: '#0f172a', marginTop: 8 }}>
              {loading ? '...' : activeAssignments.length}
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
              Active student bus subscriptions
            </div>
          </div>

          {/* Card 4: Capacity & Occupancy */}
          <div
            onClick={() => navigate('/transportation/route-assignments')}
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: '16px 18px',
              cursor: 'pointer',
              borderLeft: '4px solid #f59e0b',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
                Seat Occupancy
              </span>
              <div style={{ background: '#fffbeb', padding: 8, borderRadius: 6 }}>
                <Gauge size={18} color="#f59e0b" />
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 8 }}>
              <span style={{ fontSize: 26, fontWeight: 700, color: '#0f172a' }}>
                {loading ? '...' : `${occupancyPercent}%`}
              </span>
              <span style={{ fontSize: 12, color: '#64748b' }}>
                ({activeAssignments.length} / {totalCapacity} seats)
              </span>
            </div>
            <div
              style={{
                width: '100%',
                background: '#e2e8f0',
                height: 6,
                borderRadius: 4,
                marginTop: 8,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${occupancyPercent}%`,
                  height: '100%',
                  background: occupancyPercent > 90 ? '#ef4444' : '#10b981',
                  borderRadius: 4,
                  transition: 'width 0.4s ease',
                }}
              />
            </div>
          </div>

          {/* Card 5: Monthly Revenue */}
          <div
            onClick={() => navigate('/transportation/reports')}
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: '16px 18px',
              cursor: 'pointer',
              borderLeft: '4px solid #10b981',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
                Monthly Billing
              </span>
              <div style={{ background: '#ecfdf5', padding: 8, borderRadius: 6 }}>
                <DollarSign size={18} color="#10b981" />
              </div>
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, color: '#0f172a', marginTop: 8 }}>
              {loading ? '...' : `Rs. ${totalMonthlyRevenue.toLocaleString('en-IN')}`}
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
              Expected monthly transport revenue
            </div>
          </div>
        </div>

        {/* ── Visual Analytics Grid ── */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))',
            gap: 16,
            marginBottom: 22,
          }}
        >
          {/* Chart 1: Route Occupancy vs Capacity */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: 20,
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#0f172a' }}>
                  Route Occupancy vs. Bus Capacity
                </h3>
                <span style={{ fontSize: 12, color: '#64748b' }}>Assigned students compared to vehicle seats</span>
              </div>
              <button
                type="button"
                className="btn btn-outline"
                style={{ fontSize: 12, padding: '4px 10px' }}
                onClick={() => navigate('/transportation/routes')}
              >
                View Routes
              </button>
            </div>

            {routeOccupancyData.length === 0 ? (
              <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>
                No active routes configured yet.
              </div>
            ) : (
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={routeOccupancyData} margin={{ top: 10, right: 10, left: -15, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} interval={0} angle={-15} textAnchor="end" />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      formatter={(val, name) => [`${val} passengers`, name]}
                      labelFormatter={(label, items) => items?.[0]?.payload?.fullName || label}
                      contentStyle={{ borderRadius: 6, fontSize: 12, border: '1px solid #cbd5e1' }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                    <Bar dataKey="Assigned" fill="#0f766e" radius={[4, 4, 0, 0]} name="Assigned Commuters" />
                    <Bar dataKey="Capacity" fill="#94a3b8" radius={[4, 4, 0, 0]} name="Bus Capacity" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Chart 2: Fleet Status & Service Types */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: 20,
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#0f172a' }}>
                  Fleet Status & Service Distribution
                </h3>
                <span style={{ fontSize: 12, color: '#64748b' }}>Vehicle readiness & commuter service types</span>
              </div>
              <button
                type="button"
                className="btn btn-outline"
                style={{ fontSize: 12, padding: '4px 10px' }}
                onClick={() => navigate('/transportation/vehicles')}
              >
                View Fleet
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, height: 260 }}>
              {/* Donut 1: Fleet Status */}
              <div>
                <div style={{ textAlign: 'center', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 6 }}>
                  Fleet Status
                </div>
                <div style={{ width: '100%', height: 210 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={vehicleStatusData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={70}
                        paddingAngle={4}
                      >
                        {vehicleStatusData.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 6, fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Donut 2: Service Types */}
              <div>
                <div style={{ textAlign: 'center', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 6 }}>
                  Commuter Service
                </div>
                <div style={{ width: '100%', height: 210 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={serviceTypeData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={70}
                        paddingAngle={4}
                      >
                        <Cell fill="#0583ad" />
                        <Cell fill="#f59e0b" />
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 6, fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Critical Alerts & Live Fleet Dispatch (2 Column Section) ── */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))',
            gap: 16,
            marginBottom: 22,
          }}
        >
          {/* Section A: Document Expiry Compliance */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: 20,
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldAlert size={18} color={expiryAlerts.length > 0 ? '#ef4444' : '#10b981'} />
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#0f172a' }}>
                  Vehicle Compliance & Expiry Alerts
                </h3>
              </div>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: 12,
                  background: expiryAlerts.length > 0 ? '#fef2f2' : '#f0fdf4',
                  color: expiryAlerts.length > 0 ? '#dc2626' : '#16a34a',
                }}
              >
                {expiryAlerts.length} {expiryAlerts.length === 1 ? 'Alert' : 'Alerts'}
              </span>
            </div>

            {expiryAlerts.length === 0 ? (
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 6,
                  padding: '28px 20px',
                  textAlign: 'center',
                }}
              >
                <CheckCircle2 size={32} color="#10b981" style={{ margin: '0 auto 8px' }} />
                <div style={{ fontWeight: 600, color: '#0f172a', fontSize: 14 }}>All Fleet Documents Compliant</div>
                <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 12 }}>
                  Insurance, fitness certificates, and road taxes are all up to date.
                </p>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 8, maxHeight: 270, overflowY: 'auto' }}>
                {expiryAlerts.map((alt, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 14px',
                      borderRadius: 6,
                      background: alt.severity === 'danger' ? '#fef2f2' : '#fffbeb',
                      border: `1px solid ${alt.severity === 'danger' ? '#fecaca' : '#fde68a'}`,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <strong style={{ fontSize: 13, color: '#0f172a' }}>{alt.vehicle_no}</strong>
                        {alt.model && <span style={{ fontSize: 11, color: '#64748b' }}>({alt.model})</span>}
                      </div>
                      <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                        {alt.docType} &bull; Due: <strong>{alt.date}</strong>
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: 4,
                        background: alt.severity === 'danger' ? '#dc2626' : '#d97706',
                        color: '#ffffff',
                      }}
                    >
                      {alt.severity === 'danger' ? `Expired (${alt.days}d ago)` : `Expires in ${alt.days}d`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section B: Active Dispatch Roster */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: 20,
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Bus size={18} color="#0f766e" />
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#0f172a' }}>
                  Active Route-Vehicle Roster
                </h3>
              </div>
              <button
                type="button"
                className="btn btn-outline"
                style={{ fontSize: 12, padding: '4px 10px' }}
                onClick={() => navigate('/transportation/route-assignments')}
              >
                Manage Setup
              </button>
            </div>

            {routeAssignments.length === 0 ? (
              <div style={{ padding: 30, textAlign: 'center', color: '#94a3b8' }}>
                No active route-vehicle assignments configured.
              </div>
            ) : (
              <div style={{ overflowX: 'auto', maxHeight: 270 }}>
                <table className="data-table" style={{ fontSize: 12 }}>
                  <thead>
                    <tr>
                      <th>Route</th>
                      <th>Vehicle</th>
                      <th>Driver</th>
                      <th style={{ textAlign: 'center' }}>Students</th>
                      <th style={{ textAlign: 'center' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {routeAssignments.slice(0, 5).map((ra) => (
                      <tr key={ra.id}>
                        <td>
                          <strong>{ra.route_name}</strong>
                          <div style={{ fontSize: 10, color: '#64748b' }}>{ra.route_code}</div>
                        </td>
                        <td>
                          <strong>{ra.vehicle_no}</strong>
                          {ra.vehicle_model && (
                            <span style={{ fontSize: 10, color: '#64748b' }}> ({ra.vehicle_model})</span>
                          )}
                        </td>
                        <td>
                          <div>{ra.driver_name?.trim() || '—'}</div>
                          {ra.driver_contact && (
                            <div style={{ fontSize: 10, color: '#64748b', display: 'flex', alignItems: 'center', gap: 3 }}>
                              <Phone size={10} /> {ra.driver_contact}
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: 600, color: '#0f766e' }}>
                          {ra.assigned_students || 0}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span className={`status-badge ${ra.status === 'Active' ? 'active' : 'inactive'}`}>
                            {ra.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* ── Operational Expenses & Quick Telemetry ── */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 14,
            marginBottom: 24,
          }}
        >
          {/* Box 1: Fleet Maintenance Telemetry */}
          <div
            onClick={() => navigate('/transportation/expenses')}
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: 16,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <div style={{ background: '#fef2f2', padding: 12, borderRadius: 8 }}>
              <Wrench size={22} color="#ef4444" />
            </div>
            <div style={{ flex: 1 }}>
              <span style={{ fontSize: 12, color: '#64748b', fontWeight: 500 }}>Total Maintenance Spend</span>
              <div style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', marginTop: 2 }}>
                Rs. {totalMaintenanceSpend.toLocaleString('en-IN')}
              </div>
              <span style={{ fontSize: 11, color: '#ef4444', fontWeight: 500 }}>
                {maintenance.length} service logs recorded
              </span>
            </div>
            <ArrowRight size={16} color="#94a3b8" />
          </div>

          {/* Box 2: Fleet Fuel Telemetry */}
          <div
            onClick={() => navigate('/transportation/expenses')}
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: 16,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <div style={{ background: '#ecfdf5', padding: 12, borderRadius: 8 }}>
              <Fuel size={22} color="#10b981" />
            </div>
            <div style={{ flex: 1 }}>
              <span style={{ fontSize: 12, color: '#64748b', fontWeight: 500 }}>Total Fuel Spend</span>
              <div style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', marginTop: 2 }}>
                Rs. {totalFuelSpend.toLocaleString('en-IN')}
              </div>
              <span style={{ fontSize: 11, color: '#10b981', fontWeight: 500 }}>
                {fuel.reduce((acc, f) => acc + (Number(f.quantity_liters) || 0), 0).toFixed(0)} Liters refueled
              </span>
            </div>
            <ArrowRight size={16} color="#94a3b8" />
          </div>

          {/* Box 3: Dedicated Transport Staff */}
          <div
            onClick={() => navigate('/transportation/staff')}
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: 16,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <div style={{ background: '#f5f3ff', padding: 12, borderRadius: 8 }}>
              <UserCheck size={22} color="#8b5cf6" />
            </div>
            <div style={{ flex: 1 }}>
              <span style={{ fontSize: 12, color: '#64748b', fontWeight: 500 }}>Transport Personnel</span>
              <div style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', marginTop: 2 }}>
                {staff.length} Drivers & Conductors
              </div>
              <span style={{ fontSize: 11, color: '#8b5cf6', fontWeight: 500 }}>
                Active non-teaching transport roster
              </span>
            </div>
            <ArrowRight size={16} color="#94a3b8" />
          </div>
        </div>

        {/* ── Direct Module Shortcuts ── */}
        <div>
          <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.4 }}>
            Quick Management Hub
          </h3>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: 12,
            }}
          >
            {[
              { label: 'Routes & Stops', path: '/transportation/routes', icon: MapPin, color: '#0f766e', desc: 'Manage roadways & fares' },
              { label: 'Vehicles Fleet', path: '/transportation/vehicles', icon: Bus, color: '#0284c7', desc: 'Registry & certifications' },
              { label: 'Route-Vehicle Setup', path: '/transportation/route-assignments', icon: Gauge, color: '#8b5cf6', desc: 'Driver & vehicle pairing' },
              { label: 'Student Assignments', path: '/transportation/students', icon: Users, color: '#10b981', desc: 'Commuter enrollment' },
              { label: 'Vehicle Expenses', path: '/transportation/expenses', icon: Wrench, color: '#f59e0b', desc: 'Maintenance & fuel logs' },
              { label: 'Transport Reports', path: '/transportation/reports', icon: DollarSign, color: '#6366f1', desc: 'Registers & statements' },
            ].map((hub) => (
              <div
                key={hub.label}
                onClick={() => navigate(hub.path)}
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: 6,
                  padding: '14px 16px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = hub.color;
                  e.currentTarget.style.transform = 'translateY(-2px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = '#e2e8f0';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <hub.icon size={16} color={hub.color} />
                  <strong style={{ fontSize: 13, color: '#0f172a' }}>{hub.label}</strong>
                </div>
                <div style={{ fontSize: 11, color: '#64748b' }}>{hub.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TransportationDashboardPage;

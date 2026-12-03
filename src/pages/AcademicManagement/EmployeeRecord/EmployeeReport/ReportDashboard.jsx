import React, { useMemo } from 'react';
import { Users, UserCheck, Briefcase, PieChart } from 'lucide-react';
import { useSchedule } from '../../../../context/ScheduleContext';

// Matches the StatCard convention already used in EmployeeProfilePage.jsx —
// className="stat-card" (theme border/shadow/hover) + a colored icon chip.
const StatCard = ({ icon: Icon, label, value, color }) => (
  <div className="stat-card" style={{
    background: '#fff',
    padding: '20px',
    borderRadius: '12px',
    border: '1px solid #e2e8f0',
    display: 'flex',
    alignItems: 'center',
    gap: '15px',
    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)',
    flex: 1,
    minWidth: '200px'
  }}>
    <div style={{
      width: '48px',
      height: '48px',
      borderRadius: '10px',
      background: `${color}15`,
      color: color,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0
    }}>
      <Icon size={24} />
    </div>
    <div>
      <div style={{ fontSize: '13px', color: '#64748b', fontWeight: '500' }}>{label}</div>
      <div style={{ fontSize: '22px', fontWeight: '700', color: '#1e293b' }}>{value}</div>
    </div>
  </div>
);

const ReportDashboard = () => {
  const { teachers } = useSchedule();

  const stats = useMemo(() => {
    const total = teachers.length;
    const male = teachers.filter(t => t.gender?.toLowerCase() === 'male').length;
    const female = teachers.filter(t => t.gender?.toLowerCase() === 'female').length;
    const depts = new Set(teachers.map(t => t.department).filter(Boolean)).size;
    const active = teachers.filter(t => t.status === 'active' || !t.status).length;
    return { total, male, female, depts, active };
  }, [teachers]);

  return (
    <div style={{ display: 'flex', gap: '20px', padding: '16px 20px 0', flexWrap: 'wrap' }}>
      <StatCard icon={Users} label="Total Employees" value={stats.total} color="#0061a5" />
      <StatCard icon={UserCheck} label="Active Staff" value={stats.active} color="#10b981" />
      <StatCard icon={PieChart} label="Gender (M/F)" value={`${stats.male} / ${stats.female}`} color="#f59e0b" />
      <StatCard icon={Briefcase} label="Departments" value={stats.depts} color="#8b5cf6" />
    </div>
  );
};

export default ReportDashboard;

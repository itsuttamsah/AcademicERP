import React, { useState, useEffect, useMemo } from 'react';
import SearchableSelect from '@/components/SearchableSelect';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import { Spinner } from '@/components/ui/Spinner';
import { useSchedule } from '@/context/ScheduleContext';
import apiClient from '@/utils/apiClient';

const MarkSubmittedStatusTab = () => {
  const { classes = [] } = useSchedule();

  const [formData, setFormData] = useState({
    exam: '',
    class: 'all',
    statusTab: 'Completed'
  });

  const [examTypes, setExamTypes] = useState([]);
  const [statusData, setStatusData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [entries, setEntries] = useState(10);

  // Fetch exam types
  useEffect(() => {
    const fetchExams = async () => {
      try {
        const data = await apiClient.get('/api/exam-types');
        setExamTypes(data || []);
      } catch (err) {
        console.error('Failed to load exams', err);
        setError('Network error loading exams.');
      }
    };
    fetchExams();
  }, []);

  // Fetch status data when exam is selected
  useEffect(() => {
    const fetchStatus = async () => {
      if (!formData.exam) return;
      setLoading(true);
      setError(null);
      try {
        const data = await apiClient.get(`/api/mark-entries/submission-status?exam_id=${formData.exam}`);
        setStatusData(data || []);
      } catch (err) {
        console.error('Failed to fetch status', err);
        setError(err.message || 'Network error fetching status.');
      } finally {
        setLoading(false);
      }
    };
    fetchStatus();
  }, [formData.exam]);

  const examOptions = useMemo(() =>
    examTypes.map(e => ({ value: String(e.id), label: e.display_name || e.name || e.exam_name })),
    [examTypes]);

  const classOptions = useMemo(() => {
    const opts = [{ value: 'all', label: 'All Classes' }];
    classes.forEach(c => opts.push({ value: String(c.id), label: c.class_name }));
    return opts;
  }, [classes]);

  const filteredData = useMemo(() => {
    let data = statusData || [];

    if (formData.statusTab === 'Completed') {
      data = data.filter(d => d.status === 'Completed');
    } else if (formData.statusTab === 'In Progress') {
      data = data.filter(d => d.status === 'In Progress');
    } else {
      data = data.filter(d => d.status === 'Pending');
    }

    if (formData.class !== 'all') {
      data = data.filter(d => String(d.class_id) === formData.class);
    }

    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      data = data.filter(d =>
        (d.className || '').toLowerCase().includes(s) ||
        (d.subjectName || '').toLowerCase().includes(s)
      );
    }
    return data;
  }, [statusData, formData.statusTab, formData.class, searchTerm]);

  const completedCount = statusData.filter(d => d.status === 'Completed').length;
  const inProgressCount = statusData.filter(d => d.status === 'In Progress').length;
  const pendingCount = statusData.filter(d => d.status === 'Pending').length;

  const primaryHeaderStyle = {
    background: 'var(--primary)',
    padding: '0 20px',
    display: 'flex',
    alignItems: 'flex-end',
    height: '42px',
    borderRadius: '4px 4px 0 0',
    border: '1.5px solid var(--primary)'
  };

  const statusTabStyle = (active) => ({
    padding: '10px 24px',
    fontSize: '12px',
    fontWeight: '500',
    color: active ? 'var(--primary)' : '#fff',
    background: active ? '#fff' : 'rgba(255,255,255,0.15)',
    borderRadius: '4px 4px 0 0',
    cursor: 'pointer',
    border: 'none',
    marginRight: '4px',
    transition: 'all 0.2s',
    textTransform: 'uppercase',
    height: active ? '34px' : '30px'
  });

  const badgeStyle = (active) => ({
    background: active ? '#eef2ff' : 'rgba(255,255,255,0.2)',
    color: active ? 'var(--primary)' : '#fff',
    padding: '1px 6px',
    borderRadius: '10px',
    fontSize: '10px',
    marginLeft: '6px'
  });

  const statusBadge = (status) => {
    const styles = {
      Completed: { background: '#dcfce7', color: '#166534' },
      'In Progress': { background: '#fef9c3', color: '#854d0e' },
      Pending: { background: '#fee2e2', color: '#991b1b' }
    };
    const s = styles[status] || styles.Pending;
    return (
      <span style={{
        display: 'inline-flex', alignItems: 'center', gap: '4px',
        padding: '3px 10px', borderRadius: '9999px', fontSize: '12px',
        fontWeight: '600', ...s
      }}>
        <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: 'currentColor' }} />
        {status}
      </span>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '16px 20px 0 20px' }} className="animate-fadeIn">

      {/* Filter Bar */}
      <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ width: '350px' }}>
          <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#64748b', marginBottom: '6px' }}>
            Select Examination <span style={{ color: '#ef4444' }}>*</span>
          </label>
          <SearchableSelect
            options={examOptions}
            value={formData.exam}
            onChange={val => setFormData({ ...formData, exam: val })}
            placeholder="Choose Examination..."
          />
        </div>
        <div style={{ width: '220px' }}>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: '500', color: '#64748b', marginBottom: '6px', textTransform: 'uppercase' }}>Filter Class</label>
          <SearchableSelect
            options={classOptions}
            value={formData.class}
            onChange={val => setFormData({ ...formData, class: val })}
            placeholder="All Classes"
          />
        </div>

        {/* Summary pills */}
        {statusData.length > 0 && (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginLeft: '8px' }}>
            <span style={{ background: '#dcfce7', color: '#166534', padding: '4px 12px', borderRadius: '9999px', fontSize: '12px', fontWeight: '600' }}>✓ {completedCount} Completed</span>
            <span style={{ background: '#fef9c3', color: '#854d0e', padding: '4px 12px', borderRadius: '9999px', fontSize: '12px', fontWeight: '600' }}>⏳ {inProgressCount} In Progress</span>
            <span style={{ background: '#fee2e2', color: '#991b1b', padding: '4px 12px', borderRadius: '9999px', fontSize: '12px', fontWeight: '600' }}>⧖ {pendingCount} Pending</span>
          </div>
        )}
      </div>

      {error && (
        <div style={{ padding: '12px 16px', background: '#fff1f2', border: '1px solid #fecdd3', borderRadius: '6px', color: '#be123c', fontSize: '13px' }}>
          {error}
        </div>
      )}

      {/* Status Table */}
      <div style={{ display: 'flex', flexDirection: 'column' }}>

        {/* Tab Header */}
        <div style={primaryHeaderStyle}>
          {['Completed', 'In Progress', 'Pending'].map(tab => (
            <button
              key={tab}
              style={statusTabStyle(formData.statusTab === tab)}
              onClick={() => setFormData({ ...formData, statusTab: tab })}
            >
              {tab}
              <span style={badgeStyle(formData.statusTab === tab)}>
                {tab === 'Completed' ? completedCount : tab === 'In Progress' ? inProgressCount : pendingCount}
              </span>
            </button>
          ))}
        </div>

        {/* Table Container */}
        <div style={{ border: '1.5px solid #c8c8d9', borderTop: 'none', background: '#fff', borderRadius: '0 0 4px 4px' }}>
          <TableControls
            searchValue={searchTerm}
            onSearchChange={setSearchTerm}
            showEntries={entries}
            onEntriesChange={setEntries}
            hideAdd={true}
            hideExport={true}
            hidePrint={true}
          />

          {loading ? (
            <Spinner container text="Loading status data..." />
          ) : (
            <DataTable
              columns={[
                { key: 'sn', label: 'S.N.', width: 60, align: 'center', render: (_, idx) => idx + 1 },
                {
                  key: 'classSec',
                  label: 'Class / Section',
                  render: row => `${row.className}${row.sectionName ? ` - ${row.sectionName}` : ''}`
                },
                { key: 'subjectName', label: 'Subject' },
                {
                  key: 'submitted_count',
                  label: 'Submitted',
                  align: 'center',
                  render: row => `${row.submitted_count} / ${row.total_students}`
                },
                {
                  key: 'status',
                  label: 'Status',
                  render: row => statusBadge(row.status)
                },
                {
                  key: 'last_updated',
                  label: 'Last Updated',
                  render: row => row.last_updated ? new Date(row.last_updated).toLocaleString() : '-'
                }
              ]}
              rows={filteredData.slice(0, entries)}
              showActions={false}
              />
          )}
        </div>
      </div>
    </div>
  );
};

export default MarkSubmittedStatusTab;

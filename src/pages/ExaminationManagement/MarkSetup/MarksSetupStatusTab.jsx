import React, { useState, useEffect, useCallback, useMemo } from 'react';
import apiClient from '@/utils/apiClient';
import NepaliDate from 'nepali-date-converter';
import TableControls from '@/components/TableControls';
import DataTable from '@/components/DataTable';
import { Spinner } from '@/components/ui/Spinner';
import SearchableSelect from '@/components/SearchableSelect';
const MarksSetupStatusTab = () => {
  const [examTypes, setExamTypes] = useState([]);
  const [selectedExamType, setSelectedExamType] = useState('');
  const [statusData, setStatusData] = useState([]);
  const [activeTab, setActiveTab] = useState('completed'); // 'completed' or 'pending'
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [entries, setEntries] = useState(10);

  // Conversion helpers: AD to BS
  const adToBs = (adStr) => {
    if (!adStr) return '';
    try {
      const date = new Date(adStr);
      if (isNaN(date.getTime())) return '';
      const nd = new NepaliDate(date);
      return nd.format('YYYY-MM-DD');
    } catch (e) { return ''; }
  };

  useEffect(() => {
    const fetchExamTypes = async () => {
      try {
        const data = await apiClient.get('/api/exam-types');
        setExamTypes(data || []);
      } catch (err) {
        console.error("Fetch exam types error", err);
      }
    };
    fetchExamTypes();
  }, []);

  const fetchStatus = useCallback(async () => {
    if (!selectedExamType) { setStatusData([]); return; }
    setLoading(true);
    try {
      const data = await apiClient.get(`/api/mark-setups/status?exam_id=${selectedExamType}`);
      setStatusData(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [selectedExamType]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Reset pagination on search or tab change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, activeTab, selectedExamType]);

  const completed = statusData.filter(item => item.status === 'Completed');
  const pending = statusData.filter(item => item.status === 'Pending');

  const filteredData = (activeTab === 'completed' ? completed : pending).filter(item => {
    const searchLower = searchTerm.toLowerCase();
    const classSec = `${item.className} ${item.sectionName ? `- ${item.sectionName}` : ''}`.toLowerCase();
    return classSec.includes(searchLower);
  });

  // Pagination Logic
  const totalPages = Math.ceil(filteredData.length / entries);
  const displayedRows = filteredData.slice((currentPage - 1) * entries, currentPage * entries);

  // Define Columns for DataTable
  const columns = useMemo(() => {
    const baseCols = [
      {
        key: 'sn',
        label: 'S.NO.',
        align: 'center',
        width: 80,
        render: (_, idx) => ((currentPage - 1) * entries) + idx + 1
      },
      {
        key: 'classSec',
        label: 'CLASS / SECTION',
        render: (row) => `${row.className} ${row.sectionName ? `- ${row.sectionName}` : ''}`
      }
    ];

    if (activeTab === 'completed') {
      baseCols.push({
        key: 'total_full_marks',
        label: 'FULL MARKS',
        align: 'center',
        width: 150,
        render: (row) => (
          <span style={{ padding: '2px 8px', background: '#f0fdf4', color: '#166534', borderRadius: '4px', fontWeight: '500', border: '1px solid #bbf7d0' }}>
            {row.total_full_marks ? (row.show_decimals ? parseFloat(row.total_full_marks).toFixed(2) : Math.round(parseFloat(row.total_full_marks))) : '-'}
          </span>
        )
      });
      baseCols.push({
        key: 'total_pass_marks',
        label: 'PASS MARKS',
        align: 'center',
        width: 150,
        render: (row) => (
          <span style={{ padding: '2px 8px', background: '#fef2f2', color: '#991b1b', borderRadius: '4px', fontWeight: '500', border: '1px solid #fecaca' }}>
            {row.total_pass_marks ? (row.show_decimals ? parseFloat(row.total_pass_marks).toFixed(2) : Math.round(parseFloat(row.total_pass_marks))) : '-'}
          </span>
        )
      });
      baseCols.push({
        key: 'created_at',
        label: 'CREATED AT',
        align: 'center',
        width: 180,
        render: (row) => adToBs(row.created_at)
      });
    } else {
      baseCols.push({
        key: 'status',
        label: 'STATUS',
        align: 'center',
        width: 180,
        render: () => (
          <span style={{ padding: '2px 8px', background: '#f1f5f9', color: '#94a3b8', borderRadius: '4px', fontWeight: '500' }}>
            PENDING
          </span>
        )
      });
    }

    return baseCols;
  }, [activeTab, currentPage, entries]);

  return (
    <div className="tab-content tab-content--flush animate-fadeIn">

      {/* Top Filter */}
      <div className="form-section-flat" style={{ marginBottom: '20px' }}>
        <div style={{ width: '400px' }}>
          <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: 'var(--text-mid)', marginBottom: '8px' }}>
            Exam Type <span className="req">*</span>
          </label>
          <SearchableSelect
            options={examTypes.map(t => ({ value: String(t.id), label: t.display_name || t.name }))}
            value={selectedExamType}
            onChange={val => setSelectedExamType(val)}
            placeholder="Select Exam Type"
          />
        </div>
      </div>

      {/* Segmented Tabs Header (Solid Design) */}
      <div style={{
        background: 'var(--primary)',
        padding: '0 20px',
        display: 'flex',
        alignItems: 'flex-end',
        height: '42px',
        borderRadius: '4px 4px 0 0',
        border: '1.5px solid var(--primary)'
      }}>
        <button
          onClick={() => setActiveTab('completed')}
          style={{
            padding: '0 30px',
            height: activeTab === 'completed' ? '34px' : '30px',
            background: activeTab === 'completed' ? '#fff' : 'rgba(255,255,255,0.2)',
            color: activeTab === 'completed' ? 'var(--primary)' : '#fff',
            border: 'none',
            borderRadius: '4px 4px 0 0',
            fontSize: '12px',
            fontWeight: '500',
            cursor: 'pointer',
            transition: 'all 0.2s',
            textTransform: 'uppercase',
            marginRight: '4px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <span>Completed</span>
          <span style={{
            background: activeTab === 'completed' ? '#f1f5f9' : 'rgba(255,255,255,0.2)',
            color: activeTab === 'completed' ? 'var(--primary)' : '#fff',
            padding: '1px 6px',
            borderRadius: '10px',
            fontSize: '10px'
          }}>
            {completed.length}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('pending')}
          style={{
            padding: '0 30px',
            height: activeTab === 'pending' ? '34px' : '30px',
            background: activeTab === 'pending' ? '#fff' : 'rgba(255,255,255,0.2)',
            color: activeTab === 'pending' ? 'var(--primary)' : '#fff',
            border: 'none',
            borderRadius: '4px 4px 0 0',
            fontSize: '12px',
            fontWeight: '500',
            cursor: 'pointer',
            transition: 'all 0.2s',
            textTransform: 'uppercase',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <span>Pending</span>
          <span style={{
            background: activeTab === 'pending' ? '#f1f5f9' : 'rgba(255,255,255,0.2)',
            color: activeTab === 'pending' ? 'var(--primary)' : '#fff',
            padding: '1px 6px',
            borderRadius: '10px',
            fontSize: '10px'
          }}>
            {pending.length}
          </span>
        </button>
      </div>

      <div style={{ border: '1.5px solid #e2e8f0', borderTop: 'none', borderRadius: '0 0 4px 4px', background: '#fff' }}>
        <TableControls
          hideAdd={true}
          hideEntries={true}
          searchValue={searchTerm}
          onSearchChange={setSearchTerm}
          showEntries={entries}
          onEntriesChange={setEntries}
          data={filteredData}
          columns={columns.map(c => ({ key: c.key, label: c.label, getValue: c.render || (r => r[c.key]) }))}
          title={`Mark_Setup_Status_${activeTab}`}
        />

        {loading ? (
          <Spinner container text="Loading status..." />
        ) : (
          <DataTable
            columns={columns}
            rows={displayedRows}
            showActions={false}
            totalCount={filteredData.length}
            stickyHeader
            maxHeight="calc(100vh - 360px)"
            pagination={{
              current: currentPage,
              total: totalPages,
              perPage: entries,
              onChange: setCurrentPage
            }}
          />
        )}
      </div>
    </div>
  );
};

export default MarksSetupStatusTab;

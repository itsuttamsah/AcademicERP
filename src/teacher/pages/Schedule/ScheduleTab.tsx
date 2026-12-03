import React, { useState } from 'react';
import NepaliDatePicker from '../../../components/NepaliDatePicker';
import TableControls from '../../../components/TableControls';
import DataTable from '../../../components/DataTable';
import { Eye } from 'lucide-react';
import { TableEditButton } from '../../../components/ui/Button';
import NepaliDate from 'nepali-date-converter';

const HARDCODED_SCHEDULE = [
  { id: 1, date: '2083-04-05', time: '10:00 AM', title: 'Staff Meeting', type: 'Meeting', description: 'Monthly staff meeting in the conference hall.', status: 'Upcoming' },
  { id: 2, date: '2083-04-05', time: '1:30 PM', title: 'Grade 8 Exam Paper Submission', type: 'Task', description: 'Submit the Grade 8 English examination papers.', status: 'Pending' },
  { id: 3, date: '2083-04-06', time: '9:00 AM', title: 'Parent-Teacher Meeting', type: 'Meeting', description: 'Meeting with parents of Grade 10 students.', status: 'Scheduled' },
  { id: 4, date: '2083-04-06', time: '3:00 PM', title: 'Lesson Plan Submission', type: 'Task', description: 'Submit next week\'s lesson plan.', status: 'Completed' },
];

const ScheduleTab: React.FC = () => {
  // Use today's Nepali Date by default
  const todayND = new NepaliDate();
  const yyyy = todayND.getYear();
  const mm = String(todayND.getMonth() + 1).padStart(2, '0');
  const dd = String(todayND.getDate()).padStart(2, '0');
  const todayString = `${yyyy}-${mm}-${dd}`;

  const [selectedDate, setSelectedDate] = useState(todayString);
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Filter based on selected date (for demo, just keeping all or filtering exactly)
  const filteredData = HARDCODED_SCHEDULE.filter(item => {
    const matchSearch = Object.values(item).some(val => 
      String(val).toLowerCase().includes(search.toLowerCase())
    );
    const matchDate = selectedDate ? item.date === selectedDate : true;
    return matchSearch && matchDate;
  });

  const totalPages = Math.max(1, Math.ceil(filteredData.length / entries));
  const displayedRows = filteredData.slice((currentPage - 1) * entries, currentPage * entries);

  const columns = [
    { key: 'date', label: 'Date', width: 100 },
    { key: 'time', label: 'Time', width: 100 },
    { key: 'title', label: 'Title', width: 220 },
    { key: 'type', label: 'Type', width: 100 },
    { key: 'description', label: 'Description', width: 280 },
    { 
      key: 'status', 
      label: 'Status', 
      width: 100,
      render: (r: any) => {
        let color = '#64748b';
        let bg = '#f1f5f9';
        if (r.status === 'Completed') { color = '#10b981'; bg = '#ecfdf5'; }
        if (r.status === 'Upcoming' || r.status === 'Scheduled') { color = '#3b82f6'; bg = '#eff6ff'; }
        if (r.status === 'Pending') { color = '#f59e0b'; bg = '#fffbeb'; }
        
        return (
          <span style={{ 
            fontSize: 11, fontWeight: 700, padding: '3px 8px', 
            borderRadius: 12, backgroundColor: bg, color: color, textTransform: 'uppercase'
          }}>
            {r.status}
          </span>
        );
      }
    },
    { 
      key: 'action', 
      label: 'Action', 
      align: 'center' as const, 
      width: 80,
      render: () => (
        <TableEditButton
          icon={Eye}
          title="View Schedule"
          onClick={() => alert('View Schedule')}
        />
      )
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      {/* Top Controls */}
      <div style={{ padding: '20px 20px 0', display: 'flex', flexWrap: 'wrap', gap: '20px' }}>
        <div style={{ minWidth: '220px' }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 6 }}>
            Date
          </label>
          <NepaliDatePicker 
            value={selectedDate} 
            onChange={(v: string) => { setSelectedDate(v); setCurrentPage(1); }} 
          />
        </div>
      </div>

      <div style={{ padding: '14px 20px 0' }}>
        <TableControls
          hideAdd
          searchValue={search}
          onSearchChange={(v: string) => { setSearch(v); setCurrentPage(1); }}
          showEntries={entries}
          onEntriesChange={(v: number) => { setEntries(v); setCurrentPage(1); }}
          data={filteredData}
          filename="daily_schedule.csv"
        />
      </div>

      {/* Table Area */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '0 20px 20px' }}>
        <style>{`
          .sticky-schedule-table .data-table thead th {
            position: sticky;
            top: 0;
            z-index: 5;
            background: #f8fafc;
          }
        `}</style>
        <div className="sticky-schedule-table">
          <DataTable
            columns={columns}
            rows={displayedRows}
            showActions={false}
            showFooter={true}
            pagination={{
              current: currentPage,
              total: totalPages,
              perPage: entries,
              onChange: setCurrentPage
            }}
            totalCount={filteredData.length}
          />
        </div>
      </div>
    </div>
  );
};

export default ScheduleTab;

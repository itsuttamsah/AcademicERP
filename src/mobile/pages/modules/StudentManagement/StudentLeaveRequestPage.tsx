import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, CheckCircle2, XCircle, Clock, AlertCircle, Search, ArrowLeft, User, MessageSquare } from 'lucide-react';
import NepaliDate from 'nepali-date-converter';
import NepaliDatePicker from '../../../../components/NepaliDatePicker';
import API_URL from '../../../../config/api.js';
import { useTeacher } from '../../../../teacher/context/TeacherContext';
import { useComingSoon } from '../../../useComingSoon';
import {
  MobilePageHeader,
  MobileSearchInput,
  MobileSelect,
  MobileButton,
  MobileBadge,
} from '../../../components';
import type { MobileSelectOption } from '../../../components';
import { confirmDialog, alertDialog } from '@/components/ConfirmDialog';

interface LeaveRequest {
  id: string;
  studentId: string;
  studentName: string;
  class: string;
  section: string;
  rollNo: string;
  requestDate: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  gender?: string;
}

const SORT_OPTIONS: MobileSelectOption[] = [
  { value: 'today', label: 'Recent First' },
  { value: 'name', label: 'Student Name' },
  { value: 'class', label: 'Class Name' },
  { value: 'status', label: 'Status' },
];

const getNepaliDateRange = (days: number = 14) => {
  const today = new NepaliDate();
  const fromDate = new NepaliDate(today.getYear(), today.getMonth(), today.getDate() - 7);
  const toDate = new NepaliDate(today.getYear(), today.getMonth(), today.getDate() + days - 1);
  return { fromDate, toDate };
};

const formatDateForInput = (nepaliDate: NepaliDate) => {
  const y = nepaliDate.getYear();
  const m = String(nepaliDate.getMonth() + 1).padStart(2, '0');
  const d = String(nepaliDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const StudentLeaveRequestPage: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const { showComingSoon, ComingSoonToast } = useComingSoon();

  const [loading, setLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);

  // Nepali Calendar Date Range - Default to preceding 7 days up to 14 days out
  const { fromDate: defaultFromDate, toDate: defaultToDate } = getNepaliDateRange(14);
  const [fromDate, setFromDate] = useState(formatDateForInput(defaultFromDate));
  const [toDate, setToDate] = useState(formatDateForInput(defaultToDate));

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('today');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchLeaveRequests = async () => {
    if (!token) return;
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      params.append('fromDate', fromDate);
      params.append('toDate', toDate);

      const response = await fetch(`${API_URL}/api/teacher-portal/student-leave-requests?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error('Failed to fetch leave requests');
      const data = await response.json();
      setLeaveRequests(Array.isArray(data) ? data : data.data || []);
    } catch (err: any) {
      console.error('Error fetching leave requests:', err);
      setError('Failed to load leave requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaveRequests();
  }, [token, fromDate, toDate]);

  const filteredSorted = useMemo(() => {
    let results = leaveRequests.filter((req) => {
      const q = search.trim().toLowerCase();
      return (
        !q ||
        (req.studentName && req.studentName.toLowerCase().includes(q)) ||
        (req.reason && req.reason.toLowerCase().includes(q)) ||
        (req.studentId && req.studentId.toLowerCase().includes(q))
      );
    });

    switch (sortBy) {
      case 'name':
        results.sort((a, b) => (a.studentName || '').localeCompare(b.studentName || ''));
        break;
      case 'class':
        results.sort((a, b) => (a.class || '').localeCompare(b.class || ''));
        break;
      case 'status':
        results.sort((a, b) => (a.status || '').localeCompare(b.status || ''));
        break;
      case 'today':
      default:
        results.sort((a, b) => (b.requestDate || '').localeCompare(a.requestDate || ''));
        break;
    }

    return results;
  }, [leaveRequests, search, sortBy]);

  const handleApprove = async (id: string) => {
    if (!token || !await confirmDialog('Approve this student leave request?')) return;
    try {
      setActionLoadingId(id);
      const response = await fetch(`${API_URL}/api/teacher-portal/student-leave-requests/${id}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to approve request');
      setLeaveRequests((prev) =>
        prev.map((req) => (req.id === id ? { ...req, status: 'approved' } : req))
      );
    } catch (err) {
      console.error('Error approving request:', err);
      alert('Failed to approve leave request.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (id: string) => {
    if (!token || !await confirmDialog('Reject this student leave request?')) return;
    try {
      setActionLoadingId(id);
      const response = await fetch(`${API_URL}/api/teacher-portal/student-leave-requests/${id}/reject`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to reject request');
      setLeaveRequests((prev) =>
        prev.map((req) => (req.id === id ? { ...req, status: 'rejected' } : req))
      );
    } catch (err) {
      console.error('Error rejecting request:', err);
      alert('Failed to reject leave request.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const pendingCount = leaveRequests.filter((r) => r.status === 'pending').length;

  return (
    <div className="mob-dash" style={{ background: '#f8fafc', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Page Header */}
      <MobilePageHeader
        title="Student Leaves"
        onBack={() => navigate('/mobile-app/dashboard')}
        stickyControls={
          <>
            {/* Nepali Date Range Picker Controls */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  FROM DATE (B.S.)
                </label>
                <NepaliDatePicker value={fromDate} onChange={setFromDate} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                  TO DATE (B.S.)
                </label>
                <NepaliDatePicker value={toDate} onChange={setToDate} />
              </div>
            </div>

            {/* Search and Sort row */}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', width: '100%' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <MobileSearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search student or reason"
                />
              </div>
              <div style={{ width: '110px', flexShrink: 0 }}>
                <MobileSelect
                  options={SORT_OPTIONS}
                  value={sortBy}
                  onChange={setSortBy}
                  placeholder="Sort By"
                />
              </div>
            </div>

            {/* Frozen Count Info subheader */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid #f1f5f9' }}>
              <span style={{ fontSize: '13px', fontWeight: '700', color: '#475569' }}>
                Total Requests: {filteredSorted.length}
              </span>
              {pendingCount > 0 && (
                <MobileBadge status="warning" size="sm" showDot>
                  {pendingCount} Pending
                </MobileBadge>
              )}
            </div>
          </>
        }
      />

      {/* Requests List */}
      <div style={{ flex: 1, padding: '4px 0 30px', overflowY: 'auto' }}>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#64748b', fontSize: '13.5px' }}>
            Loading leave applications...
          </div>
        ) : error ? (
          <div style={{ padding: '30px', textAlign: 'center', color: '#ef4444', fontSize: '13.5px' }}>
            {error}
          </div>
        ) : filteredSorted.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#64748b', fontSize: '13.5px' }}>
            No leave requests found in this range.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {filteredSorted.map((req, idx) => {
              const isExpanded = expandedId === req.id;
              const statusColors = {
                pending: { bg: '#fef3c7', text: '#d97706', label: 'Pending', icon: Clock },
                approved: { bg: '#dcfce7', text: '#16a34a', label: 'Approved', icon: CheckCircle2 },
                rejected: { bg: '#fee2e2', text: '#dc2626', label: 'Rejected', icon: XCircle },
              }[req.status] || { bg: '#f1f5f9', text: '#475569', label: 'Unknown', icon: AlertCircle };

              const StatusIcon = statusColors.icon;

              return (
                <div
                  key={req.id}
                  style={{
                    background: idx % 2 === 0 ? '#ffffff' : '#f3f4f6',
                    borderBottom: '1px solid #e2e8f0',
                    transition: 'background 0.15s ease',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      padding: '14px 16px',
                      cursor: 'pointer',
                    }}
                    onClick={() => setExpandedId(isExpanded ? null : req.id)}
                  >
                    {/* Top Row: Avatar & Student Details */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                        <img
                          src={(req.gender || '').toLowerCase() === 'female' ? '/assets/Student-Girl-Icon.png' : '/assets/Student-Boy-Icon.png'}
                          alt=""
                          style={{ width: '42px', height: '42px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: '700', fontSize: '14px', color: '#0b3154' }}>
                            {req.studentName}
                          </div>
                          <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
                            SID: {req.studentId || '—'} • Class {req.class}{req.section ? ` - ${req.section}` : ''}
                          </div>
                        </div>
                      </div>

                      {/* Status Tag */}
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          background: statusColors.bg,
                          color: statusColors.text,
                          padding: '4px 8px',
                          borderRadius: '12px',
                          fontSize: '11.5px',
                          fontWeight: '700',
                        }}
                      >
                        <StatusIcon size={12} />
                        {statusColors.label}
                      </span>
                    </div>

                    {/* Middle Row Summary: Date Range */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', fontSize: '12px', color: '#475569', fontWeight: '600' }}>
                      <span>Leave Dates:</span>
                      <span style={{ color: '#0f172a', fontWeight: '700' }}>
                        {req.fromDate} to {req.toDate}
                      </span>
                    </div>

                    {/* Collapsible Details Drawer */}
                    {isExpanded && (
                      <div
                        style={{
                          marginTop: '12px',
                          padding: '10px 12px',
                          borderRadius: '8px',
                          background: 'rgba(255, 255, 255, 0.65)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px',
                          border: '1px solid #e2e8f0',
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div>
                          <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase' }}>Reason for Leave:</span>
                          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#334155', lineHeight: '1.45', fontWeight: '500' }}>
                            {req.reason || 'No reason provided.'}
                          </p>
                        </div>
                        {req.requestDate && (
                          <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #f1f5f9', paddingTop: '6px' }}>
                            <span>Applied On:</span>
                            <span style={{ fontWeight: '600' }}>{req.requestDate.split('T')[0]}</span>
                          </div>
                        )}

                        {/* Action buttons (only show if pending) */}
                        {req.status === 'pending' && (
                          <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                            <MobileButton
                              variant="outline"
                              size="sm"
                              fullWidth
                              isLoading={actionLoadingId === req.id}
                              onClick={() => handleReject(req.id)}
                            >
                              Reject
                            </MobileButton>
                            <MobileButton
                              variant="secondary"
                              size="sm"
                              fullWidth
                              isLoading={actionLoadingId === req.id}
                              onClick={() => handleApprove(req.id)}
                            >
                              Approve
                            </MobileButton>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {ComingSoonToast}
    </div>
  );
};

export default StudentLeaveRequestPage;

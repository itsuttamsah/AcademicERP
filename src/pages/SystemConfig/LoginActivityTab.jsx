import React, { useState, useEffect, useCallback } from 'react';
import { Monitor, Smartphone, Tablet, Globe, Clock, CheckCircle, XCircle,
         AlertTriangle, RefreshCw, Filter, LogOut, Eye, Activity, Wifi, Key,
         ChevronLeft, ChevronRight } from 'lucide-react';
import API_URL from '../../config/api';
import { TableSpinner } from '../../components/ui/Spinner';
import './LoginActivityTab.css';

// ─── Utilities ───────────────────────────────────────────────────────────────
const fmtDate = (ts) => {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('en-US', {
    year: 'numeric', month: 'short', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
  });
};

const timeAgo = (ts) => {
  if (!ts) return '';
  const diff = Math.floor((Date.now() - new Date(ts)) / 1000);
  if (diff < 60)    return `${diff}s ago`;
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

const DeviceIcon = ({ type, size = 16 }) => {
  if (type === 'mobile')  return <Smartphone size={size} />;
  if (type === 'tablet')  return <Tablet     size={size} />;
  return <Monitor size={size} />;
};

// ─── Stat Card ────────────────────────────────────────────────────────────────
const StatCard = ({ icon: Icon, label, value, color }) => (
  <div className="lac-stat-card">
    <div className="lac-stat-icon" style={{ color }}>
      <Icon size={18} />
    </div>
    <div className="lac-stat-body">
      <div className="lac-stat-value">{value ?? '—'}</div>
      <div className="lac-stat-label">{label}</div>
    </div>
  </div>
);

// ─── Alert Banner ─────────────────────────────────────────────────────────────
const AlertBanners = ({ alerts }) => {
  if (!alerts || alerts.length === 0) return null;
  return (
    <div className="lac-alerts-wrap">
      {alerts.map((a, i) => (
        <div key={i} className="lac-alert-banner">
          <AlertTriangle size={15} className="lac-alert-icon" />
          <div className="lac-alert-text">
            {a.type === 'new_ip' && (
              <>
                <strong>New IP address detected</strong> — your account was accessed from{' '}
                <code>{a.ip}</code> for the first time ({fmtDate(a.time)}).
              </>
            )}
            {a.type === 'failed_attempts' && (
              <>
                <strong>Suspicious activity</strong> — {a.count} failed login attempt(s)
                were recorded in the last {a.period}.
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

// ─── Status Badge ─────────────────────────────────────────────────────────────
const StatusBadge = ({ status }) =>
  status === 'Success' ? (
    <span className="lac-badge lac-badge-success">
      <CheckCircle size={11} /> Success
    </span>
  ) : (
    <span className="lac-badge lac-badge-failed">
      <XCircle size={11} /> Failed
    </span>
  );

// ─── Session Row ──────────────────────────────────────────────────────────────
const SessionRow = ({ s, onRevoke, revoking }) => (
  <div className="lac-session-row">
    <div className="lac-session-device-icon">
      <DeviceIcon type={s.device_type} size={17} />
    </div>
    <div className="lac-session-details">
      <div className="lac-session-name">
        {s.browser || 'Unknown Browser'} &middot; {s.os || 'Unknown OS'}
      </div>
      <div className="lac-session-meta">
        <Globe size={11} />
        <span>{s.ip_address || '—'}</span>
        <span className="lac-dot">·</span>
        <Clock size={11} />
        <span>{fmtDate(s.created_at)}</span>
      </div>
    </div>
    <button
      className="lac-revoke-btn"
      onClick={() => onRevoke(s.session_id)}
      disabled={revoking === s.session_id}
      title="Revoke this session"
    >
      <LogOut size={13} />
      <span>{revoking === s.session_id ? 'Revoking…' : 'Revoke'}</span>
    </button>
  </div>
);

// ─── Pagination ───────────────────────────────────────────────────────────────
const Pagination = ({ page, pages, total, onChange }) => {
  if (pages <= 1) return null;
  return (
    <div className="lac-pagination">
      <span className="lac-pg-info">{total} record{total !== 1 ? 's' : ''}</span>
      <div className="lac-pg-controls">
        <button className="lac-pg-btn" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft size={14} />
        </button>
        <span className="lac-pg-label">Page {page} of {pages}</span>
        <button className="lac-pg-btn" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────
const LoginActivityTab = () => {
  const [data, setData]               = useState(null);
  const [loading, setLoading]         = useState(true);
  const [histLoading, setHistLoading] = useState(false);
  const [error, setError]             = useState('');
  const [page, setPage]               = useState(1);
  const [statusFilter, setStatus]     = useState('all');
  const [activeTab, setActiveTab]     = useState('history');
  const [revoking, setRevoking]       = useState(null);
  const [banner, setBanner]           = useState(null); // { msg, type }

  const showBanner = (msg, type = 'success') => {
    setBanner({ msg, type });
    setTimeout(() => setBanner(null), 3500);
  };

  const getAuthHeader = () => {
    const token = localStorage.getItem('erp_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const fetchData = useCallback(async (pg = 1, sf = 'all', initial = false) => {
    if (initial) setLoading(true); else setHistLoading(true);
    setError('');
    try {
      const res = await fetch(
        `${API_URL}/api/login-activity?page=${pg}&limit=15&status=${sf}`,
        { headers: getAuthHeader() }
      );
      if (!res.ok) throw new Error('Failed to fetch login activity');
      setData(await res.json());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setHistLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(1, 'all', true); }, [fetchData]);

  const handlePageChange = (pg) => {
    setPage(pg);
    fetchData(pg, statusFilter);
  };

  const handleStatusChange = (sf) => {
    setStatus(sf);
    setPage(1);
    fetchData(1, sf);
  };

  const handleRevoke = async (sessionId) => {
    setRevoking(sessionId);
    try {
      const res = await fetch(`${API_URL}/api/login-activity/session/${sessionId}`, {
        method: 'DELETE',
        headers: getAuthHeader(),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to revoke session');
      showBanner('Session revoked successfully.', 'success');
      fetchData(page, statusFilter);
    } catch (err) {
      showBanner(err.message, 'error');
    } finally {
      setRevoking(null);
    }
  };

  // ── Loading skeleton ──────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="lac-root">
        <div className="lac-skeleton-row">
          {[1, 2, 3, 4, 5].map(i => <div key={i} className="lac-skeleton-stat" />)}
        </div>
        <div className="lac-skeleton-card" />
        <div className="lac-skeleton-table" />
      </div>
    );
  }

  // ── Error state ───────────────────────────────────────────────────────────
  if (error && !data) {
    return (
      <div className="lac-root">
        <div className="lac-error-card">
          <AlertTriangle size={32} className="lac-error-icon" />
          <p className="lac-error-msg">{error}</p>
          <button className="sec-submit-btn lac-retry-btn" onClick={() => fetchData(1, 'all', true)}>
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      </div>
    );
  }

  const stats    = data?.stats    || {};
  const alerts   = data?.alerts   || [];
  const sessions = data?.sessions || [];
  const history  = data?.history  || [];
  const pg       = data?.pagination || { page: 1, pages: 1, total: 0 };
  const current  = data?.current;
  const last     = data?.last;

  return (
    <div className="lac-root">

      {/* ── Inline banner (success / error feedback) ── */}
      {banner && (
        <div className={`sec-banner ${banner.type === 'success' ? 'success-banner' : 'error-banner'} lac-top-banner`}>
          {banner.type === 'success'
            ? <CheckCircle size={15} />
            : <AlertTriangle size={15} />}
          <span>{banner.msg}</span>
        </div>
      )}

      {/* ── Refresh bar ── */}
      <div className="lac-topbar">
        <button className="lac-refresh-btn" onClick={() => fetchData(page, statusFilter)}>
          <RefreshCw size={13} />
          Refresh
        </button>
      </div>

      {/* ── Security Alerts ── */}
      <AlertBanners alerts={alerts} />

      {/* ── Stats Row ── */}
      <div className="lac-stats-row">
        <StatCard icon={Activity}  label="Total (30d)"    value={stats.total_logins}   color="#0583ad" />
        <StatCard icon={CheckCircle} label="Successful"  value={stats.success_count}  color="#3d9b1f" />
        <StatCard icon={XCircle}   label="Failed"        value={stats.failed_count}   color="#dc3f3f" />
        <StatCard icon={Globe}     label="Unique IPs"    value={stats.unique_ips}     color="#526773" />
        <StatCard icon={Monitor}   label="Devices Seen"  value={stats.unique_devices} color="#526773" />
      </div>

      {/* ── Current / Last Login Summary ── */}
      <div className="lac-summary-grid">
        {[
          { label: 'Current Login', icon: <CheckCircle size={14} />, d: current },
          { label: 'Previous Login', icon: <Clock size={14} />, d: last },
        ].map(({ label, icon, d }) => (
          <div key={label} className="sec-card lac-summary-card">
            <div className="sec-card-header">
              <span className="sec-card-icon">{icon}</span>
              <h2>{label}</h2>
            </div>
            {d ? (
              <div className="lac-summary-rows">
                <div className="lac-summary-row">
                  <Clock size={13} className="lac-row-icon" />
                  <span className="lac-row-label">Time:</span>
                  <span className="lac-row-val">{fmtDate(d.timestamp)}</span>
                </div>
                <div className="lac-summary-row">
                  <Globe size={13} className="lac-row-icon" />
                  <span className="lac-row-label">IP:</span>
                  <code className="lac-ip-code">{d.ip_address || '—'}</code>
                </div>
                <div className="lac-summary-row">
                  <DeviceIcon type={d.device_type} size={13} />
                  <span className="lac-row-label">Device:</span>
                  <span className="lac-row-val">{d.browser || '—'} · {d.os || '—'}</span>
                </div>
              </div>
            ) : (
              <p className="lac-no-record">No record found.</p>
            )}
          </div>
        ))}
      </div>

      {/* ── Tab Navigation ── */}
      <div className="lac-tab-bar">
        <button
          className={`lac-tab-btn${activeTab === 'history' ? ' lac-tab-active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <Activity size={14} />
          Login History
        </button>
        <button
          className={`lac-tab-btn${activeTab === 'sessions' ? ' lac-tab-active' : ''}`}
          onClick={() => setActiveTab('sessions')}
        >
          <Key size={14} />
          Active Sessions
          {sessions.length > 0 && (
            <span className="lac-tab-count">{sessions.length}</span>
          )}
        </button>
      </div>

      {/* ── Login History Panel ── */}
      {activeTab === 'history' && (
        <div className="lac-panel">
          {/* Filter toolbar */}
          <div className="lac-toolbar">
            <div className="lac-toolbar-left">
              <Filter size={13} className="lac-filter-icon" />
              <span className="lac-filter-label">Status:</span>
              <div className="lac-filter-group">
                {['all', 'Success', 'Failed'].map(sf => (
                  <button
                    key={sf}
                    className={`lac-filter-pill${statusFilter === sf ? ' lac-filter-active' : ''}`}
                    onClick={() => handleStatusChange(sf)}
                  >
                    {sf === 'all' ? 'All' : sf}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="data-table-container lac-table-container">
            <table className="data-table lac-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Date & Time</th>
                  <th>Device</th>
                  <th>Browser / OS</th>
                  <th>IP Address</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {histLoading ? (
                  <TableSpinner colSpan={6} text="Loading…" />
                ) : history.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="lac-table-msg">No records found.</td>
                  </tr>
                ) : history.map(row => (
                  <tr key={row.id} className={row.status === 'Failed' ? 'lac-row-failed' : ''}>
                    <td><StatusBadge status={row.status} /></td>
                    <td>
                      <div className="lac-cell-main">{fmtDate(row.timestamp)}</div>
                      <div className="lac-cell-sub">{timeAgo(row.timestamp)}</div>
                    </td>
                    <td>
                      <div className="lac-device-cell">
                        <span className="lac-device-icon">
                          <DeviceIcon type={row.device_type} size={13} />
                        </span>
                        <span className="lac-cell-sub">{row.device_type || 'desktop'}</span>
                      </div>
                    </td>
                    <td>
                      <div className="lac-cell-main">{row.browser || '—'}</div>
                      <div className="lac-cell-sub">{row.os || '—'}</div>
                    </td>
                    <td>
                      <code className="lac-ip-code">{row.ip_address || '—'}</code>
                    </td>
                    <td className="lac-reason-cell">{row.failure_reason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={pg.page}
            pages={pg.pages}
            total={pg.total}
            onChange={handlePageChange}
          />
        </div>
      )}

      {/* ── Active Sessions Panel ── */}
      {activeTab === 'sessions' && (
        <div className="lac-panel">
          {sessions.length === 0 ? (
            <div className="lac-empty-state">
              <Wifi size={36} className="lac-empty-icon" />
              <p>No active sessions found.</p>
            </div>
          ) : (
            <>
              <div className="sec-info-note lac-sessions-note">
                <Eye size={13} className="sec-info-icon" />
                <span>
                  Each entry represents a logged-in device. Click <strong>Revoke</strong> to
                  force that session to sign out immediately.
                </span>
              </div>
              <div className="lac-sessions-list">
                {sessions.map(s => (
                  <SessionRow
                    key={s.session_id}
                    s={s}
                    onRevoke={handleRevoke}
                    revoking={revoking}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}

    </div>
  );
};

export default LoginActivityTab;

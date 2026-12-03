import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CalendarDays, ChevronRight } from 'lucide-react';
import NepaliDate from 'nepali-date-converter';
import API_URL from '../../../../config/api';
import { useTeacher } from '../../../../teacher/context/TeacherContext';
import DetailModal from '../../../components/DetailModal';

interface AnnouncementItem {
  id: number;
  title: string;
  content?: string;
  description?: string;
  category?: string;
  publish_date?: string;
  created_at?: string;
  author_name?: string;
}

const stripHtml = (value = '') => value.replace(/<[^>]*>/g, '').trim();
const sanitizeHtml = (value = '') => value
  .replace(/<script[\s\S]*?<\/script>/gi, '')
  .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
  .replace(/\son\w+="[^"]*"/gi, '')
  .replace(/\son\w+='[^']*'/gi, '')
  .replace(/javascript:/gi, '');

const formatNepaliDate = (value?: string) => {
  if (!value) return 'Date not set';

  const trimmed = value.trim();
  if (!trimmed) return 'Date not set';

  const isoMatch = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
  if (isoMatch && Number(trimmed.slice(0, 4)) >= 2000) {
    return trimmed;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return trimmed;

  const nd = new NepaliDate(date);
  return `${nd.getYear()}-${String(nd.getMonth() + 1).padStart(2, '0')}-${String(nd.getDate()).padStart(2, '0')}`;
};

const AnnouncementsPage: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const [items, setItems] = useState<AnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AnnouncementItem | null>(null);

  useEffect(() => {
    if (!token) {
      setItems([]);
      setLoading(false);
      return;
    }

    const fetchAnnouncements = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_URL}/api/announcements?limit=50&page=1`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error('Failed to load announcements');
        const payload = await res.json();
        const data = Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : [];
        setItems(data);
      } catch (err) {
        console.error('Failed to fetch announcements:', err);
        setItems([]);
      } finally {
        setLoading(false);
      }
    };

    fetchAnnouncements();
  }, [token]);

  const grouped = useMemo(() => {
    const map = new Map<string, AnnouncementItem[]>();
    items.forEach((item) => {
      const dateKey = item.publish_date || item.created_at || 'Unknown Date';
      if (!map.has(dateKey)) map.set(dateKey, []);
      map.get(dateKey)!.push(item);
    });
    return Array.from(map.entries()).sort(([a], [b]) => new Date(b).getTime() - new Date(a).getTime());
  }, [items]);

  return (
    <div style={{ minHeight: '100vh', background: '#f5f7fb', color: '#0f172a' }}>
      <div style={{ background: 'var(--primary)', color: '#fff', padding: 'max(38px, calc(16px + env(safe-area-inset-top, 0px))) 18px 16px', display: 'flex', alignItems: 'center', gap: '12px', boxShadow: '0 10px 24px rgba(19, 135, 173, 0.18)' }}>
        <button
          onClick={() => navigate(-1)}
          style={{
            background: 'rgba(255,255,255,0.14)',
            border: '1px solid rgba(255,255,255,0.25)',
            borderRadius: '50%',
            width: '34px',
            height: '34px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: '#fff',
          }}
          aria-label="Back"
        >
          <ArrowLeft size={18} />
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '18px', fontWeight: 800 }}>
          <CalendarDays size={18} />
          Announcements
        </div>
      </div>

      <div style={{ padding: '14px 14px 28px' }}>
        {loading ? (
          <div style={{ textAlign: 'center', color: '#64748b', fontWeight: 600, padding: '30px 12px' }}>Loading announcements...</div>
        ) : grouped.length === 0 ? (
          <div style={{ background: '#fff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '28px 18px', textAlign: 'center', color: '#64748b' }}>
            No announcements yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {grouped.map(([dateKey, dateItems]) => (
              <div key={dateKey}>
                <div style={{ margin: '0 2px 8px', fontSize: '12px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  {formatNepaliDate(dateKey)}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {dateItems.map((item) => {
                    const rawText = stripHtml(item.content || item.description || '');
                    const shortText = rawText.length > 120 ? `${rawText.slice(0, 120)}...` : rawText;

                    return (
                      <button
                        key={item.id}
                        onClick={() => setSelected(item)}
                        style={{
                          width: '100%',
                          background: '#fff',
                          border: '1px solid #e2e8f0',
                          borderRadius: '14px',
                          padding: '12px 12px 10px',
                          textAlign: 'left',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '10px',
                          boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                            <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a', lineHeight: 1.4 }}>{item.title}</div>
                            {item.category && (
                              <span style={{ fontSize: '10px', fontWeight: 700, color: '#2563eb', background: '#e0f2fe', borderRadius: '999px', padding: '4px 7px' }}>
                                {item.category}
                              </span>
                            )}
                          </div>

                          {shortText && (
                            <div style={{ marginTop: '6px', fontSize: '12px', color: '#475569', lineHeight: 1.5 }}>
                              {shortText}
                            </div>
                          )}

                          {item.author_name && (
                            <div style={{ marginTop: '8px', fontSize: '11px', color: '#64748b' }}>
                              By {item.author_name}
                            </div>
                          )}
                        </div>

                        <ChevronRight size={16} color="#c7ccd1" style={{ marginTop: 2, flexShrink: 0 }} />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <DetailModal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.title || ''}
        subtitle={selected?.category ? `Category: ${selected.category}` : undefined}
        html={sanitizeHtml(selected?.content || selected?.description || '')}
      />
    </div>
  );
};

export default AnnouncementsPage;

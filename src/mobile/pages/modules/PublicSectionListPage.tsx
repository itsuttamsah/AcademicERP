import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import API_URL from '../../../config/api';
import { Spinner } from '../../../components/ui/Spinner';
import { DetailModal, RichText } from '../../components';

interface Item {
  id: number | string;
  title: string;       // heading
  subtitle?: string;   // designation
  name?: string;       // person name
  qualification?: string;
  image?: string;
  html?: string;
  // social media
  facebook?: string;
  twitter?: string;
  instagram?: string;
  linkedin?: string;
  youtube?: string;
  gmail?: string;
}

// One page, several configurations — every pre-login "See All" link routes
// here with a `section` param, so notices/academic-programs/messages/vision
// share one implementation instead of four near-identical files.
const SECTION_CONFIG: Record<string, { title: string; endpoint: string; map: (raw: any) => Item }> = {
  notices: {
    title: 'Noticeboard',
    endpoint: '/api/public/website/notices?channel=app',
    map: (n: any) => ({ id: n.id, title: n.heading, html: n.content || n.description }),
  },
  'academic-programs': {
    title: 'Academic Program',
    endpoint: '/api/public/website/academic-programs',
    map: (p: any) => ({
      id: p.id, title: p.heading,
      image: p.image_url ? `${API_URL}${p.image_url}` : undefined,
      html: p.content || p.description,
    }),
  },
  messages: {
    title: 'Message',
    endpoint: '/api/public/website/core-info',
    map: (m: any) => ({
      id: m.id,
      title: m.heading || m.name,
      subtitle: m.designation,
      name: m.name,
      qualification: m.qualification,
      image: m.image_url ? `${API_URL}${m.image_url}` : undefined,
      html: m.content,
      facebook: m.facebook || '',
      twitter: m.twitter || '',
      instagram: m.instagram || '',
      linkedin: m.linkedin || '',
      youtube: m.youtube || '',
      gmail: m.gmail || '',
    }),
  },
  vision: {
    title: 'Mission, Vision, Core Value',
    endpoint: '/api/public/website/core-info',
    map: (v: any) => ({
      id: v.id, title: v.heading,
      image: v.image_url ? `${API_URL}${v.image_url}` : undefined,
      html: v.content,
    }),
  },
};

/* ─────────────────────────────────────────────────────────────
   Shared Carousel hook logic extracted for reuse
───────────────────────────────────────────────────────────────*/
function useCarousel(count: number) {
  const [activeIdx, setActiveIdx] = React.useState(0);
  const trackRef = React.useRef<HTMLDivElement>(null);

  const handleScroll = () => {
    const el = trackRef.current;
    if (!el) return;
    setActiveIdx(Math.round(el.scrollLeft / el.clientWidth));
  };

  const goTo = (idx: number) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' });
  };

  const Dots = () => count > 1 ? (
    <div style={{ display: 'flex', justifyContent: 'center', gap: 7, padding: '14px 0 20px', flexShrink: 0 }}>
      {Array.from({ length: count }).map((_, i) => (
        <button
          key={i}
          onClick={() => goTo(i)}
          aria-label={`Slide ${i + 1}`}
          style={{
            width: i === activeIdx ? 22 : 8, height: 8, borderRadius: 99,
            border: 'none', cursor: 'pointer', padding: 0,
            transition: 'width 0.28s ease, background 0.28s ease',
            background: i === activeIdx ? 'var(--primary, #0583ad)' : '#cbd5e1',
          }}
        />
      ))}
    </div>
  ) : null;

  return { trackRef, handleScroll, Dots, activeIdx };
}

/* ─────────────────────────────────────────────────────────────
   SVG Social Media Icons (inline — no external dependency)
───────────────────────────────────────────────────────────────*/
const SocialIcon: React.FC<{ href: string; color: string; children: React.ReactNode }> = ({ href, color, children }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: 40, height: 40, borderRadius: '50%',
      background: color, color: '#fff', textDecoration: 'none',
      boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
      flexShrink: 0,
    }}
  >
    {children}
  </a>
);

/* ─────────────────────────────────────────────────────────────
   MessageCarousel — profile card + content + social media
───────────────────────────────────────────────────────────────*/
const MessageCarousel: React.FC<{ items: Item[] }> = ({ items }) => {
  const { trackRef, handleScroll, Dots } = useCarousel(items.length);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
      <div
        ref={trackRef}
        onScroll={handleScroll}
        style={{
          display: 'flex', overflowX: 'auto', overflowY: 'hidden',
          scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch',
          flex: 1, msOverflowStyle: 'none', scrollbarWidth: 'none',
        }}
      >
        {items.map((item) => {
          const hasSocial = item.facebook || item.twitter || item.instagram || item.linkedin || item.youtube || item.gmail;
          return (
            <div
              key={item.id}
              style={{
                minWidth: '100%', scrollSnapAlign: 'start',
                padding: '16px 16px 0', boxSizing: 'border-box',
                overflowY: 'auto', msOverflowStyle: 'none', scrollbarWidth: 'none',
              }}
            >
              <div style={{ background: '#fff', borderRadius: 16, overflow: 'hidden', boxShadow: '0 2px 12px rgba(15,23,42,0.08)' }}>

                {/* ── Heading ── */}
                {item.title && (
                  <div style={{ padding: '18px 18px 0', textAlign: 'center' }}>
                    <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#0f172a' }}>{item.title}</h3>
                  </div>
                )}

                {/* ── Profile row: circular avatar + name/designation ── */}
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '14px 18px 0' }}>
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.name || item.title}
                      style={{
                        width: 64, height: 64, borderRadius: '50%',
                        objectFit: 'cover', flexShrink: 0,
                        border: '2px solid #e2e8f0',
                      }}
                    />
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {item.name && (
                      <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{item.name}</p>
                    )}
                    {item.subtitle && (
                      <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#64748b', fontStyle: 'italic' }}>{item.subtitle}</p>
                    )}
                    {item.qualification && (
                      <p style={{ margin: '2px 0 0', fontSize: 11.5, color: '#94a3b8' }}>{item.qualification}</p>
                    )}
                  </div>
                </div>

                {/* ── Rich text content ── */}
                <div style={{ padding: '14px 18px 18px' }}>
                  <RichText html={item.html} className="mob-richtext" />
                </div>

                {/* ── Social Media ── */}
                {hasSocial && (
                  <div style={{ padding: '0 18px 20px', borderTop: '1px solid #f1f5f9' }}>
                    <p style={{ margin: '14px 0 10px', fontSize: 12, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Social Media</p>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      {item.facebook && (
                        <SocialIcon href={item.facebook} color="#1877f2">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.413c0-3.025 1.791-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.265h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/></svg>
                        </SocialIcon>
                      )}
                      {item.instagram && (
                        <SocialIcon href={item.instagram} color="#e1306c">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>
                        </SocialIcon>
                      )}
                      {item.twitter && (
                        <SocialIcon href={item.twitter} color="#000000">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.737-8.84L1.254 2.25H8.08l4.26 5.632 5.904-5.632zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                        </SocialIcon>
                      )}
                      {item.linkedin && (
                        <SocialIcon href={item.linkedin} color="#0077b5">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
                        </SocialIcon>
                      )}
                      {item.youtube && (
                        <SocialIcon href={item.youtube} color="#ff0000">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
                        </SocialIcon>
                      )}
                      {item.gmail && (
                        <SocialIcon href={`mailto:${item.gmail}`} color="#ea4335">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 010 19.366V5.457c0-.904.732-1.636 1.636-1.636h.91L12 11.096l9.454-7.275h.91A1.636 1.636 0 0124 5.457z"/></svg>
                        </SocialIcon>
                      )}
                    </div>
                  </div>
                )}

              </div>
            </div>
          );
        })}
      </div>
      <Dots />
    </div>
  );
};

/* ─────────────────────────────────────────────────────────────
   VisionCarousel — full-width horizontal swipe slider
───────────────────────────────────────────────────────────────*/
const VisionCarousel: React.FC<{ items: Item[] }> = ({ items }) => {
  const { trackRef, handleScroll, Dots } = useCarousel(items.length);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
      {/* Slide Track */}
      <div
        ref={trackRef}
        onScroll={handleScroll}
        style={{
          display: 'flex',
          overflowX: 'auto',
          overflowY: 'hidden',
          scrollSnapType: 'x mandatory',
          WebkitOverflowScrolling: 'touch',
          flex: 1,
          msOverflowStyle: 'none',
          scrollbarWidth: 'none',
        }}
      >
        {items.map((item) => (
          <div
            key={item.id}
            style={{
              minWidth: '100%',
              scrollSnapAlign: 'start',
              padding: '16px 16px 0',
              boxSizing: 'border-box',
              overflowY: 'auto',
              msOverflowStyle: 'none',
              scrollbarWidth: 'none',
            }}
          >
            {/* Card */}
            <div
              style={{
                background: '#fff',
                borderRadius: 16,
                overflow: 'hidden',
                boxShadow: '0 2px 12px rgba(15,23,42,0.08)',
              }}
            >
              {/* Image — only if present */}
              {item.image && (
                <img
                  src={item.image}
                  alt={item.title}
                  style={{
                    width: '100%',
                    display: 'block',
                    maxHeight: 240,
                    objectFit: 'cover',
                  }}
                />
              )}

              {/* Content */}
              <div style={{ padding: '16px 16px 24px' }}>
                <h3
                  style={{
                    margin: '0 0 12px',
                    fontSize: 16,
                    fontWeight: 800,
                    color: '#0f172a',
                    letterSpacing: '-0.01em',
                  }}
                >
                  {item.title}
                </h3>
                <RichText html={item.html} className="mob-richtext" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <Dots />
    </div>
  );
};

/* ─────────────────────────────────────────────────────────────
   Main Page
───────────────────────────────────────────────────────────────*/
const PublicSectionListPage: React.FC = () => {
  const navigate = useNavigate();
  const { section = '' } = useParams();
  const config = SECTION_CONFIG[section];

  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<Item | null>(null);

  const isCarousel = section === 'vision' || section === 'messages' || section === 'academic-programs';

  useEffect(() => {
    if (!config) return;
    setLoading(true);
    fetch(`${API_URL}${config.endpoint}`)
      .then(r => (r.ok ? r.json() : []))
      .then(data => {
        // core-info returns { visions, messages, ... } — pick the right array.
        const raw = section === 'messages' ? data.messages : section === 'vision' ? data.visions : data;
        setItems(Array.isArray(raw) ? raw.map(config.map) : []);
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [section]);

  if (!config) {
    return (
      <div className="mob-dash" style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>
        Section not found.
      </div>
    );
  }

  return (
    <div
      className="mob-dash"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: isCarousel ? '100dvh' : undefined,
        overflow: isCarousel ? 'hidden' : undefined,
        paddingBottom: isCarousel ? 0 : 30,
      }}
    >
      {/* Header */}
      <div className="mob-dash-header" style={{ paddingBottom: 14, flexShrink: 0 }}>
        <div className="mob-dash-top">
          <button
            onClick={() => navigate(-1)}
            style={{
              background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 10,
              width: 36, height: 36, display: 'flex', alignItems: 'center',
              justifyContent: 'center', cursor: 'pointer',
            }}
          >
            <ArrowLeft size={18} color="#fff" />
          </button>
          <div className="mob-dash-who">
            <p className="name">{config.title}</p>
          </div>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <Spinner size="sm" text="Loading..." container />
      )}

      {!loading && items.length === 0 && (
        <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: 13, padding: '20px 0' }}>
          Nothing here yet.
        </p>
      )}

      {/* ── Vision: horizontal swipe carousel ── */}
      {!loading && items.length > 0 && section === 'vision' && (
        <VisionCarousel items={items} />
      )}

      {/* ── Academic Programs: same image+content carousel ── */}
      {!loading && items.length > 0 && section === 'academic-programs' && (
        <VisionCarousel items={items} />
      )}

      {/* ── Messages: profile card carousel ── */}
      {!loading && items.length > 0 && section === 'messages' && (
        <MessageCarousel items={items} />
      )}

      {/* ── Other sections: vertical list + detail modal ── */}
      {!loading && items.length > 0 && !isCarousel && (
        <div style={{ margin: '14px 16px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.map(item => (
            <button
              key={item.id}
              onClick={() => setActive(item)}
              style={{
                background: '#fff', borderRadius: 14, padding: 14,
                display: 'flex', alignItems: 'center', gap: 12,
                boxShadow: '0 1px 4px rgba(15,23,42,0.06)', border: 'none', textAlign: 'left',
              }}
            >
              {item.image && (
                <img src={item.image} alt="" style={{ width: 48, height: 48, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }} />
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{item.title}</p>
                {item.subtitle && <p style={{ margin: '2px 0 0', fontSize: 12, color: '#94a3b8' }}>{item.subtitle}</p>}
              </div>
              <ChevronRight size={16} color="#c7ccd1" style={{ flexShrink: 0 }} />
            </button>
          ))}
        </div>
      )}

      {/* Detail modal for non-carousel sections */}
      {!isCarousel && (
        <DetailModal
          open={!!active}
          onClose={() => setActive(null)}
          title={active?.title || ''}
          subtitle={active?.subtitle}
          image={active?.image}
          html={active?.html}
        />
      )}
    </div>
  );
};

export default PublicSectionListPage;


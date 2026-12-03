import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Settings, ChevronRight, Flag, X, ExternalLink } from 'lucide-react';
import API_URL, { resolveAssetUrl } from '../../config/api';
import { DetailModal, RichText } from '../components';

// ── Types matching the real Website Management data ─────────────────────
interface Slider {
  id: number;
  title: string;
  subtitle: string;
  image_url: string;
  button_text: string;
  button_link: string;
}

interface Notice {
  id: number;
  heading: string;
  description: string;
  content: string;
}
interface AcademicProgram {
  id: number;
  heading: string;
  description: string;
  content: string;
  image_url: string;
}
interface Vision {
  id: number;
  heading: string;
  content: string;
  image_url: string;
}
interface Message {
  id: number;
  heading: string;
  name: string;
  designation: string;
  content: string;
  image_url: string;
}
interface Banner {
  id: number;
  title: string;
  description: string;
  image_url: string;
  button_text: string;
  link_url: string;
}

const stripHtml = (value = '') => value.replace(/<[^>]*>/g, '').trim();

type ActiveItem = { title: string; subtitle?: string; image?: string; html?: string } | null;

const PreLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [slide, setSlide] = useState(0);
  const [msgSlide, setMsgSlide] = useState(0);
  const [active, setActive] = useState<ActiveItem>(null);

  const [address, setAddress] = useState('');
  const [sliders, setSliders] = useState<Slider[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [programs, setPrograms] = useState<AcademicProgram[]>([]);
  const [visions, setVisions] = useState<Vision[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  // Admin-published popup banners — same source/format as the Teacher Portal
  const [banners, setBanners] = useState<Banner[]>([]);
  const [showPopupModal, setShowPopupModal] = useState(false);
  const [popupIndex, setPopupIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch(`${API_URL}/api/public/website/settings`).then(r => (r.ok ? r.json() : {})).catch(() => ({})),
      fetch(`${API_URL}/api/public/website/sliders`).then(r => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${API_URL}/api/public/website/notices?channel=app`).then(r => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${API_URL}/api/public/website/academic-programs`).then(r => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${API_URL}/api/public/website/core-info`).then(r => (r.ok ? r.json() : { visions: [], messages: [] })).catch(() => ({ visions: [], messages: [] })),
      fetch(`${API_URL}/api/public/website/banners`).then(r => (r.ok ? r.json() : [])).catch(() => []),
    ])
      .then(([settings, sliderData, noticeData, programData, coreInfo, bannerData]: [any, any, any, any, any, any]) => {
        if (cancelled) return;
        setAddress(settings.address || settings.footer_address || '');
        setSliders(Array.isArray(sliderData) && sliderData.length > 0 ? sliderData : []);
        setNotices(Array.isArray(noticeData) ? noticeData.slice(0, 3) : []);
        setPrograms(Array.isArray(programData) ? programData.slice(0, 4) : []);
        setVisions(Array.isArray(coreInfo.visions) ? coreInfo.visions : []);
        setMessages(Array.isArray(coreInfo.messages) ? coreInfo.messages : []);

        const bannerList = Array.isArray(bannerData) ? bannerData : [];
        setBanners(bannerList);
        // Only show banners if not already shown in this session (persisted via sessionStorage)
        // sessionStorage automatically clears when the tab/app is closed
        const bannerShownFlag = sessionStorage.getItem('app_banners_shown_session');
        if (bannerList.length > 0 && !bannerShownFlag) {
          setPopupIndex(0);
          setShowPopupModal(true);
          sessionStorage.setItem('app_banners_shown_session', 'true');
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (sliders.length < 2) return;
    const t = setInterval(() => setSlide(s => (s + 1) % sliders.length), 4500);
    return () => clearInterval(t);
  }, [sliders.length]);

  useEffect(() => {
    if (messages.length < 2) return;
    const t = setInterval(() => setMsgSlide(s => (s + 1) % messages.length), 5000);
    return () => clearInterval(t);
  }, [messages.length]);

  const notComing = () => {};

  // Closing a banner (via the X button or the backdrop) advances to the next
  // one published by the admin, in order — once the last one is closed the
  // popup goes away. There is no manual prev/next control.
  const handleCloseBanner = () => {
    setPopupIndex((prev) => {
      const next = prev + 1;
      if (next >= banners.length) {
        setShowPopupModal(false);
        return prev;
      }
      return next;
    });
  };

  const handleSlideButton = (link: string) => {
    if (!link) return;
    if (/^https?:\/\//i.test(link)) window.open(link, '_blank');
    else navigate(link.startsWith('/') ? link : `/${link}`);
  };

  const activeSlideIndex = sliders.length > 0 ? (slide % sliders.length) : 0;
  const currentSlide = sliders[activeSlideIndex];
  const topVision = visions[0];
  const currentMessage = messages[msgSlide];

  // Greets by time of day — recalculated on each render so it stays correct
  // if the app is left open across a boundary (e.g. morning into afternoon).
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 18 ? 'Good Afternoon' : 'Good Evening';

  const plainSnippet = (html: string, max = 90) => {
    const text = (html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    return text.length > max ? `${text.slice(0, max)}…` : text;
  };

  return (
    <div className="mob-prelogin">
      {/* Popup Splash Banner Modal on Load — mirrors the Teacher Portal's
          popup, minus the manual prev/next controls. Banners advance
          automatically, in order, as each one is closed. */}
      {showPopupModal && banners.length > 0 && (() => {
        const currentBanner = banners[popupIndex];
        if (!currentBanner) return null;
        const bannerImage = currentBanner.image_url?.startsWith('http')
          ? currentBanner.image_url
          : `${API_URL}${currentBanner.image_url}`;
        const buttonLabel = currentBanner.button_text || 'Learn More';
        const buttonLink = currentBanner.link_url || '#';

        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 999999,
              background: 'rgba(51, 65, 85, 0.45)',
              backdropFilter: 'blur(6px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
            }}
            onClick={handleCloseBanner}
          >
            <div
              style={{
                position: 'relative',
                background: '#ffffff',
                borderRadius: '20px',
                maxWidth: '520px',
                width: '100%',
                overflow: 'hidden',
                boxShadow: '0 20px 45px rgba(0, 0, 0, 0.18)',
                display: 'flex',
                flexDirection: 'column',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {bannerImage && (
                <div style={{ position: 'relative', width: '100%', maxHeight: '300px', overflow: 'hidden', background: '#f8fafc' }}>
                  <img
                    src={bannerImage}
                    alt={currentBanner.title || 'Banner'}
                    style={{ width: '100%', height: '100%', maxHeight: '300px', objectFit: 'cover', display: 'block' }}
                  />

                  <button
                    onClick={handleCloseBanner}
                    style={{
                      position: 'absolute',
                      top: '14px',
                      right: '14px',
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      background: '#ffffff',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      zIndex: 10,
                    }}
                    title="Close"
                  >
                    <X size={20} color="#0f172a" strokeWidth={2.5} />
                  </button>

                  {banners.length > 1 && (
                    <div style={{ position: 'absolute', bottom: '12px', right: '12px', background: 'rgba(15, 23, 42, 0.75)', color: '#fff', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: '600' }}>
                      {popupIndex + 1} / {banners.length}
                    </div>
                  )}
                </div>
              )}

              <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: '800', color: '#0f172a' }}>
                  {currentBanner.title || 'Announcement'}
                </h2>
                {currentBanner.description && (
                  <p style={{ margin: 0, fontSize: '14px', color: '#334155', lineHeight: '1.65' }}>
                    {stripHtml(currentBanner.description)}
                  </p>
                )}

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
                  <span style={{ fontSize: '13px', color: '#64748b', fontWeight: '500' }}>
                    From Administration
                  </span>

                  {buttonLink && buttonLink !== '#' && (
                    <a
                      href={buttonLink}
                      target={buttonLink.startsWith('http') ? '_blank' : '_self'}
                      rel="noreferrer"
                      style={{
                        background: '#0f172a',
                        color: '#fff',
                        padding: '7px 16px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: '700',
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px'
                      }}
                    >
                      {buttonLabel} <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <div className="mob-pl-topbar">
        <div className="mob-pl-brand">
          <div className="mob-pl-avatar">
            <img src="/assets/Student-Girl-Icon.png" alt="Student Avatar" />
          </div>
          <div className="mob-pl-greeting">
            {greeting}
            <b>Member</b>
          </div>
        </div>
        <div className="mob-pl-icons">
          <button className="mob-pl-icon-btn" onClick={notComing}><Menu size={18} /></button>
          <button className="mob-pl-icon-btn" onClick={() => navigate('/mobile-app/settings')}><Settings size={18} /></button>
        </div>
      </div>

      {sliders.length > 0 && (
        <div
          className="mob-pl-slider-block"
          style={{
            flexShrink: 0,
            cursor: currentSlide?.button_link ? 'pointer' : 'default',
          }}
          onClick={() => currentSlide?.button_link && handleSlideButton(currentSlide.button_link)}
        >
          <div className="mob-pl-carousel">
            {currentSlide?.image_url && (
              <img
                src={resolveAssetUrl(currentSlide.image_url)}
                alt={currentSlide?.title || 'Slide'}
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            )}
            {sliders.length > 1 && (
              <div className="mob-pl-carousel-dots">
                {sliders.map((_, i) => (
                  <span
                    key={i}
                    className={i === activeSlideIndex ? 'active' : ''}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSlide(i);
                    }}
                    style={{ cursor: 'pointer' }}
                  />
                ))}
              </div>
            )}
          </div>

          {(currentSlide?.title || currentSlide?.subtitle) && (
            <div className="mob-pl-welcome-card">
              {currentSlide.title && <h3>{currentSlide.title}</h3>}
              {currentSlide.subtitle && <p>{currentSlide.subtitle}</p>}
            </div>
          )}
        </div>
      )}

      {/* ── Noticeboard ── always shown */}
      <div className="mob-pl-section" style={{ flexShrink: 0 }}>
        <div className="mob-pl-section-head">
          <h4>Noticeboard</h4>
          <button className="mob-pl-see-all" onClick={() => navigate('/mobile-app/section/notices')}>
            See All <span className="circ"><ChevronRight size={13} /></span>
          </button>
        </div>
        {notices.length > 0 ? notices.map(n => (
          <button
            key={n.id}
            className="mob-pl-notice-card"
            style={{ width: '100%', textAlign: 'left', border: 'none', cursor: 'pointer', marginBottom: 8 }}
            onClick={() => setActive({ title: n.heading, html: n.content || n.description })}
          >
            <b>{n.heading}</b>
            <RichText html={n.content || n.description} />
          </button>
        )) : (
          <div className="mob-pl-empty-state">No Notice Has Been Published Yet!</div>
        )}
      </div>

      {/* ── Mission, Vision, Core Value ── always shown */}
      <div className="mob-pl-section" style={{ flexShrink: 0 }}>
        <div className="mob-pl-section-head">
          <h4>Mission, Vision, Core Value</h4>
          <button className="mob-pl-see-all" onClick={() => navigate('/mobile-app/section/vision')}>
            See All <span className="circ"><ChevronRight size={13} /></span>
          </button>
        </div>
        {topVision ? (
          <button
            className="mob-pl-mv-card"
            style={{ width: '100%', textAlign: 'left', border: 'none', cursor: 'pointer' }}
            onClick={() => setActive({
              title: topVision.heading,
              image: topVision.image_url ? resolveAssetUrl(topVision.image_url) : undefined,
              html: topVision.content,
            })}
          >
            <div className="mob-pl-mv-tab"><Flag size={14} /> {topVision.heading}</div>
            {topVision.image_url && (
              <img
                src={resolveAssetUrl(topVision.image_url)}
                alt=""
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            )}
            <p>{plainSnippet(topVision.content, 160)}</p>
          </button>
        ) : (
          <div className="mob-pl-empty-state">No Mission, Vision has been Published Yet!</div>
        )}
      </div>

      {/* ── Academic Program ── always shown */}
      <div className="mob-pl-section" style={{ flexShrink: 0 }}>
        <div className="mob-pl-section-head">
          <h4>Academic Program</h4>
          <button className="mob-pl-see-all" onClick={() => navigate('/mobile-app/section/academic-programs')}>
            See All <span className="circ"><ChevronRight size={13} /></span>
          </button>
        </div>
        {programs.length > 0 ? (
          <div className="mob-pl-academic-grid">
            {programs.map(p => (
              <button
                key={p.id}
                className="mob-pl-academic-card"
                onClick={() => setActive({
                  title: p.heading,
                  image: p.image_url ? resolveAssetUrl(p.image_url) : undefined,
                  html: p.content || p.description,
                })}
              >
                {p.image_url && (
                  <img
                    src={resolveAssetUrl(p.image_url)}
                    alt={p.heading}
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                )}
                <div className="body">
                  <h5>{p.heading}</h5>
                  <p>{plainSnippet(p.content || p.description)}</p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="mob-pl-empty-state">No Program Has Been Published Yet!</div>
        )}
      </div>

      {/* ── Message ── always shown */}
      <div className="mob-pl-section" style={{ flexShrink: 0 }}>
        <div className="mob-pl-section-head">
          <h4>Message</h4>
          <button className="mob-pl-see-all" onClick={() => navigate('/mobile-app/section/messages')}>
            See All <span className="circ"><ChevronRight size={13} /></span>
          </button>
        </div>
        {currentMessage ? (
          <button
            className="mob-pl-message-card"
            style={{ width: '100%', border: 'none', cursor: 'pointer', textAlign: 'left' }}
            onClick={() => setActive({
              title: currentMessage.heading || currentMessage.name,
              subtitle: currentMessage.designation,
              image: currentMessage.image_url ? resolveAssetUrl(currentMessage.image_url) : undefined,
              html: currentMessage.content,
            })}
          >
            {currentMessage.image_url && (
              <img
                src={resolveAssetUrl(currentMessage.image_url)}
                alt={currentMessage.name}
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            )}
            <div style={{ minWidth: 0 }}>
              <p className="msg-name">{currentMessage.name}</p>
              <p className="msg-role">{currentMessage.designation}</p>
              <p className="msg-title">{currentMessage.heading}</p>
              <p className="msg-body">{plainSnippet(currentMessage.content, 140)}</p>
            </div>
          </button>
        ) : (
          <div className="mob-pl-empty-state">No Message Has Been Published Yet</div>
        )}
      </div>



      <DetailModal
        open={!!active}
        onClose={() => setActive(null)}
        title={active?.title || ''}
        subtitle={active?.subtitle}
        image={active?.image}
        html={active?.html}
      />
    </div>
  );
};

export default PreLoginPage;

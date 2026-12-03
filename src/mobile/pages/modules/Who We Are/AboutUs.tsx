import React, { useEffect, useState } from 'react';
import API_URL from '../../../../config/api';
import { useTeacher } from '../../../../teacher/context/TeacherContext';
import { MobilePageHeader, RichText } from '../../../components';

interface PageData {
  title: string;
  content_heading: string;
  content: string;
  hero_image: string | null;
  side_image: string | null;
  side_image_2: string | null;
}

const AboutUs: React.FC = () => {
  const { token } = useTeacher();
  const [data, setData] = useState<PageData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`${API_URL}/api/website/pages/about-us`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) {
          setData({
            title: json.title || '',
            content_heading: json.content_heading || '',
            content: json.content || '',
            hero_image: json.hero_image || null,
            side_image: json.side_image || null,
            side_image_2: json.side_image_2 || null,
          });
        }
      })
      .catch((err) => console.error('Error fetching About Us page:', err))
      .finally(() => setLoading(false));
  }, [token]);

  const renderHeroBanner = () => {
    if (!data) return null;
    if (data.hero_image) {
      return (
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '180px',
            overflow: 'hidden',
            borderRadius: '16px',
            marginBottom: '20px',
            boxShadow: '0 4px 12px rgba(15, 23, 42, 0.1)',
          }}
        >
          <img
            src={`${API_URL}${data.hero_image}`}
            alt="Hero Banner"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'linear-gradient(to top, rgba(15, 23, 42, 0.8) 0%, rgba(15, 23, 42, 0.2) 60%, rgba(15, 23, 42, 0) 100%)',
              display: 'flex',
              alignItems: 'flex-end',
              padding: '16px',
            }}
          >
            <h2 style={{ color: '#ffffff', margin: 0, fontSize: '18px', fontWeight: 800 }}>
              {data.title || 'About Our School'}
            </h2>
          </div>
        </div>
      );
    }

    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '140px',
          borderRadius: '16px',
          marginBottom: '20px',
          background: 'linear-gradient(135deg, #0e9baf 0%, #1387ad 100%)',
          boxShadow: '0 4px 12px rgba(14, 155, 175, 0.15)',
          display: 'flex',
          alignItems: 'flex-end',
          padding: '16px',
          overflow: 'hidden',
        }}
      >
        <div style={{ position: 'absolute', top: '-20px', right: '-20px', width: '100px', height: '100px', borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
        <div style={{ position: 'absolute', bottom: '-30px', right: '40px', width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(255,255,255,0.05)' }} />
        
        <h2 style={{ color: '#ffffff', margin: 0, fontSize: '18px', fontWeight: 800, position: 'relative', zIndex: 1 }}>
          {data.title || 'About Our School'}
        </h2>
      </div>
    );
  };

  return (
    <div className="mob-dash" style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', background: '#f8fafc' }}>
      <MobilePageHeader title="About Us" />

      <div style={{ flex: 1, padding: '16px', overflowY: 'auto' }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
            <p style={{ color: '#64748b', fontSize: '14px' }}>Loading page content...</p>
          </div>
        ) : !data ? (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
            <p>No content setup for About Us yet.</p>
          </div>
        ) : (
          <div>
            {/* Hero Banner Header */}
            {renderHeroBanner()}

            {/* Content Details */}
            <div
              style={{
                background: '#ffffff',
                borderRadius: '16px',
                padding: '20px',
                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
                border: '1px solid #f1f5f9',
              }}
            >
              {data.content_heading && (
                <h3
                  style={{
                    margin: '0 0 16px',
                    color: '#0e9baf',
                    fontSize: '18px',
                    fontWeight: 800,
                    borderBottom: '2px solid #e2e8f0',
                    paddingBottom: '10px',
                  }}
                >
                  {data.content_heading}
                </h3>
              )}

              {data.content ? (
                <RichText html={data.content} className="rich-text-content" />
              ) : (
                <p style={{ color: '#64748b', fontSize: '14px', margin: 0 }}>No description available.</p>
              )}
            </div>

            {/* Side Images */}
            {(data.side_image || data.side_image_2) && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: data.side_image && data.side_image_2 ? '1fr 1fr' : '1fr',
                  gap: '12px',
                  marginTop: '16px',
                }}
              >
                {data.side_image && (
                  <div
                    style={{
                      borderRadius: '12px',
                      overflow: 'hidden',
                      height: '140px',
                      boxShadow: '0 2px 6px rgba(0, 0, 0, 0.05)',
                      border: '1px solid #f1f5f9',
                    }}
                  >
                    <img
                      src={`${API_URL}${data.side_image}`}
                      alt="Gallery 1"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </div>
                )}
                {data.side_image_2 && (
                  <div
                    style={{
                      borderRadius: '12px',
                      overflow: 'hidden',
                      height: '140px',
                      boxShadow: '0 2px 6px rgba(0, 0, 0, 0.05)',
                      border: '1px solid #f1f5f9',
                    }}
                  >
                    <img
                      src={`${API_URL}${data.side_image_2}`}
                      alt="Gallery 2"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AboutUs;

import React, { useEffect, useMemo, useState } from 'react';
import { Search, User } from 'lucide-react';
import API_URL from '../../../../config/api';
import { useTeacher } from '../../../../teacher/context/TeacherContext';
import { MobilePageHeader, MobileSearchInput } from '../../../components';

interface TeamMember {
  id: number;
  name: string;
  designation: string;
  department: string;
  qualification: string;
  image_url: string | null;
  order_no: number;
  facebook?: string;
  twitter?: string;
  instagram?: string;
  linkedin?: string;
  youtube?: string;
  gmail?: string;
}

interface PageInfo {
  title: string;
  hero_image: string | null;
}

// Inline brand SVGs to bypass Lucide icon version incompatibilities
const FacebookIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
  </svg>
);

const TwitterIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
  </svg>
);

const InstagramIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
  </svg>
);

const LinkedinIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"></path>
    <rect x="2" y="9" width="4" height="12"></rect>
    <circle cx="4" cy="4" r="2"></circle>
  </svg>
);

const YoutubeIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"></path>
    <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"></polygon>
  </svg>
);

const MailIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
    <polyline points="22,6 12,13 2,6"></polyline>
  </svg>
);

const StaffHierarchy: React.FC = () => {
  const { token } = useTeacher();
  const [pageInfo, setPageInfo] = useState<PageInfo>({ title: 'Staff Hierarchy', hero_image: null });
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('All');

  useEffect(() => {
    setLoading(true);

    // Fetch page info config for team page
    const fetchPageInfo = fetch(`${API_URL}/api/website/pages/team-page`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) {
          setPageInfo({
            title: json.title || 'Our Staff Members',
            hero_image: json.hero_image || null,
          });
        }
      })
      .catch((err) => console.error('Error fetching team page info:', err));

    // Fetch team members list
    const fetchMembersList = fetch(`${API_URL}/api/website/pages/team`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        setMembers(Array.isArray(data) ? data : []);
      })
      .catch((err) => console.error('Error fetching team members:', err));

    Promise.all([fetchPageInfo, fetchMembersList]).finally(() => setLoading(false));
  }, [token]);

  // Extract unique departments for filtering
  const departments = useMemo(() => {
    const depts = new Set<string>();
    members.forEach((m) => {
      if (m.department && m.department.trim()) {
        depts.add(m.department.trim());
      }
    });
    return ['All', ...Array.from(depts)];
  }, [members]);

  // Filter and sort members
  const filteredMembers = useMemo(() => {
    return members
      .filter((m) => {
        const matchesDept = selectedDept === 'All' || m.department === selectedDept;
        const matchesSearch =
          !search ||
          m.name.toLowerCase().includes(search.toLowerCase()) ||
          m.designation.toLowerCase().includes(search.toLowerCase()) ||
          (m.department && m.department.toLowerCase().includes(search.toLowerCase())) ||
          (m.qualification && m.qualification.toLowerCase().includes(search.toLowerCase()));
        return matchesDept && matchesSearch;
      })
      .sort((a, b) => a.order_no - b.order_no);
  }, [members, search, selectedDept]);

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  const renderSocialIcon = (url: string | undefined, icon: React.ReactNode, title: string) => {
    if (!url || !url.trim()) return null;
    
    // Normalize url
    let href = url.trim();
    if (title === 'Email') {
      if (!href.startsWith('mailto:')) {
        href = `mailto:${href}`;
      }
    } else if (!href.startsWith('http://') && !href.startsWith('https://')) {
      href = `https://${href}`;
    }

    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        title={title}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '30px',
          height: '30px',
          borderRadius: '50%',
          background: '#f1f5f9',
          color: '#64748b',
          transition: 'all 0.2s ease',
          textDecoration: 'none',
        }}
        onClick={(e) => e.stopPropagation()}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = '#0e9baf';
          e.currentTarget.style.color = '#ffffff';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = '#f1f5f9';
          e.currentTarget.style.color = '#64748b';
        }}
      >
        {icon}
      </a>
    );
  };

  const renderHeroBanner = () => {
    if (pageInfo.hero_image) {
      return (
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '160px',
            overflow: 'hidden',
            borderRadius: '16px',
            marginBottom: '20px',
            boxShadow: '0 4px 12px rgba(15, 23, 42, 0.1)',
          }}
        >
          <img
            src={`${API_URL}${pageInfo.hero_image}`}
            alt={pageInfo.title}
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
              {pageInfo.title}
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
          {pageInfo.title}
        </h2>
      </div>
    );
  };

  return (
    <div className="mob-dash staff-hierarchy-page" style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#f8fafc' }}>
      <style>{`
        .staff-hierarchy-page {
          height: 100vh;
          height: 100dvh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        .scrollable-content {
          flex: 1;
          overflow-y: auto;
          padding: 16px;
        }
        .dept-tabs-container {
          display: flex;
          gap: 8px;
          overflow-x: auto;
          padding: 4px 16px 12px;
          background: #ffffff;
          border-bottom: 1px solid #e2e8f0;
          scrollbar-width: none;
        }
        .dept-tabs-container::-webkit-scrollbar {
          display: none;
        }
        .dept-tab {
          padding: 6px 16px;
          border-radius: 20px;
          font-size: 13px;
          font-weight: 600;
          white-space: nowrap;
          border: 1px solid #e2e8f0;
          background: #f8fafc;
          color: #64748b;
          cursor: pointer;
          transition: all 0.2s;
        }
        .dept-tab.active {
          background: #0e9baf;
          color: #ffffff;
          border-color: #0e9baf;
          box-shadow: 0 2px 6px rgba(14, 155, 175, 0.2);
        }
        .staff-card {
          background: #ffffff;
          border-radius: 16px;
          padding: 16px;
          margin-bottom: 12px;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
          border: 1px solid #f1f5f9;
          display: flex;
          align-items: flex-start;
          gap: 16px;
        }
        .staff-avatar-container {
          position: relative;
          width: 60px;
          height: 60px;
          border-radius: 50%;
          overflow: hidden;
          background: #e2e8f0;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 2px solid #ffffff;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
          flex-shrink: 0;
        }
        .staff-avatar-initials {
          font-size: 18px;
          font-weight: 800;
          color: #475569;
        }
        .staff-details {
          flex: 1;
          min-width: 0;
        }
        .staff-name {
          margin: 0 0 4px;
          font-size: 15px;
          font-weight: 700;
          color: #0f172a;
        }
        .staff-designation {
          margin: 0 0 4px;
          font-size: 13px;
          font-weight: 600;
          color: #0e9baf;
        }
        .staff-dept-badge {
          display: inline-block;
          padding: 2px 8px;
          border-radius: 4px;
          font-size: 11px;
          font-weight: 700;
          background: #f0fdfa;
          color: #0f766e;
          border: 1px solid #ccfbf1;
          margin-bottom: 4px;
        }
        .staff-qual {
          margin: 0 0 10px;
          font-size: 12px;
          color: #64748b;
          font-style: italic;
        }
        .social-row {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }
      `}</style>

      <MobilePageHeader
        title="Staff Hierarchy"
        stickyControls={
          <MobileSearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by name, designation..."
          />
        }
      />

      {/* Dynamic Department Tabs */}
      {!loading && departments.length > 2 && (
        <div className="dept-tabs-container">
          {departments.map((dept) => (
            <button
              key={dept}
              onClick={() => setSelectedDept(dept)}
              className={`dept-tab ${selectedDept === dept ? 'active' : ''}`}
            >
              {dept}
            </button>
          ))}
        </div>
      )}

      {/* Main Staff List */}
      <div className="scrollable-content">
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
            <p style={{ color: '#64748b', fontSize: '14px' }}>Loading staff registry...</p>
          </div>
        ) : (
          <>
            {/* Page Banner Header */}
            {renderHeroBanner()}

            {filteredMembers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
                <p>No staff members found.</p>
              </div>
            ) : (
              filteredMembers.map((member) => (
                <div key={member.id} className="staff-card">
                  {/* Profile Image / Initials */}
                  <div className="staff-avatar-container">
                    {member.image_url ? (
                      <img
                        src={`${API_URL}${member.image_url}`}
                        alt={member.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <div className="staff-avatar-initials">{getInitials(member.name)}</div>
                    )}
                  </div>

                  {/* Profile Details */}
                  <div className="staff-details">
                    <h4 className="staff-name">{member.name}</h4>
                    <p className="staff-designation">{member.designation}</p>
                    {member.department && (
                      <div className="staff-dept-badge">{member.department}</div>
                    )}
                    {member.qualification && (
                      <p className="staff-qual">{member.qualification}</p>
                    )}

                    {/* Social Badges */}
                    <div className="social-row">
                      {renderSocialIcon(member.facebook, <FacebookIcon />, 'Facebook')}
                      {renderSocialIcon(member.twitter, <TwitterIcon />, 'Twitter')}
                      {renderSocialIcon(member.instagram, <InstagramIcon />, 'Instagram')}
                      {renderSocialIcon(member.linkedin, <LinkedinIcon />, 'LinkedIn')}
                      {renderSocialIcon(member.youtube, <YoutubeIcon />, 'YouTube')}
                      {renderSocialIcon(member.gmail, <MailIcon />, 'Email')}
                    </div>
                  </div>
                </div>
              ))
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default StaffHierarchy;

import React, { useState, useEffect } from 'react';
import { Menu, RefreshCw, Save, CheckCircle2 } from 'lucide-react';
import API_URL from '../../../config/api';
import AlertModal from '../../../components/AlertModal';
import { Spinner } from '../../../components/ui/Spinner';
import '../../../index.css';
import Button from '../../../components/ui/Button';

const ConfigCard = ({ title, children }) => (
  <div style={{ 
    border: '1px solid #e2e8f0', 
    borderRadius: '8px', 
    background: '#fff', 
    height: '100%', 
    display: 'flex', 
    flexDirection: 'column', 
    boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
    overflow: 'hidden'
  }}>
    <div style={{ background: '#f8fafc', padding: '12px 18px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center' }}>
      <h3 style={{ fontSize: '13px', fontWeight: '800', color: '#0583ad', margin: 0, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{title}</h3>
    </div>
    <div style={{ padding: '16px 18px', flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {children}
    </div>
  </div>
);

const MenuSetup = () => {
  const [menu, setMenu] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState({ show: false, type: 'success', title: '', message: '' });

  const defaultMenu = [
    { id: 'm1', label: 'ABOUT', children: [
      { id: 'c1', label: 'About Us', path: '/about/about-us', visible: true },
      { id: 'c2', label: 'Vision Statement', path: '/about/vision', visible: true },
      { id: 'c3', label: 'Message', path: '/about/message', visible: true },
      { id: 'c4', label: 'Our Team', path: '/about/team', visible: true },
      { id: 'c5', label: 'Committee Member', path: '/about/committee', visible: true },
      { id: 'c6', label: 'Grievance Redressal', path: '/about/grievance', visible: true }
    ]},
    { id: 'm2', label: 'ACADEMIC', children: [
      { id: 'a1', label: 'Academic Program', path: '/academic/program', visible: true },
      { id: 'a2', label: 'Academic Syllabus', path: '/academic/syllabus', visible: true },
      { id: 'a3', label: 'Admission Procedures', path: '/academic/admission', visible: true },
      { id: 'a4', label: 'Rules & Regulations', path: '/academic/rules', visible: true },
      { id: 'a5', label: 'Service & Facilities', path: '/academic/facilities', visible: true }
    ]},
    { id: 'm3', label: 'ENGAGEMENT', children: [
      { id: 'e1', label: 'Notice Board', path: '/engagement/notice', visible: true },
      { id: 'e2', label: 'News & Articles', path: '/engagement/news', visible: true },
      { id: 'e5', label: 'Wishes & Quotes', path: '/engagement/wishes', visible: true },
      { id: 'e3', label: 'Feedback & Suggestions', path: '/engagement/feedback', visible: true },
      { id: 'e4', label: 'Contact Us', path: '/engagement/contact', visible: true }
    ]},
    { id: 'm5', label: 'ACHIEVEMENTS', children: [
      { id: 'h4', label: 'Merit Achievers', path: '/achievements/merit', visible: true },
      { id: 'h1', label: 'Our Achievements', path: '/achievements/our-achievement', visible: true },
      { id: 'h2', label: 'Proud Alumni', path: '/achievements/alumni', visible: true },
      { id: 'h3', label: 'Downloads', path: '/achievements/downloads', visible: true },
      { id: 'h5', label: 'Compliance & Disclosures', path: '/achievements/compliance', visible: true }
    ]},
    { id: 'm4', label: 'MEDIA', children: [
      { id: 'me1', label: 'Photo Gallery', path: '/media/gallery', visible: true },
      { id: 'me2', label: 'Videos', path: '/media/videos', visible: true }
    ]}
  ];

  useEffect(() => {
    fetchMenu();
  }, []);

  const fetchMenu = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/website/settings?t=${Date.now()}`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        if (data.website_menu) {
          try {
            const parsed = typeof data.website_menu === 'string' ? JSON.parse(data.website_menu) : data.website_menu;
            setMenu(Array.isArray(parsed) && parsed.length > 0 ? parsed : defaultMenu);
          } catch (e) {
            setMenu(defaultMenu);
          }
        } else {
          setMenu(defaultMenu);
        }
      } else {
        setMenu(defaultMenu);
      }
    } catch (err) {
      console.error("Failed to fetch menu", err);
      setMenu(defaultMenu);
    } finally {
      setLoading(false);
    }
  };

  const toggleVisibility = (parentId, childId) => {
    setMenu(prev => prev.map(parent => {
      if (parent.id === parentId) {
        return {
          ...parent,
          children: parent.children.map(child => {
            if (child.id === childId) return { ...child, visible: !child.visible };
            return child;
          })
        };
      }
      return parent;
    }));
  };

  const handleLabelChange = (parentId, childId, newLabel) => {
    setMenu(prev => prev.map(parent => {
      if (parent.id === parentId) {
        return {
          ...parent,
          children: parent.children.map(child => {
            if (child.id === childId) return { ...child, label: newLabel };
            return child;
          })
        };
      }
      return parent;
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const token = localStorage.getItem('erp_token') || localStorage.getItem('token');
      const res = await fetch(`${API_URL}/api/website/settings`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ website_menu: JSON.stringify(menu) })
      });
      if (res.ok) {
        setModal({ show: true, type: 'success', title: 'Success', message: 'Navigation menu configuration published!' });
      } else {
        setModal({ show: true, type: 'danger', title: 'Error', message: 'Failed to update menu settings.' });
      }
    } catch (err) {
      setModal({ show: true, type: 'danger', title: 'Error', message: 'Network error occurred.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Spinner text="Loading menu configuration..." container />;
  }

  return (
    <div className="module-container animate-fadeIn" style={{ padding: 0 }}>
      {/* Banner */}
      <div style={{ 
        background: '#f0fdfa', 
        border: '1px solid #99f6e4', 
        borderRadius: '8px', 
        padding: '16px 20px', 
        marginBottom: '20px', 
        display: 'flex', 
        alignItems: 'center', 
        gap: '14px' 
      }}>
        <div style={{ background: '#0d9488', color: '#fff', padding: '10px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Menu size={22} />
        </div>
        <div>
          <h4 style={{ margin: '0 0 3px', color: '#0f766e', fontWeight: '800', fontSize: '15px' }}>
            Website Navigation Menu Configuration
          </h4>
          <p style={{ margin: 0, color: '#14b8a6', fontSize: '13px' }}>
            Control which pages appear in the top website navigation bar and customize their display labels.
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px' }}>
        {menu.map(parent => (
          <ConfigCard key={parent.id} title={parent.label}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {parent.children.map(child => (
                <div key={child.id} style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '12px', 
                  background: '#fff', 
                  padding: '8px 12px', 
                  borderRadius: '6px',
                  border: '1px solid #e2e8f0',
                  transition: 'border-color 0.15s ease'
                }}>
                  <input 
                    type="text" 
                    value={child.label} 
                    onChange={(e) => handleLabelChange(parent.id, child.id, e.target.value)}
                    style={{ 
                      border: 'none', 
                      background: 'transparent', 
                      flex: 1, 
                      padding: 0, 
                      fontSize: '13px', 
                      fontWeight: '600', 
                      color: child.visible ? '#1e293b' : '#94a3b8', 
                      outline: 'none' 
                    }}
                  />
                  <label className="premium-toggle" style={{ margin: 0 }}>
                    <input 
                      type="checkbox" 
                      checked={child.visible} 
                      onChange={() => toggleVisibility(parent.id, child.id)} 
                    />
                    <span className="slider"></span>
                  </label>
                </div>
              ))}
            </div>
          </ConfigCard>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '24px', paddingBottom: '24px' }}>
        <Button variant="outline" size="md" onClick={() => fetchMenu()}>
          Reset
        </Button>
        <Button 
          variant="primary" 
          size="md"
          onClick={handleSave} 
          disabled={saving} 
        >
          {saving ? 'Publishing...' : 'Publish Menu Changes'}
        </Button>
      </div>

      <AlertModal 
        show={modal.show} 
        onClose={() => setModal({ ...modal, show: false })} 
        title={modal.title} 
        message={modal.message} 
        type={modal.type} 
      />
    </div>
  );
};

export default MenuSetup;

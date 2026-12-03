import React, { useState, useMemo } from 'react';
import { useSchedule } from '../../context/ScheduleContext';
import { menuData } from '../../utils/menuData';
import { Search } from 'lucide-react';
import AlertModal from '../../components/AlertModal';
import Button from '../../components/ui/Button';

// Matches the exact toggle design from Exam Setup > General Configuration
const ToggleSwitch = ({ value, onChange, disabled }) => (
  <div
    onClick={() => !disabled && onChange()}
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      borderRadius: '20px',
      width: '62px',
      height: '28px',
      position: 'relative',
      flexShrink: 0,
      background: value ? 'var(--primary)' : '#cbd5e1',
      cursor: disabled ? 'not-allowed' : 'pointer',
      transition: 'background 0.3s',
      opacity: disabled ? 0.6 : 1
    }}
  >
    <div style={{
      position: 'absolute',
      width: '22px',
      height: '22px',
      background: '#fff',
      borderRadius: '50%',
      boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
      left: value ? '36px' : '4px',
      transition: 'left 0.3s'
    }} />
    <span style={{
      fontSize: '10px',
      fontWeight: '900',
      position: 'absolute',
      color: value ? '#fff' : '#64748b',
      left: value ? '8px' : '30px',
      userSelect: 'none',
      letterSpacing: '0.5px'
    }}>
      {value ? 'YES' : 'NO'}
    </span>
  </div>
);

// Flatten menu for easier processing in a table, keeping track of hierarchy level
const flattenMenu = (items, parentLabel = '', level = 0) => {
  let result = [];
  items.forEach(item => {
    // Determine section (top-level parent label)
    const section = level === 0 ? item.label : parentLabel;
    
    const isParent = !!(item.children && item.children.length > 0);
    
    result.push({
      id: item.id,
      label: item.label,
      section: section,
      isParent: isParent,
      level: level
    });
    
    if (isParent) {
      result = result.concat(flattenMenu(item.children, section, level + 1));
    }
  });
  return result;
};

// Helper to get parent-child relationships for cascading toggles
const getRelationships = (items) => {
  const parentMap = {};
  const childrenMap = {};
  
  const traverse = (nodes, parentId = null) => {
    nodes.forEach(node => {
      if (parentId) {
        parentMap[node.id] = parentId;
        if (!childrenMap[parentId]) childrenMap[parentId] = [];
        childrenMap[parentId].push(node.id);
      }
      if (node.children) {
        traverse(node.children, node.id);
      }
    });
  };
  
  traverse(items);
  return { parentMap, childrenMap };
};

const MenuCustomizationPage = () => {
  const { menuVisibility, updateMenuVisibilityBulk } = useSchedule();
  const [searchTerm, setSearchTerm] = useState('');
  const [alert, setAlert] = useState({ show: false, title: '', message: '', type: 'info' });
  const [saving, setSaving] = useState(false);
  const [localVisibility, setLocalVisibility] = useState({ ...menuVisibility });
  
  const { parentMap, childrenMap } = useMemo(() => getRelationships(menuData), []);
  
  // Update local visibility when context changes
  React.useEffect(() => {
    setLocalVisibility({ ...menuVisibility });
  }, [menuVisibility]);

  const flatItems = useMemo(() => flattenMenu(menuData), []);

  const currentItems = useMemo(() => {
    return flatItems.filter(item => {
      const match = item.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    item.section.toLowerCase().includes(searchTerm.toLowerCase());
      return match;
    });
  }, [flatItems, searchTerm]);

  const handleToggle = (id) => {
    setLocalVisibility(prev => {
      const newVisibility = prev[id] === false ? true : false;
      const updated = { ...prev, [id]: newVisibility };
      
      if (newVisibility === false) {
         // Hiding: automatically hide all descendants
         const hideDescendants = (parentId) => {
             const children = childrenMap[parentId] || [];
             children.forEach(childId => {
                 updated[childId] = false;
                 hideDescendants(childId);
             });
         };
         hideDescendants(id);
      } else {
         // Showing: automatically show all ancestors so this item is reachable
         const showAncestors = (childId) => {
             const parentId = parentMap[childId];
             if (parentId) {
                 updated[parentId] = true;
                 showAncestors(parentId);
             }
         };
         showAncestors(id);
      }
      
      return updated;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Find all changed items
      const updates = {};
      for (const id in localVisibility) {
        if (localVisibility[id] !== menuVisibility[id]) {
          updates[id] = localVisibility[id];
        }
      }
      
      if (Object.keys(updates).length > 0) {
          await updateMenuVisibilityBulk(updates);
          setAlert({ show: true, title: 'Success', message: 'Menu configuration saved successfully.', type: 'success' });
      } else {
          setAlert({ show: true, title: 'Info', message: 'No changes to save.', type: 'info' });
      }
    } catch (err) {
      console.error("Save failed:", err);
      setAlert({ show: true, title: 'Save Failed', message: 'Could not save menu visibility settings.', type: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
      setLocalVisibility({ ...menuVisibility });
  };

  return (
    <div className="setup-modern-container">
      {/* HEADER: SEARCH */}
      <div className="setup-controls-row">
        <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: '18px', fontWeight: '600', color: '#1e293b', margin: 0 }}>Menu Setup</h2>
            <p style={{ fontSize: '13px', color: '#64748b', marginTop: '4px', marginBottom: 0 }}>
                Configure which menu items are visible in the sidebar.
            </p>
        </div>
        
        <div className="tbl-search">
          <input
            type="text"
            placeholder="Search Menus"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <div className="tbl-search-icon">
            <Search size={16} />
          </div>
        </div>
      </div>

      {/* MAIN CONTENT AREA */}
      <main className="setup-main-content">
        <div className="setup-grid-container">
          <div className="setup-grid-head" style={{ gridTemplateColumns: '3fr 1fr 1fr' }}>
            <div className="col-name">MENU ITEM NAME</div>
            <div className="col-pill">TYPE</div>
            <div className="col-pill">VISIBLE (YES/NO)</div>
          </div>

          <div className="setup-grid-body">
            {currentItems.map((item, index) => {
              const isTopLevel = item.level === 0;
              const isVisible = localVisibility[item.id] !== false;
              
              return (
                <div key={`${item.id}-${index}`} className="setup-grid-row" style={{ 
                    gridTemplateColumns: '3fr 1fr 1fr',
                    backgroundColor: isTopLevel ? '#f8fafc' : 'transparent',
                    borderTop: isTopLevel && index !== 0 ? '1px solid #cbd5e1' : 'none',
                    borderBottom: isTopLevel ? '1px solid #cbd5e1' : '1px solid #e2e8f0',
                }}>
                  <div className="col-name" style={{ display: 'flex', alignItems: 'center' }}>
                    <span style={{ 
                        fontSize: isTopLevel ? '14px' : '13px', 
                        fontWeight: item.isParent ? '700' : '500', 
                        color: isTopLevel ? 'var(--primary)' : '#1e293b',
                        paddingLeft: `${item.level * 24 + 15}px`,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                    }}>
                      {isTopLevel ? null : <span style={{ color: '#94a3b8', fontSize: '14px', marginTop: '-2px' }}>{item.isParent ? '📂' : '📄'}</span>}
                      {item.label}
                    </span>
                  </div>
                  <div className="col-pill" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                     <span style={{ 
                         fontSize: '11px', 
                         padding: '4px 8px', 
                         background: item.isParent ? '#e0e7ff' : '#f1f5f9', 
                         color: item.isParent ? '#4338ca' : '#475569', 
                         borderRadius: '4px',
                         fontWeight: '600'
                     }}>
                         {item.isParent ? 'Parent' : 'Child'}
                     </span>
                  </div>
                  <div className="col-pill" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <ToggleSwitch
                      value={isVisible}
                      onChange={() => handleToggle(item.id)}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* FOOTER: CENTERED BUTTONS */}
          <footer className="setup-footer-bar">
            <Button variant="outline" onClick={handleReset} disabled={saving}>
              Reset
            </Button>
            <Button variant="primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save Configuration'}
            </Button>
          </footer>
        </div>
      </main>

      <AlertModal
        show={alert.show}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert(p => ({ ...p, show: false }))}
      />

      <style>{`
        .setup-modern-container { 
          padding: 0; background: #fff; min-height: 100vh; 
          font-family: 'Inter', sans-serif; display: flex; flex-direction: column; 
        }
        .setup-controls-row { 
          display: flex; justify-content: space-between; align-items: flex-end; 
          padding: 20px 25px; background: #fcfdfe;
        }
        .setup-main-content { padding: 0 25px 25px; flex: 1; display: flex; flex-direction: column; }
        .setup-grid-container { border: 1px solid #cbd5e1; border-radius: 2px; background: white; flex: 1; display: flex; flex-direction: column; }
        .setup-grid-head { display: grid; background: #eff3f6; border-bottom: 2px solid #cbd5e1; }
        .setup-grid-head > div { font-size: 13px; font-weight: 800; color: #334155; padding: 12px 10px; border-right: 1px solid #cbd5e1; display: flex; align-items: center; justify-content: center; text-align: center; }
        .setup-grid-head > div:last-child { border-right: none; }
        .setup-grid-body { flex: 1; overflow-y: auto; max-height: calc(100vh - 250px); }
        .setup-grid-row { display: grid; border-bottom: 1px solid #e2e8f0; }
        .setup-grid-row:hover { background: #f8fafc; }
        .setup-grid-row > div { padding: 8px 10px; border-right: 1px solid #e2e8f0; display: flex; align-items: center; justify-content: center; }
        .setup-grid-row > div.col-name { justify-content: flex-start; padding-left: 15px; }
        .setup-grid-row > div:last-child { border-right: none; }
        .setup-grid-section-header { display: flex; justify-content: space-between; align-items: center; background: #f8fafc; padding: 10px 20px; border-top: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1; position: sticky; top: 0; z-index: 5; }
        .section-header-title { font-size: 11px; font-weight: 800; color: var(--primary); letter-spacing: 1.2px; text-transform: uppercase; }
        .setup-footer-bar { padding: 20px; border-top: 1px solid #cbd5e1; background: #f8fafc; display: flex; justify-content: center; gap: 20px; }
        .tbl-search { display: flex; align-items: center; border: 1px solid #cbd5e1; border-radius: 4px; overflow: hidden; background: white; }
        .tbl-search input { padding: 8px 12px; border: none; outline: none; width: 250px; font-size: 13px; }
        .tbl-search-icon { padding: 8px 12px; color: #94a3b8; display: flex; align-items: center; background: #f8fafc; border-left: 1px solid #cbd5e1; }
      `}</style>
    </div>
  );
};

export default MenuCustomizationPage;

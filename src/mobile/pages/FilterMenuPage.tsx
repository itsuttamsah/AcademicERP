import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Star,
  Check,
  RotateCcw,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  CheckSquare,
  Square,
} from 'lucide-react';
import { useTeacher } from '../../teacher/context/TeacherContext';
import { getFilteredSections, type DashboardSection } from './dashboardSections';
import { MobilePageHeader, MobileSearchInput } from '../components';

const FAVORITES_STORAGE_KEY = 'mob_dash_favorites';
const MENU_SELECTION_STORAGE_KEY = 'mobile_menu_selection';
const DASH_CACHE_ASSIGN_KEY = 'mob_dash_cache_assignments';

const DEFAULT_FAVORITES = [
  '/mobile-app/students/quick-access',
  '/mobile-app/attendance/class',
  '/mobile-app/academics/timetable',
];

function readCache<T>(key: string, fallback: T): T {
  try {
    const v = sessionStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}

const getTileId = (sectionTitle: string, tile: { to?: string; label: string }) =>
  `${sectionTitle}:${tile.to || tile.label}`;

const FilterMenuPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isFeatureEnabled } = useTeacher();

  const isTeachingAnything = readCache<boolean>(`${DASH_CACHE_ASSIGN_KEY}_teaching`, false);
  const isClassTeacher = readCache<boolean>(`${DASH_CACHE_ASSIGN_KEY}_class_teacher`, false);

  // Get accessible sections for the logged in user's role & assignments
  const accessibleSections = useMemo(() => {
    return getFilteredSections(
      user?.role || 'teacher',
      { isTeachingAnything, isClassTeacher },
      isTeachingAnything,
      isClassTeacher,
      isFeatureEnabled
    );
  }, [user?.role, isTeachingAnything, isClassTeacher, isFeatureEnabled]);

  const getAllAccessibleTileIds = () =>
    accessibleSections.flatMap((section) =>
      section.tiles.map((tile) => getTileId(section.title, tile))
    );

  // Active Tab: 'favorites' or 'visibility'
  const [activeTab, setActiveTab] = useState<'favorites' | 'visibility'>('favorites');

  // Search state
  const [searchQuery, setSearchQuery] = useState('');

  // Expanded sections state (default all open)
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    accessibleSections.forEach((s) => {
      initial[s.title] = true;
    });
    return initial;
  });

  // Favorites state (pinned tiles)
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(FAVORITES_STORAGE_KEY);
      return stored ? JSON.parse(stored) : DEFAULT_FAVORITES;
    } catch {
      return DEFAULT_FAVORITES;
    }
  });

  // Visibility state (shown/hidden modules across categories)
  const [visibleTileIds, setVisibleTileIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(MENU_SELECTION_STORAGE_KEY);
      return stored ? JSON.parse(stored) : getAllAccessibleTileIds();
    } catch {
      return getAllAccessibleTileIds();
    }
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2000);
  };

  const toggleSectionExpand = (title: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [title]: !prev[title],
    }));
  };

  const toggleFavorite = (key: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setFavorites((prev) => {
      const isFav = prev.includes(key);
      const next = isFav ? prev.filter((k) => k !== key) : [...prev, key];
      return next;
    });
  };

  const toggleVisibility = (tileId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setVisibleTileIds((prev) => {
      const isVisible = prev.includes(tileId);
      const next = isVisible ? prev.filter((id) => id !== tileId) : [...prev, tileId];
      return next;
    });
  };

  const handleResetFavoritesDefaults = () => {
    setFavorites(DEFAULT_FAVORITES);
    showToast('Reset to default favorites');
  };

  const handleClearFavorites = () => {
    setFavorites([]);
    showToast('Cleared all favorites');
  };

  const handleSelectAllVisibility = () => {
    setVisibleTileIds(getAllAccessibleTileIds());
    showToast('All modules are now visible');
  };

  const handleHideAllVisibility = () => {
    // Keep Menu Setup visible so user can return
    const menuSetupId = 'Settings:/mobile-app/settings/menu-setup';
    setVisibleTileIds([menuSetupId]);
    showToast('All modules hidden');
  };

  const handleSaveAndApply = () => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
      localStorage.setItem(MENU_SELECTION_STORAGE_KEY, JSON.stringify(visibleTileIds));
    } catch (e) {
      console.error('Failed to save menu preferences', e);
    }
    navigate('/mobile-app/dashboard');
  };

  // Filter accessible sections and tiles by search query
  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accessibleSections.map((section) => {
      const matchingTiles = section.tiles.filter((tile) => {
        if (!q) return true;
        return (
          tile.label.toLowerCase().includes(q) ||
          section.title.toLowerCase().includes(q)
        );
      });
      return {
        ...section,
        tiles: matchingTiles,
      };
    }).filter((section) => section.tiles.length > 0);
  }, [accessibleSections, searchQuery]);

  const allTileIds = getAllAccessibleTileIds();
  const hiddenCount = Math.max(0, allTileIds.length - visibleTileIds.length);

  return (
    <div
      className="mob-dash mob-settings-page"
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: '#f8fafc',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* ── Frozen Top Header ── */}
      <div style={{ flexShrink: 0, position: 'relative', zIndex: 30 }}>
        <MobilePageHeader
          title="Menu & Favorites"
          subtitle={
            activeTab === 'favorites'
              ? 'Choose pinned modules for your dashboard'
              : 'Show or hide modules across categories'
          }
          onBack={() => navigate('/mobile-app/dashboard')}
          stickyControls={
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {/* Dual Tab Switcher */}
              <div
                style={{
                  display: 'flex',
                  background: '#f1f5f9',
                  borderRadius: '10px',
                  padding: '3px',
                  gap: '4px',
                }}
              >
                <button
                  type="button"
                  onClick={() => setActiveTab('favorites')}
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: 'none',
                    background: activeTab === 'favorites' ? '#ffffff' : 'transparent',
                    color: activeTab === 'favorites' ? '#0f172a' : '#64748b',
                    fontSize: '12.5px',
                    fontWeight: activeTab === 'favorites' ? '700' : '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    boxShadow: activeTab === 'favorites' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <Star
                    size={14}
                    fill={activeTab === 'favorites' ? '#f59e0b' : 'none'}
                    color={activeTab === 'favorites' ? '#f59e0b' : '#64748b'}
                  />
                  Favorites ({favorites.length})
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('visibility')}
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: 'none',
                    background: activeTab === 'visibility' ? '#ffffff' : 'transparent',
                    color: activeTab === 'visibility' ? '#0f172a' : '#64748b',
                    fontSize: '12.5px',
                    fontWeight: activeTab === 'visibility' ? '700' : '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    boxShadow: activeTab === 'visibility' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <Eye size={14} color={activeTab === 'visibility' ? '#0583ad' : '#64748b'} />
                  Show / Hide ({visibleTileIds.length})
                </button>
              </div>

              {/* Search Bar */}
              <MobileSearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search modules..."
              />

              {/* Quick Actions Row */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: '2px',
                }}
              >
                {activeTab === 'favorites' ? (
                  <>
                    <span
                      style={{
                        fontSize: '11.5px',
                        fontWeight: '700',
                        color: '#ca8a04',
                        background: '#fef3c7',
                        padding: '2px 8px',
                        borderRadius: '10px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <Star size={11} fill="#f59e0b" color="#f59e0b" />
                      {favorites.length} Pinned
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={handleResetFavoritesDefaults}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#475569',
                          fontSize: '11.5px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          padding: '2px 4px',
                        }}
                      >
                        <RotateCcw size={11} /> Defaults
                      </button>
                      <button
                        type="button"
                        onClick={handleClearFavorites}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#dc2626',
                          fontSize: '11.5px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          padding: '2px 4px',
                        }}
                      >
                        Clear All
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <span
                      style={{
                        fontSize: '11.5px',
                        fontWeight: '700',
                        color: hiddenCount > 0 ? '#dc2626' : '#16a34a',
                        background: hiddenCount > 0 ? '#fee2e2' : '#dcfce7',
                        padding: '2px 8px',
                        borderRadius: '10px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      {hiddenCount > 0 ? `${hiddenCount} Hidden` : 'All Visible'}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={handleSelectAllVisibility}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#0583ad',
                          fontSize: '11.5px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          padding: '2px 4px',
                        }}
                      >
                        Show All
                      </button>
                      <button
                        type="button"
                        onClick={handleHideAllVisibility}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#64748b',
                          fontSize: '11.5px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          padding: '2px 4px',
                        }}
                      >
                        Hide All
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          }
        />
      </div>

      {/* ── Scrollable Sections & Modules ── */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          padding: '12px 14px 100px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          boxSizing: 'border-box',
        }}
      >
        {filteredSections.length === 0 ? (
          <div
            style={{
              padding: '36px 16px',
              textAlign: 'center',
              color: '#64748b',
              fontSize: '13px',
              background: '#fff',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              flexShrink: 0,
            }}
          >
            No modules found matching "{searchQuery}".
          </div>
        ) : (
          filteredSections.map((section) => {
            const isExpanded = expandedSections[section.title] !== false || Boolean(searchQuery.trim());
            const sectionTileKeys = section.tiles.map((t) => t.to || t.label);
            const sectionTileIds = section.tiles.map((t) => getTileId(section.title, t));
            
            const favCount = sectionTileKeys.filter((k) => favorites.includes(k)).length;
            const visibleCount = sectionTileIds.filter((id) => visibleTileIds.includes(id)).length;

            return (
              <div
                key={section.title}
                style={{
                  background: '#ffffff',
                  borderRadius: '16px',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                  overflow: 'hidden',
                  flexShrink: 0,
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {/* Collapsible Section Header */}
                <div
                  onClick={() => toggleSectionExpand(section.title)}
                  style={{
                    padding: '12px 14px',
                    background: '#f8fafc',
                    borderBottom: isExpanded ? '1px solid #edf2f7' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    userSelect: 'none',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div
                      style={{
                        width: '3.5px',
                        height: '14px',
                        borderRadius: '2px',
                        background: 'var(--primary, #0583ad)',
                      }}
                    />
                    <span style={{ fontSize: '13.5px', fontWeight: '800', color: '#1e293b' }}>
                      {section.title}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {activeTab === 'favorites' ? (
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: '700',
                          color: favCount > 0 ? '#b45309' : '#64748b',
                          background: favCount > 0 ? '#fef3c7' : '#f1f5f9',
                          padding: '2px 7px',
                          borderRadius: '8px',
                        }}
                      >
                        {favCount}/{section.tiles.length} favorited
                      </span>
                    ) : (
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: '700',
                          color: visibleCount === section.tiles.length ? '#15803d' : '#475569',
                          background: visibleCount === section.tiles.length ? '#dcfce7' : '#f1f5f9',
                          padding: '2px 7px',
                          borderRadius: '8px',
                        }}
                      >
                        {visibleCount}/{section.tiles.length} visible
                      </span>
                    )}
                    {isExpanded ? (
                      <ChevronUp size={16} color="#64748b" />
                    ) : (
                      <ChevronDown size={16} color="#64748b" />
                    )}
                  </div>
                </div>

                {/* Module Items */}
                {isExpanded && (
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {section.tiles.map((tile, idx) => {
                      const Icon = tile.icon;
                      const tileKey = tile.to || tile.label;
                      const tileId = getTileId(section.title, tile);

                      const isFav = favorites.includes(tileKey);
                      const isVisible = visibleTileIds.includes(tileId);

                      return (
                        <div
                          key={tile.label}
                          onClick={() => {
                            if (activeTab === 'favorites') {
                              toggleFavorite(tileKey);
                            } else {
                              toggleVisibility(tileId);
                            }
                          }}
                          style={{
                            padding: '12px 14px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '12px',
                            cursor: 'pointer',
                            borderTop: idx > 0 ? '1px solid #f1f5f9' : 'none',
                            background:
                              activeTab === 'favorites'
                                ? isFav
                                  ? '#fffdf5'
                                  : '#ffffff'
                                : isVisible
                                ? '#ffffff'
                                : '#f8fafc',
                            opacity: activeTab === 'visibility' && !isVisible ? 0.6 : 1,
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
                            <div
                              style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: '10px',
                                background:
                                  activeTab === 'favorites'
                                    ? isFav
                                      ? '#fef3c7'
                                      : '#f0f9ff'
                                    : isVisible
                                    ? '#f0f9ff'
                                    : '#f1f5f9',
                                border:
                                  activeTab === 'favorites'
                                    ? isFav
                                      ? '1px solid #fde68a'
                                      : '1px solid #bae6fd'
                                    : isVisible
                                    ? '1px solid #bae6fd'
                                    : '1px solid #cbd5e1',
                                color:
                                  activeTab === 'favorites'
                                    ? isFav
                                      ? '#d97706'
                                      : '#0284c7'
                                    : isVisible
                                    ? '#0284c7'
                                    : '#94a3b8',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              <Icon size={19} />
                            </div>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div
                                style={{
                                  fontSize: '13.5px',
                                  fontWeight: '700',
                                  color: activeTab === 'visibility' && !isVisible ? '#64748b' : '#1e293b',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {tile.label}
                              </div>
                              <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '1px' }}>
                                {tile.to ? tile.to.replace('/mobile-app/', '') : 'Action Module'}
                              </div>
                            </div>
                          </div>

                          {/* Action Control: Star for Favorites tab, Checkbox for Visibility tab */}
                          {activeTab === 'favorites' ? (
                            <div
                              style={{
                                width: '34px',
                                height: '34px',
                                borderRadius: '50%',
                                background: isFav ? '#fef3c7' : '#f8fafc',
                                border: isFav ? '1.5px solid #fde68a' : '1.5px solid #cbd5e1',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: 'all 0.15s ease',
                                boxShadow: isFav ? '0 1px 4px rgba(245, 158, 11, 0.25)' : 'none',
                                flexShrink: 0,
                              }}
                            >
                              <Star
                                size={16}
                                fill={isFav ? '#f59e0b' : 'none'}
                                color={isFav ? '#f59e0b' : '#94a3b8'}
                              />
                            </div>
                          ) : (
                            <div
                              style={{
                                width: '34px',
                                height: '34px',
                                borderRadius: '8px',
                                background: isVisible ? '#eff6ff' : '#f1f5f9',
                                border: isVisible ? '1.5px solid #3b82f6' : '1.5px solid #cbd5e1',
                                color: isVisible ? '#2563eb' : '#94a3b8',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: 'all 0.15s ease',
                                flexShrink: 0,
                              }}
                            >
                              {isVisible ? <Check size={18} strokeWidth={2.5} /> : <EyeOff size={16} />}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* ── Fixed Bottom Save Bar ── */}
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          maxWidth: '430px',
          margin: '0 auto',
          background: 'rgba(255, 255, 255, 0.96)',
          backdropFilter: 'blur(8px)',
          borderTop: '1px solid #e2e8f0',
          padding: '12px 16px max(24px, calc(12px + env(safe-area-inset-bottom, 0px)))',
          boxShadow: '0 -4px 16px rgba(0, 0, 0, 0.08)',
          zIndex: 40,
          boxSizing: 'border-box',
        }}
      >
        <button
          type="button"
          onClick={handleSaveAndApply}
          style={{
            width: '100%',
            padding: '13px',
            borderRadius: '12px',
            border: 'none',
            background: 'var(--primary, #0583ad)',
            color: '#ffffff',
            fontSize: '14px',
            fontWeight: '800',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            boxShadow: '0 4px 12px rgba(5, 131, 173, 0.25)',
          }}
        >
          <Check size={18} strokeWidth={2.5} /> Save & Apply Preferences
        </button>
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div
          className="mob-toast"
          style={{
            position: 'fixed',
            bottom: '85px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 10000,
          }}
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default FilterMenuPage;

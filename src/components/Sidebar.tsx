import React, { useState, useRef, useEffect, useCallback } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronRight, Search, X } from 'lucide-react';

export interface SidebarMenuItem {
  id: string;
  label: string;
  path?: string;
  icon?: React.ReactNode;
  children?: SidebarMenuItem[];
}

export interface SidebarBrand {
  /** Small square logo shown always (and alone when collapsed). */
  logoSmallSrc: string;
  /** Full logo image shown expanded — omit to use text brand name/subtitle instead. */
  logoFullSrc?: string;
  /** Text brand name — used when logoFullSrc is omitted (matches .sidebar-brand-name). */
  name?: string;
  /** Small caption under the brand name, e.g. "Coordinator Portal" (matches .sidebar-brand-sub). */
  subtitle?: string;
  /** Where clicking the brand navigates. */
  homePath: string;
}

interface SidebarProps {
  isCollapsed: boolean;
  /** Already role/visibility-filtered menu tree — Sidebar renders it as-is. */
  menu: SidebarMenuItem[];
  brand: SidebarBrand;
  showSearch?: boolean;
  /**
   * Optional custom active-path matcher for callers with special-case routes
   * (e.g. admin's grouped update/record pages). Defaults to exact-or-prefix match.
   */
  matchActive?: (itemPath: string, currentPathname: string) => boolean;
  /** Shown as a close (X) button in the header — used for mobile overlay sidebars. */
  onClose?: () => void;
}

// ── Flat search index entry ────────────────────────────────────────────────────
interface FlatItem {
  label: string;
  path: string;
  breadcrumb: string; // e.g. "Fee Management / Bill Setup"
}

/** Recursively flatten the menu tree into a searchable list of leaf paths. */
function flattenMenu(
  items: SidebarMenuItem[],
  ancestors: string[] = [],
): FlatItem[] {
  const result: FlatItem[] = [];
  for (const item of items) {
    const crumb = [...ancestors, item.label];
    if (item.path && (!item.children || item.children.length === 0)) {
      result.push({
        label: item.label,
        path: item.path,
        breadcrumb: crumb.slice(0, -1).join(' / '),
      });
    }
    if (item.children) {
      result.push(...flattenMenu(item.children, crumb));
    }
  }
  return result;
}

/** Highlight the matching portion of a string. */
function Highlighted({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark style={{ background: '#bfdbfe', color: '#1e3a5f', borderRadius: 2, padding: '0 1px' }}>
        {text.slice(idx, idx + query.length)}
      </mark>
      {text.slice(idx + query.length)}
    </>
  );
}

const defaultMatchActive = (itemPath: string, pathname: string) =>
  pathname === itemPath || pathname.startsWith(itemPath + '/');

/**
 * Shared, presentational sidebar used by both the admin app and the
 * Teacher Portal (teacher / coordinator / accountant). It has NO
 * knowledge of roles, feature flags, or auth — callers compute the
 * already-filtered `menu` and pass it in, so both surfaces render
 * identical markup, classes, and behavior.
 */
const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed: _isCollapsed,
  menu,
  brand,
  showSearch = true,
  matchActive = defaultMatchActive,
  onClose,
}) => {
  const [openMenus, setOpenMenus] = useState<Set<string>>(new Set());

  // ── Search state ──────────────────────────────────────────────────────────
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const location = useLocation();
  const navigate = useNavigate();

  // Build flat index whenever menu changes
  const flatItems = React.useMemo(() => flattenMenu(menu), [menu]);

  // Filter results
  const results = React.useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return flatItems.filter(
      item =>
        item.label.toLowerCase().includes(q) ||
        item.breadcrumb.toLowerCase().includes(q),
    ).slice(0, 10);
  }, [query, flatItems]);

  const showDropdown = searchFocused && query.trim().length > 0;

  // Reset active index when results change
  useEffect(() => { setActiveIdx(0); }, [results]);

  // Close dropdown on click outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current && !dropdownRef.current.contains(e.target as Node) &&
        searchRef.current && !searchRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleNavigate = useCallback((path: string) => {
    setQuery('');
    setSearchFocused(false);
    navigate(path);
    onClose?.();
  }, [navigate, onClose]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx(i => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results[activeIdx]) handleNavigate(results[activeIdx].path);
    } else if (e.key === 'Escape') {
      setQuery('');
      setSearchFocused(false);
      searchRef.current?.blur();
    }
  };

  // ── Nav rendering ─────────────────────────────────────────────────────────
  const isItemActive = (itemPath?: string) =>
    !!itemPath && matchActive(itemPath, location.pathname);

  React.useEffect(() => {
    const activeParents = new Set<string>();
    const findActive = (items: SidebarMenuItem[], parentId?: string) => {
      items.forEach(item => {
        if (item.path && isItemActive(item.path) && parentId) {
          activeParents.add(parentId);
        }
        if (item.children) findActive(item.children, item.id);
      });
    };
    findActive(menu);
    if (activeParents.size > 0) {
      setOpenMenus(prev => {
        const next = new Set(prev);
        activeParents.forEach(id => next.add(id));
        return next;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, menu]);

  const toggleMenu = (id: string) => {
    const next = new Set(openMenus);
    next.has(id) ? next.delete(id) : next.add(id);
    setOpenMenus(next);
  };

  const isParentActive = (children?: SidebarMenuItem[]): boolean => {
    if (!children) return false;
    return children.some(child => {
      if (child.path && isItemActive(child.path)) return true;
      if (child.children) return isParentActive(child.children);
      return false;
    });
  };

  const renderItem = (item: SidebarMenuItem, level: number): React.ReactNode => {
    const hasChildren = item.children && item.children.length > 0;
    const isOpen = openMenus.has(item.id);

    if (hasChildren) {
      const parentActive = isParentActive(item.children);
      return (
        <div key={item.id}>
          <div
            className={`sidebar-nav-item has-children ${isOpen ? 'open' : ''} ${parentActive ? 'active' : ''}`}
            onClick={() => toggleMenu(item.id)}
            style={{ '--level': level } as any}
          >
            <div className="item-left">
              {level === 0 && item.icon}
              <span>{item.label}</span>
            </div>
            <ChevronRight size={14} className="chevron" />
          </div>
          <div className={`sidebar-submenu ${isOpen ? 'open' : ''}`}>
            {item.children!.map(child => renderItem(child, level + 1))}
          </div>
        </div>
      );
    }

    return (
      <NavLink
        key={item.id}
        to={item.path || '#'}
        end={item.path === '/transportation'}
        className={({ isActive }) => `sidebar-nav-item ${isActive || isItemActive(item.path) ? 'active' : ''}`}
        style={{ '--level': level } as any}
        onClick={() => onClose?.()}
      >
        <div className="item-left">
          {level === 0 && item.icon}
          <span>{item.label}</span>
        </div>
      </NavLink>
    );
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-sticky-top">
        <div
          className="sidebar-brand"
          onClick={() => { navigate(brand.homePath); onClose?.(); }}
          style={{ cursor: 'pointer' }}
        >
          <div className="sidebar-brand-text" style={!brand.logoFullSrc ? undefined : { width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
            <img
              src={brand.logoSmallSrc}
              alt="Logo"
              className="sidebar-small-logo"
              style={{ width: '38px', height: '38px', objectFit: 'contain' }}
            />
            {brand.logoFullSrc ? (
              <>
                <img
                  src={brand.logoFullSrc}
                  alt="Logo"
                  className="sidebar-full-logo"
                  style={{ maxWidth: '180px', maxHeight: '42px', objectFit: 'contain' }}
                />
                {brand.subtitle && <span className="sidebar-brand-sub">{brand.subtitle}</span>}
              </>
            ) : (
              <>
                {brand.name && <span className="sidebar-brand-name">{brand.name}</span>}
                {brand.subtitle && <span className="sidebar-brand-sub">{brand.subtitle}</span>}
              </>
            )}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onClose(); }}
              aria-label="Close menu"
              style={{ background: 'none', border: 'none', cursor: 'pointer', marginLeft: 'auto', display: 'none' }}
              className="sidebar-mobile-close"
            >
              <X size={20} />
            </button>
          )}
        </div>

        {showSearch && (
          <div className="sidebar-search-wrap" style={{ position: 'relative' }}>
            <div className={`sidebar-search-box ${searchFocused ? 'focused' : ''}`}>
              <Search size={16} strokeWidth={2} style={{ color: searchFocused ? 'var(--primary)' : '#94a3b8', flexShrink: 0 }} />
              <input
                ref={searchRef}
                type="text"
                placeholder="Quick search..."
                value={query}
                onChange={e => { setQuery(e.target.value); setSearchFocused(true); }}
                onFocus={() => setSearchFocused(true)}
                onKeyDown={handleKeyDown}
                autoComplete="off"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => { setQuery(''); searchRef.current?.focus(); }}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', color: '#94a3b8' }}
                  tabIndex={-1}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* ── SEARCH RESULTS DROPDOWN ───────────────────────────────── */}
            {showDropdown && (
              <div
                ref={dropdownRef}
                className="sidebar-search-results"
                style={{ zIndex: 9999 }}
              >
                {results.length === 0 ? (
                  <div style={{ padding: '14px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
                    No results for "<strong>{query}</strong>"
                  </div>
                ) : (
                  <>
                    {results.map((item, i) => (
                      <div
                        key={item.path}
                        className="search-result-item"
                        style={{ background: i === activeIdx ? '#f0f9ff' : undefined }}
                        onMouseEnter={() => setActiveIdx(i)}
                        onMouseDown={e => { e.preventDefault(); handleNavigate(item.path); }}
                      >
                        <div className="search-result-name">
                          <Highlighted text={item.label} query={query} />
                        </div>
                        {item.breadcrumb && (
                          <div className="search-result-path">
                            <Highlighted text={item.breadcrumb} query={query} />
                          </div>
                        )}
                      </div>
                    ))}
                    <div style={{ padding: '6px 14px', fontSize: '10.5px', color: '#cbd5e1', borderTop: '1px solid #f1f5f9', display: 'flex', gap: '12px' }}>
                      <span>↑↓ navigate</span>
                      <span>↵ open</span>
                      <span>Esc close</span>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      <nav className="sidebar-nav">
        {menu.map(item => renderItem(item, 0))}
      </nav>
    </aside>
  );
};

export default Sidebar;

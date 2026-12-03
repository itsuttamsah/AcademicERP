import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';

const TabNavigation = ({ tabs }) => {
  const location = useLocation();
  const inTeacherPortal = location.pathname.startsWith('/teacher-portal');

  const resolvePath = (path) => {
    if (!path) return path;
    if (inTeacherPortal && !path.startsWith('/teacher-portal')) {
      return `/teacher-portal${path}`;
    }
    return path;
  };

  return (
    <div className="tab-nav">
      {tabs.map((tab, i) => (
        <NavLink
          key={i}
          to={resolvePath(tab.path)}
          end={tab.end !== false}
          className={({ isActive }) => `tab-nav-link${isActive ? ' active' : ''}`}
        >
          {tab.label}
        </NavLink>
      ))}
    </div>
  );
};

export default TabNavigation;


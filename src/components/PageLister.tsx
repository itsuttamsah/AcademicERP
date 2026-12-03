import React from 'react';
import { X } from 'lucide-react';

interface Tab {
  id: string;
  label: string;
  path: string;
}

interface PageListerProps {
  tabs: Tab[];
  activePath: string;
  onTabClick: (path: string) => void;
  onTabClose: (e: React.MouseEvent, path: string) => void;
  isTabActive?: (tab: Tab, activePath: string) => boolean;
}

/**
 * PageLister component – displays tabs for open pages.
 * Controlled via props from App.tsx.
 */
const PageLister: React.FC<PageListerProps> = ({ tabs, activePath, onTabClick, onTabClose, isTabActive }) => {
  return (
    <div className="page-lister">
      {tabs.map(tab => {
        const isActive = isTabActive
          ? isTabActive(tab, activePath)
          : (tab.path === '/transportation'
            ? activePath === '/transportation'
            : activePath === tab.path || activePath.startsWith(tab.path + '/')
            || (tab.path === '/class-setup/class' && activePath.startsWith('/class-setup/'))
            || (tab.path === '/teacher/add' && (activePath === '/teacher/quick-add' || activePath === '/teacher/list'))
            || (tab.path === '/teacher/update' && activePath === '/teacher/left')
            || (tab.path === '/student/add' && (activePath === '/student/quick-add' || activePath === '/student/list' || activePath === '/student/family'))
            || (tab.path === '/student/update' && (activePath === '/student/update-left' || activePath === '/student/update-passout' || activePath === '/student/update-board' || activePath === '/student/update-ledger-pana'))
            || (tab.path === '/student/record' && (activePath === '/student/record-new-admission' || activePath === '/student/record-left' || activePath === '/student/record-sibling'))
            || (tab.path === '/teacher/report' && (activePath === '/teacher/report-left' || activePath === '/teacher/report-bank'))
            || (tab.path === '/schedule/manage' && activePath.startsWith('/schedule/manage/'))
            || (tab.path === '/schedule/assign-role/class-teacher' && activePath.startsWith('/schedule/assign-role/'))
            || (tab.path === '/schedule/report/class-wise' && activePath.startsWith('/schedule/report/'))
            || (tab.path === '/setup/user-credential' && activePath.startsWith('/setup/user-credential'))
            || (tab.path === '/setup/configuration/academic' && activePath.startsWith('/setup/configuration')));
        return (
          <div
            key={tab.id}
            className={`page-lister-tab ${isActive ? 'active' : ''}`}
            onClick={() => onTabClick(tab.path)}
          >
            <span>{tab.label}</span>
            <button className="tab-close" onClick={e => onTabClose(e, tab.path)}>
              <X size={12} />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default PageLister;

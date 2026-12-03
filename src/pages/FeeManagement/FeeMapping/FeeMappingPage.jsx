import React, { useState, useRef, useEffect } from 'react';
import { useSchedule } from '../../../context/ScheduleContext';
import ClassRulesTab from './tabs/ClassRulesTab';
import IndividualAssignmentTab from './tabs/IndividualAssignmentTab';
import BoardingPlansTab from './tabs/BoardingPlansTab';
import ExtraCurriculumTab from './tabs/ExtraCurriculumTab';
import LearningMediumTab from './tabs/LearningMediumTab';
import FeeExceptionsTab from './tabs/FeeExceptionsTab';
import AdvancedRulesTab from './tabs/AdvancedRulesTab';
import MiscellaneousTab from './tabs/MiscellaneousTab';

const FeeMappingPage = () => {
  const [activeTab, setActiveTab] = useState('class-rules');
  const [stats, setStats] = useState({ totalFeeItems: 0, lastUpdated: '—', updatedBy: '—' });

  const { selectedYearObj, isReadOnly } = useSchedule();

  // The sticky header card (banner + tab row) can vary in height — the
  // read-only banner only shows sometimes, and the tab row can wrap to two
  // lines on narrower screens. Measure the whole card for real and publish
  // it as a CSS variable, so the sticky toolbar row and table header (in
  // each tab) always sit exactly beneath it, whatever its actual height is.
  const tabRowRef = useRef(null);
  useEffect(() => {
    const el = tabRowRef.current;
    if (!el) return;
    const updateHeight = () => {
      document.documentElement.style.setProperty('--feemapping-tabnav-height', `${el.offsetHeight}px`);
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleStatsUpdate = (total, time, by) => {
    setStats({ totalFeeItems: total, lastUpdated: time, updatedBy: by });
  };

  const tabs = [
    { id: 'class-rules', label: 'CLASS RULES' },
    { id: 'individual-assignment', label: 'INDIVIDUAL' },
    { id: 'activity-charges', label: 'EXTRA-CURRICULUM' },
    { id: 'boarding-plans', label: 'BOARDING PLANS' },
    { id: 'learning-medium', label: 'MEDIUM' },
    { id: 'fee-exceptions', label: 'FEE EXCEPTIONS' },
    { id: 'advanced-rules', label: 'ADVANCE' },
    { id: 'miscellaneous', label: 'MISCELLANEOUS' }
  ];

  return (
    <div className="module-container">

      {/* Read-only banner — only takes up space when the selected year is closed.
          (Total Fee Items / Last Updated stats removed for now — to be
          redesigned and placed elsewhere later. The underlying data still
          flows via handleStatsUpdate/stats, just not rendered here.) */}
      {isReadOnly && selectedYearObj && (
        <div style={{ padding: '10px 20px', borderBottom: '1px solid #eef2f6', background: '#fff', marginBottom: '10px' }}>
          <span style={{ fontSize: '12px', color: '#b45309', fontWeight: '500' }}>
            {selectedYearObj.year_name} is closed — mappings are view-only.
          </span>
        </div>
      )}

      {/* Tab row */}
      <div ref={tabRowRef} className="tab-nav feemapping-tabnav-sticky">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`tab-nav-link${isActive ? ' active' : ''}`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, padding: '5px 20px' }}>
        {activeTab === 'class-rules' && (
          <ClassRulesTab
            onDataLoaded={handleStatsUpdate}
            academicYearId={selectedYearObj?.id}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === 'individual-assignment' && (
          <IndividualAssignmentTab
            onDataLoaded={handleStatsUpdate}
            academicYearId={selectedYearObj?.id}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === 'activity-charges' && (
          <ExtraCurriculumTab
            onDataLoaded={handleStatsUpdate}
            academicYearId={selectedYearObj?.id}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === 'boarding-plans' && (
          <BoardingPlansTab
            onDataLoaded={handleStatsUpdate}
            academicYearId={selectedYearObj?.id}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === 'learning-medium' && <LearningMediumTab onDataLoaded={handleStatsUpdate} />}
        {activeTab === 'fee-exceptions' && (
          <FeeExceptionsTab
            onDataLoaded={handleStatsUpdate}
            academicYearId={selectedYearObj?.id}
            isReadOnly={isReadOnly}
          />
        )}
        {activeTab === 'advanced-rules' && <AdvancedRulesTab onDataLoaded={handleStatsUpdate} />}
        {activeTab === 'miscellaneous' && (
          <MiscellaneousTab
            onDataLoaded={handleStatsUpdate}
            academicYearId={selectedYearObj?.id}
            isReadOnly={isReadOnly}
          />
        )}
      </div>
    </div>
  );
};

export default FeeMappingPage;
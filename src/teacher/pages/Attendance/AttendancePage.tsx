import React, { useState } from "react";
import ClassAttendancePage from "./ClassAttendance/ClassAttendancePage";
import SubjectAttendancePage from "./SubjectAttendance/SubjectAttendancePage";

const TABS = [
  { key: "class", label: "Class Attendance" },
  { key: "subject", label: "Subject Attendance" },
];

const AttendancePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>("class");

  const renderContent = () => {
    switch (activeTab) {
      case "class":
        return <ClassAttendancePage />;
      case "subject":
        return <SubjectAttendancePage />;
      default:
        return null;
    }
  };

  return (
    <div className="module-container">
      <div className="tab-nav">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`tab-nav-link${activeTab === tab.key ? " active" : ""}`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div>{renderContent()}</div>
    </div>
  );
};

export default AttendancePage;

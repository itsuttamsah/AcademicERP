import React, { useState } from "react";
import AddAttendance from "./AddAttendance";
import AttendanceSummary from "./AttendanceSummary";

const TABS = [
  { key: "add-attendance", label: "Add Attendance" },
  { key: "attendance-summary", label: "Attendance Summary" },
];

const SubjectAttendancePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>("add-attendance");

  const renderContent = () => {
    switch (activeTab) {
      case "add-attendance":
        return <AddAttendance />;
      case "attendance-summary":
        return <AttendanceSummary />;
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

export default SubjectAttendancePage;

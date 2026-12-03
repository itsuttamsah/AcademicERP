import React, { useState } from "react";
import MyRoutine from "./MyRoutine";
import ClassRoutine from "./ClassRoutine";
import ExamTimetable from "./ExamTimetable";

const TABS = [
  { key: "my-routine", label: "My Routine" },
  { key: "class-routine", label: "Class Routine" },
  { key: "exam-timetable", label: "Exam Timetable" },
];

const TimetablePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>("my-routine");

  const renderContent = () => {
    switch (activeTab) {
      case "my-routine":
        return <MyRoutine />;
      case "class-routine":
        return <ClassRoutine />;
      case "exam-timetable":
        return <ExamTimetable />;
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

export default TimetablePage;

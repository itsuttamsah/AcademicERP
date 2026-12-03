import React, { useState } from "react";
import AddHomework from "./AddHomework";
import HomeworkList from "./HomeworkList";
import HomeworkReportTab from "./HomeworkReportTab";
import StudentEvaluation from "./StudentEvaluation";

const TABS = [
  { key: "add", label: "Add Homework" },
  { key: "report", label: "HOMEWORK REPORT" },
  { key: "evaluate", label: "Student Evaluation" },
];

const HomeworkPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>("add");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingHomework, setEditingHomework] = useState<any>(null);

  const handleEdit = (homework: any) => {
    setEditingHomework(homework);
    setShowAddForm(true);
  };

  const handleFormBack = () => {
    setShowAddForm(false);
    setEditingHomework(null);
  };

  const renderContent = () => {
    switch (activeTab) {
      case "add":
        if (showAddForm) {
          return <AddHomework onBack={handleFormBack} editingHomework={editingHomework} />;
        }
        return <HomeworkList onAddClick={() => setShowAddForm(true)} onEdit={handleEdit} />;
      case "report":
        return <HomeworkReportTab />;
      case "evaluate":
        return <StudentEvaluation />;
      default:
        return <HomeworkList onAddClick={() => setShowAddForm(true)} onEdit={handleEdit} />;
    }
  };

  return (
    <div className="module-container">
      <div className="tab-nav">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setActiveTab(tab.key);
              setShowAddForm(false);
            }}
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

export default HomeworkPage;

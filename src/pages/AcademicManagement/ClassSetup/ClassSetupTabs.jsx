import React from "react";
import TabNavigation from "../../../components/TabNavigation";
import "./ClassSetup.css";

const CLASS_SETUP_TABS = [
  { label: "CLASS", path: "/class-setup/class" },
  { label: "SECTION", path: "/class-setup/section" },
  { label: "ACADEMIC YEAR", path: "/class-setup/academic-year" },
  { label: "BOARD", path: "/class-setup/board" },
];

const ClassSetupTabs = () => (
  <div className="class-setup-tabs">
    <TabNavigation tabs={CLASS_SETUP_TABS} />
  </div>
);

export default ClassSetupTabs;
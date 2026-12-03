/**
 * ID Card Template Registry
 *
 * ┌─────────────────────────────────────────────────────────────────┐
 * │  HOW TO ADD A NEW TEMPLATE                                     │
 * │                                                                 │
 * │  1. Create a new file in this folder (e.g. MyTemplate.jsx)      │
 * │  2. Export  templateMeta  with { id, label, type, orientation } │
 * │  3. Export  buildHTML(params)  that returns an HTML string       │
 * │  4. Import it below and add it to the idCardTemplates array     │
 * │                                                                 │
 * │  That's it — it will automatically appear in the "Select        │
 * │  Template" dropdown on the Identity Card > Student tab.          │
 * └─────────────────────────────────────────────────────────────────┘
 */

import * as CurvedHeaderIDCard from "./CurvedHeaderIDCard";
import * as CurvedHeaderIDCardV2 from "./CurvedHeaderIDCardV2";
import * as ModernNavyGoldIDCard from "./ModernNavyGoldIDCard";
import * as EmployeeIDCard from "./EmployeeIDCard";

export const idCardTemplates = [
  CurvedHeaderIDCard,
  CurvedHeaderIDCardV2,
  ModernNavyGoldIDCard,
];

// Employee-facing templates are kept in a separate array (rather than mixed
// into idCardTemplates) so the Student and Employee "Select Template"
// dropdowns never show a template meant for the other audience.
export const employeeIdCardTemplates = [EmployeeIDCard];

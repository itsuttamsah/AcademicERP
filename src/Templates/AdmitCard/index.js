/**
 * Admit Card Template Registry
 * 
 * ┌─────────────────────────────────────────────────────────────────┐
 * │  HOW TO ADD A NEW TEMPLATE                                     │
 * │                                                                 │
 * │  1. Create a new file in this folder (e.g. MyTemplate.jsx)      │
 * │  2. Export  templateMeta  with { id, label, type }              │
 * │  3. Export  buildHTML(params)  that returns an HTML string       │
 * │  4. Import it below and add it to the admitCardTemplates array  │
 * │                                                                 │
 * │  That's it — it will automatically appear in the Report dropdown│
 * └─────────────────────────────────────────────────────────────────┘
 */

import * as AdmitCard2x2 from './AdmitCard_2x2';
import * as Blank2x2 from './Blank_2x2';
import * as FormAdmitCard from './FormAdmitCard';

export const admitCardTemplates = [
  AdmitCard2x2,
  Blank2x2,
  FormAdmitCard,
];

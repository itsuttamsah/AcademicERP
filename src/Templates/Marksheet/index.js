/**
 * Marksheet Template Registry
 *
 * ┌────────────────────────────────────────────────────────────────┐
 * │  HOW TO ADD A NEW TEMPLATE                                    │
 * │                                                               │
 * │  1. Create a new file here (e.g. AggregateMarksheet.js)       │
 * │  2. Export  templateMeta  with { id, label, type, orientation}│
 * │  3. Export  buildHTML(params)  returning a full HTML string    │
 * │  4. Import it below and add to marksheetTemplates array       │
 * │                                                               │
 * │  It will auto-appear in the Report dropdown on Marksheet page.│
 * └────────────────────────────────────────────────────────────────┘
 */

import * as NormalMarksheet from './NormalMarksheet';

export const marksheetTemplates = [
  NormalMarksheet,
];

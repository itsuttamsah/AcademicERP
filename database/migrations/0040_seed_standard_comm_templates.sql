-- =====================================================================
-- Academic ERP — Communication Module: Standard Default Templates (0040)
-- =====================================================================
-- Seeds production-ready default templates for:
--   - Attendance: Student Absent Alert (SMS & Notification)
--   - Fees: Fee Payment Reminder (SMS & Email)
--   - Academics: Exam Routine & Results Announcement (Notification)
--   - Administration: Emergency Closure (SMS) & General Holiday (Email)
--
-- Safe to re-run: Uses WHERE NOT EXISTS (idempotent).
-- =====================================================================

INSERT INTO `comm_templates` (`name`, `type`, `subject`, `body`, `created_by`)
SELECT 'Student Absent Alert (SMS)', 'sms', NULL,
       'Dear Parent, your child {student_name} of Class {class_name}-{section_name} was marked ABSENT today ({date}). If you have not sent an absence note, please contact {school_name}.', NULL
WHERE NOT EXISTS (SELECT 1 FROM `comm_templates` WHERE `name` = 'Student Absent Alert (SMS)');

INSERT INTO `comm_templates` (`name`, `type`, `subject`, `body`, `created_by`)
SELECT 'Student Absent Alert (Notification)', 'notification', 'Absence Notice: {student_name} - {date}',
       'Dear Parent, {student_name} ({class_name}-{section_name}) was recorded ABSENT on {date}. Please submit an excuse letter or contact the school administration.', NULL
WHERE NOT EXISTS (SELECT 1 FROM `comm_templates` WHERE `name` = 'Student Absent Alert (Notification)');

INSERT INTO `comm_templates` (`name`, `type`, `subject`, `body`, `created_by`)
SELECT 'Fee Payment Reminder (SMS)', 'sms', NULL,
       'Dear Parent, this is a friendly reminder that pending school fees of Rs. {amount} for {student_name} ({class_name}) are due by {due_date}. Please clear dues to avoid late fine. - {school_name}', NULL
WHERE NOT EXISTS (SELECT 1 FROM `comm_templates` WHERE `name` = 'Fee Payment Reminder (SMS)');

INSERT INTO `comm_templates` (`name`, `type`, `subject`, `body`, `created_by`)
SELECT 'Fee Payment Reminder (Email)', 'email', 'Fee Payment Reminder: {student_name} ({class_name}) - {school_name}',
       'Dear {parent_name},\n\nThis is a gentle reminder regarding the outstanding school fee for your ward {student_name} studying in Class {class_name}-{section_name}.\n\nTotal Due Amount: Rs. {amount}\nDue Date: {due_date}\n\nKindly make the payment through the student portal, online banking, or at the school fee counter before the due date to avoid any late penalty.\n\nFor fee-related queries, please contact the accounts department.\n\nWarm regards,\nAccounts Section\n{school_name}', NULL
WHERE NOT EXISTS (SELECT 1 FROM `comm_templates` WHERE `name` = 'Fee Payment Reminder (Email)');

INSERT INTO `comm_templates` (`name`, `type`, `subject`, `body`, `created_by`)
SELECT 'Exam Schedule Announcement (Notification)', 'notification', '{exam_name} Schedule Published',
       'Dear Students and Parents, the routine for {exam_name} for Class {class_name} has been published. Please check the student portal or examination board for full details.', NULL
WHERE NOT EXISTS (SELECT 1 FROM `comm_templates` WHERE `name` = 'Exam Schedule Announcement (Notification)');

INSERT INTO `comm_templates` (`name`, `type`, `subject`, `body`, `created_by`)
SELECT 'Exam Result & Marksheet Published (Notification)', 'notification', 'Result Published: {exam_name}',
       'Dear Parent, results for {exam_name} have been officially declared. You can view and download the terminal marksheet of {student_name} from the student portal.', NULL
WHERE NOT EXISTS (SELECT 1 FROM `comm_templates` WHERE `name` = 'Exam Result & Marksheet Published (Notification)');

INSERT INTO `comm_templates` (`name`, `type`, `subject`, `body`, `created_by`)
SELECT 'Emergency School Closure Notice (SMS)', 'sms', NULL,
       'Notice: {school_name} will remain CLOSED on {date} due to unforeseen circumstances / adverse weather. Regular classes will resume on the next working day.', NULL
WHERE NOT EXISTS (SELECT 1 FROM `comm_templates` WHERE `name` = 'Emergency School Closure Notice (SMS)');

INSERT INTO `comm_templates` (`name`, `type`, `subject`, `body`, `created_by`)
SELECT 'General School Holiday Notice (Email)', 'email', 'School Holiday Notice: {date} - {school_name}',
       'Dear Parents and Students,\n\nPlease be informed that {school_name} will remain closed on {date} on the occasion of holiday.\n\nRegular academic activities and classes will resume on the next working day as per schedule.\n\nWishing you a safe and pleasant holiday.\n\nSincerely,\nAdministration\n{school_name}', NULL
WHERE NOT EXISTS (SELECT 1 FROM `comm_templates` WHERE `name` = 'General School Holiday Notice (Email)');

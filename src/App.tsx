import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { Routes, Route, useLocation, useNavigate, Navigate, Outlet } from 'react-router-dom';
// ── Non-page imports (always needed, stay static) ────────────────────────────
import Sidebar from './components/AdminSidebar';
import Navbar from './components/Navbar';
import PageLister from './components/PageLister';
import { menuData } from './utils/menuData';
import ErrorBoundary from './components/ErrorBoundary';
import NotFoundPage from './components/NotFoundPage';
import API_URL from './config/api';
import { getCurrentRole } from './utils/authUtils';
import './pages/Transportation/Transportation.css';

// ── Route-level lazy imports (loaded on demand, one chunk per route) ──────────
const GeneralSetupPage        = lazy(() => import('./pages/SystemConfig/GeneralSetupPage'));
const MenuCustomizationPage   = lazy(() => import('./pages/SystemConfig/MenuCustomizationPage'));
const FormSetupPage           = lazy(() => import('./pages/SystemConfig/FormSetupPage'));
const ImportExportPage        = lazy(() => import('./pages/SystemConfig/ImportExportPage'));
const SecuritySetupPage       = lazy(() => import('./pages/SystemConfig/SecuritySetupPage'));
const LoginActivityTab        = lazy(() => import('./pages/SystemConfig/LoginActivityTab'));
const YearClosingPage         = lazy(() => import('./pages/SystemConfig/YearClosingPage'));
const DataSharePage           = lazy(() => import('./pages/SystemConfig/DataSharePage'));
const LedgerGroupPage         = lazy(() => import('./pages/SystemConfig/Finance/LedgerGroupPage'));
const LedgerPage              = lazy(() => import('./pages/SystemConfig/Finance/LedgerPage'));
const SubLedgerPage           = lazy(() => import('./pages/SystemConfig/Finance/SubLedgerPage'));
const VoucherPage             = lazy(() => import('./pages/SystemConfig/Finance/VoucherPage'));
const LoginPage               = lazy(() => import('./pages/Auth/LoginPage'));
const DashboardPage           = lazy(() => import('./pages/Dashboard/DashboardPage'));

// Academic — Class Setup
const ClassPage               = lazy(() => import('./pages/AcademicManagement/ClassSetup/Class/ClassPage'));
const SectionPage             = lazy(() => import('./pages/AcademicManagement/ClassSetup/Section/SectionPage'));
const AcademicYearPage        = lazy(() => import('./pages/AcademicManagement/ClassSetup/AcademicYear/AcademicYearPage'));
const BoardPage               = lazy(() => import('./pages/AcademicManagement/ClassSetup/Board/BoardPage'));
const StudentCategoryPage     = lazy(() => import('./pages/AcademicManagement/Category/Student/StudentCategoryPage'));
const TeacherCategoryPage     = lazy(() => import('./pages/AcademicManagement/Category/Teacher/TeacherCategoryPage'));
const OtherCategoryPage       = lazy(() => import('./pages/AcademicManagement/Category/Other/OtherCategoryPage'));
const SubjectPage             = lazy(() => import('./pages/AcademicManagement/SubjectSetup/Subject/SubjectPage'));
const SubjectMappingPage      = lazy(() => import('./pages/AcademicManagement/SubjectSetup/Mapping/SubjectMappingPage'));

// Academic — Student Record
const AddStudentPage          = lazy(() => import('./pages/AcademicManagement/StudentRecord/AddStudent/AddStudentPage'));
const FamilyTab               = lazy(() => import('./pages/AcademicManagement/StudentRecord/AddStudent/FamilyTab'));
const UpdateStudentPage       = lazy(() => import('./pages/AcademicManagement/StudentRecord/UpdateStudent/UpdateStudentPage'));
const ViewStudentList         = lazy(() => import('./pages/AcademicManagement/StudentRecord/AddStudent/ViewStudentList'));
const StudentRecordPage       = lazy(() => import('./pages/AcademicManagement/StudentRecord/StudentRecordPage'));
const StudentPortfolioPage    = lazy(() => import('./pages/AcademicManagement/StudentRecord/StudentPortfolio/StudentPortfolioPage'));
const StudentPromotion        = lazy(() => import('./pages/AcademicManagement/StudentRecord/StudentPromotion/StudentPromotion'));
const QuickAdmissionPage      = lazy(() => import('./pages/AcademicManagement/StudentRecord/AddStudent/QuickAdmissionPage'));
const LeftStudentPage         = lazy(() => import('./pages/AcademicManagement/StudentRecord/UpdateStudent/Tabs/LeftStudentPage'));
const PassoutStudentPage      = lazy(() => import('./pages/AcademicManagement/StudentRecord/UpdateStudent/Tabs/PassoutStudentPage'));
const LeftStudentsPage        = lazy(() => import('./pages/AcademicManagement/StudentRecord/StudentReport/LeftStudentsPage'));
const PassoutStudentsPage     = lazy(() => import('./pages/AcademicManagement/StudentRecord/StudentReport/PassoutStudentsPage'));
const BoardRegistration       = lazy(() => import('./pages/AcademicManagement/StudentRecord/UpdateStudent/Tabs/BoardRegistration'));

// Academic — Employee Record
const AddEmployeePage         = lazy(() => import('./pages/AcademicManagement/EmployeeRecord/AddEmployee/AddEmployeePage'));
const UpdateEmployeePage      = lazy(() => import('./pages/AcademicManagement/EmployeeRecord/UpdateEmployee/UpdateEmployeePage.jsx'));
const EmployeeListPage        = lazy(() => import('./pages/AcademicManagement/EmployeeRecord/AddEmployee/EmployeeListPage'));
const EmployeeProfilePage     = lazy(() => import('./pages/AcademicManagement/EmployeeRecord/EmployeeProfile/EmployeeProfilePage.jsx'));
const QuickRegistrationPage   = lazy(() => import('./pages/AcademicManagement/EmployeeRecord/AddEmployee/QuickRegistrationPage'));
const EmployeeReportPage      = lazy(() => import('./pages/AcademicManagement/EmployeeRecord/EmployeeReport/EmployeeReportPage'));
const LeftEmployeePage        = lazy(() => import('./pages/AcademicManagement/EmployeeRecord/UpdateEmployee/LeftEmployeePage.jsx'));

// Academic — Identity & Setup
const IdentityCard            = lazy(() => import('./pages/AcademicManagement/IdentityCard/IdentityCard'));
const UploadSignaturePage     = lazy(() => import('./pages/AcademicManagement/Setup/UploadSignaturePage'));
const UserCredentialPage      = lazy(() => import('./pages/SystemConfig/UserCredentialPage'));
const ConfigurationPage       = lazy(() => import('./pages/Setup/ConfigurationPage'));

// Academic — Schedule
const ManageSchedulePage      = lazy(() => import('./pages/AcademicManagement/Schedule/Manage/ManageSchedulePage'));
const AssignRolePage          = lazy(() => import('./pages/AcademicManagement/Schedule/AssignRole/AssignRolePage'));
const ScheduleReportPage      = lazy(() => import('./pages/AcademicManagement/Schedule/Report/ScheduleReportPage'));

// Attendance
const AttendancePage          = lazy(() => import('./pages/Attendance/AttendancePage.jsx'));
const ExamAttendancePage      = lazy(() => import('./pages/ExaminationManagement/ExamAttendance/ExamAttendancePage'));

// Examination Management
const ExaminationDashboard    = lazy(() => import('./pages/ExaminationManagement/ExaminationDashboard'));
const ExamTypePage            = lazy(() => import('./pages/ExaminationManagement/ExamType/ExamTypePage'));
const ExamSchedulePage        = lazy(() => import('./pages/ExaminationManagement/ExamSchedule/ExamSchedulePage'));
const ExamSymbolPage          = lazy(() => import('./pages/ExaminationManagement/ExamSymbol/ExamSymbolPage'));
const DivisionGradePage       = lazy(() => import('./pages/ExaminationManagement/DivisionGrade/DivisionGradePage'));
const CommentSetupPage        = lazy(() => import('./pages/ExaminationManagement/CommentSetup/CommentSetupPage'));
const MarkSetupPage           = lazy(() => import('./pages/ExaminationManagement/MarkSetup/MarkSetupPage'));
const MarksEntryPage          = lazy(() => import('./pages/ExaminationManagement/MarksEntry/MarksEntryPage'));
const ResultSetupPage         = lazy(() => import('./pages/ExaminationManagement/ResultSetup/ResultSetupPage'));
const ExamSetupPage           = lazy(() => import('./pages/ExaminationManagement/ExamSetup/ExamSetupPage'));
const ExamReportPage          = lazy(() => import('./pages/ExaminationManagement/Report/ExamReportPage'));
const ShiftPlanPage           = lazy(() => import('./pages/ExaminationManagement/ExamSeatPlan/ShiftPlan/ShiftPlanPage'));
const RoomSetupPage           = lazy(() => import('./pages/ExaminationManagement/ExamSeatPlan/RoomSetup/RoomSetupPage'));
const RoomDetailsPage         = lazy(() => import('./pages/ExaminationManagement/ExamSeatPlan/RoomDetails/RoomDetailsPage'));
const AllocateStudentPage     = lazy(() => import('./pages/ExaminationManagement/ExamSeatPlan/AllocateStudent/AllocateStudentPage'));
const OralSheetPage           = lazy(() => import('./pages/ExaminationManagement/ExamSeatPlan/OralSheet/OralSheetPage'));
const ExaminerSchedulePage    = lazy(() => import('./pages/ExaminationManagement/ExamSeatPlan/ExaminerSchedule/ExaminerSchedulePage'));

// Fee Management
const FeeItemPage             = lazy(() => import('./pages/FeeManagement/FeeItemSetup/FeeItemPage/FeeItemPage'));
const FeeItemCreatePage       = lazy(() => import('./pages/FeeManagement/FeeItemSetup/FeeItemPage/FeeItemCreatePage'));
const FeeMappingPage          = lazy(() => import('./pages/FeeManagement/FeeMapping/FeeMappingPage'));
const DiscountSetupPage       = lazy(() => import('./pages/FeeManagement/FeeItemSetup/discount/DiscountSetupPage'));
const ConcessionWaiversPage   = lazy(() => import('./pages/FeeManagement/FeeItemSetup/ConcessionWaivers/ConcessionWaiversPage'));
const FineSetupPage           = lazy(() => import('./pages/FeeManagement/FeeItemSetup/FineSetup/FineSetupPage'));
const StudentOpeningPage      = lazy(() => import('./pages/FeeManagement/FeeItemSetup/StudentOpening/StudentOpeningPage'));
const BillGeneratePage        = lazy(() => import('./pages/FeeManagement/Billing/BillGeneratePage/BillGeneratePage'));
const ManualBillingPage       = lazy(() => import('./pages/FeeManagement/Billing/ManualBilling/ManualBillingPage'));
const FeeDebitPage            = lazy(() => import('./pages/FeeManagement/Billing/FeeDebitPage'));
const BillPrintPage           = lazy(() => import('./pages/FeeManagement/Billing/BillPrintPage'));
const ReceiptBookPage         = lazy(() => import('./pages/FeeManagement/ReceiptBook/ReceiptBookPage'));
const GroupReceiptBookPage    = lazy(() => import('./pages/FeeManagement/GroupReceiptBook/GroupReceiptBookPage'));
const FeeReturnPage           = lazy(() => import('./pages/FeeManagement/FeeReturn/FeeReturnPage'));
const StudentStatementPage    = lazy(() => import('./pages/FeeManagement/StudentStatements/StudentStatementPage'));
const FeeSummaryPage          = lazy(() => import('./pages/FeeManagement/Report/FeeSummary/FeeSummaryPage'));
const IncomeRegisterPage      = lazy(() => import('./pages/FeeManagement/Report/IncomeRegisterPage'));
const FeeAdditionalReportPage = lazy(() => import('./pages/FeeManagement/Report/FeeAdditionalReportPage'));
const FeeSetupPage            = lazy(() => import('./pages/FeeManagement/FeeSetupPage'));

// Transportation
const TransportationPage           = lazy(() => import('./pages/Transportation/TransportationPage'));
const TransportationDashboardPage  = lazy(() => import('./pages/Transportation/TransportationDashboardPage'));
const RoutesStopsListPage          = lazy(() => import('./pages/Transportation/RoutesStopsListPage'));
const RouteStopsClassStylePage     = lazy(() => import('./pages/Transportation/RouteStopsClassStylePage'));
const VehicleListPage              = lazy(() => import('./pages/Transportation/VehicleListPage'));
const VehicleFormNepaliPage        = lazy(() => import('./pages/Transportation/VehicleFormNepaliPage'));
const TransportStaffListPage       = lazy(() => import('./pages/Transportation/TransportStaffListPage'));
const StudentAssignmentListPage    = lazy(() => import('./pages/Transportation/StudentAssignmentListPage'));
const StudentAssignmentFormPage    = lazy(() => import('./pages/Transportation/StudentAssignmentFormPage'));
const TransportationReportPage     = lazy(() => import('./pages/Transportation/TransportationReportPage'));
const RouteVehicleAssignmentPage   = lazy(() => import('./pages/Transportation/RouteVehicleAssignmentPage'));
const VehicleExpensePage           = lazy(() => import('./pages/Transportation/VehicleExpensePage'));
const TransportPassPage            = lazy(() => import('./pages/Transportation/TransportPassPage'));

// Communication
const CommunicationDashboardPage = lazy(() => import('./pages/Communication/CommunicationDashboardPage'));
const AnnouncementPage           = lazy(() => import('./pages/Communication/Announcement/AnnouncementPage'));
const MessagePage                = lazy(() => import('./pages/Communication/Message/MessagePage'));
const NotificationPage           = lazy(() => import('./pages/Communication/Notification/NotificationPage'));
const SchoolMailboxPage          = lazy(() => import('./pages/Communication/SchoolMailBox/SchoolMailBoxPage'));
const DiscussionForumPage        = lazy(() => import('./pages/Communication/DiscussionForumPage'));
const FeedbackPage               = lazy(() => import('./pages/Communication/FeedbackPage'));
const HelpDeskPage               = lazy(() => import('./pages/Communication/HelpDeskPage'));
const RemarksPage                = lazy(() => import('./pages/Communication/RemarksPage'));
const CommunicationSetupPage     = lazy(() => import('./pages/Communication/CommunicationSetupPage'));
const CommunicationReportsPage   = lazy(() => import('./pages/Communication/CommunicationReportsPage'));
const TemplatesPage              = lazy(() => import('./pages/Communication/Templates/TemplatesPage'));
const DispatchCenterPage         = lazy(() => import('./pages/Communication/DispatchCenter/DispatchCenterPage'));

// Website Management
const WebsiteManagementPage  = lazy(() => import('./pages/WebsiteManagement/WebsiteManagementPage'));
const AboutUsSetup           = lazy(() => import('./pages/WebsiteManagement/CoreInfo/AboutUsSetup'));
const VisionSetup            = lazy(() => import('./pages/WebsiteManagement/CoreInfo/VisionSetup'));
const MessageSetup           = lazy(() => import('./pages/WebsiteManagement/CoreInfo/MessageSetup'));
const TeamSetup              = lazy(() => import('./pages/WebsiteManagement/CoreInfo/TeamSetup'));
const CommitteeSetup         = lazy(() => import('./pages/WebsiteManagement/CoreInfo/CommitteeSetup'));
const GrievanceSetup         = lazy(() => import('./pages/WebsiteManagement/CoreInfo/GrievanceSetup'));
const AcademicProgramSetup   = lazy(() => import('./pages/WebsiteManagement/Academic/AcademicProgramSetup'));
const SyllabusSetup          = lazy(() => import('./pages/WebsiteManagement/Academic/SyllabusSetup'));
const AdmissionSetup         = lazy(() => import('./pages/WebsiteManagement/Academic/AdmissionSetup'));
const RulesSetup             = lazy(() => import('./pages/WebsiteManagement/Academic/RulesSetup'));
const FacilitiesSetup        = lazy(() => import('./pages/WebsiteManagement/Academic/FacilitiesSetup'));
const NoticeSetup            = lazy(() => import('./pages/WebsiteManagement/Engagement/NoticeSetup'));
const NewsSetup              = lazy(() => import('./pages/WebsiteManagement/Engagement/NewsSetup'));
const FeedbackInbox          = lazy(() => import('./pages/WebsiteManagement/Engagement/FeedbackInbox'));
const ContactSetup           = lazy(() => import('./pages/WebsiteManagement/Engagement/ContactSetup'));
const QuoteSetup             = lazy(() => import('./pages/WebsiteManagement/Engagement/QuoteSetup'));
const TestimonialSetup       = lazy(() => import('./pages/WebsiteManagement/Engagement/TestimonialSetup'));
const WishesSetup            = lazy(() => import('./pages/WebsiteManagement/Engagement/WishesSetup'));
const AlbumSetup             = lazy(() => import('./pages/WebsiteManagement/Media/AlbumSetup'));
const VideoSetup             = lazy(() => import('./pages/WebsiteManagement/Media/VideoSetup'));
const SliderSetup            = lazy(() => import('./pages/WebsiteManagement/Media/SliderSetup'));
const BannerSetup            = lazy(() => import('./pages/WebsiteManagement/Media/BannerSetup'));
const AlumniRecordSetup      = lazy(() => import('./pages/WebsiteManagement/Achievements/AlumniRecordSetup'));
const ProudAlumniSetup       = lazy(() => import('./pages/WebsiteManagement/Achievements/ProudAlumniSetup'));
const MeritAchieversSetup    = lazy(() => import('./pages/WebsiteManagement/Achievements/MeritAchieversSetup'));
const OurAchievementSetup    = lazy(() => import('./pages/WebsiteManagement/Achievements/OurAchievementSetup'));
const PublicMandatorySetup   = lazy(() => import('./pages/WebsiteManagement/Achievements/PublicMandatorySetup'));
const DownloadsSetup         = lazy(() => import('./pages/WebsiteManagement/Achievements/DownloadsSetup'));
const SocialMediaSetup       = lazy(() => import('./pages/WebsiteManagement/Setup/SocialMediaSetup'));
const HeaderDetailsSetup     = lazy(() => import('./pages/WebsiteManagement/Setup/HeaderDetailsSetup'));
const FooterSetup            = lazy(() => import('./pages/WebsiteManagement/Setup/FooterSetup'));
const ThemeSetup             = lazy(() => import('./pages/WebsiteManagement/Setup/ThemeSetup'));
const MenuSetup              = lazy(() => import('./pages/WebsiteManagement/Setup/MenuSetup'));
const CategorySetup          = lazy(() => import('./pages/WebsiteManagement/Setup/CategorySetup'));
const EmailSetup             = lazy(() => import('./pages/WebsiteManagement/Setup/EmailSetup'));

// ─────────────────────────────────────────────────────────────────────────────

import { PageLoader } from './components/ui/Spinner';


const WebsiteLayout = () => {
  return (
    <div className="module-container" style={{ background: 'var(--white)', minHeight: '100%', boxSizing: 'border-box', width: '100%', padding: 'var(--page-padding)' }}>
      <Outlet />
    </div>
  );
};

const AppRoutes = ({ locationObj }: { locationObj: any }) => {
  return (
    <Suspense fallback={<PageLoader />}>
    <Routes location={locationObj}>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/dashboard" element={<DashboardPage />} />

      {/* System Config — General Setup */}
      <Route path="/system-config/general/company" element={<GeneralSetupPage />} />
      <Route path="/system-config/general/info" element={<GeneralSetupPage />} />
      <Route path="/system-config/general/config" element={<GeneralSetupPage />} />
      <Route path="/system-config/general/year-closing" element={<YearClosingPage />} />

      {/* System Config — Data & System Customization */}
      <Route path="/system-config/customization/menu-setup" element={<MenuCustomizationPage />} />
      <Route path="/system-config/customization/form" element={<FormSetupPage />} />

      {/* System Config — Finance */}
      <Route path="/system-config/finance/ledger-group" element={<LedgerGroupPage />} />
      <Route path="/system-config/finance/ledger" element={<LedgerPage />} />
      <Route path="/system-config/finance/sub-ledger" element={<SubLedgerPage />} />
      <Route path="/system-config/finance/voucher" element={<VoucherPage />} />

      {/* Academic Management -> Class Setup */}
      <Route path="/class-setup/class" element={<ClassPage />} />
      <Route path="/class-setup/section" element={<SectionPage />} />
      <Route path="/class-setup/academic-year" element={<AcademicYearPage />} />
      <Route path="/class-setup/board" element={<BoardPage />} />
      <Route path="/class-setup/class-group" element={<ClassPage />} /> {/* Stubbed for now */}

      {/* Academic Management -> Category */}
      <Route path="/category/student" element={<StudentCategoryPage />} />
      <Route path="/category/student/*" element={<StudentCategoryPage />} />
      <Route path="/category/teacher" element={<TeacherCategoryPage />} />
      <Route path="/category/teacher/*" element={<TeacherCategoryPage />} />
      <Route path="/category/other" element={<OtherCategoryPage />} />
      <Route path="/category/other/*" element={<OtherCategoryPage />} />

      {/* Academic Management -> Student Record */}
      <Route path="/attendance/*" element={<AttendancePage />} />
      <Route path="/exam/attendance/*" element={<ExamAttendancePage />} />
      <Route path="/student/add" element={<AddStudentPage />} />
      <Route path="/student/family" element={<FamilyTab />} />
      <Route path="/student/quick-add" element={<QuickAdmissionPage />} />
      <Route path="/student/list" element={<ViewStudentList />} />
      <Route path="/student/update" element={<UpdateStudentPage />} />
      <Route path="/student/update-left" element={<LeftStudentPage />} />
      <Route path="/student/update-passout" element={<PassoutStudentPage />} />
      <Route path="/student/history-left" element={<LeftStudentsPage />} />
      <Route path="/student/history-passout" element={<PassoutStudentsPage />} />
      <Route path="/student/update-board" element={<BoardRegistration />} />
      <Route path="/student/update-ledger-pana" element={<UpdateStudentPage />} />
      <Route path="/student/record" element={<StudentRecordPage />} />
      <Route path="/student/record-new-admission" element={<StudentRecordPage />} />
      <Route path="/student/record-left" element={<StudentRecordPage />} />
      <Route path="/student/record-sibling" element={<StudentRecordPage />} />
      <Route path="/student/portfolio" element={<StudentPortfolioPage />} />
      <Route path="/student/promote" element={<StudentPromotion />} />

      {/* Academic Management -> Subject Setup */}
      <Route path="/subject-setup/subject" element={<SubjectPage />} />
      <Route path="/subject-mapping" element={<SubjectMappingPage />} />

      <Route path="/academic/identity-card/*" element={<IdentityCard />} />

      {/* Fee & Billing Management */}
      <Route path="/fee-management" element={<Navigate to="/fee-management/fee-item" replace />} />
      <Route path="/fee-management/fee-item/*" element={<FeeItemPage />} />
      <Route path="/fee-management/fee-item/new" element={<FeeItemCreatePage />} />
      <Route path="/fee-management/fee-item/:id/edit" element={<FeeItemCreatePage />} />

      <Route path="/fee-management/fee-mapping" element={<FeeMappingPage />} />
      <Route path="/fee-management/discount-setup" element={<DiscountSetupPage />} />
      <Route path="/fee-management/concession-waivers" element={<ConcessionWaiversPage />} />
      <Route path="/fee-management/fine-setup" element={<FineSetupPage />} />
      <Route path="/fee-management/student-opening" element={<StudentOpeningPage />} />
      <Route path="/fee-management/bill-generate" element={<BillGeneratePage />} />
      <Route path="/fee-management/manual-billing/*" element={<ManualBillingPage />} />
      <Route path="/fee-management/fee-debit" element={<FeeDebitPage />} />
      <Route path="/fee-management/bill-print" element={<BillPrintPage />} />
      <Route path="/fee-management/fee-receipt" element={<ReceiptBookPage />} />
      <Route path="/fee-management/family-fee/*" element={<GroupReceiptBookPage />} />
      <Route path="/fee-management/sibling-fee-receipt/*" element={<Navigate to="/fee-management/family-fee" replace />} />
      <Route path="/fee-management/fee-return" element={<FeeReturnPage />} />
      <Route path="/fee-management/report/student-statement" element={<StudentStatementPage />} />
      <Route path="/fee-management/report/fee-summary" element={<FeeSummaryPage />} />
      <Route path="/fee-management/report/income-register" element={<IncomeRegisterPage />} />
      <Route path="/fee-management/report/additional" element={<FeeAdditionalReportPage />} />
      <Route path="/fee-management/setup/*" element={<FeeSetupPage />} />

      <Route path="/transportation" element={<TransportationDashboardPage />} />
      <Route path="/transportation/routes" element={<RoutesStopsListPage />} />
      <Route path="/transportation/routes/add" element={<RouteStopsClassStylePage />} />
      <Route path="/transportation/routes/:id/edit" element={<RouteStopsClassStylePage />} />
      <Route path="/transportation/vehicles" element={<VehicleListPage />} />
      <Route path="/transportation/vehicles/add" element={<VehicleFormNepaliPage />} />
      <Route path="/transportation/vehicles/:id/edit" element={<VehicleFormNepaliPage />} />
      <Route path="/transportation/staff" element={<TransportStaffListPage />} />
      <Route path="/transportation/students" element={<StudentAssignmentListPage />} />
      <Route path="/transportation/students/add" element={<StudentAssignmentFormPage />} />
      <Route path="/transportation/students/:id/edit" element={<StudentAssignmentFormPage />} />
      <Route path="/transportation/reports" element={<TransportationReportPage />} />
      <Route path="/transportation/route-assignments" element={<RouteVehicleAssignmentPage />} />
      <Route path="/transportation/expenses" element={<VehicleExpensePage />} />
      <Route path="/transportation/passes" element={<TransportPassPage />} />

      {/* Examination Management -> Exam Type Setup */}
      <Route path="/exam/dashboard" element={<ExaminationDashboard />} />
      <Route path="/exam/type/*" element={<ExamTypePage />} />
      <Route path="/exam/schedule/*" element={<ExamSchedulePage />} />
      <Route path="/exam/symbol/*" element={<ExamSymbolPage />} />
      <Route path="/exam/division/*" element={<DivisionGradePage />} />
      <Route path="/exam/comment/*" element={<CommentSetupPage />} />
      <Route path="/exam/mark-setup/*" element={<MarkSetupPage />} />
      <Route path="/exam/marks-entry/*" element={<MarksEntryPage />} />
      <Route path="/exam/result-setup/*" element={<ResultSetupPage />} />
      <Route path="/exam/setup/*" element={<ExamSetupPage />} />
      <Route path="/exam/report/*" element={<ExamReportPage />} />
      {/* Examination Management -> Exam Seat Plan */}
      <Route path="/exam/seat-plan/shift/*" element={<ShiftPlanPage />} />
      <Route path="/exam/seat-plan/room/*" element={<RoomSetupPage />} />
      <Route path="/exam/seat-plan/room-details/*" element={<RoomDetailsPage />} />
      <Route path="/exam/seat-plan/allocate/*" element={<AllocateStudentPage />} />
      <Route path="/exam/seat-plan/oral/*" element={<OralSheetPage />} />
      <Route path="/exam/seat-plan/duty/*" element={<ExaminerSchedulePage />} />

      {/* Academic Management -> Employee Record */}
      <Route path="/teacher/add" element={<AddEmployeePage />} />
      <Route path="/teacher/quick-add" element={<QuickRegistrationPage />} />
      <Route path="/teacher/list" element={<EmployeeListPage />} />
      <Route path="/teacher/update" element={<UpdateEmployeePage />} />
      <Route path="/teacher/left" element={<LeftEmployeePage />} />
      <Route path="/teacher/profile" element={<EmployeeProfilePage />} />
      <Route path="/teacher/report" element={<EmployeeReportPage />} />
      <Route path="/teacher/report/*" element={<EmployeeReportPage />} />
      <Route path="/teacher/report-left" element={<EmployeeReportPage />} />
      <Route path="/teacher/report-bank" element={<EmployeeReportPage />} />

      {/* Communication Management */}
      <Route path="/communication/dashboard" element={<CommunicationDashboardPage />} />
      <Route path="/communication/announcements" element={<AnnouncementPage />} />
      <Route path="/communication/messages" element={<MessagePage />} />
      <Route path="/communication/notifications" element={<NotificationPage />} />
      <Route path="/communication/mailbox" element={<SchoolMailboxPage />} />
      <Route path="/communication/dispatch" element={<DispatchCenterPage />} />
      <Route path="/communication/discussion" element={<DiscussionForumPage />} />
      <Route path="/communication/feedback" element={<FeedbackPage />} />
      <Route path="/communication/helpdesk" element={<HelpDeskPage />} />
      <Route path="/communication/remarks" element={<RemarksPage />} />
      <Route path="/communication/setup/*" element={<CommunicationSetupPage />} />
      <Route path="/communication/reports" element={<CommunicationReportsPage />} />
      <Route path="/communication/templates" element={<TemplatesPage />} />
      <Route path="/website-management/*" element={<WebsiteManagementPage />} />
      <Route path="/communication/website/*" element={<WebsiteManagementPage />} />

      <Route path="/website" element={<WebsiteLayout />}>
        {/* Core Information */}
        <Route path="core/about" element={<AboutUsSetup />} />
        <Route path="core/vision" element={<VisionSetup />} />
        <Route path="core/message" element={<MessageSetup />} />
        <Route path="core/team" element={<TeamSetup />} />
        <Route path="core/committee" element={<CommitteeSetup />} />
        <Route path="core/grievance" element={<GrievanceSetup />} />

        {/* Academic Information */}
        <Route path="academic/academic-programs" element={<AcademicProgramSetup />} />
        <Route path="academic/syllabus" element={<SyllabusSetup />} />
        <Route path="academic/admission" element={<AdmissionSetup />} />
        <Route path="academic/rules" element={<RulesSetup />} />
        <Route path="academic/facilities" element={<FacilitiesSetup />} />

        {/* Engagement & Communication */}
        <Route path="engagement/notice" element={<NoticeSetup />} />
        <Route path="engagement/news" element={<NewsSetup />} />
        <Route path="engagement/feedback" element={<FeedbackInbox />} />
        <Route path="engagement/contact" element={<ContactSetup />} />

        {/* Media */}
        <Route path="media/gallery" element={<AlbumSetup />} />
        <Route path="media/videos" element={<VideoSetup />} />
        <Route path="media/slider" element={<SliderSetup />} />
        <Route path="media/banner" element={<BannerSetup />} />
        <Route path="media/quotes" element={<QuoteSetup />} />
        <Route path="media/testimonial" element={<TestimonialSetup />} />

        {/* Achievements & Compliance */}
        <Route path="achievements/alumni-record" element={<AlumniRecordSetup />} />
        <Route path="achievements/proud-alumni" element={<ProudAlumniSetup />} />
        <Route path="achievements/merit" element={<MeritAchieversSetup />} />
        <Route path="achievements/our-achievement" element={<OurAchievementSetup />} />
        <Route path="achievements/public-mandatory" element={<PublicMandatorySetup />} />
        <Route path="achievements/downloads" element={<DownloadsSetup />} />

        {/* Social & Setup */}
        <Route path="social" element={<SocialMediaSetup />} />
        <Route path="setup/header" element={<HeaderDetailsSetup />} />
        <Route path="setup/menu" element={<MenuSetup />} />
        <Route path="setup/theme" element={<ThemeSetup />} />
        <Route path="setup/footer" element={<FooterSetup />} />
        <Route path="setup/category" element={<CategorySetup />} />
        <Route path="setup/email" element={<EmailSetup />} />
      </Route>

      {/* System Configuration */}
      <Route path="/system-config/data/import" element={<ImportExportPage />} />
      <Route path="/system-config/security/setup" element={<SecuritySetupPage />} />
      <Route path="/system-config/login-activity" element={<LoginActivityTab />} />
      <Route path="/system-config/data/share" element={<DataSharePage />} />
      <Route path="/system-config/data/share/download" element={<DataSharePage />} />

      {/* ── Setup ────────────────────────────────────────────────────────── */}
      <Route path="/setup/user-credential" element={<UserCredentialPage />} />
      <Route path="/setup/user-credential/employee" element={<UserCredentialPage />} />
      <Route path="/setup/user-credential/parent" element={<UserCredentialPage />} />
      <Route path="/setup/configuration/*" element={<ConfigurationPage />} />
      <Route path="/academic/setup/upload-signature" element={<UploadSignaturePage />} />

      {/* ── Schedule ─────────────────────────────────────────────────────── */}
      <Route path="/schedule/manage/*" element={<ManageSchedulePage />} />
      <Route path="/schedule/assign-role/*" element={<AssignRolePage />} />
      <Route path="/schedule/report/*" element={<ScheduleReportPage />} />



      <Route path="*" element={<NotFoundPage portal="admin" />} />
    </Routes>
    </Suspense>
  );
};

function App() {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [token, setToken] = useState<string | null>(() => {
    const savedToken = localStorage.getItem('erp_token');
    if (!savedToken) return null;

    const browserCloseLogout = localStorage.getItem('logout_on_browser_close') !== 'false';
    const tabCloseMin = Number(localStorage.getItem('tab_close_timeout') || '2');
    const inactivityMin = Number(localStorage.getItem('inactivity_timeout') || '15');

    // 1. Browser Close Check
    if (browserCloseLogout) {
      const getCookie = (name: string) => {
        const value = `; ${document.cookie}`;
        const parts = value.split(`; ${name}=`);
        if (parts.length === 2) return parts.pop()?.split(';').shift() || null;
        return null;
      };

      const sessionActive = getCookie('session_active');
      if (!sessionActive) {
        localStorage.removeItem('erp_token');
        return null;
      }
    }

    // 2. Tab Close Check
    const tabClosedAt = localStorage.getItem('tab_closed_at');
    if (tabClosedAt) {
      const elapsed = Date.now() - Number(tabClosedAt);
      if (elapsed > tabCloseMin * 60 * 1000) {
        localStorage.removeItem('erp_token');
        localStorage.removeItem('tab_closed_at');
        return null;
      }
      localStorage.removeItem('tab_closed_at');
    }

    // 3. Inactivity Check
    const lastActive = localStorage.getItem('last_active_time');
    if (lastActive && Date.now() - Number(lastActive) > inactivityMin * 60 * 1000) {
      localStorage.removeItem('erp_token');
      return null;
    }

    document.cookie = "session_active=true; path=/";
    localStorage.setItem('last_active_time', Date.now().toString());

    return savedToken;
  });
  const location = useLocation();
  const navigate = useNavigate();

  const [tabs, setTabs] = useState<any[]>(() => {
    // Always reset to Dashboard only on every page load / browser refresh.
    // Also wipe any stale localStorage data left by previous code versions.
    localStorage.removeItem('open_tabs');
    return [{ id: 'dashboard', label: 'Dashboard', path: '/dashboard' }];
  });

  // Per-tab refresh counters. Incrementing a tab's counter forces React to
  // remount only that tab's content (re-runs its useEffect data fetches).
  const [tabRefreshKeys, setTabRefreshKeys] = useState<Record<string, number>>({});

  const [loginTime, setLoginTime] = useState(() => localStorage.getItem('last_login_time') || Date.now().toString());

  const initialMount = React.useRef(true);
  // Tracks the path present on initial load so we never add it as a tab
  // even if the effect fires more than once before navigate() resolves.
  const initialPathRef = React.useRef<string | null>(null);
  const tabLocations = React.useRef<Record<string, any>>({});

  const handleLogin = (newToken: string) => {
    localStorage.setItem('erp_token', newToken);
    localStorage.setItem('last_active_time', Date.now().toString());
    const now = Date.now().toString();
    localStorage.setItem('last_login_time', now);
    setLoginTime(now);
    document.cookie = "session_active=true; path=/";
    tabLocations.current = {};
    sessionStorage.removeItem('student_list_filters');
    sessionStorage.removeItem('update_student_filters');
    setToken(newToken);
    // Notify ScheduleContext to fetch all data now that we're authenticated
    window.dispatchEvent(new Event('erp_auth_ready'));
    navigate('/dashboard');
  };

  const handleLogout = useCallback(() => {
    // Notify server to clear HttpOnly cookies
    fetch(`${API_URL}/api/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});

    localStorage.removeItem('erp_token');
    // Clear session cookie on explicit logout
    document.cookie = "session_active=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    tabLocations.current = {};
    sessionStorage.removeItem('student_list_filters');
    sessionStorage.removeItem('update_student_filters');
    setToken(null);
    navigate('/');
  }, [navigate]);

  // Returns true if the given tab is the active one for a pathname.
  // Mirrors the isActive logic used in the tab renderer.
  const isTabActive = useCallback((tab: any, pathname: string) => {
    // Transportation Dashboard is a leaf page, so its path must not also
    // activate the Routes & Stops and other Transportation child tabs.
    if (tab.path === '/transportation') return pathname === '/transportation';
    return pathname === tab.path
      || pathname.startsWith(tab.path + '/')
      || (tab.path === '/class-setup/class' && pathname.startsWith('/class-setup/'))
      || (tab.path === '/teacher/add' && (pathname === '/teacher/quick-add' || pathname === '/teacher/list'))
      || (tab.path === '/teacher/update' && pathname === '/teacher/left')
      || (tab.path === '/student/add' && (pathname === '/student/quick-add' || pathname === '/student/list' || pathname === '/student/family'))
      || (tab.path === '/student/update' && (pathname === '/student/update-left' || pathname === '/student/update-passout' || pathname === '/student/update-board' || pathname === '/student/update-ledger-pana'))
      || (tab.path === '/student/record' && (pathname === '/student/record-new-admission' || pathname === '/student/record-left' || pathname === '/student/record-sibling'))
      || (tab.path === '/teacher/report' && (pathname === '/teacher/report-left' || pathname === '/teacher/report-bank'))
      // Schedule sub-pages all stay under the same tab
      || (tab.path === '/schedule/manage' && pathname.startsWith('/schedule/manage/'))
      || (tab.path === '/schedule/assign-role/class-teacher' && pathname.startsWith('/schedule/assign-role/'))
      || (tab.path === '/schedule/report/class-wise' && pathname.startsWith('/schedule/report/'))
      || (tab.path === '/setup/user-credential' && pathname.startsWith('/setup/user-credential'))
      || (tab.path === '/setup/configuration/academic' && pathname.startsWith('/setup/configuration'));
  }, []);

  // Increments the refresh counter for the currently active tab only.
  // This changes that tab's React key, forcing it to unmount + remount
  // (re-running all useEffect data fetches) without touching any other tab.
  const handleSiteRefresh = useCallback(() => {
    const activeTab = tabs.find(tab => isTabActive(tab, location.pathname));
    if (activeTab) {
      setTabRefreshKeys(prev => ({
        ...prev,
        [activeTab.id]: (prev[activeTab.id] || 0) + 1,
      }));
    }
  }, [tabs, location.pathname, isTabActive]);

  const findSidebarItem = useCallback((path: string) => {
    let bestMatch: any = null;
    const matches = (itemPath: string) => {
      if (path === itemPath || path.startsWith(itemPath + '/')) return true;
      if (itemPath === '/class-setup/class' && path.startsWith('/class-setup/')) return true;
      if (itemPath === '/teacher/add' && (path === '/teacher/quick-add' || path === '/teacher/list')) return true;
      if (itemPath === '/teacher/update' && path === '/teacher/left') return true;
      if (itemPath === '/student/add' && (path === '/student/quick-add' || path === '/student/list' || path === '/student/family')) return true;
      if (itemPath === '/student/update' && (path === '/student/update-left' || path === '/student/update-passout' || path === '/student/update-board' || path === '/student/update-ledger-pana')) return true;
      if (itemPath === '/student/record' && (path === '/student/record-new-admission' || path === '/student/record-left' || path === '/student/record-sibling')) return true;
      if (itemPath === '/teacher/report' && (path === '/teacher/report-left' || path === '/teacher/report-bank')) return true;
      // Schedule sub-pages: all resolve to the parent menu item
      if (itemPath === '/schedule/manage' && path.startsWith('/schedule/manage/')) return true;
      if (itemPath === '/schedule/assign-role/class-teacher' && path.startsWith('/schedule/assign-role/')) return true;
      if (itemPath === '/schedule/report/class-wise' && path.startsWith('/schedule/report/')) return true;
      return false;
    };

    const search = (items: any[]) => {
      for (const item of items) {
        if (item.path) {
          if (matches(item.path)) {
            bestMatch = item;
          }
        }
        if (item.children) search(item.children);
      }
    };
    search(menuData);
    if (!bestMatch && path === '/dashboard') {
      bestMatch = { id: 'dashboard', label: 'Dashboard', path: '/dashboard' };
    }
    return bestMatch;
  }, []);

  useEffect(() => {
    if (!token) return;

    if (initialMount.current) {
      initialMount.current = false;

      // StrictMode guard: if we're already at /dashboard, don't navigate again.
      // This prevents the double-invocation in development from creating a loop.
      if (location.pathname === '/dashboard') return;

      // Remember the path we're redirecting AWAY from so we never add it as a tab.
      initialPathRef.current = location.pathname;
      navigate('/dashboard', { replace: true });
      return;
    }

    const path = location.pathname;

    // Guard: if this effect fires again with the same initial path before
    // navigate() has resolved (race condition), skip it silently.
    if (initialPathRef.current && path === initialPathRef.current) return;
    // Once we reach a different path, clear the guard.
    if (initialPathRef.current && path !== initialPathRef.current) {
      initialPathRef.current = null;
    }

    const sidebarItem = findSidebarItem(path);

    if (sidebarItem) {
      setTabs(prev => {
        if (prev.find(t => t.id === sidebarItem.id)) return prev;
        return [...prev, {
          id: sidebarItem.id,
          label: sidebarItem.label,
          path: sidebarItem.path || path
        }];
      });
    }
  }, [location.pathname, findSidebarItem, navigate, token]);

  // Fetch security settings from server on login/mount
  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/api/config/security`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data) {
          localStorage.setItem('inactivity_timeout', String(data.inactivity_timeout));
          localStorage.setItem('tab_close_timeout', String(data.tab_close_timeout));
          localStorage.setItem('logout_on_browser_close', data.logout_on_browser_close === 1 ? 'true' : 'false');
        }
      })
      .catch(err => console.error('Failed to sync security settings', err));
  }, [token]);

  // Inactivity tracking & unload session timestamp
  useEffect(() => {
    if (!token) return;

    const handleActivity = () => {
      localStorage.setItem('last_active_time', Date.now().toString());
    };

    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('keydown', handleActivity);
    window.addEventListener('mousedown', handleActivity);
    window.addEventListener('scroll', handleActivity);
    window.addEventListener('click', handleActivity);

    const interval = setInterval(() => {
      const lastActive = localStorage.getItem('last_active_time');
      const inactivityMin = Number(localStorage.getItem('inactivity_timeout') || '15');
      if (lastActive && Date.now() - Number(lastActive) > inactivityMin * 60 * 1000) {
        handleLogout();
      }
    }, 10000); // Check inactivity every 10 seconds

    const handleUnload = () => {
      localStorage.setItem('tab_closed_at', Date.now().toString());
    };
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('mousedown', handleActivity);
      window.removeEventListener('scroll', handleActivity);
      window.removeEventListener('click', handleActivity);
      window.removeEventListener('beforeunload', handleUnload);
      clearInterval(interval);
    };
  }, [token, handleLogout]);

  const closeTab = (e: React.MouseEvent, tabPath: string) => {
    e.preventDefault();
    e.stopPropagation();

    const tabIndex = tabs.findIndex(t => t.path === tabPath);
    const newTabs = tabs.filter(t => t.path !== tabPath);

    const closedTab = tabs.find(t => t.path === tabPath);
    if (closedTab) {
      delete tabLocations.current[closedTab.id];
      if (closedTab.id === 'student-list' || closedTab.id === 'student-update' || closedTab.id === 'student-add' || tabPath.includes('/student/')) {
        sessionStorage.removeItem('student_list_filters');
        sessionStorage.removeItem('update_student_filters');
      }
    }

    if (newTabs.length === 0) {
      setTabs([{ id: 'dashboard', label: 'Dashboard', path: '/dashboard' }]);
      navigate('/dashboard');
      return;
    }

    setTabs(newTabs);

    if (location.pathname === tabPath || location.pathname.startsWith(tabPath + '/')) {
      const nextTabIndex = Math.max(0, tabIndex - 1);
      navigate(newTabs[nextTabIndex].path);
    }
  };

  const EXACT_ADMIN_ROUTES = new Set([
    '/',
    '/login',
    '/dashboard',

    '/system-config/general/company',
    '/system-config/general/info',
    '/system-config/general/config',
    '/system-config/general/year-closing',
    '/system-config/customization/menu-setup',
    '/system-config/customization/form',
    '/system-config/finance/ledger-group',
    '/system-config/finance/ledger',
    '/system-config/finance/sub-ledger',
    '/system-config/finance/voucher',
    '/system-config/data/import',
    '/system-config/security/setup',
    '/system-config/login-activity',
    '/system-config/data/share',
    '/system-config/data/share/download',
    '/class-setup/class',
    '/class-setup/section',
    '/class-setup/academic-year',
    '/class-setup/board',
    '/class-setup/class-group',
    '/category/student',
    '/category/teacher',
    '/category/other',
    '/student/add',
    '/student/family',
    '/student/quick-add',
    '/student/list',
    '/student/update',
    '/student/update-left',
    '/student/update-passout',
    '/student/history-left',
    '/student/history-passout',
    '/student/update-board',
    '/student/update-ledger-pana',
    '/student/record',
    '/student/record-new-admission',
    '/student/record-left',
    '/student/record-sibling',
    '/student/portfolio',
    '/student/promote',
    '/subject-setup/subject',
    '/subject-mapping',
    '/academic/setup/upload-signature',
    '/fee-management',
    '/fee-management/fee-mapping',
    '/fee-management/discount-setup',
    '/fee-management/concession-waivers',
    '/fee-management/fine-setup',
    '/fee-management/student-opening',
    '/fee-management/bill-generate',
    '/fee-management/fee-debit',
    '/fee-management/bill-print',
    '/fee-management/fee-receipt',
    '/fee-management/fee-return',
    '/fee-management/report/student-statement',
    '/fee-management/report/fee-summary',
    '/fee-management/report/income-register',
    '/fee-management/report/additional',
    '/transportation',
    '/transportation/routes',
    '/transportation/routes/add',
    '/transportation/vehicles',
    '/transportation/vehicles/add',
    '/transportation/staff',
    '/transportation/students',
    '/transportation/students/add',
    '/transportation/reports',
    '/transportation/route-assignments',
    '/transportation/expenses',
    '/transportation/passes',
    '/exam/dashboard',
    '/teacher/add',
    '/teacher/quick-add',
    '/teacher/list',
    '/teacher/update',
    '/teacher/left',
    '/teacher/profile',
    '/teacher/report',
    '/teacher/report-left',
    '/teacher/report-bank',
    '/communication/dashboard',
    '/communication/announcements',
    '/communication/messages',
    '/communication/notifications',
    '/communication/mailbox',
    '/communication/discussion',
    '/communication/feedback',
    '/communication/helpdesk',
    '/communication/remarks',
    '/communication/reports',
    '/communication/templates',
    '/website/core/about',
    '/website/core/vision',
    '/website/core/message',
    '/website/core/team',
    '/website/core/committee',
    '/website/core/grievance',
    '/website/academic/academic-programs',
    '/website/academic/syllabus',
    '/website/academic/admission',
    '/website/academic/rules',
    '/website/academic/facilities',
    '/website/engagement/notice',
    '/website/engagement/news',
    '/website/engagement/feedback',
    '/website/engagement/contact',
    '/website/media/gallery',
    '/website/media/videos',
    '/website/media/slider',
    '/website/media/banner',
    '/website/media/quotes',
    '/website/media/testimonial',
    '/website/achievements/alumni-record',
    '/website/achievements/proud-alumni',
    '/website/achievements/merit',
    '/website/achievements/our-achievement',
    '/website/achievements/public-mandatory',
    '/website/achievements/downloads',
    '/website/social',
    '/website/setup/header',
    '/website/setup/menu',
    '/website/setup/theme',
    '/website/setup/footer',
    '/website/setup/category',
    '/website/setup/email',
    '/setup/user-credential',
    '/setup/user-credential/employee',
    '/setup/user-credential/parent',
  ]);

  const WILDCARD_ADMIN_PREFIXES = [
    '/attendance',
    '/exam/attendance',
    '/academic/identity-card',
    '/fee-management/fee-item',
    '/fee-management/manual-billing',
    '/fee-management/family-fee',
    '/fee-management/sibling-fee-receipt',
    '/fee-management/setup',
    '/transportation/routes/',
    '/transportation/vehicles/',
    '/transportation/students/',
    '/exam/type',
    '/exam/schedule',
    '/exam/symbol',
    '/exam/division',
    '/exam/comment',
    '/exam/mark-setup',
    '/exam/marks-entry',
    '/exam/result-setup',
    '/exam/setup',
    '/exam/report',
    '/exam/seat-plan/shift',
    '/exam/seat-plan/room',
    '/exam/seat-plan/room-details',
    '/exam/seat-plan/allocate',
    '/exam/seat-plan/oral',
    '/exam/seat-plan/duty',
    '/teacher/report',
    '/communication/setup',
    '/communication/dispatch',
    '/website-management',
    '/communication/website',
    '/setup/configuration',
    '/schedule/manage',
    '/schedule/assign-role',
    '/schedule/report',
    '/category/student',
    '/category/teacher',
    '/category/other',
  ];

  const isValidAdminRoute = (rawPathname: string) => {
    const pathname = rawPathname.replace(/\/+$/, '') || '/';
    if (EXACT_ADMIN_ROUTES.has(pathname)) return true;
    return WILDCARD_ADMIN_PREFIXES.some(prefix => {
      const cleanPrefix = prefix.replace(/\/+$/, '');
      return pathname === cleanPrefix || pathname.startsWith(cleanPrefix + '/');
    });
  };

  useEffect(() => {
    const isTransportation = location.pathname === '/transportation' || location.pathname.startsWith('/transportation/');
    document.body.classList.toggle('transportation-screen', isTransportation);
    return () => document.body.classList.remove('transportation-screen');
  }, [location.pathname]);

  if (!isValidAdminRoute(location.pathname)) {
    return <NotFoundPage portal="admin" />;
  }

  // Public SeatView removed — seat view is now available only in the authenticated mobile app

  if (!token) {
    return <LoginPage onLogin={handleLogin} />;
  }

  const role = getCurrentRole();
  return (
    <div className={`main-container ${isCollapsed ? 'sidebar-collapsed' : ''}`}>
      <Sidebar isCollapsed={isCollapsed} />
      <div className="content-wrapper">
        <div className="header-stack">
          <Navbar onToggleSidebar={() => setIsCollapsed(!isCollapsed)} onLogout={handleLogout} onSiteRefresh={handleSiteRefresh} />
          <PageLister
            tabs={tabs}
            activePath={location.pathname}
            isTabActive={isTabActive}
            onTabClick={(path) => {
              // Navigate to the tab's last known sub-path so inner state is preserved.
              // e.g. if user was on /student/list inside the "Add Student" tab, clicking
              // that tab again returns them to /student/list, not /student/add.
              const clickedTab = tabs.find(t => t.path === path);
              const savedLoc = clickedTab ? tabLocations.current[clickedTab.id] : null;
              navigate(savedLoc?.pathname || path, { state: savedLoc?.state || null });
            }}
            onTabClose={closeTab}
          />
        </div>
        <main className="page-content">
          {tabs.map(tab => {
            const isActive = isTabActive(tab, location.pathname);

            if (isActive) {
              tabLocations.current[tab.id] = location;
            }

            const tabLocation = tabLocations.current[tab.id] || { ...location, pathname: tab.path, search: '', hash: '', state: null, key: tab.path };

            return (
              <div
                key={`${tab.id}-${loginTime}-${tabRefreshKeys[tab.id] || 0}`}
                className={isActive ? 'active-tab-content' : 'hidden-tab-content'}
              >
                <ErrorBoundary>
                  <AppRoutes locationObj={tabLocation} />
                </ErrorBoundary>
              </div>
            );
          })}
        </main>
      </div>
    </div>
  );
}

export default App;
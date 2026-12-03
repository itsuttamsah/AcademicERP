import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, Cake, CheckCircle2, ClipboardCheck, Clock3, LayoutGrid, Megaphone, Plus, Users } from 'lucide-react';
import NepaliDate from 'nepali-date-converter';
import { useTeacher } from '../../teacher/context/TeacherContext';
import API_URL from '../../config/api';

type TeachingClass = {
  class_id: number;
  section_id: number | null;
  class_name: string;
  section_name: string | null;
};

type ClassAttendance = TeachingClass & {
  present: number;
  absent: number;
  leave: number;
  total: number;
};

type StudentBirthday = {
  id: number;
  first_name: string;
  middle_name?: string;
  last_name: string;
  class_name?: string;
  section_name?: string;
  photo?: string | null;
};

type ScheduleEntry = {
  class_name: string;
  section_name?: string | null;
  subject?: string | null;
  period_name?: string | number | null;
  start_time?: string | null;
  end_time?: string | null;
};

type Announcement = { id?: number | string; title?: string; content?: string; description?: string };

const getTodayBs = () => {
  const date = new NepaliDate();
  return `${date.getYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const DashboardOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, token } = useTeacher();
  const [teachingClasses, setTeachingClasses] = useState<TeachingClass[]>([]);
  const [classAttendance, setClassAttendance] = useState<ClassAttendance[]>([]);
  const [studentBirthdays, setStudentBirthdays] = useState<StudentBirthday[]>([]);
  const [todaySchedule, setTodaySchedule] = useState<ScheduleEntry[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const todayBs = getTodayBs();
  const displayName = user?.displayName || user?.username || 'Teacher';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening';

  useEffect(() => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };

    Promise.all([
      fetch(`${API_URL}/api/teacher-portal/my-classes`, { headers }).then((res) => (res.ok ? res.json() : [])),
      fetch(`${API_URL}/api/attendance/dashboard-date?date=${todayBs}`, { headers }).then((res) => (res.ok ? res.json() : null)),
      fetch(`${API_URL}/api/dashboard/stats`, { headers }).then((res) => (res.ok ? res.json() : null)),
      fetch(`${API_URL}/api/teacher-portal/today-schedule`, { headers }).then((res) => (res.ok ? res.json() : { entries: [] })),
      fetch(`${API_URL}/api/announcements?limit=3&page=1`, { headers }).then((res) => (res.ok ? res.json() : { data: [] })),
    ])
      .then(([classes, attendance, dashboard, schedule, announcementData]) => {
        setTeachingClasses(Array.isArray(classes) ? classes : []);
        const rows = Array.isArray(attendance?.bulkStats) && attendance.bulkStats.length > 0
          ? attendance.bulkStats
          : Array.isArray(attendance?.classStats) ? attendance.classStats : [];
        setClassAttendance(rows.map((row: any) => ({
          class_id: row.classId,
          section_id: row.sectionId ?? null,
          class_name: row.className,
          section_name: row.sectionName ?? null,
          present: Number(row.present || 0),
          absent: Number(row.absent || 0),
          leave: Number(row.leave || 0),
          total: Number(row.total || 0),
        })));
        setStudentBirthdays(Array.isArray(dashboard?.studentBirthdays) ? dashboard.studentBirthdays : []);
        setTodaySchedule(Array.isArray(schedule?.entries) ? schedule.entries : []);
        setAnnouncements(Array.isArray(announcementData?.data) ? announcementData.data : []);
      })
      .catch(() => {
        setTeachingClasses([]);
        setClassAttendance([]);
        setStudentBirthdays([]);
        setTodaySchedule([]);
        setAnnouncements([]);
      });
  }, [token, todayBs]);

  const visibleAttendance = teachingClasses.map((teachingClass) => {
    const exactKey = `${teachingClass.class_id}-${teachingClass.section_id ?? 'all'}`;
    const attendance = classAttendance.find((item) =>
      `${item.class_id}-${item.section_id ?? 'all'}` === exactKey
      || (item.class_id === teachingClass.class_id && item.section_id === null),
    );
    return attendance || { ...teachingClass, present: 0, absent: 0, leave: 0, total: 0 };
  });

  return (
    <div className="mob-dash mob-dashboard-overview">
      <header className="mob-overview-header">
        <button type="button" onClick={() => navigate('/mobile-app/dashboard')} aria-label="Back to Home"><ArrowLeft size={19} /></button>
        <div><span>Teacher dashboard</span><h1>Dashboard</h1></div>
        <LayoutGrid size={20} />
      </header>

      <main className="mob-overview-body">
        <section className="mob-dashboard-panel mob-greeting-panel">
          <div><span className="mob-panel-eyebrow">Today at a glance</span><h2>Good {greeting}, {displayName.split(' ')[0]}</h2><p>Here is what is happening with your classes today.</p></div>
          <div className="mob-greeting-mark"><LayoutGrid size={22} /></div>
        </section>

        <section className="mob-dashboard-panel">
          <div className="mob-panel-heading"><div><span className="mob-panel-eyebrow">Your timetable</span><h3>Today&apos;s Schedule</h3></div><Clock3 size={19} color="#0583ad" /></div>
          {todaySchedule.length > 0 ? <div className="mob-schedule-list">{todaySchedule.slice(0, 5).map((entry, index) => <div className="mob-schedule-row" key={`${entry.class_name}-${entry.section_name}-${index}`}><span className="mob-schedule-period">{entry.period_name || index + 1}</span><span className="mob-schedule-copy"><strong>{entry.subject || 'Class period'}</strong><small>{entry.class_name}{entry.section_name ? ` - ${entry.section_name}` : ''}</small></span><span className="mob-schedule-time">{entry.start_time ? `${entry.start_time}${entry.end_time ? ` - ${entry.end_time}` : ''}` : 'Scheduled'}</span></div>)}</div> : <div className="mob-empty-state">No classes scheduled for today.</div>}
        </section>

        <section className="mob-dashboard-panel">
          <div className="mob-panel-heading"><div><span className="mob-panel-eyebrow">Common tasks</span><h3>Quick Actions</h3></div><Plus size={19} color="#16a34a" /></div>
          <div className="mob-quick-actions"><button onClick={() => navigate('/mobile-app/attendance/class')}><CheckCircle2 size={17} />Take Attendance</button><button onClick={() => navigate('/mobile-app/students')}><Users size={17} />View Students</button><button onClick={() => navigate('/mobile-app/announcement')}><Megaphone size={17} />Announcements</button></div>
        </section>

        <section className="mob-dashboard-panel">
          <div className="mob-panel-heading"><div><span className="mob-panel-eyebrow">Teaching overview</span><h3>My Class List</h3></div><span className="mob-panel-count">{teachingClasses.length}</span></div>
          {teachingClasses.length > 0 ? <div className="mob-class-list">{teachingClasses.map((item) => <button className="mob-class-card" key={`${item.class_id}-${item.section_id ?? 'all'}`} onClick={() => navigate('/mobile-app/students')}><span className="mob-class-icon"><BookOpen size={18} /></span><span className="mob-class-copy"><strong>{item.class_name}</strong><small>{item.section_name ? `Section ${item.section_name}` : 'All sections'}</small></span><span className="mob-class-arrow">›</span></button>)}</div> : <div className="mob-empty-state">No assigned classes found.</div>}
        </section>

        <section className="mob-dashboard-panel">
          <div className="mob-panel-heading"><div><span className="mob-panel-eyebrow">Daily snapshot</span><h3>Class Attendance</h3></div><ClipboardCheck size={19} color="#0583ad" /></div>
          {visibleAttendance.length > 0 ? <div className="mob-attendance-scroller">{visibleAttendance.map((item) => { const total = item.total || item.present + item.absent + item.leave; const present = total ? Math.round((item.present / total) * 100) : 0; const absent = total ? Math.round((item.absent / total) * 100) : 0; const chartBackground = total ? `conic-gradient(#16a34a 0 ${present}%, #dc2626 ${present}% ${present + absent}%, #f59e0b ${present + absent}% 100%)` : '#dbe7ec'; return <div className="mob-attendance-card" key={`${item.class_id}-${item.section_id ?? 'all'}`}><div className="mob-attendance-card-top"><strong>{item.class_name}</strong><small>{item.section_name || 'All sections'}</small></div><div className="mob-attendance-chart" style={{ background: chartBackground }}><div><strong>{total ? `${present}%` : '--'}</strong><span>{total ? 'present' : 'not marked'}</span></div></div><div className="mob-attendance-legend"><span><i className="present" />{item.present} Present</span><span><i className="absent" />{item.absent} Absent</span><span><i className="leave" />{item.leave} Leave</span></div></div>; })}</div> : <div className="mob-empty-state">No assigned classes found.</div>}
        </section>

        <section className="mob-dashboard-panel"><div className="mob-panel-heading"><div><span className="mob-panel-eyebrow">Work queue</span><h3>Homework</h3></div><BookOpen size={19} color="#d97706" /></div><div className="mob-empty-state">No homework assigned yet.</div></section>

        <section className="mob-dashboard-panel"><div className="mob-panel-heading"><div><span className="mob-panel-eyebrow">Stay informed</span><h3>Latest Announcements</h3></div><Megaphone size={19} color="#2563eb" /></div>{announcements.length > 0 ? <div className="mob-announcement-list">{announcements.map((announcement, index) => <button key={announcement.id ?? index} onClick={() => navigate('/mobile-app/announcement')}><strong>{announcement.title || 'Announcement'}</strong><small>{(announcement.content || announcement.description || 'View announcement details.').replace(/<[^>]*>/g, '').slice(0, 90)}</small></button>)}</div> : <div className="mob-empty-state">No new announcements.</div>}</section>

        <section className="mob-dashboard-panel"><div className="mob-panel-heading"><div><span className="mob-panel-eyebrow">Celebrate your learners</span><h3>Student Birthdays</h3></div><Cake size={19} color="#db2777" /></div>{studentBirthdays.length > 0 ? <div className="mob-birthday-scroller">{studentBirthdays.map((item) => <div className="mob-birthday-card" key={item.id}><div className="mob-birthday-avatar">{item.photo ? <img src={`${API_URL}${item.photo}`} alt="" /> : <Cake size={20} color="#db2777" />}</div><strong>{[item.first_name, item.middle_name, item.last_name].filter(Boolean).join(' ')}</strong><small>{item.class_name || 'Student'}{item.section_name ? ` - ${item.section_name}` : ''}</small></div>)}</div> : <div className="mob-empty-state"><Cake size={22} color="#db2777" /><span>No student birthdays today.</span></div>}</section>
      </main>
    </div>
  );
};

export default DashboardOverviewPage;

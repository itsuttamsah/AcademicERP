import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import API_URL from '../config/api';

const ScheduleContext = createContext();
export const useSchedule = () => useContext(ScheduleContext);

// Returns the correct auth token regardless of which portal is active.
// Teacher portal sets erp_token_override in sessionStorage to avoid
// touching the admin's erp_token in localStorage.
const getToken = () =>
    sessionStorage.getItem('erp_token_override') || localStorage.getItem('erp_token');

export const ScheduleProvider = ({ children }) => {
    const load = (key, def) => {
        try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : def; }
        catch { return def; }
    };

    const [classes, setClasses] = useState(() => load('as_classes', []));
    const [sections, setSections] = useState(() => load('as_sections', []));
    const [teachers, setTeachers] = useState(() => load('as_teachers', []));
    const [assignedSections, setAssignedSections] = useState(() => load('as_assigned_sections', []));
    const [subjects, setSubjects] = useState(() => load('as_subjects', []));
    const [subjectMappings, setSubjectMappings] = useState(() => load('as_subject_mappings', []));
    const [shifts, setShifts] = useState(() => load('as_shifts', []));
    const [periods, setPeriods] = useState(() => load('as_periods', []));
    const [schedules, setSchedules] = useState(() => load('as_schedules', []));
    const [academicYears, setAcademicYears] = useState(() => load('as_years', []));
    const [boards, setBoards] = useState(() => load('as_boards', []));
    const [studentCategories, setStudentCategories] = useState(() => load('as_categories', []));
    const [teacherCategories, setTeacherCategories] = useState(() => load('as_teacher_categories', []));
    const [otherCategories, setOtherCategories] = useState(() => load('as_other_categories', []));
    const [students, setStudents] = useState(() => load('as_students', []));
    const [rooms, setRooms] = useState(() => load('as_rooms', []));
    const [exams, setExams] = useState(() => load('as_exams', []));
    const [assignments, setAssignments] = useState(() => load('as_assignments', []));

    // activeYear represents the local viewport academic year
    const [activeYear, setActiveYear] = useState(() => {
        const saved = localStorage.getItem('as_active_year');
        if (saved && saved !== 'undefined' && saved !== 'null') return saved;
        const years = load('as_years', []);
        const active = years.find(y => y.is_active === 1 || y.is_active === true);
        return active ? active.year_name : (years[0]?.year_name || '');
    });

    const activeYearRef = React.useRef(activeYear);
    useEffect(() => {
        activeYearRef.current = activeYear;
    }, [activeYear]);

    // After the very first data load completes, this is set to true.
    // Background refreshes (visibilitychange, erp_auth_ready) must NOT
    // override the user's manually selected year — only the initial load may.
    const initialLoadDone = React.useRef(false);

    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);

    const [schoolInfo, setSchoolInfo] = useState(() => load('as_school_info', {
        name: '', address: '', email: '', phone: ''
    }));

    const [websiteSettings, setWebsiteSettings] = useState(() => load('as_website_settings', {}));

    // menuVisibility: { [menu_id]: boolean } — true = visible (default), false = hidden
    const [menuVisibility, setMenuVisibility] = useState(() => load('as_menu_visibility', {}));
    
    // Fee Config is needed for global menu logic (e.g. hiding Group Receipt Book)
    const [feeSetupConfig, setFeeSetupConfig] = useState(() => load('as_fee_setup_config', {}));

    const refreshData = useCallback(async () => {
        const token = getToken();
        const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

        try {
            setIsRefreshing(true);

            const responses = await Promise.all([
                fetch(`${API_URL}/api/students`, { headers }),
                fetch(`${API_URL}/api/rooms`, { headers }),
                fetch(`${API_URL}/api/exams`, { headers }),
                fetch(`${API_URL}/api/assignments`, { headers }),
                fetch(`${API_URL}/api/config/school_info`, { headers }),
                fetch(`${API_URL}/api/config/menu-visibility`, { headers }),
                fetch(`${API_URL}/api/academic-years`, { headers }),
                fetch(`${API_URL}/api/boards`, { headers }),
                fetch(`${API_URL}/api/classes`, { headers }),
                fetch(`${API_URL}/api/sections`, { headers }),
                fetch(`${API_URL}/api/sections/assignments`, { headers }),
                fetch(`${API_URL}/api/generic-categories?group=STUDENT`, { headers }),
                fetch(`${API_URL}/api/generic-categories?group=TEACHER`, { headers }),
                fetch(`${API_URL}/api/generic-categories?group=OTHER`, { headers }),
                fetch(`${API_URL}/api/subjects`, { headers }),
                fetch(`${API_URL}/api/subject-mappings?academic_year=${activeYearRef.current}`, { headers }),
                fetch(`${API_URL}/api/fee-setup-config`, { headers }),
                fetch(`${API_URL}/api/teachers`, { headers })
            ]);

            const [
                resStudents, resRooms, resExams, resAssign,
                resSchool, resMenu,
                resYears, resBoards, resClasses, resSections, resSecAssignments,
                resStudentCats, resTeacherCats, resOtherCats,
                resSubjects, resMappings, resFeeConfig, resTeachers
            ] = responses;

            if (resStudents.ok) setStudents(await resStudents.json());
            if (resTeachers && resTeachers.ok) setTeachers(await resTeachers.json());
            if (resRooms.ok) setRooms(await resRooms.json());
            if (resExams.ok) setExams(await resExams.json());
            if (resAssign.ok) setAssignments(await resAssign.json());

            if (resSchool.ok) {
                const info = await resSchool.json();
                setSchoolInfo(info);
            }
            if (resMenu.ok) {
                const menuDataDB = await resMenu.json();
                setMenuVisibility(menuDataDB);
                localStorage.setItem('as_menu_visibility', JSON.stringify(menuDataDB));
            }
            if (resFeeConfig && resFeeConfig.ok) {
                const feeConfigDB = await resFeeConfig.json();
                setFeeSetupConfig(feeConfigDB);
                localStorage.setItem('as_fee_setup_config', JSON.stringify(feeConfigDB));
            }

            let years = [];
            let dbActive = null;
            if (resYears.ok) {
                years = await resYears.json();
                setAcademicYears(years);
                dbActive = years.find(y => y.is_active === 1 || y.is_active === true);
                const currentActive = activeYearRef.current;
                const hasSaved = localStorage.getItem('as_active_year');
                const savedYearExists = years.some(y => String(y.year_name) === String(currentActive));

                // Only auto-set activeYear on the FIRST load, or if the saved year was deleted.
                // Once initialLoadDone = true, background refreshes (tab focus etc.) must
                // never override the user's manually selected year.
                const shouldAutoSet = !initialLoadDone.current
                    ? (!hasSaved || hasSaved === 'undefined' || hasSaved === 'null' || !savedYearExists)
                    : false;

                if (shouldAutoSet) {
                    if (dbActive) {
                        setActiveYear(dbActive.year_name);
                        localStorage.setItem('as_active_year', dbActive.year_name);
                    } else if (years.length > 0) {
                        setActiveYear(years[0].year_name);
                        localStorage.setItem('as_active_year', years[0].year_name);
                    }
                }
                initialLoadDone.current = true;
            }
            if (resBoards.ok) setBoards(await resBoards.json());
            if (resClasses.ok) {
                const classRows = await resClasses.json();
                setClasses(classRows);
            }
            if (resSections.ok) setSections(await resSections.json());
            if (resSecAssignments.ok) {
                const rawAssign = await resSecAssignments.json();
                setAssignedSections(rawAssign.map(as => ({
                    ...as,
                    className: as.class_name,
                    sectionName: as.section_name
                })));
            }
            if (resStudentCats.ok) setStudentCategories(await resStudentCats.json());
            if (resTeacherCats.ok) setTeacherCategories(await resTeacherCats.json());
            if (resOtherCats.ok) setOtherCategories(await resOtherCats.json());
            if (resSubjects.ok) setSubjects(await resSubjects.json());
            if (resMappings.ok) setSubjectMappings(await resMappings.json());

        } catch (err) {
            console.error("Global Refresh Failed", err);
        } finally {
            setIsRefreshing(false);
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        const token = getToken();
        if (token) {
            refreshData();
        } else {
            setIsLoading(false);
        }

        const REFRESH_COOLDOWN_MS = 60 * 1000;
        let lastRefreshTime = Date.now();

        const handleVisibility = () => {
            if (document.visibilityState === 'visible') {
                const t = getToken();
                if (t && Date.now() - lastRefreshTime > REFRESH_COOLDOWN_MS) {
                    lastRefreshTime = Date.now();
                    refreshData();
                }
            }
        };
        document.addEventListener('visibilitychange', handleVisibility);

        const handleAuthReady = () => {
            lastRefreshTime = Date.now();
            refreshData();
        };
        window.addEventListener('erp_auth_ready', handleAuthReady);

        const handleDataChanged = () => {
            const t = getToken();
            if (t) {
                lastRefreshTime = Date.now();
                refreshData();
            }
        };
        window.addEventListener('erp_data_changed', handleDataChanged);

        return () => {
            document.removeEventListener('visibilitychange', handleVisibility);
            window.removeEventListener('erp_auth_ready', handleAuthReady);
            window.removeEventListener('erp_data_changed', handleDataChanged);
        };
    }, [refreshData]);

    useEffect(() => {
        if (!activeYear || !initialLoadDone.current) return;
        const token = getToken();
        if (!token) return;
        fetch(`${API_URL}/api/subject-mappings?academic_year=${activeYear}`, {
            headers: { Authorization: `Bearer ${token}` }
        })
            .then(r => r.ok ? r.json() : [])
            .then(data => setSubjectMappings(data))
            .catch(() => { });
    }, [activeYear]);

    useEffect(() => {
        const data = { classes, sections, teachers, assignedSections, subjects, subjectMappings, shifts, periods, schedules, academicYears, boards, studentCategories, teacherCategories, otherCategories, websiteSettings, students, rooms, exams, assignments, schoolInfo };
        Object.entries(data).forEach(([k, v]) => {
            const key = k === 'studentCategories' ? 'as_categories' : k === 'teacherCategories' ? 'as_teacher_categories' : k === 'otherCategories' ? 'as_other_categories' : k === 'academicYears' ? 'as_years' : k === 'assignedSections' ? 'as_assigned_sections' : k === 'websiteSettings' ? 'as_website_settings' : k === 'schoolInfo' ? 'as_school_info' : `as_${k}`;
            localStorage.setItem(key, JSON.stringify(v));
        });
        localStorage.setItem('as_active_year', activeYear);
    }, [classes, sections, teachers, assignedSections, subjects, subjectMappings, shifts, periods, schedules, academicYears, boards, studentCategories, teacherCategories, otherCategories, websiteSettings, activeYear, students, rooms, exams, assignments, schoolInfo]);

    // ── Year-filter helpers (consumed by useYearFilter hook) ─────────────────
    const selectedYear = activeYear;
    const selectedYearObj = academicYears.find(y => y.year_name === activeYear) || null;

    // A year is read-only when it is not the currently active (open) year.
    // The active year has is_active = 1 in the DB and is_closed = 0.
    const isReadOnly = selectedYearObj
        ? !(selectedYearObj.is_active === 1 || selectedYearObj.is_active === true) || selectedYearObj.is_closed === 1
        : false;

    // yearStatus(yearName) → 'active' | 'closed' | 'future'
    const yearStatus = (yearName) => {
        const y = academicYears.find(yr => yr.year_name === yearName);
        if (!y) return 'future';
        if (y.is_closed === 1) return 'closed';
        if (y.is_active === 1 || y.is_active === true) return 'active';
        const activeObj = academicYears.find(yr => yr.is_active === 1 || yr.is_active === true);
        if (activeObj && (y.id < activeObj.id)) return 'closed';
        return 'future';
    };

    const addClass = (cls) => setClasses(prev => [...prev, cls]);
    const addSection = (sec) => setSections(prev => [...prev, sec]);
    const assignSection = (m) => setAssignedSections(prev => [...prev, m]);

    const getMappedSubjects = (className, sectionName) => {
        const mapping = subjectMappings.find(m => m.class === className && m.section === sectionName);
        return mapping?.rows?.filter(r => r.subject).map(r => r.subject) || [];
    };

    const updateSchoolInfo = async (newData) => {
        const token = getToken();
        if (!token) return;
        try {
            const response = await fetch(`${API_URL}/api/config/school_info`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify(newData)
            });
            if (response.ok) { setSchoolInfo(newData); return true; }
        } catch (err) { console.error("Failed to update school info", err); }
        return false;
    };

    const toggleMenuVisibility = async (menuId, isVisible) => {
        const updated = { ...menuVisibility, [menuId]: isVisible };
        setMenuVisibility(updated);
        localStorage.setItem('as_menu_visibility', JSON.stringify(updated));
        try {
            const token = getToken();
            const headers = { 'Content-Type': 'application/json', ...(token ? { 'Authorization': `Bearer ${token}` } : {}) };
            await fetch(`${API_URL}/api/config/menu-visibility`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ menu_id: menuId, is_visible: isVisible }),
            });
        } catch (err) {
            console.error('Failed to save menu visibility:', err);
        }
    };

    const updateMenuVisibilityBulk = async (updatesObj) => {
        const updated = { ...menuVisibility, ...updatesObj };
        setMenuVisibility(updated);
        localStorage.setItem('as_menu_visibility', JSON.stringify(updated));

        try {
            const token = getToken();
            const headers = { 'Content-Type': 'application/json', ...(token ? { 'Authorization': `Bearer ${token}` } : {}) };
            const promises = Object.entries(updatesObj).map(([menuId, isVisible]) =>
                fetch(`${API_URL}/api/config/menu-visibility`, {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({ menu_id: menuId, is_visible: isVisible }),
                })
            );
            await Promise.all(promises);
        } catch (err) {
            console.error('Failed to save bulk menu visibility:', err);
        }
    };

    return (
        <ScheduleContext.Provider value={{
            students, setStudents,
            teachers, setTeachers,
            rooms, setRooms,
            exams, setExams,
            assignments, setAssignments,
            activeYear, setActiveYear,
            selectedYear, selectedYearObj, isReadOnly, yearStatus,
            schoolInfo, setSchoolInfo, updateSchoolInfo,
            websiteSettings, setWebsiteSettings,
            menuVisibility, setMenuVisibility, toggleMenuVisibility, updateMenuVisibilityBulk,
            feeSetupConfig, setFeeSetupConfig,
            academicYears, setAcademicYears,
            boards, setBoards,
            classes, setClasses,
            sections, setSections,
            assignedSections, setAssignedSections,
            studentCategories, setStudentCategories,
            teacherCategories, setTeacherCategories,
            otherCategories, setOtherCategories,
            subjects, setSubjects,
            subjectMappings, setSubjectMappings,
            isLoading, isRefreshing, refreshData
        }}>
            {children}
        </ScheduleContext.Provider>
    );
};
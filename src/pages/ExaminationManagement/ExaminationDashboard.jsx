import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "@/utils/apiClient";
import { useSchedule } from "@/context/ScheduleContext";
import {
  CalendarDays,
  MapPin,
  Users,
  UserMinus,
  ClipboardList,
  Layers,
  Printer,
  Search,
  X,
  Wand2,
  TrendingUp,
  Radio,
  ChevronRight,
} from "lucide-react";
import SearchableSelect from "../../components/SearchableSelect";
import AlertModal from "../../components/AlertModal";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const ExaminationDashboard = () => {
  const navigate = useNavigate();
  const { activeYear } = useSchedule();
  const [examTypes, setExamTypes] = useState([]);
  const [selectedExamType, setSelectedExamType] = useState("");
  const [classSectionsByShift, setClassSectionsByShift] = useState([]);
  const [selectedClassSection, setSelectedClassSection] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [publishStatuses, setPublishStatuses] = useState([]);
  const [assigning, setAssigning] = useState(false);
  const [alert, setAlert] = useState({
    show: false,
    title: "",
    message: "",
    type: "success",
  });

  const [loading, setLoading] = useState(false);
  const [dashboardData, setDashboardData] = useState({
    total_schedules: 0,
    upcoming_schedules: [],
    total_examinees: 0,
    allocated_count: 0,
    unallocated_count: 0,
    class_breakdown: [],
  });

  useEffect(() => {
    if (activeYear) {
      fetchExamTypes();
    } else {
      setExamTypes([]);
      setSelectedExamType("");
    }
  }, [activeYear]);

  useEffect(() => {
    if (selectedExamType && activeYear) {
      fetchDashboardData();
      fetchClassSections();
      fetchPublishStatuses();
    } else {
      setDashboardData({
        total_schedules: 0,
        upcoming_schedules: [],
        total_examinees: 0,
        allocated_count: 0,
        unallocated_count: 0,
        class_breakdown: [],
      });
      setClassSectionsByShift([]);
    }
  }, [selectedExamType, activeYear]);

  const fetchClassSections = async () => {
    try {
      const url = `/api/dashboard/exam-class-sections?exam_type_id=${selectedExamType}&academic_year=${activeYear || ''}`;
      const data = await apiClient.get(url);
      window.dispatchEvent(new Event("erp_data_changed"));
      setClassSectionsByShift(data || []);
    } catch (error) {
      console.error("Error fetching class sections:", error);
    }
  };

  const fetchPublishStatuses = async () => {
    if (!selectedExamType) return;
    try {
      const data = await apiClient.get(`/api/seat-view-publish?exam_type_id=${selectedExamType}`);
      window.dispatchEvent(new Event("erp_data_changed"));
      setPublishStatuses(data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const togglePublishStatus = async (shift_id, current_is_published) => {
    try {
      const user_name = "Admin";
      await apiClient.post("/api/seat-view-publish/toggle", {
        exam_type_id: selectedExamType,
        shift_id: shift_id,
        is_published: !current_is_published,
        user_name,
      });
      window.dispatchEvent(new Event("erp_data_changed"));
      fetchPublishStatuses();
    } catch (err) {
      console.error(err);
    }
  };

  const fetchExamTypes = async () => {
    try {
      const data = await apiClient.get(`/api/exam-types?academic_year=${activeYear || ''}`);
      window.dispatchEvent(new Event("erp_data_changed"));
      const activeExams = (data || []).filter((e) => e.is_active);

      const options = activeExams.map((e) => ({
        value: e.id,
        label: e.name,
      }));
      setExamTypes(options);

      if (options.length > 0) {
        setSelectedExamType(options[options.length - 1].value);
      } else {
        setSelectedExamType("");
      }
    } catch (error) {
      console.error("Error fetching exam types:", error);
    }
  };

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const url = `/api/dashboard/exam-dashboard?exam_type_id=${selectedExamType}&academic_year=${activeYear || ''}`;
      const data = await apiClient.get(url);
      window.dispatchEvent(new Event("erp_data_changed"));
      setDashboardData(data);
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  // Status calculation
  const seatPlanningStatus =
    dashboardData.total_examinees === 0
      ? "No Data"
      : dashboardData.unallocated_count === 0
        ? "Completed"
        : dashboardData.allocated_count > 0
          ? "In Progress"
          : "Pending";

  const statusPalette = {
    Completed: { solid: "#0f9d68", bg: "#e7f8f1", border: "#bdeed9" },
    "In Progress": { solid: "#e08a1e", bg: "#fef3e2", border: "#fbdfa8" },
    Pending: { solid: "#dc3f3f", bg: "#fdecec", border: "#f7c6c6" },
    "No Data": { solid: "#8a9aa3", bg: "#f1f5f7", border: "#e2e8ec" },
  };
  const statusTheme = statusPalette[seatPlanningStatus];

  return (
    <div
      className="module-container"
      style={{
        padding: "16px 20px 20px 20px",
        backgroundColor: "#f6f8fa",
        minHeight: "100vh",
      }}
    >
      {/* ===== Header ===== */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "28px",
          flexWrap: "wrap",
          gap: "16px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div>
            <h2
              style={{
                fontSize: "21px",
                fontWeight: 800,
                color: "#16222d",
                margin: 0,
                letterSpacing: "-0.01em",
              }}
            >
              Examination Dashboard
            </h2>
          </div>
        </div>

        <div style={{ width: "260px" }}>
          <SearchableSelect
            options={examTypes}
            value={selectedExamType}
            onChange={(val) => setSelectedExamType(val)}
            placeholder="Select Exam Type..."
            isClearable={false}
          />
        </div>
      </div>

      {loading ? (
        <div
          style={{
            padding: "60px",
            textAlign: "center",
            color: "#8a9aa3",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <div
            className="spin-anim"
            style={{
              width: "30px",
              height: "30px",
              borderRadius: "50%",
              border: "3px solid #e2e8ec",
              borderTopColor: "var(--primary)",
            }}
          />
          Loading dashboard data...
        </div>
      ) : !selectedExamType ? (
        <div
          style={{
            padding: "60px",
            textAlign: "center",
            color: "#8a9aa3",
            background: "#fff",
            borderRadius: "14px",
            border: "1px dashed #dce6eb",
          }}
        >
          Please select an exam type to view the dashboard.
        </div>
      ) : (
        <>
          {/* ===== Key Metrics Cards ===== */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
              gap: "18px",
              marginBottom: "26px",
            }}
          >
            <DashboardCard
              icon={<CalendarDays size={20} />}
              iconBg="#e7f0fd"
              iconColor="#2f6fed"
              accent="#2f6fed"
              title="Total Schedules"
              value={dashboardData.total_schedules}
              subtitle="Exams Scheduled"
            />
            <DashboardCard
              icon={<Layers size={20} />}
              iconBg={statusTheme.bg}
              iconColor={statusTheme.solid}
              accent={statusTheme.solid}
              title="Seat Planning"
              value={seatPlanningStatus}
              subtitle="Current Status"
              valueColor={statusTheme.solid}
            />
            <DashboardCard
              icon={<Users size={20} />}
              iconBg="#e7f8f1"
              iconColor="#0f9d68"
              accent="#0f9d68"
              title="Allocated Students"
              value={dashboardData.allocated_count}
              subtitle="Seats Assigned"
            />
            <DashboardCard
              icon={<UserMinus size={20} />}
              iconBg="#fdecec"
              iconColor="#dc3f3f"
              accent="#dc3f3f"
              title="Not Allocated"
              value={dashboardData.unallocated_count}
              subtitle="Pending Seats"
            />
          </div>

          {/* ===== Quick Actions ===== */}
          <div style={{ marginBottom: "26px" }}>
            <SectionLabel text="Quick Actions" />
            <div
              style={{
                display: "flex",
                gap: "14px",
                flexWrap: "wrap",
                marginTop: "14px",
              }}
            >
              <ActionButton
                icon={<CalendarDays size={17} />}
                label="Manage Schedule"
                onClick={() => navigate("/exam/schedule")}
                color="var(--primary)"
              />
              <ActionButton
                icon={<MapPin size={17} />}
                label="Room Setup"
                onClick={() => navigate("/exam/seat-plan/room")}
                color="#0f9d68"
              />
              <ActionButton
                icon={<Users size={17} />}
                label="Allocate Students"
                onClick={() => navigate("/exam/seat-plan/allocate")}
                color="#7c5cf0"
              />

              <ActionButton
                icon={<Printer size={17} />}
                label="Print Oral Sheets"
                onClick={() => navigate("/exam/seat-plan/oral")}
                color="#e08a1e"
              />
            </div>
          </div>

          {/* ===== Publish Quick Actions ===== */}
          <div
            style={{
              marginBottom: "26px",
              background: "#fff",
              borderRadius: "14px",
              padding: "22px",
              boxShadow: "var(--card-shadow)",
              border: "1px solid #eef2f5",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "16px",
              }}
            >
              <div
                style={{ display: "flex", alignItems: "center", gap: "9px" }}
              >
                <Radio size={16} color="var(--primary)" />
                <h3
                  style={{
                    fontSize: "15px",
                    fontWeight: 700,
                    color: "#16222d",
                    margin: 0,
                  }}
                >
                  Seat Plan Publishing
                </h3>
                <span style={{ fontSize: "11.5px", color: "#8a9aa3" }}>
                  (Public View)
                </span>
              </div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "13.5px",
                }}
              >
                <thead>
                  <tr
                    style={{
                      borderBottom: "2px solid #eef2f5",
                      color: "#8a9aa3",
                    }}
                  >
                    <th
                      style={{
                        padding: "10px 14px",
                        textAlign: "left",
                        fontWeight: 700,
                        fontSize: "11.5px",
                        textTransform: "uppercase",
                        letterSpacing: "0.4px",
                      }}
                    >
                      Shift
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        textAlign: "left",
                        fontWeight: 700,
                        fontSize: "11.5px",
                        textTransform: "uppercase",
                        letterSpacing: "0.4px",
                      }}
                    >
                      Status
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        textAlign: "left",
                        fontWeight: 700,
                        fontSize: "11.5px",
                        textTransform: "uppercase",
                        letterSpacing: "0.4px",
                      }}
                    >
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {classSectionsByShift.length === 0 ? (
                    <tr>
                      <td
                        colSpan={3}
                        style={{
                          padding: "28px",
                          textAlign: "center",
                          color: "#8a9aa3",
                        }}
                      >
                        No shifts available.
                      </td>
                    </tr>
                  ) : (
                    classSectionsByShift.map((shiftGroup) => {
                      if (!shiftGroup.shift_id) return null;
                      const pubStatus = publishStatuses.find(
                        (p) => p.shift_id === shiftGroup.shift_id,
                      );
                      const isPublished = pubStatus
                        ? pubStatus.is_published
                        : false;

                      return (
                        <tr
                          key={shiftGroup.shift_id}
                          style={{ borderBottom: "1px solid #f4f6f8" }}
                        >
                          <td
                            style={{
                              padding: "13px 14px",
                              fontWeight: 700,
                              color: "#16222d",
                            }}
                          >
                            {shiftGroup.shift_name}
                          </td>
                          <td style={{ padding: "13px 14px" }}>
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "4px 10px",
                                borderRadius: "9999px",
                                fontSize: "11.5px",
                                fontWeight: 700,
                                backgroundColor: isPublished
                                  ? "#e7f8f1"
                                  : "#f1f5f7",
                                color: isPublished ? "#0f9d68" : "#8a9aa3",
                              }}
                            >
                              <span
                                style={{
                                  width: "6px",
                                  height: "6px",
                                  borderRadius: "50%",
                                  backgroundColor: isPublished
                                    ? "#0f9d68"
                                    : "#c3ccd2",
                                }}
                              />
                              {isPublished ? "Published" : "Deactivated"}
                            </span>
                          </td>
                          <td style={{ padding: "13px 14px" }}>
                            <button
                              onClick={() =>
                                togglePublishStatus(
                                  shiftGroup.shift_id,
                                  isPublished,
                                )
                              }
                              style={{
                                padding: "6px 14px",
                                backgroundColor: isPublished
                                  ? "#fdecec"
                                  : "#e7f8f1",
                                color: isPublished ? "#dc3f3f" : "#0f9d68",
                                border: "none",
                                borderRadius: "7px",
                                cursor: "pointer",
                                fontSize: "12px",
                                fontWeight: 700,
                                transition: "opacity 0.15s",
                              }}
                              onMouseEnter={(e) =>
                                (e.currentTarget.style.opacity = 0.8)
                              }
                              onMouseLeave={(e) =>
                                (e.currentTarget.style.opacity = 1)
                              }
                            >
                              {isPublished ? "Deactivate" : "Publish"}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "20px",
            }}
          >
            {/* ===== Class Breakdown Chart ===== */}
            <div
              style={{
                background: "#fff",
                borderRadius: "14px",
                padding: "22px",
                boxShadow: "var(--card-shadow)",
                border: "1px solid #eef2f5",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "9px",
                  marginBottom: "18px",
                }}
              >
                <TrendingUp size={16} color="var(--primary)" />
                <h3
                  style={{
                    fontSize: "15px",
                    fontWeight: 700,
                    color: "#16222d",
                    margin: 0,
                  }}
                >
                  Allocation by Class
                </h3>
              </div>
              {dashboardData.class_breakdown.length > 0 ? (
                <div style={{ height: "300px" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={dashboardData.class_breakdown}
                      margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
                      barCategoryGap="30%"
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#eef2f5"
                      />
                      <XAxis
                        dataKey="class_name"
                        tick={{ fontSize: 12, fill: "#8a9aa3" }}
                        axisLine={{ stroke: "#eef2f5" }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 12, fill: "#8a9aa3" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(5,131,173,0.05)" }}
                        contentStyle={{
                          borderRadius: "10px",
                          border: "1px solid #eef2f5",
                          fontSize: "12.5px",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "12.5px" }} />
                      <Bar
                        dataKey="allocated"
                        stackId="a"
                        fill="#0f9d68"
                        name="Allocated"
                        radius={[0, 0, 0, 0]}
                      />
                      <Bar
                        dataKey="unallocated"
                        stackId="a"
                        fill="#dc3f3f"
                        name="Not Allocated"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div
                  style={{
                    height: "300px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#b0bac1",
                  }}
                >
                  No class data available.
                </div>
              )}
            </div>

            {/* ===== Upcoming Schedules Table ===== */}
            <div
              style={{
                background: "#fff",
                borderRadius: "14px",
                padding: "22px",
                boxShadow: "var(--card-shadow)",
                border: "1px solid #eef2f5",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "9px",
                  marginBottom: "18px",
                }}
              >
                <CalendarDays size={16} color="var(--primary)" />
                <h3
                  style={{
                    fontSize: "15px",
                    fontWeight: 700,
                    color: "#16222d",
                    margin: 0,
                  }}
                >
                  Upcoming Schedules
                </h3>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "13.5px",
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        borderBottom: "2px solid #eef2f5",
                        color: "#8a9aa3",
                      }}
                    >
                      <th
                        style={{
                          padding: "10px 14px",
                          textAlign: "left",
                          fontWeight: 700,
                          fontSize: "11.5px",
                          textTransform: "uppercase",
                          letterSpacing: "0.4px",
                        }}
                      >
                        Date
                      </th>
                      <th
                        style={{
                          padding: "10px 14px",
                          textAlign: "left",
                          fontWeight: 700,
                          fontSize: "11.5px",
                          textTransform: "uppercase",
                          letterSpacing: "0.4px",
                        }}
                      >
                        Class
                      </th>
                      <th
                        style={{
                          padding: "10px 14px",
                          textAlign: "left",
                          fontWeight: 700,
                          fontSize: "11.5px",
                          textTransform: "uppercase",
                          letterSpacing: "0.4px",
                        }}
                      >
                        Subject
                      </th>
                      <th
                        style={{
                          padding: "10px 14px",
                          textAlign: "left",
                          fontWeight: 700,
                          fontSize: "11.5px",
                          textTransform: "uppercase",
                          letterSpacing: "0.4px",
                        }}
                      >
                        Time
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboardData.upcoming_schedules.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          style={{
                            padding: "28px",
                            textAlign: "center",
                            color: "#8a9aa3",
                          }}
                        >
                          No upcoming schedules found.
                        </td>
                      </tr>
                    ) : (
                      dashboardData.upcoming_schedules.map((schedule, idx) => (
                        <tr
                          key={idx}
                          style={{ borderBottom: "1px solid #f4f6f8" }}
                        >
                          <td
                            style={{
                              padding: "12px 14px",
                              color: "#16222d",
                              fontWeight: 600,
                            }}
                          >
                            {schedule.exam_date
                              ? schedule.exam_date.substring(0, 10)
                              : "-"}
                          </td>
                          <td
                            style={{ padding: "12px 14px", color: "#526773" }}
                          >
                            {schedule.class_name}
                          </td>
                          <td
                            style={{ padding: "12px 14px", color: "#526773" }}
                          >
                            {schedule.subject_name}
                          </td>
                          <td
                            style={{ padding: "12px 14px", color: "#526773" }}
                          >
                            {schedule.start_time
                              ? `${schedule.start_time.substring(0, 5)} - ${schedule.end_time?.substring(0, 5) || "..."}`
                              : "-"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* ===== Class-wise Allocation Stats by Shift ===== */}
          <div
            style={{
              background: "#fff",
              borderRadius: "14px",
              padding: "26px",
              boxShadow: "var(--card-shadow)",
              border: "1px solid #eef2f5",
              marginTop: "20px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "9px",
                marginBottom: "22px",
                borderBottom: "1px solid #f4f6f8",
                paddingBottom: "14px",
              }}
            >
              <Layers size={16} color="var(--primary)" />
              <h3
                style={{
                  fontSize: "15px",
                  fontWeight: 700,
                  color: "#16222d",
                  margin: 0,
                }}
              >
                Class-wise Allocation Stats by Shift
              </h3>
            </div>

            {classSectionsByShift.length === 0 ? (
              <div
                style={{
                  padding: "24px",
                  textAlign: "center",
                  color: "#b0bac1",
                }}
              >
                No class-section statistics available.
              </div>
            ) : (
              classSectionsByShift.map((shiftGroup) => {
                if (shiftGroup.class_sections.length === 0) return null;

                return (
                  <div
                    key={shiftGroup.shift_id || "unassigned"}
                    style={{ marginBottom: "26px" }}
                  >
                    <h4
                      style={{
                        fontSize: "13px",
                        fontWeight: 700,
                        color: "#526773",
                        marginBottom: "14px",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        textTransform: "uppercase",
                        letterSpacing: "0.4px",
                      }}
                    >
                      <span
                        style={{
                          width: "7px",
                          height: "7px",
                          borderRadius: "50%",
                          background:
                            "linear-gradient(135deg, var(--primary), #0A2F4B)",
                        }}
                      />
                      {shiftGroup.shift_name || "Unassigned Shift"}
                    </h4>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "repeat(auto-fill, minmax(290px, 1fr))",
                        gap: "16px",
                      }}
                    >
                      {shiftGroup.class_sections.map((cs) => {
                        const pieData = [
                          {
                            name: "Allocated",
                            value: cs.allocated_count,
                            color: "#0f9d68",
                          },
                          {
                            name: "Not Allocated",
                            value: cs.unallocated_count,
                            color: "#dc3f3f",
                          },
                        ];

                        const hasStudents = cs.total_students > 0;
                        const displayData = hasStudents
                          ? pieData
                          : [
                              {
                                name: "No Students",
                                value: 1,
                                color: "#eef2f5",
                              },
                            ];

                        return (
                          <div
                            key={`${cs.class_id}_${cs.section_id || 0}`}
                            onClick={() => {
                              setSelectedClassSection(cs);
                              setSearchTerm("");
                            }}
                            style={{
                              background: "#fbfcfd",
                              border: "1px solid #eef2f5",
                              borderRadius: "12px",
                              padding: "14px 16px",
                              display: "flex",
                              alignItems: "center",
                              gap: "14px",
                              cursor: "pointer",
                              transition: "all 0.2s ease",
                            }}
                            className="class-section-card"
                          >
                            <div
                              style={{
                                width: "76px",
                                height: "76px",
                                position: "relative",
                                flexShrink: 0,
                              }}
                            >
                              <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                  <Pie
                                    data={displayData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={23}
                                    outerRadius={35}
                                    paddingAngle={2}
                                    dataKey="value"
                                    stroke="none"
                                  >
                                    {displayData.map((entry, idx) => (
                                      <Cell
                                        key={`cell-${idx}`}
                                        fill={entry.color}
                                      />
                                    ))}
                                  </Pie>
                                </PieChart>
                              </ResponsiveContainer>
                              <div
                                style={{
                                  position: "absolute",
                                  top: "50%",
                                  left: "50%",
                                  transform: "translate(-50%, -50%)",
                                  fontSize: "10.5px",
                                  fontWeight: 800,
                                  color: "#16222d",
                                }}
                              >
                                {cs.total_students > 0
                                  ? `${Math.round((cs.allocated_count / cs.total_students) * 100)}%`
                                  : "0%"}
                              </div>
                            </div>

                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div
                                style={{
                                  fontSize: "14px",
                                  fontWeight: 800,
                                  color: "#16222d",
                                  marginBottom: "4px",
                                }}
                              >
                                {cs.class_name}{" "}
                                {cs.section_name ? `- ${cs.section_name}` : ""}
                              </div>
                              <div
                                style={{
                                  fontSize: "11.5px",
                                  color: "#8a9aa3",
                                  marginBottom: "6px",
                                }}
                              >
                                Total:{" "}
                                <span
                                  style={{ fontWeight: 700, color: "#526773" }}
                                >
                                  {cs.total_students} students
                                </span>
                              </div>
                              <div
                                style={{
                                  display: "flex",
                                  gap: "10px",
                                  fontSize: "11px",
                                  flexWrap: "wrap",
                                }}
                              >
                                <span
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    color: "#0f9d68",
                                    fontWeight: 700,
                                  }}
                                >
                                  <span
                                    style={{
                                      width: "6px",
                                      height: "6px",
                                      borderRadius: "50%",
                                      backgroundColor: "#0f9d68",
                                    }}
                                  />
                                  Allocated: {cs.allocated_count}
                                </span>
                                <span
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    color: "#dc3f3f",
                                    fontWeight: 700,
                                  }}
                                >
                                  <span
                                    style={{
                                      width: "6px",
                                      height: "6px",
                                      borderRadius: "50%",
                                      backgroundColor: "#dc3f3f",
                                    }}
                                  />
                                  Not: {cs.unallocated_count}
                                </span>
                              </div>
                            </div>
                            <ChevronRight
                              size={16}
                              color="#c3ccd2"
                              style={{ flexShrink: 0 }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {/* ===== Allocation Details Modal ===== */}
      {selectedClassSection && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(15, 23, 42, 0.55)",
            backdropFilter: "blur(4px)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 9900,
            padding: "20px",
            animation: "fadeIn 0.2s ease-out",
          }}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: "16px",
              width: "100%",
              maxWidth: "850px",
              maxHeight: "90vh",
              display: "flex",
              flexDirection: "column",
              boxShadow: "0 24px 48px -12px rgba(10,47,75,0.25)",
              overflow: "hidden",
              animation: "scaleUp 0.2s ease-out",
            }}
          >
            <div
              style={{
                padding: "22px 26px",
                borderBottom: "1px solid #f1f5f7",
                display: "flex",
                flexDirection: "column",
                position: "relative",
                background: "linear-gradient(180deg, #fbfdfe 0%, #ffffff 100%)",
              }}
            >
              <button
                onClick={() => setSelectedClassSection(null)}
                style={{
                  position: "absolute",
                  top: "18px",
                  right: "22px",
                  background: "#f1f5f7",
                  border: "none",
                  color: "#8a9aa3",
                  cursor: "pointer",
                  width: "30px",
                  height: "30px",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "all 0.2s",
                  outline: "none",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = "#fdecec";
                  e.currentTarget.style.color = "#dc3f3f";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "#f1f5f7";
                  e.currentTarget.style.color = "#8a9aa3";
                }}
              >
                <X size={17} />
              </button>

              <div style={{ textAlign: "center", marginBottom: "14px" }}>
                <span
                  style={{
                    fontSize: "10.5px",
                    fontWeight: 800,
                    color: "var(--primary)",
                    textTransform: "uppercase",
                    letterSpacing: "0.8px",
                  }}
                >
                  Examination Details
                </span>
                <h3
                  style={{
                    fontSize: "19px",
                    fontWeight: 800,
                    color: "#16222d",
                    margin: "5px 0 0 0",
                  }}
                >
                  {examTypes.find(
                    (t) => String(t.value) === String(selectedExamType),
                  )?.label || "Exam Details"}
                </h3>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  gap: "28px",
                  alignItems: "center",
                  marginTop: "4px",
                }}
              >
                <div
                  style={{ display: "flex", alignItems: "center", gap: "6px" }}
                >
                  <span style={{ fontSize: "12.5px", color: "#8a9aa3" }}>
                    Class:
                  </span>
                  <span
                    style={{
                      fontSize: "13.5px",
                      fontWeight: 700,
                      color: "#16222d",
                    }}
                  >
                    {selectedClassSection.class_name}
                  </span>
                </div>
                <div
                  style={{ display: "flex", alignItems: "center", gap: "6px" }}
                >
                  <span style={{ fontSize: "12.5px", color: "#8a9aa3" }}>
                    Section:
                  </span>
                  <span
                    style={{
                      fontSize: "13.5px",
                      fontWeight: 700,
                      color: "#16222d",
                    }}
                  >
                    {selectedClassSection.section_name || "â€”"}
                  </span>
                </div>
              </div>
            </div>

            <div
              style={{
                padding: "16px 26px",
                backgroundColor: "#fbfcfd",
                borderBottom: "1px solid #f1f5f7",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "16px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ position: "relative", width: "300px" }}>
                <input
                  type="text"
                  placeholder="Search students by name or roll..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "9px 12px 9px 36px",
                    fontSize: "13px",
                    border: "1px solid #dce6eb",
                    borderRadius: "8px",
                    outline: "none",
                    transition: "border-color 0.2s",
                    background: "#fff",
                  }}
                  onFocus={(e) =>
                    (e.target.style.borderColor = "var(--primary)")
                  }
                  onBlur={(e) => (e.target.style.borderColor = "#dce6eb")}
                />
                <Search
                  size={16}
                  color="#94a3b8"
                  style={{
                    position: "absolute",
                    left: "12px",
                    top: "50%",
                    transform: "translateY(-50%)",
                  }}
                />
              </div>

              <div style={{ fontSize: "12px", color: "#8a9aa3" }}>
                Showing{" "}
                <span style={{ fontWeight: 700, color: "#16222d" }}>
                  {
                    selectedClassSection.students.filter(
                      (s) =>
                        s.fullName
                          .toLowerCase()
                          .includes(searchTerm.toLowerCase()) ||
                        s.roll_no
                          .toLowerCase()
                          .includes(searchTerm.toLowerCase()),
                    ).length
                  }
                </span>{" "}
                of {selectedClassSection.total_students} students
              </div>
            </div>

            <div style={{ flex: 1, overflowY: "auto", padding: "20px 26px" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "13.5px",
                }}
              >
                <thead>
                  <tr
                    style={{
                      borderBottom: "2px solid #eef2f5",
                      color: "#8a9aa3",
                    }}
                  >
                    <th
                      style={{
                        padding: "10px 14px",
                        textAlign: "left",
                        fontWeight: 700,
                        width: "80px",
                        fontSize: "11px",
                        textTransform: "uppercase",
                        letterSpacing: "0.4px",
                      }}
                    >
                      Roll
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        textAlign: "left",
                        fontWeight: 700,
                        fontSize: "11px",
                        textTransform: "uppercase",
                        letterSpacing: "0.4px",
                      }}
                    >
                      Name
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        textAlign: "left",
                        fontWeight: 700,
                        width: "150px",
                        fontSize: "11px",
                        textTransform: "uppercase",
                        letterSpacing: "0.4px",
                      }}
                    >
                      Status
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        textAlign: "left",
                        fontWeight: 700,
                        width: "180px",
                        fontSize: "11px",
                        textTransform: "uppercase",
                        letterSpacing: "0.4px",
                      }}
                    >
                      Room No
                    </th>
                    <th
                      style={{
                        padding: "10px 14px",
                        textAlign: "left",
                        fontWeight: 700,
                        width: "150px",
                        fontSize: "11px",
                        textTransform: "uppercase",
                        letterSpacing: "0.4px",
                      }}
                    >
                      Bench No
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {selectedClassSection.students
                    .filter(
                      (s) =>
                        s.fullName
                          .toLowerCase()
                          .includes(searchTerm.toLowerCase()) ||
                        s.roll_no
                          .toLowerCase()
                          .includes(searchTerm.toLowerCase()),
                    )
                    .map((student) => (
                      <tr
                        key={student.id}
                        style={{
                          borderBottom: "1px solid #f4f6f8",
                          transition: "background-color 0.15s",
                        }}
                        className="modal-row"
                      >
                        <td
                          style={{
                            padding: "11px 14px",
                            color: "#8a9aa3",
                            fontWeight: 600,
                          }}
                        >
                          {student.roll_no}
                        </td>
                        <td
                          style={{
                            padding: "11px 14px",
                            fontWeight: 700,
                            color: "#16222d",
                          }}
                        >
                          {student.fullName}
                        </td>
                        <td style={{ padding: "11px 14px" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              fontSize: "10.5px",
                              fontWeight: 700,
                              padding: "3px 9px",
                              borderRadius: "9999px",
                              backgroundColor:
                                student.status === "Allocated"
                                  ? "#e7f8f1"
                                  : "#fdecec",
                              color:
                                student.status === "Allocated"
                                  ? "#0f9d68"
                                  : "#dc3f3f",
                            }}
                          >
                            <span
                              style={{
                                width: "5px",
                                height: "5px",
                                borderRadius: "50%",
                                backgroundColor:
                                  student.status === "Allocated"
                                    ? "#0f9d68"
                                    : "#dc3f3f",
                              }}
                            />
                            {student.status}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: "11px 14px",
                            color:
                              student.status === "Allocated"
                                ? "#334155"
                                : "#b0bac1",
                          }}
                        >
                          {student.room_no}
                        </td>
                        <td
                          style={{
                            padding: "11px 14px",
                            color:
                              student.status === "Allocated"
                                ? "#334155"
                                : "#b0bac1",
                            fontFamily: "monospace",
                          }}
                        >
                          {student.bench_no}
                        </td>
                      </tr>
                    ))}
                  {selectedClassSection.students.filter(
                    (s) =>
                      s.fullName
                        .toLowerCase()
                        .includes(searchTerm.toLowerCase()) ||
                      s.roll_no
                        .toLowerCase()
                        .includes(searchTerm.toLowerCase()),
                  ).length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        style={{
                          padding: "28px",
                          textAlign: "center",
                          color: "#8a9aa3",
                        }}
                      >
                        No matching students found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div
              style={{
                padding: "16px 26px",
                borderTop: "1px solid #f1f5f7",
                display: "flex",
                justifyContent: "flex-end",
                backgroundColor: "#fbfcfd",
              }}
            >
              <button
                onClick={() => setSelectedClassSection(null)}
                style={{
                  padding: "9px 20px",
                  backgroundColor: "var(--primary)",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "8px",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                  boxShadow: "0 2px 6px rgba(5,131,173,0.25)",
                  transition: "background-color 0.2s",
                  outline: "none",
                }}
                onMouseEnter={(e) =>
                  (e.target.style.backgroundColor = "var(--primary-hover)")
                }
                onMouseLeave={(e) =>
                  (e.target.style.backgroundColor = "var(--primary)")
                }
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}


      <AlertModal
        show={alert.show}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert({ ...alert, show: false })}
      />

      <style>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes scaleUp { from { transform: scale(0.95); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        .class-section-card { box-shadow: 0 1px 2px rgba(10,47,75,0.04); }
        .class-section-card:hover {
          border-color: #bfe1ec !important;
          background-color: #f3fafd !important;
          transform: translateY(-2px);
          box-shadow: 0 8px 16px -6px rgba(10,47,75,0.12) !important;
        }
        .modal-row:hover { background-color: #fbfcfd; }
      `}</style>
    </div>
  );
};

// ===== Helper Components =====

const DashboardCard = ({
  icon,
  iconBg,
  iconColor,
  accent,
  title,
  value,
  subtitle,
  valueColor = "#16222d",
}) => (
  <div
    style={{
      background: "#fff",
      borderRadius: "14px",
      padding: "20px",
      display: "flex",
      alignItems: "center",
      gap: "14px",
      boxShadow: "var(--card-shadow)",
      border: "1px solid #eef2f5",
      borderTop: `3px solid ${accent}`,
      transition: "transform 0.2s ease, box-shadow 0.2s ease",
      cursor: "default",
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.transform = "translateY(-3px)";
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.transform = "translateY(0)";
    }}
  >
    <div
      style={{
        background: iconBg,
        color: iconColor,
        padding: "13px",
        borderRadius: "11px",
        display: "flex",
      }}
    >
      {icon}
    </div>
    <div style={{ minWidth: 0 }}>
      <div
        style={{
          fontSize: "11.5px",
          color: "#8a9aa3",
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: "0.4px",
          marginBottom: "4px",
        }}
      >
        {title}
      </div>
      <div
        style={{
          fontSize: "23px",
          fontWeight: 800,
          color: valueColor,
          marginBottom: "2px",
          lineHeight: 1.1,
        }}
      >
        {value}
      </div>
      <div style={{ fontSize: "11.5px", color: "#b0bac1" }}>{subtitle}</div>
    </div>
  </div>
);

const SectionLabel = ({ text }) => (
  <h3
    style={{
      fontSize: "13px",
      fontWeight: 800,
      color: "#526773",
      textTransform: "uppercase",
      letterSpacing: "0.5px",
      margin: 0,
    }}
  >
    {text}
  </h3>
);

const ActionButton = ({ icon, label, onClick, color, filled = false }) => (
  <button
    onClick={onClick}
    style={{
      display: "flex",
      alignItems: "center",
      gap: "8px",
      padding: "11px 18px",
      backgroundColor: filled ? color : "#fff",
      border: `1.5px solid ${color}`,
      color: filled ? "#fff" : color,
      borderRadius: "10px",
      fontSize: "13.5px",
      fontWeight: 700,
      cursor: "pointer",
      boxShadow: filled
        ? `0 4px 10px ${color}33`
        : "0 1px 2px rgba(10,47,75,0.04)",
      transition: "all 0.2s ease",
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.backgroundColor = color;
      e.currentTarget.style.color = "#fff";
      e.currentTarget.style.transform = "translateY(-2px)";
      e.currentTarget.style.boxShadow = `0 6px 14px ${color}40`;
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.backgroundColor = filled ? color : "#fff";
      e.currentTarget.style.color = filled ? "#fff" : color;
      e.currentTarget.style.transform = "translateY(0)";
      e.currentTarget.style.boxShadow = filled
        ? `0 4px 10px ${color}33`
        : "0 1px 2px rgba(10,47,75,0.04)";
    }}
  >
    {icon}
    {label}
  </button>
);

export default ExaminationDashboard;

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle, Armchair, Building2, Search, CheckCircle2,
  Sparkles, Layers, UserCheck, Hash, MapPin, Ticket, CornerDownRight, RotateCcw
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import API_URL from "../../../../config/api";
import { useTeacher } from "../../../../teacher/context/TeacherContext";
import { MobileButton, MobilePageHeader, MobileSelect } from "../../../components";
import type { MobileSelectOption } from "../../../components";

type SeatResult = {
  student_name: string;
  student_id: number;
  roll_no?: string | number;
  symbol_no?: string | number;
  gender?: string | null;
  class_name: string;
  section_name?: string;
  exam_type_name: string;
  room_no: string | number;
  bench_side: string;
  bench_no: string | number;
  seat_no: string | number;
  photo?: string | null;
};

const femaleGenderValues = ["female", "f", "girl", "girls", "woman", "women"];

const SeatView: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useTeacher();
  const [examTypes, setExamTypes] = useState<MobileSelectOption[]>([]);
  const [shifts, setShifts] = useState<MobileSelectOption[]>([]);
  const [classSections, setClassSections] = useState<MobileSelectOption[]>([]);
  const [students, setStudents] = useState<MobileSelectOption[]>([]);
  const [selectedExam, setSelectedExam] = useState("");
  const [selectedShift, setSelectedShift] = useState("");
  const [selectedClassSection, setSelectedClassSection] = useState("");
  const [selectedStudent, setSelectedStudent] = useState("");
  const [seatResult, setSeatResult] = useState<SeatResult | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const authHeaders = useMemo(() => ({
    "X-App-Platform": "mobile",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  }), [token]);

  // Fetch published exams
  useEffect(() => {
    fetch(`${API_URL}/api/seat-view/exam-types`, { headers: authHeaders })
      .then((response) => (response.ok ? response.json() : { examTypes: [] }))
      .then((data) => setExamTypes(data.examTypes || []))
      .catch(() => setMessage("Unable to load published examinations."));
  }, [authHeaders]);

  // On Exam change -> fetch shifts
  useEffect(() => {
    setSelectedShift("");
    setSelectedClassSection("");
    setSelectedStudent("");
    setShifts([]);
    setClassSections([]);
    setStudents([]);
    setSeatResult(null);
    setMessage("");
    if (!selectedExam) return;

    fetch(`${API_URL}/api/seat-view/shifts?exam_type_id=${selectedExam}`, { headers: authHeaders })
      .then((response) => (response.ok ? response.json() : []))
      .then(setShifts)
      .catch(() => setMessage("Unable to load shifts."));
  }, [selectedExam, authHeaders]);

  // On Shift change -> fetch class-sections
  useEffect(() => {
    setSelectedClassSection("");
    setSelectedStudent("");
    setClassSections([]);
    setStudents([]);
    setSeatResult(null);
    setMessage("");
    if (!selectedExam || !selectedShift) return;

    fetch(`${API_URL}/api/seat-view/class-sections?exam_type_id=${selectedExam}&shift_id=${selectedShift}`, { headers: authHeaders })
      .then((response) => (response.ok ? response.json() : []))
      .then((data) => setClassSections(data))
      .catch(() => setMessage("Unable to load class sections."));
  }, [selectedExam, selectedShift, authHeaders]);

  // On ClassSection change -> fetch students
  useEffect(() => {
    setSelectedStudent("");
    setStudents([]);
    setSeatResult(null);
    setMessage("");
    if (!selectedClassSection) return;

    const selected = classSections.find((option) => option.value === selectedClassSection) as
      | (MobileSelectOption & { class_id?: number; section_id?: number })
      | undefined;
    if (!selected?.class_id) return;

    const params = new URLSearchParams({ class_id: String(selected.class_id) });
    if (selected.section_id) params.set("section_id", String(selected.section_id));
    fetch(`${API_URL}/api/seat-view/students?${params}`, { headers: authHeaders })
      .then((response) => (response.ok ? response.json() : []))
      .then(setStudents)
      .catch(() => setMessage("Unable to load students."));
  }, [selectedClassSection, classSections, authHeaders]);

  const photoUrl = useMemo(() => {
    if (!seatResult?.photo) return "";
    return seatResult.photo.startsWith("http")
      ? seatResult.photo
      : `${API_URL}${seatResult.photo.startsWith("/") ? "" : "/"}${seatResult.photo}`;
  }, [seatResult]);

  const placeholderUrl = femaleGenderValues.includes((seatResult?.gender || "").toLowerCase().trim())
    ? "/assets/Student-Girl-Icon.png"
    : "/assets/Student-Boy-Icon.png";

  const handleSearch = async () => {
    if (!selectedExam || !selectedShift || !selectedClassSection || !selectedStudent) {
      setMessage("Please select Exam, Shift, Class-Section, and Student.");
      return;
    }
    setLoading(true);
    setMessage("");
    setSeatResult(null);
    try {
      const params = new URLSearchParams({
        exam_type_id: selectedExam,
        shift_id: selectedShift,
        class_section_id: selectedClassSection,
        student_name: selectedStudent,
      });
      const response = await fetch(`${API_URL}/api/seat-view?${params}`, { headers: authHeaders });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || "Seat has not been assigned yet for this student.");
      setSeatResult(data);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to find the seat.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setSelectedExam("");
    setSelectedShift("");
    setSelectedClassSection("");
    setSelectedStudent("");
    setSeatResult(null);
    setMessage("");
  };

  return (
    <div
      className="mob-dash seat-view-page"
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        background: "#f1f5f9",
      }}
    >
      <div style={{ flexShrink: 0 }}>
        <MobilePageHeader
          title="Exam Seat Finder"
          subtitle="Live seating arrangement pass"
          onBack={() => navigate("/mobile-app/dashboard")}
        />
      </div>

      <main
        className="seat-view-content"
        style={{
          flex: "1 1 auto",
          overflowY: "auto",
          overflowX: "hidden",
          WebkitOverflowScrolling: "touch",
          padding: "16px 14px max(60px, calc(30px + env(safe-area-inset-bottom, 0px)))",
          maxWidth: "520px",
          width: "100%",
          margin: "0 auto",
          boxSizing: "border-box",
        }}
      >
        {/* Banner Card */}
        <div className="seat-view-hero">
          <div className="seat-view-hero-icon">
            <Armchair size={26} color="#0d9488" />
          </div>
          <div>
            <h1 className="seat-view-hero-title">Find Your Exam Seat</h1>
            <p className="seat-view-hero-desc">Select your examination details to view room & bench allocation</p>
          </div>
        </div>

        {/* Filter Selection Form */}
        <section className="seat-view-card">
          <div className="seat-view-card-header">
            <Search size={16} color="#0d9488" />
            <span>SELECT CRITERIA</span>
          </div>

          <div className="seat-view-form">
            <MobileSelect
              label="Examination"
              options={examTypes}
              value={selectedExam}
              onChange={setSelectedExam}
              placeholder="Select Examination..."
              searchable
            />
            <MobileSelect
              label="Shift"
              options={shifts}
              value={selectedShift}
              onChange={setSelectedShift}
              placeholder="Select Shift..."
              disabled={!selectedExam}
            />
            <MobileSelect
              label="Class - Section"
              options={classSections}
              value={selectedClassSection}
              onChange={setSelectedClassSection}
              placeholder="Select Class - Section..."
              disabled={!selectedShift}
              searchable
            />
            <MobileSelect
              label="Student Name"
              options={students}
              value={selectedStudent}
              onChange={setSelectedStudent}
              placeholder="Select Student..."
              disabled={!selectedClassSection}
              searchable
            />

            <div style={{ display: "flex", gap: "10px", marginTop: "6px" }}>
              {(selectedExam || selectedShift || selectedClassSection || selectedStudent) && (
                <button type="button" className="seat-reset-btn" onClick={handleReset} title="Reset filters">
                  <RotateCcw size={16} />
                </button>
              )}
              <MobileButton
                onClick={handleSearch}
                disabled={loading}
                fullWidth
                leftIcon={<Search size={17} />}
              >
                {loading ? "Locating Seat..." : "Find Seat"}
              </MobileButton>
            </div>

            {message && (
              <div className="seat-view-message">
                <AlertCircle size={17} style={{ flexShrink: 0 }} />
                <span>{message}</span>
              </div>
            )}
          </div>
        </section>

        {/* Seat Pass Result Card */}
        {seatResult && (
          <section className="seat-ticket animate-fadeIn">
            {/* Ticket Top Header */}
            <div className="seat-ticket-header">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Ticket size={16} color="#0d9488" />
                <span className="seat-ticket-badge">EXAM SEAT PASS</span>
              </div>
              <span className="seat-ticket-status">
                <CheckCircle2 size={13} /> ASSIGNED
              </span>
            </div>

            <div className="seat-ticket-exam-name">
              {seatResult.exam_type_name}
            </div>

            {/* Student Profile Row */}
            <div className="seat-ticket-student">
              <div className="seat-ticket-avatar-wrap">
                <img
                  src={photoUrl || placeholderUrl}
                  alt={seatResult.student_name}
                  onError={(e) => { (e.target as HTMLImageElement).src = placeholderUrl; }}
                />
              </div>
              <div className="seat-ticket-student-info">
                <h2>{seatResult.student_name}</h2>
                <div className="seat-ticket-class-tag">
                  {seatResult.class_name}{seatResult.section_name ? ` - ${seatResult.section_name}` : ""}
                </div>
                <div className="seat-ticket-meta-row">
                  {seatResult.roll_no && <span>Roll No: <strong>{seatResult.roll_no}</strong></span>}
                  {seatResult.symbol_no && <span>Symbol No: <strong>{seatResult.symbol_no}</strong></span>}
                </div>
              </div>
            </div>

            {/* Divider Line */}
            <div className="seat-ticket-divider">
              <div className="seat-ticket-notch-left" />
              <div className="seat-ticket-dashed-line" />
              <div className="seat-ticket-notch-right" />
            </div>

            {/* Room Banner */}
            <div className="seat-room-banner">
              <div className="seat-room-no">
                <Building2 size={24} color="#0d9488" />
                <div>
                  <span className="seat-room-label">ROOM NUMBER</span>
                  <strong className="seat-room-val">{seatResult.room_no}</strong>
                </div>
              </div>
              <div className="seat-badge-glow">HALL ARRANGEMENT</div>
            </div>

            {/* 3-Column Key Seat Metrics */}
            <div className="seat-metrics-grid">
              <div className="seat-metric-card">
                <span className="seat-metric-label">BENCH SIDE</span>
                <span className="seat-metric-val highlight">{seatResult.bench_side || "Left"}</span>
              </div>
              <div className="seat-metric-card">
                <span className="seat-metric-label">BENCH NO.</span>
                <span className="seat-metric-val">#{seatResult.bench_no || "1"}</span>
              </div>
              <div className="seat-metric-card">
                <span className="seat-metric-label">SEAT NO.</span>
                <span className="seat-metric-val accent">#{seatResult.seat_no || "1"}</span>
              </div>
            </div>

            {/* Visual Bench Preview Graphic */}
            <div className="seat-visual-preview">
              <div className="seat-preview-title">
                <CornerDownRight size={14} color="#0d9488" />
                <span>SEATING DIRECTION PREVIEW</span>
              </div>
              <div className="seat-bench-graphic">
                <div className={`seat-graphic-side ${seatResult.bench_side?.toLowerCase().includes("left") ? "active-side" : ""}`}>
                  <span>LEFT SIDE</span>
                  {seatResult.bench_side?.toLowerCase().includes("left") && (
                    <span className="seat-you-badge">YOU ARE HERE</span>
                  )}
                </div>
                <div className="seat-graphic-gangway">GANGWAY / AISLE</div>
                <div className={`seat-graphic-side ${seatResult.bench_side?.toLowerCase().includes("right") ? "active-side" : ""}`}>
                  <span>RIGHT SIDE</span>
                  {seatResult.bench_side?.toLowerCase().includes("right") && (
                    <span className="seat-you-badge">YOU ARE HERE</span>
                  )}
                </div>
              </div>
            </div>

            {/* Ticket Footer Stamp */}
            <div className="seat-ticket-footer">
              <div className="seat-barcode">
                {Array.from({ length: 28 }).map((_, i) => (
                  <div key={i} style={{ width: i % 3 === 0 ? "3px" : i % 2 === 0 ? "2px" : "1px", height: "100%", background: "#64748b" }} />
                ))}
              </div>
              <span className="seat-footer-note">Verified Seating Plan · Examination Dept</span>
            </div>
          </section>
        )}
      </main>

      <style>{`
        .seat-view-page {
          height: 100%;
          display: flex;
          flex-direction: column;
          background: #f1f5f9;
          overflow: hidden;
        }
        .seat-view-content {
          flex: 1 1 auto;
          overflow-y: auto;
          overflow-x: hidden;
          -webkit-overflow-scrolling: touch;
          padding: 16px 14px max(60px, calc(30px + env(safe-area-inset-bottom, 0px)));
          max-width: 520px;
          width: 100%;
          margin: 0 auto;
          box-sizing: border-box;
        }

        /* Hero */
        .seat-view-hero {
          background: linear-gradient(135deg, #0f766e 0%, #0d9488 50%, #06b6d4 100%);
          border-radius: 16px;
          padding: 18px 20px;
          color: #fff;
          display: flex;
          align-items: center;
          gap: 14px;
          box-shadow: 0 10px 25px -5px rgba(13,148,136,0.3);
          margin-bottom: 16px;
        }
        .seat-view-hero-icon {
          width: 48px;
          height: 48px;
          background: #fff;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
        }
        .seat-view-hero-title {
          margin: 0;
          font-size: 17px;
          font-weight: 700;
          letter-spacing: -0.2px;
        }
        .seat-view-hero-desc {
          margin: 3px 0 0;
          font-size: 12px;
          opacity: 0.9;
        }

        /* Filter Card */
        .seat-view-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 16px 18px 20px;
          box-shadow: 0 4px 16px rgba(15,23,42,0.04);
          margin-bottom: 20px;
        }
        .seat-view-card-header {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.8px;
          color: #0d9488;
          margin-bottom: 14px;
          padding-bottom: 10px;
          border-bottom: 1px solid #f1f5f9;
        }
        .seat-view-form {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .seat-reset-btn {
          width: 44px;
          height: 44px;
          background: #f8fafc;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #64748b;
          cursor: pointer;
          flex-shrink: 0;
          transition: all 0.2s;
        }
        .seat-reset-btn:hover {
          background: #fee2e2;
          color: #ef4444;
          border-color: #fca5a5;
        }
        .seat-view-message {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          padding: 12px 14px;
          border-radius: 10px;
          color: #b91c1c;
          background: #fef2f2;
          border: 1px solid #fecaca;
          font-size: 12.5px;
          line-height: 1.4;
          margin-top: 4px;
        }

        /* Ticket Result Card */
        .seat-ticket {
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 20px;
          box-shadow: 0 12px 32px rgba(15,23,42,0.08);
          overflow: hidden;
          position: relative;
        }
        .seat-ticket-header {
          background: #f8fafc;
          padding: 12px 18px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid #e2e8f0;
        }
        .seat-ticket-badge {
          font-size: 11px;
          font-weight: 700;
          color: #0d9488;
          letter-spacing: 0.6px;
        }
        .seat-ticket-status {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          background: #dcfce7;
          color: #15803d;
          border: 1px solid #86efac;
          padding: 3px 9px;
          border-radius: 20px;
          font-size: 11px;
          font-weight: 600;
        }
        .seat-ticket-exam-name {
          padding: 14px 18px 0;
          font-size: 15px;
          font-weight: 700;
          color: #0f172a;
        }

        /* Student Row */
        .seat-ticket-student {
          padding: 14px 18px 18px;
          display: flex;
          align-items: center;
          gap: 14px;
        }
        .seat-ticket-avatar-wrap {
          width: 60px;
          height: 60px;
          border-radius: 14px;
          overflow: hidden;
          border: 2px solid #0d9488;
          box-shadow: 0 4px 10px rgba(13,148,136,0.2);
          flex-shrink: 0;
          background: #f1f5f9;
        }
        .seat-ticket-avatar-wrap img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .seat-ticket-student-info h2 {
          margin: 0;
          font-size: 16px;
          font-weight: 700;
          color: #0f172a;
        }
        .seat-ticket-class-tag {
          display: inline-block;
          background: #ccfbf1;
          color: #0f766e;
          font-size: 11.5px;
          font-weight: 600;
          padding: 2px 8px;
          border-radius: 6px;
          margin-top: 4px;
        }
        .seat-ticket-meta-row {
          display: flex;
          gap: 12px;
          margin-top: 5px;
          font-size: 11.5px;
          color: #64748b;
        }
        .seat-ticket-meta-row strong {
          color: #334155;
        }

        /* Dashed Cut Ticket Divider */
        .seat-ticket-divider {
          position: relative;
          height: 20px;
          display: flex;
          align-items: center;
          background: #fff;
          margin: 0 -1px;
        }
        .seat-ticket-notch-left {
          width: 14px;
          height: 20px;
          background: #f1f5f9;
          border-radius: 0 10px 10px 0;
          border: 1px solid #cbd5e1;
          border-left: none;
          position: absolute;
          left: 0;
        }
        .seat-ticket-notch-right {
          width: 14px;
          height: 20px;
          background: #f1f5f9;
          border-radius: 10px 0 0 10px;
          border: 1px solid #cbd5e1;
          border-right: none;
          position: absolute;
          right: 0;
        }
        .seat-ticket-dashed-line {
          width: 100%;
          border-top: 2px dashed #cbd5e1;
          margin: 0 18px;
        }

        /* Room Banner */
        .seat-room-banner {
          background: linear-gradient(135deg, #f0fdfa 0%, #ccfbf1 100%);
          border-top: 1px solid #a5f3fc;
          border-bottom: 1px solid #a5f3fc;
          padding: 14px 18px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .seat-room-no {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .seat-room-label {
          display: block;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.6px;
          color: #0d9488;
        }
        .seat-room-val {
          font-size: 22px;
          font-weight: 800;
          color: #0f766e;
          line-height: 1.1;
        }
        .seat-badge-glow {
          background: #0d9488;
          color: #fff;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.5px;
          padding: 5px 10px;
          border-radius: 20px;
          box-shadow: 0 2px 8px rgba(13,148,136,0.3);
        }

        /* 3 Metric Column Cards */
        .seat-metrics-grid {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 10px;
          padding: 16px 18px;
        }
        .seat-metric-card {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 10px 8px;
          text-align: center;
        }
        .seat-metric-label {
          display: block;
          font-size: 10px;
          font-weight: 600;
          color: #64748b;
          margin-bottom: 4px;
        }
        .seat-metric-val {
          font-size: 16px;
          font-weight: 800;
          color: #1e293b;
        }
        .seat-metric-val.highlight {
          color: #0d9488;
        }
        .seat-metric-val.accent {
          color: #2563eb;
        }

        /* 2D Bench Direction Graphic */
        .seat-visual-preview {
          padding: 0 18px 16px;
        }
        .seat-preview-title {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 10.5px;
          font-weight: 700;
          color: #64748b;
          letter-spacing: 0.4px;
          margin-bottom: 8px;
        }
        .seat-bench-graphic {
          display: grid;
          grid-template-columns: 1fr 80px 1fr;
          gap: 6px;
          align-items: center;
        }
        .seat-graphic-side {
          background: #f8fafc;
          border: 1.5px dashed #cbd5e1;
          border-radius: 10px;
          padding: 10px 6px;
          text-align: center;
          font-size: 11px;
          font-weight: 600;
          color: #94a3b8;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          transition: all 0.2s;
        }
        .seat-graphic-side.active-side {
          background: #f0fdfa;
          border: 2px solid #0d9488;
          color: #0d9488;
          box-shadow: 0 4px 12px rgba(13,148,136,0.15);
        }
        .seat-you-badge {
          background: #0d9488;
          color: #fff;
          font-size: 9px;
          font-weight: 800;
          padding: 2px 6px;
          border-radius: 10px;
        }
        .seat-graphic-gangway {
          font-size: 9px;
          font-weight: 600;
          color: #94a3b8;
          text-align: center;
          letter-spacing: 0.3px;
        }

        /* Barcode Footer */
        .seat-ticket-footer {
          background: #f8fafc;
          border-top: 1px solid #e2e8f0;
          padding: 12px 18px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 6px;
        }
        .seat-barcode {
          display: flex;
          align-items: center;
          gap: 2px;
          height: 22px;
          opacity: 0.6;
        }
        .seat-footer-note {
          font-size: 10px;
          color: #94a3b8;
          letter-spacing: 0.3px;
        }
      `}</style>
    </div>
  );
};

export default SeatView;

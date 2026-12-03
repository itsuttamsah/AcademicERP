import React, { useState } from "react";
import { Eye, EyeOff, Lock, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import API_URL from "../../../config/api.js";
import companyLogo from "../../../assets/company-logo.png";
import studentImg from "../../../assets/login/student.png";
import arrowImg from "../../../assets/login/arrow.png";
import pencilImg from "../../../assets/login/pencil.png";
import trophyImg from "../../../assets/login/trophy.png";
import bagImg from "../../../assets/login/bag.png";
import globeImg from "../../../assets/login/globe.png";
import "./StudentLoginPage.css";

/* ──────────────── SVG Solid Teal Wave ─────────────── */
const BackgroundWaves: React.FC = () => (
  <svg
    className="slp-wave"
    viewBox="0 0 1920 420"
    preserveAspectRatio="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      className="slp-wave-back"
      d="M0,150 C480,50 1040,20 1920,160 L1920,420 L0,420 Z"
    />
    <path
      className="slp-wave-front"
      d="M0,240 C520,130 1060,100 1920,230 L1920,420 L0,420 Z"
    />
  </svg>
);

const StudentLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError("Please enter both username and password");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid credentials");
      if (data.user?.role !== "student") {
        throw new Error("Please use the correct portal to sign in.");
      }
      localStorage.setItem("studentToken", data.token);
      navigate("/student-portal/dashboard", { replace: true });
    } catch (err: any) {
      setError(err.message || "Unable to connect to the server");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="slp-page">
      {/* Solid teal bottom wave */}
      <BackgroundWaves />

      {/* Scattered doodle decorations */}
      <img
        className="slp-bgdeco slp-bgdeco-plane"
        src={arrowImg}
        alt=""
        aria-hidden="true"
      />
      <img
        className="slp-bgdeco slp-bgdeco-trophy"
        src={trophyImg}
        alt=""
        aria-hidden="true"
      />
      <img
        className="slp-bgdeco slp-bgdeco-pencil"
        src={pencilImg}
        alt=""
        aria-hidden="true"
      />
      <img
        className="slp-bgdeco slp-bgdeco-bag"
        src={bagImg}
        alt=""
        aria-hidden="true"
      />
      <img
        className="slp-bgdeco slp-bgdeco-globe"
        src={globeImg}
        alt=""
        aria-hidden="true"
      />

      {/* Stage: character LEFT, card RIGHT */}
      <div className="slp-stage">
        {/* Student character — large, on the left */}
        <img
          className="slp-character"
          src={studentImg}
          alt="Student Illustration"
          aria-hidden="true"
        />

        {/* Login card — on the right */}
        <div className="slp-card">
          {/* LEFT PANE — cream background */}
          <div className="slp-left">
            <img
              src={companyLogo}
              alt="Medhavan Academia"
              className="slp-left-logo"
            />
            <div className="slp-left-label">Login as</div>
            <div className="slp-left-role">STUDENT</div>
          </div>

          {/* RIGHT PANE — white background */}
          <div className="slp-right">
            <div className="slp-form-box">
              <h2 className="slp-title">Sign In</h2>
              <p className="slp-subtitle">
                Namaste, Welcome Back to Workspace!
              </p>

              {error && <div className="slp-error">{error}</div>}

              <form className="slp-form" onSubmit={handleSubmit}>
                {/* Username */}
                <div className="slp-input-wrap">
                  <input
                    id="student-username"
                    type="text"
                    placeholder="Username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    required
                  />
                  <span className="slp-input-icon">
                    <User size={16} strokeWidth={1.8} />
                  </span>
                </div>

                {/* Password */}
                <div className="slp-input-wrap">
                  <input
                    id="student-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <span
                    className="slp-input-icon slp-input-icon-btn"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff size={16} strokeWidth={1.8} />
                    ) : (
                      <Lock size={16} strokeWidth={1.8} />
                    )}
                  </span>
                </div>

                {/* Remember me + Sign In button */}
                <div className="slp-actions-row">
                  <label className="slp-remember">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>Remember me</span>
                  </label>

                  <button type="submit" className="slp-btn" disabled={loading}>
                    {loading ? "Signing in..." : "Sign In"}
                  </button>
                </div>

                {/* Forgot password */}
                <a
                  href="#"
                  className="slp-forgot"
                  onClick={(e) => e.preventDefault()}
                >
                  Forget Your Password?
                </a>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentLoginPage;

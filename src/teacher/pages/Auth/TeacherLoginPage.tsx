import React, { useState, useEffect } from "react";
import { Eye, EyeOff, Lock, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import API_URL from "../../../config/api.js";
import { useTeacher } from "../../context/TeacherContext";
import companyLogo from "../../../assets/company-logo.png";
import teacherImg from "../../../assets/login/teacher.png";
import arrowImg from "../../../assets/login/arrow.png";
import pencilImg from "../../../assets/login/pencil.png";
import capArrowImg from "../../../assets/login/cap-arrow.png";
import bagImg from "../../../assets/login/bag.png";
import globeImg from "../../../assets/login/globe.png";
import "./TeacherLoginPage.css";

/* ──────────────── Main Component ──────────────── */

const TeacherLoginPage: React.FC = () => {
  const { login, isLoggedIn } = useTeacher();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  useEffect(() => {
    if (isLoggedIn) navigate("/teacher-portal/dashboard", { replace: true });
  }, [isLoggedIn, navigate]);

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
      if (data.user?.role === "admin") {
        throw new Error("Please use the admin portal to sign in.");
      }
      login(data.token, data.user);
      navigate("/teacher-portal/dashboard", { replace: true });
    } catch (err: any) {
      setError(err.message || "Unable to connect to the server");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tlp-page">
      {/* ── Background wave + scattered doodles ── */}
      <svg
        className="tlp-wave"
        viewBox="0 0 1920 420"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          className="tlp-wave-back"
          d="M0,150 C480,50 1040,20 1920,160 L1920,420 L0,420 Z"
        />
        <path
          className="tlp-wave-front"
          d="M0,240 C520,130 1060,100 1920,230 L1920,420 L0,420 Z"
        />
      </svg>
      <img
        className="tlp-bgdeco tlp-bgdeco-plane"
        src={arrowImg}
        alt=""
        aria-hidden="true"
      />
      <img
        className="tlp-bgdeco tlp-bgdeco-pencil"
        src={pencilImg}
        alt=""
        aria-hidden="true"
      />
      <img
        className="tlp-bgdeco tlp-bgdeco-cap"
        src={capArrowImg}
        alt=""
        aria-hidden="true"
      />
      <img
        className="tlp-bgdeco tlp-bgdeco-bag"
        src={bagImg}
        alt=""
        aria-hidden="true"
      />
      <img
        className="tlp-bgdeco tlp-bgdeco-globe"
        src={globeImg}
        alt=""
        aria-hidden="true"
      />

      <div className="tlp-stage">
        {/* ── Teacher character ── */}
        <img
          className="tlp-character"
          src={teacherImg}
          alt=""
          aria-hidden="true"
        />

        {/* ── Card ── */}
        <div className="tlp-card">
          {/* LEFT PANE */}
          <div className="tlp-left">
            <img
              src={companyLogo}
              alt="Medhavan Academia"
              className="tlp-left-logo"
            />
            <div className="tlp-left-label">Login as</div>
            <div className="tlp-left-role">TEACHER</div>
          </div>

          {/* RIGHT PANE */}
          <div className="tlp-right">
            <div className="tlp-form-box">
              <h2 className="tlp-title">Sign In</h2>
              <p className="tlp-subtitle">
                Namaste, Welcome Back to Workspace!
              </p>

              {error && <div className="tlp-error">{error}</div>}

              <form className="tlp-form" onSubmit={handleSubmit} noValidate>
                {/* Username */}
                <div className="tlp-input-wrap">
                  <input
                    id="teacher-username"
                    type="text"
                    placeholder="Username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    required
                  />
                  <span className="tlp-input-icon">
                    <User size={18} strokeWidth={1.8} />
                  </span>
                </div>

                {/* Password */}
                <div className="tlp-input-wrap">
                  <input
                    id="teacher-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <span
                    className="tlp-input-icon tlp-input-icon-btn"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff size={18} strokeWidth={1.8} />
                    ) : (
                      <Lock size={18} strokeWidth={1.8} />
                    )}
                  </span>
                </div>

                {/* Remember me + Sign In button */}
                <div className="tlp-actions-row">
                  <label className="tlp-remember">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>Remember me</span>
                  </label>

                  <button type="submit" className="tlp-btn" disabled={loading}>
                    {loading ? "Signing in..." : "Sign In"}
                  </button>
                </div>

                {/* Forgot password */}
                <a
                  href="#"
                  className="tlp-forgot"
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

export default TeacherLoginPage;

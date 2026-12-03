import React, { useState, useEffect } from "react";
import { User, Eye, EyeOff, Database } from "lucide-react";

import API_URL from "../../config/api";
import { useSchedule } from "../../context/ScheduleContext";

import companyLogo from "../../assets/company-logo.png";

import medalImg from "../../assets/login/medal.png";
import arrowImg from "../../assets/login/arrow.png";
import pencilImg from "../../assets/login/pencil.png";
import capArrowImg from "../../assets/login/cap-arrow.png";
import trophyImg from "../../assets/login/trophy.png";
import bookImg from "../../assets/login/book.png";
import bagImg from "../../assets/login/bag.png";
import globeImg from "../../assets/login/globe.png";

import "./LoginPage.css";

interface LoginPageProps {
  onLogin: (token: string) => void;
}

const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  const { activeYear } = useSchedule() as any;
  const currentYear = activeYear || new Date().getFullYear().toString();

  useEffect(() => {
    document.body.classList.add("login-body");
    document.documentElement.classList.add("login-html");

    return () => {
      document.body.classList.remove("login-body");
      document.documentElement.classList.remove("login-html");
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!username.trim() || !password.trim()) {
      setError("Please enter both username and password.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Invalid credentials.");
      }

      if (!data.token) {
        throw new Error("Login successful, but no token was received.");
      }

      onLogin(data.token);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to connect to the server.";

      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      {/* ─────────────────────────────────────
          Login card
      ───────────────────────────────────── */}
      <div className="alp-card">
        {/* LEFT PANE */}
        <div className="alp-left">
          <div className="alp-card-accent" />

          <div className="alp-left-brand">
            <img
              src={companyLogo}
              alt="Medhavan Academia"
              className="alp-left-logo"
            />
          </div>

          <div className="alp-left-label">Login to</div>

          <div className="alp-left-text">
            <a
              href="/teacher-portal"
              className="alp-portal-btn alp-portal-teacher"
            >
              Teacher Portal
            </a>

            <a
              href="/student-portal"
              className="alp-portal-btn alp-portal-student"
            >
              Student Portal
            </a>
          </div>
        </div>

        {/* RIGHT PANE */}
        <div className="alp-right">
          <div className="alp-form-box">
            <h2 className="alp-title">Sign In</h2>

            <p className="alp-subtitle">Namaste, Welcome Back to Workspace!</p>

            {error && (
              <div className="alp-error" role="alert" aria-live="polite">
                {error}
              </div>
            )}

            <form
              className="alp-form"
              onSubmit={handleSubmit}
              aria-busy={loading}
              noValidate
            >
              {/* Username */}
              <div className="alp-input-wrap">
                <input
                  id="username"
                  type="text"
                  placeholder="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  spellCheck={false}
                  required
                />

                <span className="alp-input-icon" aria-hidden="true">
                  <User size={18} strokeWidth={1.8} />
                </span>
              </div>

              {/* Password */}
              <div className="alp-input-wrap">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  className="alp-input-icon alp-input-icon-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff size={18} strokeWidth={1.8} />
                  ) : (
                    <Eye size={18} strokeWidth={1.8} />
                  )}
                </button>
              </div>

              {/* Current Year — read-only */}
              <div className="alp-input-wrap alp-disabled">
                <input
                  id="current-year"
                  type="text"
                  value={currentYear}
                  readOnly
                  disabled
                  aria-label="Current academic year"
                />

                <span className="alp-input-icon" aria-hidden="true">
                  <Database size={18} strokeWidth={1.8} />
                </span>
              </div>

              {/* Remember me + Sign In button */}
              <div className="alp-actions-row">
                <label className="alp-remember">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span>Remember me</span>
                </label>

                <button type="submit" className="alp-btn" disabled={loading}>
                  {loading ? "Signing in..." : "Sign In"}
                </button>
              </div>

              {/* Forgot password */}
              <a
                href="#"
                className="alp-forgot"
                onClick={(e) => e.preventDefault()}
              >
                Forget Your Password?
              </a>
            </form>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────
          Decorative elements
          Placed after card and lifted with CSS z-index
      ───────────────────────────────────── */}

      {/* Bottom wave */}
      <svg
        className="alp-wave"
        viewBox="0 0 1920 420"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <path
          className="alp-wave-back"
          d="M0,150 C480,50 1040,20 1920,160 L1920,420 L0,420 Z"
        />
        <path
          className="alp-wave-front"
          d="M0,240 C520,130 1060,100 1920,230 L1920,420 L0,420 Z"
        />
      </svg>

      {/* Doodle decorations */}
      <img
        className="alp-bgdeco alp-bgdeco-medal"
        src={medalImg}
        alt=""
        aria-hidden="true"
        draggable={false}
      />

      <img
        className="alp-bgdeco alp-bgdeco-plane"
        src={arrowImg}
        alt=""
        aria-hidden="true"
        draggable={false}
      />

      <img
        className="alp-bgdeco alp-bgdeco-pencil"
        src={pencilImg}
        alt=""
        aria-hidden="true"
        draggable={false}
      />

      <img
        className="alp-bgdeco alp-bgdeco-cap"
        src={capArrowImg}
        alt=""
        aria-hidden="true"
        draggable={false}
      />

      <img
        className="alp-bgdeco alp-bgdeco-trophy"
        src={trophyImg}
        alt=""
        aria-hidden="true"
        draggable={false}
      />

      <img
        className="alp-bgdeco alp-bgdeco-book"
        src={bookImg}
        alt=""
        aria-hidden="true"
        draggable={false}
      />

      <img
        className="alp-bgdeco alp-bgdeco-bag"
        src={bagImg}
        alt=""
        aria-hidden="true"
        draggable={false}
      />

      <img
        className="alp-bgdeco alp-bgdeco-globe"
        src={globeImg}
        alt=""
        aria-hidden="true"
        draggable={false}
      />
    </div>
  );
};

export default LoginPage;

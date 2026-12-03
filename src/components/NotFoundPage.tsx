import React from "react";
import { useLocation, useNavigate } from "react-router-dom";

interface NotFoundPageProps {
  requestedUrl?: string;
  portal?: "admin" | "teacher" | "student";
}

const NotFoundPage: React.FC<NotFoundPageProps> = ({ portal = "admin" }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const displayPath = location.pathname;

  const portalLabels: Record<string, { label: string; home: string }> = {
    admin: { label: "Admin Portal", home: "/" },
    teacher: { label: "Teacher Portal", home: "/teacher-portal/dashboard" },
    student: { label: "Student Portal", home: "/student-portal/login" },
  };
  const { label: portalLabel, home: homeRoute } = portalLabels[portal];

  return (
    <>
      <style>{`
        .nf-page {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #f0f2f5;
          font-family: 'IBM Plex Sans', sans-serif;
          padding: 20px;
          box-sizing: border-box;
        }
        .nf-card {
          background: #ffffff;
          border-radius: 8px;
          box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);
          padding: 60px 40px;
          max-width: 600px;
          width: 100%;
          text-align: center;
          border: 1px solid #e2e8f0;
        }
        .nf-code {
          font-size: 96px;
          font-weight: 900;
          color: #0583ad;
          line-height: 1;
          margin-bottom: 20px;
          letter-spacing: -4px;
        }
        .nf-heading {
          font-size: 24px;
          font-weight: 700;
          color: #1e293b;
          margin: 0 0 12px 0;
        }
        .nf-desc {
          font-size: 14px;
          color: #475569;
          line-height: 1.6;
          margin: 0 0 24px 0;
        }
        .nf-url-box {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 4px;
          padding: 12px 16px;
          margin-bottom: 28px;
          text-align: left;
        }
        .nf-url-label {
          font-size: 11px;
          font-weight: 600;
          color: #94a3b8;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          display: block;
          margin-bottom: 6px;
        }
        .nf-url-code {
          font-size: 13px;
          color: #0583ad;
          font-family: 'IBM Plex Sans', monospace;
          background: rgba(5, 131, 173, 0.08);
          padding: 2px 8px;
          border-radius: 3px;
          word-break: break-all;
        }
        .nf-actions {
          display: flex;
          gap: 12px;
          justify-content: center;
          margin-bottom: 32px;
        }
        .nf-btn {
          padding: 10px 24px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
          border-radius: 4px;
          border: none;
          transition: all 0.2s ease;
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .nf-btn-primary {
          background: #0583ad;
          color: #ffffff;
        }
        .nf-btn-primary:hover {
          background: #056c8f;
        }
        .nf-btn-secondary {
          background: #ffffff;
          color: #1e293b;
          border: 1px solid #e2e8f0;
        }
        .nf-btn-secondary:hover {
          background: #f1f5f9;
        }
        .nf-footer {
          border-top: 1px solid #e2e8f0;
          padding-top: 20px;
          display: flex;
          justify-content: space-between;
          font-size: 12px;
          color: #94a3b8;
        }

        /* ─── RESPONSIVE MEDIA QUERIES ─── */
        @media (max-width: 640px) {
          .nf-card {
            padding: 40px 24px;
          }
          .nf-code {
            font-size: 72px;
            letter-spacing: -2px;
            margin-bottom: 16px;
          }
          .nf-heading {
            font-size: 20px;
          }
          .nf-desc {
            font-size: 13px;
          }
          .nf-actions {
            flex-direction: column;
            gap: 10px;
          }
          .nf-btn {
            width: 100%;
          }
          .nf-footer {
            flex-direction: column;
            gap: 8px;
            text-align: center;
            align-items: center;
          }
        }
      `}</style>

      <div className="nf-page">
        <div className="nf-card">
          {/* Error Code */}
          <div className="nf-code">404</div>

          {/* Heading */}
          <h1 className="nf-heading">Page Not Found</h1>

          {/* Description */}
          <p className="nf-desc">
            The page you are looking for might have been removed, had its name
            changed, or is temporarily unavailable.
          </p>

          {/* Requested URL */}
          <div className="nf-url-box">
            <span className="nf-url-label">Requested URL</span>
            <code className="nf-url-code">{displayPath}</code>
          </div>

          {/* Actions */}
          <div className="nf-actions">
            <button
              className="nf-btn nf-btn-primary"
              onClick={() => navigate(homeRoute)}
            >
              Go to {portalLabel}
            </button>
            <button
              className="nf-btn nf-btn-secondary"
              onClick={() => navigate(-1)}
            >
              Go Back
            </button>
          </div>

          {/* Footer */}
          <div className="nf-footer">
            <span>Medhavan Academia ERP • {portalLabel}</span>
            <span>{new Date().toLocaleDateString()}</span>
          </div>
        </div>
      </div>
    </>
  );
};

export default NotFoundPage;

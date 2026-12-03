import React, { useEffect, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import API_URL from '../../config/api';

const DEFAULT_SCHOOL = 'SUHANI ENGLISH BOARDING SCHOOL PVT. LTD.';
const CACHE_KEY = 'mob_cached_school_name';
const CACHE_LOGO_KEY = 'mob_cached_school_logo';
const DEFAULT_APP_VERSION = 'v1.0.5';

interface SplashOverlayProps {
  fading?: boolean;
}

export const SplashOverlay: React.FC<SplashOverlayProps> = ({ fading = false }) => {
  const [appVer, setAppVer] = useState(DEFAULT_APP_VERSION);
  // Instant offline render from cache
  const [schoolName, setSchoolName] = useState<string>(() => {
    try {
      return localStorage.getItem(CACHE_KEY) || DEFAULT_SCHOOL;
    } catch {
      return DEFAULT_SCHOOL;
    }
  });

  const [logoUrl, setLogoUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(CACHE_LOGO_KEY) || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    CapacitorApp.getInfo()
      .then(info => {
        if (info?.version) {
          setAppVer(`v${info.version}`);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/api/public/website/school-info`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          const name = (data.displayName || data.name || DEFAULT_SCHOOL).trim().toUpperCase();
          setSchoolName(name);
          try {
            localStorage.setItem(CACHE_KEY, name);
          } catch {
            /* quota */
          }

          if (data.logo) {
            const logo = data.logo as string;
            setLogoUrl(logo);
            try {
              localStorage.setItem(CACHE_LOGO_KEY, logo);
            } catch {
              /* quota */
            }
          }
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div
      className="mob-splash"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 99999,
        background: '#ffffff',
        pointerEvents: fading ? 'none' : 'auto',
        opacity: fading ? 0 : 1,
        transition: 'opacity 0.32s ease-out',
      }}
    >
      {/* Top: Logo + "WELCOME TO" + School Name */}
      <div className="mob-welcome-header">
        {logoUrl && (
          <img
            src={logoUrl}
            alt="School Logo"
            className="mob-splash-logo"
          />
        )}
        <span className="mob-welcome-sub">WELCOME TO</span>
        <h1 className="mob-welcome-school">{schoolName}</h1>
      </div>

      {/* Center: 3D Student & Teacher Illustration */}
      <div className="mob-welcome-center">
        <div className="mob-welcome-art-wrap">
          <img
            src="/mobile/Splash.png"
            alt={schoolName}
            className="mob-welcome-art"
          />
          <div className="mob-welcome-shadow" />
        </div>
      </div>

      {/* Bottom: Animated bouncing-dots loader + version tag */}
      <div className="mob-welcome-footer" aria-hidden="true">
        <div className="mob-splash-loader">
          <span className="mob-splash-dot" />
          <span className="mob-splash-dot" />
          <span className="mob-splash-dot" />
        </div>
        <span className="mob-splash-version">{appVer}</span>
      </div>
    </div>
  );
};

export default SplashOverlay;

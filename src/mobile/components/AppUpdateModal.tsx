import React, { useEffect, useState } from 'react';
import { ArrowUpCircle, ExternalLink } from 'lucide-react';
import { App as CapacitorApp } from '@capacitor/app';
import API_URL from '../../config/api';
import MobileButton from './MobileButton';

const compareVersions = (v1: string, v2: string): number => {
  const clean = (s: string) => s.replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const p1 = clean(v1);
  const p2 = clean(v2);
  const len = Math.max(p1.length, p2.length);
  for (let i = 0; i < len; i++) {
    const a = p1[i] || 0;
    const b = p2[i] || 0;
    if (a > b) return 1;
    if (a < b) return -1;
  }
  return 0;
};

export const AppUpdateModal: React.FC = () => {
  const [updateInfo, setUpdateInfo] = useState<{
    latestVersion: string;
    forceUpdate: boolean;
    playStoreUrl: string;
    releaseNotes?: string;
  } | null>(null);
  const [currentVersion, setCurrentVersion] = useState('1.0.5');
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;

    const check = async () => {
      try {
        let current = '1.0.5';
        try {
          const info = await CapacitorApp.getInfo();
          if (info?.version) current = info.version;
        } catch (_) {}
        if (active) setCurrentVersion(current);

        const res = await fetch(`${API_URL}/api/app-config/version`, {
          cache: 'no-store',
          signal: AbortSignal.timeout(4000),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.latestVersion && compareVersions(data.latestVersion, current) > 0) {
          if (active) {
            setUpdateInfo({
              latestVersion: data.latestVersion,
              forceUpdate: !!data.forceUpdate,
              playStoreUrl: data.playStoreUrl || 'https://play.google.com/store/apps/details?id=com.suhanitechnologies.suhanischool',
              releaseNotes: data.releaseNotes,
            });
          }
        }
      } catch (_) {}
    };

    void check();
    return () => { active = false; };
  }, []);

  if (!updateInfo || (dismissed && !updateInfo.forceUpdate)) return null;

  const handleOpenPlayStore = () => {
    const playStoreMarketUrl = 'market://details?id=com.suhanitechnologies.suhanischool';
    try {
      window.location.href = playStoreMarketUrl;
      setTimeout(() => {
        window.open(updateInfo.playStoreUrl, '_blank');
      }, 500);
    } catch (_) {
      window.open(updateInfo.playStoreUrl, '_blank');
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000002,
        background: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 20px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 380,
          background: '#ffffff',
          borderRadius: 22,
          padding: '24px 20px 20px',
          boxShadow: '0 25px 60px rgba(15, 23, 42, 0.3)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          boxSizing: 'border-box',
          animation: 'updateModalIn 0.25s cubic-bezier(0.34, 1.36, 0.64, 1)',
        }}
      >
        <div
          style={{
            width: 58,
            height: 58,
            borderRadius: 29,
            background: 'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%)',
            color: '#0284c7',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 14,
            boxShadow: '0 8px 20px rgba(2, 132, 199, 0.2)',
          }}
        >
          <ArrowUpCircle size={32} />
        </div>

        <h3 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
          Update Available
        </h3>

        <p style={{ margin: '0 0 4px', fontSize: 13, color: '#64748b', fontWeight: 600 }}>
          Version {updateInfo.latestVersion} is now live on Google Play Store
        </p>
        <p style={{ margin: '0 0 16px', fontSize: 12, color: '#94a3b8' }}>
          Your current version: v{currentVersion}
        </p>

        {updateInfo.releaseNotes && (
          <div
            style={{
              width: '100%',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              padding: '10px 12px',
              fontSize: 12.5,
              color: '#475569',
              textAlign: 'left',
              lineHeight: 1.4,
              marginBottom: 18,
            }}
          >
            <strong>What's New:</strong>
            <div style={{ marginTop: 4 }}>{updateInfo.releaseNotes}</div>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%' }}>
          <MobileButton
            variant="primary"
            fullWidth
            onClick={handleOpenPlayStore}
            leftIcon={<ExternalLink size={16} />}
          >
            Update on Play Store
          </MobileButton>

          {!updateInfo.forceUpdate && (
            <MobileButton
              variant="secondary"
              fullWidth
              onClick={() => setDismissed(true)}
            >
              Later
            </MobileButton>
          )}
        </div>
      </div>

      <style>{`
        @keyframes updateModalIn {
          from { transform: scale(0.9); opacity: 0; }
          to   { transform: scale(1);   opacity: 1; }
        }
      `}</style>
    </div>
  );
};

export default AppUpdateModal;

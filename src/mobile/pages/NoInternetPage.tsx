import React, { useState } from 'react';

interface NoInternetPageProps {
  /** Called when retry is requested — parent re-checks connectivity and clears offline state if connected */
  onRetry: () => Promise<void> | void;
}

const NoInternetPage: React.FC<NoInternetPageProps> = ({ onRetry }) => {
  const [checking, setChecking] = useState(false);

  const handleRetry = async () => {
    if (checking) return;
    setChecking(true);
    // Give a brief visual delay then call parent's onRetry which does the real check
    await new Promise(r => window.setTimeout(r, 400));
    await onRetry();
    // If onRetry didn't clear us (still showing), reset button
    setChecking(false);
  };

  return (
    <div className="mob-no-internet">
      {/* WiFi-off icon */}
      <div className="mob-no-internet__icon-wrap">
        <img
          src="/mobile/no-internet.png"
          alt="No internet"
          className="mob-no-internet__icon"
          draggable={false}
        />
      </div>

      {/* Heading */}
      <h2 className="mob-no-internet__title">No Internet Connection</h2>

      {/* Subtext */}
      <p className="mob-no-internet__desc">
        Please check your internet connection<br />and try again.
      </p>

      {/* Retry button */}
      <button
        className="mob-no-internet__btn"
        onClick={handleRetry}
        disabled={checking}
        aria-busy={checking}
      >
        {/* Spinning refresh icon */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={checking ? 'mob-no-internet__spin' : ''}
          aria-hidden="true"
        >
          <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
          <path d="M21 3v5h-5" />
          <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
          <path d="M8 16H3v5" />
        </svg>
        {checking ? 'Checking…' : 'Retry'}
      </button>
    </div>
  );
};

export default NoInternetPage;

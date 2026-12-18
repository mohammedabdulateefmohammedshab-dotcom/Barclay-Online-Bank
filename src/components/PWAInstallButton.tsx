import React, { useState } from 'react';
import { Download, Share, PlusSquare, X, Smartphone, MoreVertical } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'mobile';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
      return;
    }
    setShowGuide(true);
  };

  if (!isInstallable && !isIOS && !isAndroid) {
    return null;
  }

  return (
    <>
      {variant === 'mobile' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full py-2.5 px-3 rounded-md bg-[#0A2540] hover:bg-[#13385D] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4 text-sky-300" />
          <span>Install App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-md bg-[#102F4F] hover:bg-[#163D66] border border-[#1E466E] text-[11px] sm:text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          title="Install Barclay Online Bank App"
        >
          <Download className="w-3.5 h-3.5 text-sky-300" />
          <span>Install</span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 font-sans">
          <div className="w-full max-w-sm rounded-xl bg-white border border-[#E2E8F0] p-6 shadow-2xl text-[#1E293B]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#0A2540] text-white flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0A2540]">Install Barclay App</h3>
                  <p className="text-[11px] text-[#64748B]">
                    {isIOS ? 'iPhone & iPad (Safari)' : 'Android (Chrome)'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 rounded-md text-[#64748B] hover:text-[#0A2540] hover:bg-[#F4F6F9] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-3 text-xs text-[#334155]">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#E6F0FA] text-[#0052CC] font-bold flex items-center justify-center shrink-0 text-[11px]">
                    1
                  </span>
                  <span>
                    Open this page in <strong>Safari</strong> and tap the{' '}
                    <strong className="inline-flex items-center gap-1 text-[#0A2540]">
                      Share <Share className="w-3.5 h-3.5 inline" />
                    </strong>{' '}
                    button.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#E6F0FA] text-[#0052CC] font-bold flex items-center justify-center shrink-0 text-[11px]">
                    2
                  </span>
                  <span>
                    Tap{' '}
                    <strong className="inline-flex items-center gap-1 text-[#0A2540]">
                      Add to Home Screen <PlusSquare className="w-3.5 h-3.5 inline" />
                    </strong>{' '}
                    &rarr; <strong>Add</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#E6F0FA] text-[#0052CC] font-bold flex items-center justify-center shrink-0 text-[11px]">
                    3
                  </span>
                  <span>
                    Open the <strong>Barclay</strong> icon from your Home Screen and tap <strong>Allow</strong> for support reply notifications.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-xs text-[#334155]">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#E6F0FA] text-[#0052CC] font-bold flex items-center justify-center shrink-0 text-[11px]">
                    1
                  </span>
                  <span>
                    Tap the{' '}
                    <strong className="inline-flex items-center gap-0.5 text-[#0A2540]">
                      Menu <MoreVertical className="w-3.5 h-3.5 inline" />
                    </strong>{' '}
                    button in Chrome&apos;s top right corner.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#E6F0FA] text-[#0052CC] font-bold flex items-center justify-center shrink-0 text-[11px]">
                    2
                  </span>
                  <span>
                    Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#E6F0FA] text-[#0052CC] font-bold flex items-center justify-center shrink-0 text-[11px]">
                    3
                  </span>
                  <span>
                    Open the app from your Home Screen and tap <strong>Allow</strong> when asked for support notifications.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-lg bg-[#0A2540] hover:bg-[#13385D] py-2.5 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

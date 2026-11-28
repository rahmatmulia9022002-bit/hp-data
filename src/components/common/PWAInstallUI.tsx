import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Monitor,
  MoreVertical,
  Share,
  Share2,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { ModalSheet } from './UiComponents';

interface PWAInstallUIProps {
  onToast?: (message: string) => void;
}

type GuidePlatform = 'android' | 'ios' | 'desktop';

function getCleanAppUrl(): string {
  if (typeof window === 'undefined') return '/';
  return `${window.location.origin}/`;
}

export const PWAInstallModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onToast?: (message: string) => void;
}> = ({ open, onClose, onToast }) => {
  const { isInstallable, isIOS, isInIframe, isOfflineReady, install } = usePWAInstall();
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [platformTab, setPlatformTab] = useState<GuidePlatform>(() =>
    isIOS ? 'ios' : 'android',
  );

  const appUrl = useMemo(() => getCleanAppUrl(), []);
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    setPlatformTab(isIOS ? 'ios' : 'android');
  }, [isIOS]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    QRCode.toDataURL(appUrl, {
      width: 168,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [open, appUrl]);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      onToast?.('Link aplikasi disalin. Buka di Chrome / Safari untuk memasang.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast?.('Salin link dari address bar browser Anda.');
    }
  };

  const handleShareUrl = async () => {
    if (!canNativeShare) {
      await handleCopyUrl();
      return;
    }
    try {
      await navigator.share({
        title: 'Buku HP, Kontak & Rekap Kas',
        text: 'Buka dan pasang aplikasi Buku HP di HP Anda:',
        url: appUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const handleDirectInstall = async () => {
    const accepted = await install();
    if (accepted) {
      onClose();
      onToast?.('Aplikasi berhasil diunduh & dipasang ke perangkat.');
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="Unduh & Pasang Aplikasi"
      subtitle="Jalan layar penuh di HP & Laptop dan aktif offline"
      maxWidthClass="md:max-w-lg"
    >
      <div className="space-y-4">
        {/* App Identity Card */}
        <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#EFF6FF] border border-[#245EEA]/15">
          <img
            src="/pwa-192x192.png"
            alt="Ikon Buku HP"
            className="w-12 h-12 rounded-xl border border-white shadow-xs shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-slate-900 truncate">
              Buku HP, Kontak & Rekap Kas
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              {isOfflineReady
                ? 'Aplikasi siap offline — seluruh data tersimpan lokal di perangkat.'
                : 'Aplikasi web instalabel (PWA) untuk Android, iPhone, dan Desktop.'}
            </p>
          </div>
        </div>

        {/* One-Click Native Install CTA */}
        {isInstallable && (
          <button
            type="button"
            onClick={handleDirectInstall}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#245EEA] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Pasang Aplikasi Sekarang</span>
          </button>
        )}

        {/* Preview / Iframe Breakout Callout */}
        {isInIframe && !isInstallable && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2.5">
            <p className="font-bold text-amber-900">
              Buka di Tab Browser Penuh untuk Mengunduh
            </p>
            <p className="text-amber-800 leading-relaxed">
              Tombol pasang otomatis diblokir di dalam jendela pratinjau. Buka link aplikasi ini di tab baru <strong>Google Chrome</strong> atau <strong>Safari</strong>, lalu tombol install akan aktif.
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={appUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-[160px] min-h-[42px] px-3.5 py-2 rounded-xl bg-[#245EEA] hover:bg-[#1D4ED8] text-white font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Buka di Tab Baru</span>
              </a>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-amber-100/60 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#14804A]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Tersalin' : 'Salin Link'}</span>
              </button>
            </div>
          </div>
        )}

        {/* QR Code & Direct Link Sharing for Mobile */}
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center gap-3.5">
          {qrDataUrl ? (
            <div className="p-2 bg-white rounded-xl border border-slate-200 shrink-0">
              <img
                src={qrDataUrl}
                alt="QR Code Unduh Buku HP"
                className="w-28 h-28 block"
              />
            </div>
          ) : (
            <div className="w-28 h-28 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
              <Smartphone className="w-7 h-7 text-slate-400" />
            </div>
          )}
          <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
            <div>
              <p className="text-xs font-bold text-slate-900">
                Pindahkan & Pasang di HP
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                Scan QR di samping pakai kamera HP, atau kirim link aplikasi ini ke WhatsApp Anda untuk dibuka di Chrome / Safari HP.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1.5 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#14804A]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Link Tersalin' : 'Salin Link'}</span>
              </button>
              {canNativeShare && (
                <button
                  type="button"
                  onClick={handleShareUrl}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1.5 transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Bagikan Link</span>
                </button>
              )}
              {!isInIframe && (
                <a
                  href={appUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka Link</span>
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Platform Installation Instructions */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => setPlatformTab('android')}
              className={`min-h-[34px] px-2 rounded-lg text-xs font-semibold transition-colors ${
                platformTab === 'android'
                  ? 'bg-white text-[#245EEA] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Android
            </button>
            <button
              type="button"
              onClick={() => setPlatformTab('ios')}
              className={`min-h-[34px] px-2 rounded-lg text-xs font-semibold transition-colors ${
                platformTab === 'ios'
                  ? 'bg-white text-[#245EEA] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              iPhone / iPad
            </button>
            <button
              type="button"
              onClick={() => setPlatformTab('desktop')}
              className={`min-h-[34px] px-2 rounded-lg text-xs font-semibold transition-colors ${
                platformTab === 'desktop'
                  ? 'bg-white text-[#245EEA] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Laptop / PC
            </button>
          </div>

          {platformTab === 'android' && (
            <ol className="space-y-2 text-xs text-slate-700">
              <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="w-5 h-5 rounded-full bg-[#245EEA] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  Buka link aplikasi di browser <strong>Google Chrome</strong> Android (bukan di dalam jendela pratinjau).
                </span>
              </li>
              <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="w-5 h-5 rounded-full bg-[#245EEA] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  Ketuk tombol <strong>Pasang</strong> di banner atas, atau ketuk menu titik tiga{' '}
                  <MoreVertical className="w-3.5 h-3.5 inline text-slate-700" /> di pojok kanan atas Chrome.
                </span>
              </li>
              <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="w-5 h-5 rounded-full bg-[#245EEA] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <span>
                  Pilih <strong>Install aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>, lalu ketuk <strong>Install</strong>.
                </span>
              </li>
            </ol>
          )}

          {platformTab === 'ios' && (
            <ol className="space-y-2 text-xs text-slate-700">
              <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="w-5 h-5 rounded-full bg-[#245EEA] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  Buka link aplikasi di browser <strong>Safari</strong> pada iPhone atau iPad.
                </span>
              </li>
              <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="w-5 h-5 rounded-full bg-[#245EEA] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  Ketuk tombol <strong>Bagikan</strong> <Share className="w-3.5 h-3.5 inline text-slate-700" /> di bar bawah Safari.
                </span>
              </li>
              <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="w-5 h-5 rounded-full bg-[#245EEA] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <span>
                  Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong> dan ketuk <strong>Tambah</strong>.
                </span>
              </li>
            </ol>
          )}

          {platformTab === 'desktop' && (
            <ol className="space-y-2 text-xs text-slate-700">
              <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="w-5 h-5 rounded-full bg-[#245EEA] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  Buka link aplikasi ini di tab penuh <strong>Google Chrome</strong> atau <strong>Microsoft Edge</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="w-5 h-5 rounded-full bg-[#245EEA] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  Klik ikon <strong>Install</strong> <Monitor className="w-3.5 h-3.5 inline text-slate-700" /> di ujung kanan kotak alamat browser, atau klik tombol <strong>Install App</strong> di header aplikasi.
                </span>
              </li>
            </ol>
          )}
        </div>

        <div className="pt-1 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </ModalSheet>
  );
};

export const PWAInstallButton: React.FC<PWAInstallUIProps> = ({ onToast }) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        onToast?.('Aplikasi berhasil diunduh & dipasang.');
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#245EEA] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors shrink-0 whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5" />
        <span>{isInstallable ? 'Install App' : 'Unduh Aplikasi'}</span>
      </button>

      <PWAInstallModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        onToast={onToast}
      />
    </>
  );
};

export const AndroidInstallBanner: React.FC<PWAInstallUIProps> = ({ onToast }) => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem('pwa_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });

  if (isInstalled || dismissed) {
    return null;
  }

  const appUrl = getCleanAppUrl();

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem('pwa_banner_dismissed', '1');
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <>
      <div className="mb-3.5 bg-white border border-[#245EEA]/25 rounded-2xl p-3 sm:p-3.5 shadow-xs flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <img
            src="/pwa-192x192.png"
            alt="Ikon Buku HP"
            className="w-10 h-10 rounded-xl shrink-0 border border-slate-200"
          />
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
              {isInstallable
                ? 'Pasang Aplikasi Buku HP'
                : isInIframe
                  ? 'Siap Diunduh ke HP & Laptop'
                  : isIOS
                    ? 'Pasang Buku HP di iPhone / iPad'
                    : 'Pasang Buku HP ke Layar Utama'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {isInstallable
                ? 'Unduh langsung ke perangkat untuk akses cepat & mode offline'
                : isInIframe
                  ? 'Buka di tab browser penuh atau scan QR untuk memasang aplikasi'
                  : 'Tambahkan ke layar utama agar berjalan layar penuh & offline'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          {isInstallable ? (
            <button
              type="button"
              onClick={async () => {
                const ok = await install();
                if (ok) {
                  onToast?.('Aplikasi berhasil diunduh & dipasang.');
                }
              }}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#245EEA] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Pasang</span>
            </button>
          ) : (
            <>
              {isInIframe && (
                <a
                  href={appUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#245EEA] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka Tab Baru</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(true)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  isInIframe
                    ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    : 'bg-[#245EEA] hover:bg-[#1D4ED8] text-white'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Cara Unduh</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Tutup banner pemasangan"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <PWAInstallModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        onToast={onToast}
      />
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-6 left-4 z-40 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-3 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Mode Offline — Data lokal tetap aktif</span>
    </div>
  );
};

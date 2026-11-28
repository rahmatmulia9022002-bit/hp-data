import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Smartphone, Users, Wallet } from 'lucide-react';
import { AppDatabase } from './types/models';
import { loadDatabase, saveDatabase } from './db/database';
import { HargaHpTab } from './components/harga/HargaHpTab';
import { KontakTab } from './components/kontak/KontakTab';
import { RekapKasTab } from './components/rekap/RekapKasTab';
import {
  AndroidInstallBanner,
  OfflineIndicator,
  PWAInstallButton,
} from './components/common/PWAInstallUI';

type MainTab = 'harga' | 'kontak' | 'rekap';

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('harga');
  const [db, setDb] = useState<AppDatabase | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    loadDatabase().then((loaded) => {
      if (mounted) setDb(loaded);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleUpdateDb = useCallback(
    (updater: (prev: AppDatabase) => AppDatabase, toastMsg?: string) => {
      setDb((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        void saveDatabase(next);
        return next;
      });
      if (toastMsg) setToast(toastMsg);
    },
    [],
  );

  const navItems: { id: MainTab; label: string; icon: React.ReactNode }[] = [
    { id: 'harga', label: 'Harga HP', icon: <Smartphone className="w-5 h-5" /> },
    { id: 'kontak', label: 'Kontak & Aktivitas', icon: <Users className="w-5 h-5" /> },
    { id: 'rekap', label: 'Rekap & Kas', icon: <Wallet className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-dvh bg-[#F5F7FB] text-slate-900 flex flex-col">
      {/* Compact Sticky Header */}
      <header className="sticky top-0 z-30 h-13 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto h-full px-4 md:px-6 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#245EEA] text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <span className="font-display text-sm sm:text-base font-bold tracking-tight text-slate-900 truncate">
              Buku HP, Kontak & Rekap Kas
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Desktop 3-Tab Navigation */}
            <nav className="hidden md:flex items-center gap-1 p-1 bg-[#F5F7FB] border border-slate-200 rounded-xl shrink-0">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`min-h-[36px] px-4 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-white text-[#245EEA] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <PWAInstallButton onToast={setToast} />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-4 md:px-6 pt-4 pb-24 md:pb-8">
        <AndroidInstallBanner onToast={setToast} />
        {!db ? (
          <div className="py-20 text-center text-sm text-slate-500">
            Memuat data lokal...
          </div>
        ) : (
          <>
            {activeTab === 'harga' && <HargaHpTab db={db} onUpdateDb={handleUpdateDb} />}
            {activeTab === 'kontak' && <KontakTab db={db} onUpdateDb={handleUpdateDb} />}
            {activeTab === 'rekap' && <RekapKasTab db={db} onUpdateDb={handleUpdateDb} />}
          </>
        )}
      </main>

      <OfflineIndicator />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      {/* Mobile Fixed 3-Tab Bottom Navigation */}
      <nav
        aria-label="Navigasi Utama"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200"
      >
        <div className="grid grid-cols-3 items-center h-[60px] px-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                  active ? 'text-[#245EEA]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {item.icon}
                <span className={`text-[11px] leading-tight whitespace-nowrap ${active ? 'font-bold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

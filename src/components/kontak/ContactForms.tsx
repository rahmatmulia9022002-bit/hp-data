import React, { useEffect, useRef, useState } from 'react';
import { Download, FileJson, FileSpreadsheet, Upload } from 'lucide-react';
import {
  ActivityLog,
  ActivityType,
  AppDatabase,
  Contact,
  ContactCategory,
  RelationshipStatus,
} from '../../types/models';
import { safeLong, todayDateStr } from '../../utils/format';
import { contactsToVcf, downloadTextFile, parseVcfToContacts } from '../../utils/vcf';
import { ModalSheet, RupiahInput } from '../common/UiComponents';

interface ContactFormModalProps {
  open: boolean;
  onClose: () => void;
  editingContact: Contact | null;
  onSave: (payload: Omit<Contact, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

export const ContactFormModal: React.FC<ContactFormModalProps> = ({
  open,
  onClose,
  editingContact,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ContactCategory>(ContactCategory.CUSTOMER);
  const [phonePrimary, setPhonePrimary] = useState('');
  const [phoneAlt, setPhoneAlt] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [source, setSource] = useState('');
  const [status, setStatus] = useState<RelationshipStatus>(RelationshipStatus.ACTIVE);
  const [tagsRaw, setTagsRaw] = useState('');
  const [notes, setNotes] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [reminderNote, setReminderNote] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(editingContact?.name ?? '');
    setCategory(editingContact?.category ?? ContactCategory.CUSTOMER);
    setPhonePrimary(editingContact?.phonePrimary ?? '');
    setPhoneAlt(editingContact?.phoneAlt ?? '');
    setCity(editingContact?.city ?? '');
    setAddress(editingContact?.address ?? '');
    setSource(editingContact?.source ?? 'WhatsApp');
    setStatus(editingContact?.status ?? RelationshipStatus.ACTIVE);
    setTagsRaw(editingContact?.tags.join(', ') ?? '');
    setNotes(editingContact?.notes ?? '');
    setReminderDate(editingContact?.reminderDate ?? '');
    setReminderNote(editingContact?.reminderNote ?? '');
  }, [open, editingContact]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phonePrimary.trim()) return;
    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    onSave({
      name: name.trim(),
      category,
      phonePrimary: phonePrimary.trim(),
      phoneAlt: phoneAlt.trim() || undefined,
      city: city.trim() || 'Indonesia',
      address: address.trim() || undefined,
      source: source.trim() || 'Langsung',
      status,
      tags,
      notes: notes.trim() || undefined,
      reminderDate: reminderDate || undefined,
      reminderNote: reminderNote.trim() || undefined,
      lastContactedAt: editingContact?.lastContactedAt,
    });
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={editingContact ? 'Edit Kontak' : 'Tambah Kontak Baru'}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Nama Lengkap / Toko <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="Contoh: Andi Pratama"
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kategori</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ContactCategory)}
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:border-[#245EEA]"
            >
              {Object.values(ContactCategory).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Status Hubungan
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as RelationshipStatus)}
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:border-[#245EEA]"
            >
              {Object.values(RelationshipStatus).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nomor Utama / WA <span className="text-red-500">*</span>
            </label>
            <input
              type="tel"
              value={phonePrimary}
              onChange={(e) => setPhonePrimary(e.target.value)}
              required
              placeholder="0812..."
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nomor Alternatif
            </label>
            <input
              type="tel"
              value={phoneAlt}
              onChange={(e) => setPhoneAlt(e.target.value)}
              placeholder="Opsional"
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kota / Area</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Jakarta Selatan"
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Sumber Kontak</label>
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="WhatsApp, OLX, Referensi..."
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Alamat Lengkap</label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Opsional"
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Tag (pisahkan dengan koma)
          </label>
          <input
            type="text"
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
            placeholder="Contoh: iPhone, COD Jakarta, Reseller"
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
          />
        </div>

        <div className="p-3.5 rounded-xl bg-[#F5F7FB] border border-slate-200 space-y-2.5">
          <p className="text-xs font-bold text-slate-800">Jadwal Pengingat Follow-up (Opsional)</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="date"
              value={reminderDate}
              onChange={(e) => setReminderDate(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
            />
            <input
              type="text"
              value={reminderNote}
              onChange={(e) => setReminderNote(e.target.value)}
              placeholder="Catatan pengingat..."
              className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Catatan</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Preferensi tipe HP, metode bayar, dll..."
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#245EEA] text-white text-sm font-semibold hover:bg-[#1D4ED8]"
          >
            Simpan Kontak
          </button>
        </div>
      </form>
    </ModalSheet>
  );
};

interface ActivityFormModalProps {
  open: boolean;
  onClose: () => void;
  contacts: Contact[];
  defaultContactId?: string;
  onSave: (payload: Omit<ActivityLog, 'id' | 'createdAt'>) => void;
}

export const ActivityFormModal: React.FC<ActivityFormModalProps> = ({
  open,
  onClose,
  contacts,
  defaultContactId,
  onSave,
}) => {
  const [contactId, setContactId] = useState('');
  const [type, setType] = useState<ActivityType>(ActivityType.FOLLOW_UP);
  const [phoneTitle, setPhoneTitle] = useState('');
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(todayDateStr());
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    setContactId(defaultContactId || contacts[0]?.id || '');
    setType(ActivityType.FOLLOW_UP);
    setPhoneTitle('');
    setAmount(0);
    setDate(todayDateStr());
    setNotes('');
  }, [open, defaultContactId, contacts]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const c = contacts.find((x) => x.id === contactId);
    if (!c || !notes.trim()) return;
    onSave({
      contactId: c.id,
      contactName: c.name,
      type,
      phoneTitle: phoneTitle.trim() || undefined,
      amount: safeLong(amount) > 0 ? safeLong(amount) : undefined,
      date,
      notes: notes.trim(),
    });
  };

  return (
    <ModalSheet open={open} onClose={onClose} title="Catat Aktivitas Jual Beli / Komunikasi">
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Kontak <span className="text-red-500">*</span>
          </label>
          <select
            value={contactId}
            onChange={(e) => setContactId(e.target.value)}
            required
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:border-[#245EEA]"
          >
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.category})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Jenis Aktivitas
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as ActivityType)}
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:border-[#245EEA]"
            >
              {Object.values(ActivityType).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tanggal</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:border-[#245EEA]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Unit HP Terkait (Opsional)
          </label>
          <input
            type="text"
            value={phoneTitle}
            onChange={(e) => setPhoneTitle(e.target.value)}
            placeholder="Contoh: iPhone 15 Pro 256GB"
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
          />
        </div>

        <RupiahInput
          id="activity-amount"
          label="Nominal Kesepakatan / Penawaran (Opsional)"
          value={amount}
          onChange={setAmount}
          placeholder="0"
        />

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Catatan Aktivitas <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            required
            placeholder="Ringkasan negosiasi, kondisi yang dicek, atau hasil follow-up..."
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#245EEA] text-white text-sm font-semibold hover:bg-[#1D4ED8]"
          >
            Simpan Aktivitas
          </button>
        </div>
      </form>
    </ModalSheet>
  );
};

interface BackupVcfModalProps {
  open: boolean;
  onClose: () => void;
  db: AppDatabase;
  onRestoreJson: (incoming: Partial<AppDatabase>, mode: 'merge' | 'replace') => void;
  onImportVcfContacts: (contacts: Contact[]) => void;
}

export const BackupVcfModal: React.FC<BackupVcfModalProps> = ({
  open,
  onClose,
  db,
  onRestoreJson,
  onImportVcfContacts,
}) => {
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const vcfInputRef = useRef<HTMLInputElement>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [vcfExportCategory, setVcfExportCategory] = useState<'ALL' | ContactCategory>('ALL');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleDownloadJson = () => {
    const filename = `backup-buku-hp-${todayDateStr()}.json`;
    downloadTextFile(filename, JSON.stringify(db, null, 2), 'application/json');
    setStatusMsg(`File ${filename} berhasil diunduh.`);
  };

  const handleJsonUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<AppDatabase>;
        onRestoreJson(parsed, restoreMode);
        setStatusMsg(
          restoreMode === 'merge'
            ? 'Data JSON berhasil digabungkan ke database.'
            : 'Seluruh data berhasil diganti dari file JSON.',
        );
      } catch {
        setStatusMsg('Gagal membaca file JSON. Pastikan format backup valid.');
      }
      if (jsonInputRef.current) jsonInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  const handleExportVcf = () => {
    const target =
      vcfExportCategory === 'ALL'
        ? db.contacts
        : db.contacts.filter((c) => c.category === vcfExportCategory);
    if (target.length === 0) {
      setStatusMsg('Tidak ada kontak pada kategori yang dipilih.');
      return;
    }
    const vcf = contactsToVcf(target);
    const suffix =
      vcfExportCategory === 'ALL'
        ? 'semua'
        : vcfExportCategory.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const filename = `kontak-${suffix}-${todayDateStr()}.vcf`;
    downloadTextFile(filename, vcf, 'text/vcard;charset=utf-8');
    setStatusMsg(`${target.length} kontak diekspor ke ${filename}.`);
  };

  const handleVcfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseVcfToContacts(String(reader.result));
      if (parsed.length === 0) {
        setStatusMsg('Tidak ditemukan kontak valid di dalam file VCF.');
      } else {
        onImportVcfContacts(parsed);
        setStatusMsg(`${parsed.length} kontak berhasil diimpor dari VCF.`);
      }
      if (vcfInputRef.current) vcfInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="Backup JSON & Ekspor/Impor VCF"
      subtitle="Cadangkan seluruh data aplikasi atau bagikan kontak dalam format vCard (.vcf)."
    >
      <div className="space-y-5">
        {statusMsg && (
          <div className="p-3 rounded-xl bg-[#14804A]/10 border border-[#14804A]/20 text-xs font-semibold text-[#14804A]">
            {statusMsg}
          </div>
        )}

        {/* JSON Backup & Restore */}
        <section className="p-4 rounded-2xl border border-slate-200 bg-[#F5F7FB] space-y-3">
          <div className="flex items-center gap-2">
            <FileJson className="w-4 h-4 text-[#245EEA]" />
            <h3 className="text-sm font-bold text-slate-900">Backup & Pulihkan Data (JSON)</h3>
          </div>
          <p className="text-xs text-slate-600">
            Mencakup katalog HP, reseller, penawaran, histori harga, kontak, aktivitas, penjualan, biaya operasional, dan buku kas.
          </p>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#245EEA] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Backup JSON Lengkap</span>
          </button>

          <div className="pt-2 border-t border-slate-200 space-y-2.5">
            <p className="text-xs font-semibold text-slate-700">Mode Pemulihan JSON:</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRestoreMode('merge')}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                  restoreMode === 'merge'
                    ? 'bg-white border-[#245EEA] text-[#245EEA]'
                    : 'bg-white/60 border-slate-200 text-slate-600'
                }`}
              >
                Gabungkan Data
              </button>
              <button
                type="button"
                onClick={() => setRestoreMode('replace')}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                  restoreMode === 'replace'
                    ? 'bg-white border-red-500 text-red-600'
                    : 'bg-white/60 border-slate-200 text-slate-600'
                }`}
              >
                Ganti Semua Data
              </button>
            </div>

            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleJsonUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>Pilih File Backup (.json)</span>
            </button>
          </div>
        </section>

        {/* VCF Export & Import */}
        <section className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#14804A]" />
            <h3 className="text-sm font-bold text-slate-900">Ekspor & Impor Kontak (.vcf)</h3>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={vcfExportCategory}
              onChange={(e) => setVcfExportCategory(e.target.value as 'ALL' | ContactCategory)}
              className="flex-1 min-h-[44px] px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white focus:outline-none focus:border-[#245EEA]"
            >
              <option value="ALL">Semua Kontak ({db.contacts.length})</option>
              {Object.values(ContactCategory).map((c) => (
                <option key={c} value={c}>
                  {c} ({db.contacts.filter((x) => x.category === c).length})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleExportVcf}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#14804A] hover:bg-[#106B3E] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Ekspor VCF</span>
            </button>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <input
              ref={vcfInputRef}
              type="file"
              accept=".vcf,text/vcard"
              onChange={handleVcfUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => vcfInputRef.current?.click()}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>Impor Kontak dari File .vcf</span>
            </button>
          </div>
        </section>
      </div>
    </ModalSheet>
  );
};

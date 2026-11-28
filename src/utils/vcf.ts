import { Contact, ContactCategory, RelationshipStatus } from '../types/models';
import { createId } from './format';

function escapeVcf(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function unescapeVcf(value: string): string {
  return value
    .replace(/\\n/gi, '\n')
    .replace(/\\;/g, ';')
    .replace(/\\,/g, ',')
    .replace(/\\\\/g, '\\')
    .trim();
}

export function contactsToVcf(contacts: Contact[]): string {
  return contacts
    .map((c) => {
      const lines: string[] = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${escapeVcf(c.name)}`,
        `N:;${escapeVcf(c.name)};;;`,
        `TEL;TYPE=CELL,VOICE:${c.phonePrimary}`,
      ];
      if (c.phoneAlt) {
        lines.push(`TEL;TYPE=WORK,VOICE:${c.phoneAlt}`);
      }
      if (c.city || c.address) {
        const addr = c.address || '';
        const city = c.city || '';
        lines.push(`ADR;TYPE=HOME:;;${escapeVcf(addr)};${escapeVcf(city)};;;Indonesia`);
      }
      lines.push(`CATEGORIES:${escapeVcf(c.category)}`);
      const noteParts = [
        c.status ? `Status: ${c.status}` : '',
        c.source ? `Sumber: ${c.source}` : '',
        c.tags.length > 0 ? `Tag: ${c.tags.join(', ')}` : '',
        c.notes || '',
      ].filter(Boolean);
      if (noteParts.length > 0) {
        lines.push(`NOTE:${escapeVcf(noteParts.join(' | '))}`);
      }
      lines.push('END:VCARD');
      return lines.join('\r\n');
    })
    .join('\r\n');
}

export function parseVcfToContacts(vcfContent: string): Contact[] {
  const normalized = vcfContent.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
  const blocks = normalized.split(/BEGIN:VCARD/i).slice(1);
  const now = new Date().toISOString();
  const imported: Contact[] = [];

  for (const block of blocks) {
    const endIdx = block.search(/END:VCARD/i);
    const body = endIdx >= 0 ? block.slice(0, endIdx) : block;
    const lines = body
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    let name = '';
    const phones: string[] = [];
    let city = '';
    let address = '';
    let category = ContactCategory.OTHER;
    let notes = '';

    for (const line of lines) {
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;
      const keyPart = line.slice(0, colonIdx).toUpperCase();
      const rawVal = line.slice(colonIdx + 1);
      const key = keyPart.split(';')[0];

      if (key === 'FN') {
        name = unescapeVcf(rawVal);
      } else if (key === 'N' && !name) {
        const parts = rawVal.split(';').map(unescapeVcf).filter(Boolean);
        if (parts.length > 0) name = parts.join(' ');
      } else if (key === 'TEL') {
        const cleaned = rawVal.trim();
        if (cleaned) phones.push(cleaned);
      } else if (key === 'ADR') {
        const parts = rawVal.split(';');
        if (parts[2]) address = unescapeVcf(parts[2]);
        if (parts[3]) city = unescapeVcf(parts[3]);
      } else if (key === 'CATEGORIES') {
        const catStr = unescapeVcf(rawVal).toLowerCase();
        if (catStr.includes('pelanggan')) category = ContactCategory.CUSTOMER;
        else if (catStr.includes('penjual') || catStr.includes('supplier')) category = ContactCategory.SUPPLIER;
        else if (catStr.includes('reseller')) category = ContactCategory.RESELLER;
        else if (catStr.includes('teman') || catStr.includes('kenalan')) category = ContactCategory.FRIEND;
      } else if (key === 'NOTE') {
        notes = unescapeVcf(rawVal);
      }
    }

    if (!name && phones.length === 0) continue;

    imported.push({
      id: createId('ctc'),
      name: name || phones[0],
      category,
      phonePrimary: phones[0] || '',
      phoneAlt: phones[1] || undefined,
      city: city || 'Belum diisi',
      address: address || undefined,
      source: 'Impor VCF',
      status: RelationshipStatus.ACTIVE,
      tags: ['Impor VCF'],
      notes: notes || undefined,
      createdAt: now,
      updatedAt: now,
    });
  }

  return imported;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

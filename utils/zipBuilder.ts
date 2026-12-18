/**
 * Zero-dependency PKZIP (Store mode, method 0) archive builder with IEEE CRC-32.
 * Works identically in browser and Node.js test environments.
 */

export interface ZipEntryInput {
  name: string;
  data: string | Uint8Array;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

const textEncoder = new TextEncoder();

function toBytes(data: string | Uint8Array): Uint8Array {
  return typeof data === 'string' ? textEncoder.encode(data) : data;
}

function writeU16(view: DataView, offset: number, val: number) {
  view.setUint16(offset, val & 0xffff, true);
}

function writeU32(view: DataView, offset: number, val: number) {
  view.setUint32(offset, val >>> 0, true);
}

export function buildZipArchive(entries: ZipEntryInput[]): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((Math.floor(now.getSeconds() / 2)) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const entry of entries) {
    const cleanName = entry.name.replace(/^\/+/, '');
    const nameBytes = textEncoder.encode(cleanName);
    const dataBytes = toBytes(entry.data);
    const checksum = crc32(dataBytes);
    const size = dataBytes.length;

    // Local file header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lhView = new DataView(localHeader.buffer);
    writeU32(lhView, 0, 0x04034b50); // signature
    writeU16(lhView, 4, 20);         // version needed
    writeU16(lhView, 6, 0x0800);     // UTF-8 filename flag
    writeU16(lhView, 8, 0);          // compression: store
    writeU16(lhView, 10, dosTime);
    writeU16(lhView, 12, dosDate);
    writeU32(lhView, 14, checksum);
    writeU32(lhView, 18, size);
    writeU32(lhView, 22, size);
    writeU16(lhView, 26, nameBytes.length);
    writeU16(lhView, 28, 0);         // extra length
    localHeader.set(nameBytes, 30);

    // Central directory header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cdView = new DataView(centralHeader.buffer);
    writeU32(cdView, 0, 0x02014b50); // signature
    writeU16(cdView, 4, 20);         // version made by
    writeU16(cdView, 6, 20);         // version needed
    writeU16(cdView, 8, 0x0800);     // UTF-8 filename flag
    writeU16(cdView, 10, 0);         // store
    writeU16(cdView, 12, dosTime);
    writeU16(cdView, 14, dosDate);
    writeU32(cdView, 16, checksum);
    writeU32(cdView, 20, size);
    writeU32(cdView, 24, size);
    writeU16(cdView, 28, nameBytes.length);
    writeU16(cdView, 30, 0);         // extra
    writeU16(cdView, 32, 0);         // comment
    writeU16(cdView, 34, 0);         // disk start
    writeU16(cdView, 36, 0);         // internal attr
    writeU32(cdView, 38, 0);         // external attr
    writeU32(cdView, 42, offset);    // local header offset
    centralHeader.set(nameBytes, 46);

    localParts.push(localHeader, dataBytes);
    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  writeU32(eocdView, 0, 0x06054b50);
  writeU16(eocdView, 4, 0);
  writeU16(eocdView, 6, 0);
  writeU16(eocdView, 8, entries.length);
  writeU16(eocdView, 10, entries.length);
  writeU32(eocdView, 12, centralSize);
  writeU32(eocdView, 16, offset);
  writeU16(eocdView, 20, 0);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.length;
  }
  out.set(eocd, pos);
  return out;
}

export function downloadZipArchive(filename: string, entries: ZipEntryInput[]): void {
  if (typeof window === 'undefined') return;
  const bytes = buildZipArchive(entries);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.zip') ? filename : `${filename}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

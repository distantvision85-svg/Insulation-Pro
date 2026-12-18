import { crc32 } from './zipBuilder';

/**
 * Zero-dependency PKZIP (Store mode, method 0) archive reader.
 * Pairs with utils/zipBuilder.ts for 1-tap full portable backup restore.
 */

export interface ZipExtractedEntry {
  name: string;
  data: Uint8Array;
}

const textDecoder = new TextDecoder('utf-8');

export function readZipArchive(bytes: Uint8Array): ZipExtractedEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entries: ZipExtractedEntry[] = [];
  let offset = 0;

  while (offset + 30 <= bytes.length) {
    const sig = view.getUint32(offset, true);
    if (sig !== 0x04034b50) {
      // Reached Central Directory (0x02014b50) or end of local headers
      break;
    }
    const compression = view.getUint16(offset + 8, true);
    const expectedCrc = view.getUint32(offset + 14, true);
    const compressedSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);

    const nameStart = offset + 30;
    const dataStart = nameStart + nameLen + extraLen;
    const dataEnd = dataStart + compressedSize;

    if (dataEnd > bytes.length) {
      throw new Error('Corrupted ZIP archive: truncated entry payload.');
    }

    const name = textDecoder.decode(bytes.subarray(nameStart, nameStart + nameLen));
    if (compression !== 0) {
      throw new Error(`Unsupported ZIP compression method (${compression}) on "${name}". Export backups from Insulation Pro to restore.`);
    }

    const data = bytes.slice(dataStart, dataEnd);
    if (expectedCrc !== 0 && crc32(data) !== expectedCrc) {
      throw new Error(`Corrupted ZIP entry "${name}": CRC-32 checksum mismatch.`);
    }
    entries.push({ name, data });
    offset = dataEnd;
  }

  return entries;
}

export function decodeZipEntryText(entry: ZipExtractedEntry): string {
  return textDecoder.decode(entry.data);
}

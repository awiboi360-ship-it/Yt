export interface ZipEntry {
  path: string;
  content: string;
}

const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[i] = c >>> 0;
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeU16(view: DataView, offset: number, value: number) {
  view.setUint16(offset, value, true);
}

function writeU32(view: DataView, offset: number, value: number) {
  view.setUint32(offset, value, true);
}

/**
 * Creates a standard uncompressed (STORE) ZIP archive Blob purely in memory.
 */
export function buildZipBlob(entries: ZipEntry[]): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.path);
    const dataBytes = encoder.encode(entry.content);
    const crc = crc32(dataBytes);

    // Local file header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lh = new DataView(localHeader.buffer);
    writeU32(lh, 0, 0x04034b50); // signature
    writeU16(lh, 4, 20); // version needed
    writeU16(lh, 6, 0x0800); // UTF-8 filename flag
    writeU16(lh, 8, 0); // STORE (no compression)
    writeU16(lh, 10, 0); // mod time
    writeU16(lh, 12, 0x5421); // mod date
    writeU32(lh, 14, crc);
    writeU32(lh, 18, dataBytes.length);
    writeU32(lh, 22, dataBytes.length);
    writeU16(lh, 26, nameBytes.length);
    writeU16(lh, 28, 0); // extra length
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central directory header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const ch = new DataView(centralHeader.buffer);
    writeU32(ch, 0, 0x02014b50); // signature
    writeU16(ch, 4, 20); // version made by
    writeU16(ch, 6, 20); // version needed
    writeU16(ch, 8, 0x0800); // UTF-8 flag
    writeU16(ch, 10, 0); // STORE
    writeU16(ch, 12, 0); // mod time
    writeU16(ch, 14, 0x5421); // mod date
    writeU32(ch, 16, crc);
    writeU32(ch, 20, dataBytes.length);
    writeU32(ch, 24, dataBytes.length);
    writeU16(ch, 28, nameBytes.length);
    writeU16(ch, 30, 0); // extra length
    writeU16(ch, 32, 0); // comment length
    writeU16(ch, 34, 0); // disk number
    writeU16(ch, 36, 0); // internal attrs
    writeU32(ch, 38, 0); // external attrs
    writeU32(ch, 42, offset); // relative offset
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const endRecord = new Uint8Array(22);
  const er = new DataView(endRecord.buffer);
  writeU32(er, 0, 0x06054b50);
  writeU16(er, 4, 0);
  writeU16(er, 6, 0);
  writeU16(er, 8, entries.length);
  writeU16(er, 10, entries.length);
  writeU32(er, 12, centralSize);
  writeU32(er, 16, offset);
  writeU16(er, 20, 0);

  const parts = [...localParts, ...centralParts, endRecord];
  const totalLength = parts.reduce((sum, part) => sum + part.byteLength, 0);
  const outputBuffer = new ArrayBuffer(totalLength);
  const output = new Uint8Array(outputBuffer);
  let writeOffset = 0;
  for (const part of parts) {
    output.set(part, writeOffset);
    writeOffset += part.byteLength;
  }

  return new Blob([outputBuffer], {
    type: 'application/zip',
  });
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

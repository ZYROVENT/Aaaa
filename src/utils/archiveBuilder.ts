export interface ArchiveEntry {
  path: string;
  content: string;
}

const textEncoder = new TextEncoder();

function writeAscii(buf: Uint8Array, offset: number, str: string, maxLen: number): void {
  const bytes = textEncoder.encode(str);
  const len = Math.min(bytes.length, maxLen);
  buf.set(bytes.subarray(0, len), offset);
}

function writeOctal(buf: Uint8Array, offset: number, val: number, width: number): void {
  const oct = Math.max(0, Math.floor(val)).toString(8).padStart(width - 1, '0');
  writeAscii(buf, offset, oct.slice(-(width - 1)), width - 1);
  buf[offset + width - 1] = 0;
}

/**
 * Construye un archivo .tar POSIX USTAR válido (sin compresión, compatible con 7-Zip, ZArchiver, WinRAR y Linux).
 */
export function buildTarBytes(entries: ArchiveEntry[]): Uint8Array<ArrayBuffer> {
  const chunks: Uint8Array[] = [];
  const nowSec = Math.floor(Date.now() / 1000);

  for (const entry of entries) {
    const cleanPath = entry.path.replace(/^\/+/, '');
    const data = textEncoder.encode(entry.content);
    const header = new Uint8Array(512);

    // Split into prefix + name if needed (> 100 chars)
    let namePart = cleanPath;
    let prefixPart = '';
    if (cleanPath.length > 99) {
      const idx = cleanPath.lastIndexOf('/');
      if (idx > 0) {
        prefixPart = cleanPath.slice(0, idx);
        namePart = cleanPath.slice(idx + 1);
      }
    }

    writeAscii(header, 0, namePart, 100);
    writeOctal(header, 100, 0o644, 8);
    writeOctal(header, 108, 0, 8);
    writeOctal(header, 116, 0, 8);
    writeOctal(header, 124, data.length, 12);
    writeOctal(header, 136, nowSec, 12);
    // Checksum field filled with spaces during computation
    header.fill(0x20, 148, 156);
    header[156] = '0'.charCodeAt(0); // regular file
    writeAscii(header, 257, 'ustar', 6);
    header[262] = 0;
    header[263] = '0'.charCodeAt(0);
    header[264] = '0'.charCodeAt(0);
    if (prefixPart) {
      writeAscii(header, 345, prefixPart, 155);
    }

    let sum = 0;
    for (let i = 0; i < 512; i++) sum += header[i];
    const chk = sum.toString(8).padStart(6, '0');
    writeAscii(header, 148, chk, 6);
    header[154] = 0;
    header[155] = 0x20;

    chunks.push(header);
    if (data.length > 0) {
      chunks.push(data);
      const rem = data.length % 512;
      if (rem !== 0) {
        chunks.push(new Uint8Array(512 - rem));
      }
    }
  }

  // Two 512-byte zero blocks mark EOF
  chunks.push(new Uint8Array(1024));

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(new ArrayBuffer(totalLen));
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

export function buildTarBlob(entries: ArchiveEntry[]): Blob {
  return new Blob([buildTarBytes(entries)], { type: 'application/x-tar' });
}

/**
 * Comprime bytes TAR a formato .tar.gz en memoria usando CompressionStream nativa del navegador.
 */
export async function buildTarGzBlob(entries: ArchiveEntry[]): Promise<Blob> {
  const tarBytes = buildTarBytes(entries);
  if (typeof CompressionStream !== 'undefined') {
    const stream = new Blob([tarBytes])
      .stream()
      .pipeThrough(new CompressionStream('gzip'));
    return new Response(stream, {
      headers: { 'Content-Type': 'application/gzip' },
    }).blob();
  }
  return new Blob([tarBytes], { type: 'application/x-tar' });
}

// CRC32 table para ZIP en modo STORE (sin compresión, 100% estándar y compatible)
const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZipBlob(entries: ArchiveEntry[]): Blob {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = textEncoder.encode(entry.path.replace(/^\/+/, ''));
    const data = textEncoder.encode(entry.content);
    const crc = crc32(data);

    // Local file header (30 bytes + filename)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed 2.0
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // method 0 = STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lfh.set(nameBytes, 30);

    // Central directory header (46 bytes + filename)
    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdh.set(nameBytes, 46);

    localParts.push(lfh, data);
    centralParts.push(cdh);
    offset += lfh.length + data.length;
  }

  const centralSize = centralParts.reduce((a, b) => a + b.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalZipLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(new ArrayBuffer(totalZipLen));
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

  return new Blob([out], {
    type: 'application/zip',
  });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

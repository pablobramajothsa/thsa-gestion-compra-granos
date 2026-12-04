// Lector de archivos QVD de QlikView (formato binario documentado por Qlik).
//
// Estructura de un QVD:
//   1. Encabezado XML <QvdTableHeader> terminado en "\r\n\0".
//   2. Tablas de símbolos: por cada campo, la lista de valores distintos.
//   3. Tabla de índices: una fila de RecordByteSize bytes por registro; cada campo
//      ocupa BitWidth bits desde BitOffset (orden de bits little-endian) y el valor
//      leído + Bias es el índice en la tabla de símbolos de ese campo (< 0 = nulo).
//
// readQvd(path, { fields, where }) devuelve { header, rows } con filas como objetos.
// Solo decodifica los campos pedidos, lo que ahorra memoria con QVDs grandes.

import { readFile, stat } from 'node:fs/promises';

const decoder = new TextDecoder('utf-8');

function tag(xml, name) {
  const m = xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? m[1] : undefined;
}

function decodeXml(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

export function parseHeader(xml) {
  const fields = [];
  const re = /<QvdFieldHeader>([\s\S]*?)<\/QvdFieldHeader>/g;
  let m;
  while ((m = re.exec(xml))) {
    const f = m[1];
    const numFmt = tag(f, 'NumberFormat') || '';
    fields.push({
      name: decodeXml(tag(f, 'FieldName')),
      bitOffset: Number(tag(f, 'BitOffset')),
      bitWidth: Number(tag(f, 'BitWidth')),
      bias: Number(tag(f, 'Bias')),
      noOfSymbols: Number(tag(f, 'NoOfSymbols')),
      offset: Number(tag(f, 'Offset')),
      length: Number(tag(f, 'Length')),
      numberFormatType: (tag(numFmt, 'Type') || '').trim(),
      tags: [...f.matchAll(/<String>([^<]*)<\/String>/g)].map((t) => t[1]),
    });
  }
  // Los tags de nivel tabla (Offset, Length, ...) se repiten dentro de cada campo y del
  // linaje: buscarlos solo fuera de <Fields> y <Lineage>.
  const top = xml
    .replace(/<Fields>[\s\S]*?<\/Fields>/, '')
    .replace(/<Lineage>[\s\S]*?<\/Lineage>/, '');
  return {
    tableName: decodeXml(tag(top, 'TableName') || ''),
    createUtcTime: tag(top, 'CreateUtcTime'),
    recordByteSize: Number(tag(top, 'RecordByteSize')),
    noOfRecords: Number(tag(top, 'NoOfRecords')),
    offset: Number(tag(top, 'Offset')),
    length: Number(tag(top, 'Length')),
    fields,
  };
}

// Formatos numéricos para los que un valor dual se toma como número (fechas, importes).
// En los demás (UNKNOWN / 0: códigos como '0020 00598842') se toma el texto, que es lo
// que usa el script de QlikView al armar claves con & y TRIM().
const NUMERIC_FORMATS = new Set(['DATE', 'TIME', 'TIMESTAMP', 'INTERVAL', 'MONEY', 'FIX', 'REAL', 'INTEGER', 'ASCII', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11']);

function readSymbols(buf, start, field, dualMode = 'auto') {
  const preferText = dualMode === 'text' || (dualMode === 'auto' && !NUMERIC_FORMATS.has(field.numberFormatType));
  const out = new Array(field.noOfSymbols);
  let p = start + field.offset;
  const end = p + field.length;
  for (let i = 0; i < field.noOfSymbols && p < end; i++) {
    const type = buf[p++];
    switch (type) {
      case 1: // entero 4 bytes
        out[i] = buf.readInt32LE(p);
        p += 4;
        break;
      case 2: // double 8 bytes
        out[i] = buf.readDoubleLE(p);
        p += 8;
        break;
      case 4: { // texto terminado en 0
        const z = buf.indexOf(0, p);
        out[i] = decoder.decode(buf.subarray(p, z));
        p = z + 1;
        break;
      }
      case 5: { // dual: entero + texto
        const n = buf.readInt32LE(p);
        p += 4;
        const z = buf.indexOf(0, p);
        out[i] = preferText ? decoder.decode(buf.subarray(p, z)) : n;
        p = z + 1;
        break;
      }
      case 6: { // dual: double + texto
        const n = buf.readDoubleLE(p);
        p += 8;
        const z = buf.indexOf(0, p);
        out[i] = preferText ? decoder.decode(buf.subarray(p, z)) : n;
        p = z + 1;
        break;
      }
      default:
        throw new Error(`QVD: tipo de símbolo desconocido ${type} en campo ${field.name}`);
    }
  }
  return out;
}

export async function readQvdHeader(path) {
  // Lee solo el comienzo del archivo para obtener el encabezado.
  const { open } = await import('node:fs/promises');
  const fh = await open(path, 'r');
  try {
    const chunk = Buffer.alloc(1 << 20);
    const { bytesRead } = await fh.read(chunk, 0, chunk.length, 0);
    const xml = decoder.decode(chunk.subarray(0, bytesRead));
    const end = xml.indexOf('</QvdTableHeader>');
    if (end < 0) throw new Error(`QVD: encabezado no encontrado en ${path}`);
    return parseHeader(xml.slice(0, end + 17));
  } finally {
    await fh.close();
  }
}

/**
 * @param {string} path
 * @param {{fields?: string[], where?: (row: object) => boolean, rename?: Record<string,string>}} [opts]
 */
export async function readQvd(path, opts = {}) {
  const buf = await readFile(path);
  const endTag = buf.indexOf('</QvdTableHeader>');
  if (endTag < 0) throw new Error(`QVD: encabezado no encontrado en ${path}`);
  const header = parseHeader(decoder.decode(buf.subarray(0, endTag + 17)));
  // Los datos empiezan después de "</QvdTableHeader>\r\n\0" (puede variar: saltar hasta el 0).
  let dataStart = endTag + 17;
  while (dataStart < buf.length && buf[dataStart] !== 0) dataStart++;
  dataStart++;

  const wanted = opts.fields
    ? opts.fields.map((n) => {
        const f = header.fields.find((x) => x.name === n);
        if (!f) throw new Error(`QVD ${header.tableName}: no existe el campo ${n}`);
        return f;
      })
    : header.fields;

  const symbols = wanted.map((f) => readSymbols(buf, dataStart, f, (opts.dual && opts.dual[f.name]) || 'auto'));
  const names = wanted.map((f) => (opts.rename && opts.rename[f.name]) || f.name);
  const idxStart = dataStart + header.offset;
  const rbs = header.recordByteSize;
  const rows = [];
  const where = opts.where;

  for (let r = 0; r < header.noOfRecords; r++) {
    const base = idxStart + r * rbs;
    const row = {};
    for (let k = 0; k < wanted.length; k++) {
      const f = wanted[k];
      let idx = 0;
      if (f.bitWidth > 0) {
        // Leer bitWidth bits desde bitOffset (little-endian a nivel bit).
        let bitPos = f.bitOffset;
        let remaining = f.bitWidth;
        let shift = 0;
        while (remaining > 0) {
          const byte = buf[base + (bitPos >> 3)];
          const inByte = bitPos & 7;
          const take = Math.min(8 - inByte, remaining);
          const bits = (byte >> inByte) & ((1 << take) - 1);
          idx += bits * 2 ** shift;
          shift += take;
          remaining -= take;
          bitPos += take;
        }
      }
      idx += f.bias;
      row[names[k]] = idx < 0 ? null : symbols[k][idx] ?? null;
    }
    if (!where || where(row)) rows.push(row);
  }
  return { header, rows };
}

export async function qvdInfo(path) {
  const s = await stat(path);
  const h = await readQvdHeader(path);
  return { path, size: s.size, modified: s.mtime, ...h };
}

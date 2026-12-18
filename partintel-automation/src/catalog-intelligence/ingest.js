'use strict';

const path = require('path');
const zip = require('./zip');

function decodeXml(text) {
  return String(text || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function detectFormat(filePath, buffer) {
  const ext = path.extname(filePath || '').toLowerCase();
  if (ext === '.csv') return 'csv';
  if (ext === '.json') return 'json';
  if (ext === '.xlsx') return 'xlsx';
  if (ext === '.pdf') return 'pdf';
  if (buffer && buffer.slice(0, 4).toString('utf8') === '%PDF') return 'pdf';
  if (buffer && buffer[0] === 0x50 && buffer[1] === 0x4b) return 'xlsx';
  const text = buffer ? buffer.toString('utf8').trim() : '';
  if (text.charAt(0) === '{' || text.charAt(0) === '[') return 'json';
  if (text.indexOf(',') !== -1) return 'csv';
  return 'unknown';
}

function parseCsv(text) {
  const rows = [];
  let current = '';
  let row = [];
  let inQuotes = false;
  const source = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < source.length; i += 1) {
    const ch = source.charAt(i);
    const next = source.charAt(i + 1);
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(current);
      current = '';
    } else if (ch === '\n') {
      row.push(current);
      rows.push(row);
      row = [];
      current = '';
    } else if (ch !== '\r') {
      current += ch;
    }
  }
  if (current !== '' || row.length) {
    row.push(current);
    rows.push(row);
  }
  if (!rows.length) return [];
  const headers = rows[0].map(function (header) { return String(header || '').trim(); });
  return rows.slice(1).filter(function (item) {
    return item.some(function (cell) { return String(cell || '').trim() !== ''; });
  }).map(function (item, index) {
    const record = { _rowNumber: index + 2 };
    headers.forEach(function (header, headerIndex) {
      record[header] = item[headerIndex] === undefined ? '' : item[headerIndex];
    });
    return record;
  });
}

function recordsFromJson(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && Array.isArray(parsed.products)) return parsed.products;
  if (parsed && Array.isArray(parsed.listings)) return parsed.listings;
  if (parsed && Array.isArray(parsed.records)) return parsed.records;
  if (parsed && Array.isArray(parsed.items)) return parsed.items;
  throw new Error('JSON catalog must be an array or contain products, listings, records, or items.');
}

function parseSharedStrings(xml) {
  if (!xml) return [];
  const strings = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let match;
  while ((match = siRegex.exec(xml))) {
    const texts = [];
    const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let textMatch;
    while ((textMatch = tRegex.exec(match[1]))) texts.push(decodeXml(textMatch[1]));
    strings.push(texts.join(''));
  }
  return strings;
}

function columnIndex(cellRef) {
  const letters = String(cellRef || '').replace(/[0-9]/g, '');
  let index = 0;
  for (let i = 0; i < letters.length; i += 1) {
    index = index * 26 + (letters.charCodeAt(i) - 64);
  }
  return index - 1;
}

function parseSheet(xml, sharedStrings) {
  const rows = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rowMatch;
  while ((rowMatch = rowRegex.exec(xml))) {
    const cells = [];
    const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>|<c\b([^>]*)\/>/g;
    let cellMatch;
    while ((cellMatch = cellRegex.exec(rowMatch[1]))) {
      const attrs = cellMatch[1] || cellMatch[3] || '';
      const body = cellMatch[2] || '';
      const refMatch = /\br="([A-Z]+[0-9]+)"/.exec(attrs);
      const typeMatch = /\bt="([^"]+)"/.exec(attrs);
      const type = typeMatch ? typeMatch[1] : '';
      let value = '';
      if (type === 'inlineStr') {
        const inline = /<t\b[^>]*>([\s\S]*?)<\/t>/.exec(body);
        value = inline ? decodeXml(inline[1]) : '';
      } else {
        const vMatch = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body);
        const raw = vMatch ? decodeXml(vMatch[1]) : '';
        value = type === 's' ? (sharedStrings[Number(raw)] || '') : raw;
      }
      const index = refMatch ? columnIndex(refMatch[1]) : cells.length;
      cells[index] = value;
    }
    rows.push(cells.map(function (cell) { return cell == null ? '' : cell; }));
  }
  if (!rows.length) return [];
  const headers = rows[0].map(function (header) { return String(header || '').trim(); });
  return rows.slice(1).filter(function (item) {
    return item.some(function (cell) { return String(cell || '').trim() !== ''; });
  }).map(function (item, index) {
    const record = { _rowNumber: index + 2 };
    headers.forEach(function (header, headerIndex) {
      record[header] = item[headerIndex] === undefined ? '' : item[headerIndex];
    });
    return record;
  });
}

function parseXlsx(buffer) {
  const files = zip.readZip(buffer);
  const shared = parseSharedStrings(files['xl/sharedStrings.xml'] ? files['xl/sharedStrings.xml'].toString('utf8') : '');
  const sheetName = Object.keys(files).filter(function (name) {
    return /^xl\/worksheets\/sheet[0-9]+\.xml$/.test(name);
  }).sort()[0];
  if (!sheetName) throw new Error('XLSX workbook does not contain a worksheet.');
  return parseSheet(files[sheetName].toString('utf8'), shared);
}

function decodePdfString(text) {
  return String(text || '')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

function extractPdfTextOperators(content) {
  const texts = [];
  const tj = /\((?:\\.|[^\\)])*\)\s*Tj/g;
  let match;
  while ((match = tj.exec(content))) {
    const inner = match[0].replace(/\s*Tj$/, '');
    texts.push(decodePdfString(inner.slice(1, -1)));
  }
  const tjArray = /\[(.*?)\]\s*TJ/g;
  while ((match = tjArray.exec(content))) {
    const parts = [];
    const piece = /\((?:\\.|[^\\)])*\)/g;
    let part;
    while ((part = piece.exec(match[1]))) parts.push(decodePdfString(part[0].slice(1, -1)));
    if (parts.length) texts.push(parts.join(''));
  }
  return texts;
}

function inflatePdfStream(dict, data) {
  if (/\/Filter\s*\/FlateDecode/.test(dict) || /\/Filter\s*\[\s*\/FlateDecode\s*\]/.test(dict)) {
    try {
      return require('zlib').inflateSync(data);
    } catch (err) {
      try {
        return require('zlib').inflateRawSync(data);
      } catch (inner) {
        return data;
      }
    }
  }
  return data;
}

function extractPdfText(buffer) {
  const raw = buffer.toString('latin1');
  if (raw.indexOf('%PDF') !== 0) throw new Error('File is not a PDF.');
  const texts = [];
  const streamRegex = /<<(.*?)>>\s*stream\r?\n([\s\S]*?)endstream/g;
  let match;
  let imageObjects = 0;
  if (/\/Subtype\s*\/Image/.test(raw) || /\/XObject/.test(raw)) imageObjects += 1;
  while ((match = streamRegex.exec(raw))) {
    const dict = match[1];
    let data = Buffer.from(match[2].replace(/^\r?\n/, '').replace(/\r?\n$/, ''), 'latin1');
    if (/\/Length\s+(\d+)/.test(dict)) {
      const length = Number(/\/Length\s+(\d+)/.exec(dict)[1]);
      if (!isNaN(length) && length > 0 && length <= data.length) data = data.slice(0, length);
    }
    const inflated = inflatePdfStream(dict, data);
    const content = inflated.toString('latin1');
    extractPdfTextOperators(content).forEach(function (item) {
      if (item && item.trim()) texts.push(item.trim());
    });
  }
  return {
    text: texts.join('\n'),
    lines: texts,
    imageObjects: imageObjects,
  };
}

function parsePdfCatalog(buffer) {
  const extracted = extractPdfText(buffer);
  const compact = extracted.text.replace(/\s+/g, ' ').trim();
  const ocrRequired = compact.length < 20;
  if (ocrRequired) {
    return {
      format: 'pdf',
      ocrRequired: true,
      extractedText: extracted.text || null,
      records: [],
      warning: 'Text extraction found insufficient text. OCR is required. No product fields were invented.',
    };
  }

  const records = [];
  extracted.lines.forEach(function (line, index) {
    const csvLike = line.indexOf(',') !== -1;
    if (index === 0 && /manufacturer|part|sku|description/i.test(line) && csvLike) return;
    if (csvLike) {
      const parsed = parseCsv('manufacturer,manufacturerPartNumber,description,category\n' + line);
      if (parsed[0]) {
        parsed[0]._rowNumber = index + 1;
        parsed[0]._extractedLine = line;
        records.push(parsed[0]);
        return;
      }
    }
    const mpn = /\b([A-Z0-9][A-Z0-9\-\/\.]{2,})\b/.exec(line);
    records.push({
      _rowNumber: index + 1,
      _extractedLine: line,
      description: line,
      manufacturerPartNumber: mpn ? mpn[1] : '',
    });
  });

  return {
    format: 'pdf',
    ocrRequired: false,
    extractedText: extracted.text,
    records: records,
    warning: null,
  };
}

function ingestBuffer(options) {
  const opts = options || {};
  const buffer = Buffer.isBuffer(opts.buffer) ? opts.buffer : Buffer.from(opts.buffer || '');
  const format = opts.format || detectFormat(opts.filePath, buffer);
  if (format === 'csv') {
    return { format: 'csv', ocrRequired: false, records: parseCsv(buffer.toString('utf8')), extractedText: null, warning: null };
  }
  if (format === 'json') {
    return { format: 'json', ocrRequired: false, records: recordsFromJson(JSON.parse(buffer.toString('utf8'))), extractedText: null, warning: null };
  }
  if (format === 'xlsx') {
    return { format: 'xlsx', ocrRequired: false, records: parseXlsx(buffer), extractedText: null, warning: null };
  }
  if (format === 'pdf') {
    return parsePdfCatalog(buffer);
  }
  throw new Error('Unsupported catalog format. Use CSV, XLSX, JSON, or text-based PDF.');
}

function buildMinimalXlsx(rows) {
  const shared = [];
  function share(value) {
    const text = String(value == null ? '' : value);
    const index = shared.indexOf(text);
    if (index !== -1) return index;
    shared.push(text);
    return shared.length - 1;
  }
  const sheetRows = rows.map(function (row, rowIndex) {
    const cells = row.map(function (value, colIndex) {
      const ref = String.fromCharCode(65 + colIndex) + String(rowIndex + 1);
      return '<c r="' + ref + '" t="s"><v>' + share(value) + '</v></c>';
    }).join('');
    return '<row r="' + (rowIndex + 1) + '">' + cells + '</row>';
  }).join('');
  const sharedXml = '<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="' +
    shared.length + '" uniqueCount="' + shared.length + '">' +
    shared.map(function (item) { return '<si><t>' + String(item).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</t></si>'; }).join('') +
    '</sst>';
  return zip.writeZip({
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>',
    '_rels/.rels': '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Catalog" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>',
    'xl/sharedStrings.xml': sharedXml,
    'xl/worksheets/sheet1.xml': '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + sheetRows + '</sheetData></worksheet>',
  });
}

function buildTextPdf(lines) {
  const content = ['BT /F1 12 Tf 50 750 Td'];
  (lines || []).forEach(function (line, index) {
    const safe = String(line).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
    if (index === 0) content.push('(' + safe + ') Tj');
    else content.push('0 -16 Td (' + safe + ') Tj');
  });
  content.push('ET');
  const stream = content.join('\n');
  const objects = [];
  objects.push('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n');
  objects.push('2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n');
  objects.push('3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n');
  objects.push('4 0 obj << /Length ' + Buffer.byteLength(stream, 'latin1') + ' >> stream\n' + stream + '\nendstream endobj\n');
  objects.push('5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n');
  let body = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach(function (obj) {
    offsets.push(Buffer.byteLength(body, 'latin1'));
    body += obj;
  });
  const xrefStart = Buffer.byteLength(body, 'latin1');
  body += 'xref\n0 6\n0000000000 65535 f \n';
  for (let i = 1; i <= 5; i += 1) {
    body += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  body += 'trailer << /Size 6 /Root 1 0 R >>\nstartxref\n' + xrefStart + '\n%%EOF\n';
  return Buffer.from(body, 'latin1');
}

function buildScannedPdf() {
  const stream = 'q 100 0 0 100 50 50 cm /Im1 Do Q';
  const objects = [];
  objects.push('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n');
  objects.push('2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n');
  objects.push('3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /XObject << /Im1 5 0 R >> >> >> endobj\n');
  objects.push('4 0 obj << /Length ' + stream.length + ' >> stream\n' + stream + '\nendstream endobj\n');
  objects.push('5 0 obj << /Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length 1 >> stream\n\x00\nendstream endobj\n');
  let body = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach(function (obj) {
    offsets.push(Buffer.byteLength(body, 'latin1'));
    body += obj;
  });
  const xrefStart = Buffer.byteLength(body, 'latin1');
  body += 'xref\n0 6\n0000000000 65535 f \n';
  for (let i = 1; i <= 5; i += 1) {
    body += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  body += 'trailer << /Size 6 /Root 1 0 R >>\nstartxref\n' + xrefStart + '\n%%EOF\n';
  return Buffer.from(body, 'latin1');
}

module.exports = {
  detectFormat: detectFormat,
  parseCsv: parseCsv,
  parseXlsx: parseXlsx,
  extractPdfText: extractPdfText,
  ingestBuffer: ingestBuffer,
  buildMinimalXlsx: buildMinimalXlsx,
  buildTextPdf: buildTextPdf,
  buildScannedPdf: buildScannedPdf,
};

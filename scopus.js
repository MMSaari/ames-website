// Shared helpers for reading the Scopus CSV exports in this repo.
// Used by publications.html and researchers.html.

const SCOPUS_SOURCES = {
  mawardi: { csv: 'scopus-mawardi.csv', scopusId: '57220107330' },
  nurulain: { csv: 'scopus-nurulain.csv', scopusId: '57201859397' },
  yasmin: { csv: 'scopus-yasmin.csv', scopusId: '57193422873' }
};

// Splits CSV text into rows of fields. Handles quoted fields, escaped quotes ("")
// and line breaks inside quotes.
function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') { inQuotes = false; }
      else { field += ch; }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field); field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(f => f.trim())) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some(f => f.trim())) rows.push(row);
  return rows;
}

// Returns a list of publications from a Scopus CSV export.
function parseScopusCSV(text) {
  const rows = parseCSV(text);
  if (rows.length < 2) return [];
  const idx = {};
  rows[0].forEach((h, i) => { idx[h.trim().toLowerCase()] = i; });
  const get = (cols, name) => (idx[name] !== undefined ? (cols[idx[name]] || '') : '').trim();

  return rows.slice(1).map(cols => ({
    authors: get(cols, 'authors').split(';').map(s => s.trim()).filter(Boolean),
    authorIds: get(cols, 'author(s) id').split(';').map(s => s.trim()).filter(Boolean),
    title: get(cols, 'title'),
    year: parseInt(get(cols, 'year'), 10) || null,
    sourceTitle: get(cols, 'source title'),
    citedBy: parseInt(get(cols, 'cited by'), 10) || 0,
    doi: get(cols, 'doi')
  })).filter(p => p.title);
}

async function loadScopus(key) {
  const src = SCOPUS_SOURCES[key];
  // no-cache: always check for a newer CSV, so updated data shows straight away
  const res = await fetch(src.csv, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Could not load ${src.csv} (HTTP ${res.status})`);
  return parseScopusCSV(await res.text());
}

// Publications, total citations and h-index, all from the Scopus export.
function scopusStats(pubs) {
  const cites = pubs.map(p => p.citedBy).sort((a, b) => b - a);
  let h = 0;
  while (h < cites.length && cites[h] >= h + 1) h++;
  return {
    publications: pubs.length,
    citations: cites.reduce((a, b) => a + b, 0),
    hIndex: h
  };
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

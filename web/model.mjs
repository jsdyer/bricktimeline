// This parser never uses columns such as img_url, even when they look like real links.
import { limits } from './config.mjs';

export async function readText(file) {
  if (file.size > limits.bytes) throw new Error('That file is too large. Try a smaller selection.');
  const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  const compressed = head[0] === 31 && head[1] === 139;
  if (compressed && !globalThis.DecompressionStream)
    throw new Error('Unzip the .gz file first, then open the CSV.');
  const decoder = new TextDecoder('utf-8', {fatal:true});
  let bytes = 0, text = '';
  try {
    const stream = compressed ? file.stream().pipeThrough(new DecompressionStream('gzip')) : file.stream();
    const reader = stream.getReader();
    while (true) {
      const {value,done} = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > limits.bytes) {
        await reader.cancel().catch(()=>{});
        throw new Error('Too large');
      }
      text += decoder.decode(value,{stream:true});
    }
    return text + decoder.decode();
  } catch {
    throw new Error(bytes > limits.bytes ? 'The uncompressed file is too large.' : 'Could not read this file. Use a complete UTF-8 CSV or CSV.gz download.');
  }
}

function* csv(text) {
  let row = [], field = '', quoted = false, closed = false;
  for (let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; i <= text.length; i++) {
    let c = text[i];
    if (quoted) {
      if (c === undefined) throw new Error('Unclosed quote in CSV.');
      if (c !== '"') field += c;
      else if (text[i+1] === '"') { field += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (c === ',' || c === '\n' || c === '\r' || c === undefined) {
      if (row.length >= limits.columns) throw new Error('Too many CSV columns.');
      row.push(field.trim());
      field = ''; closed = false;
      if (c !== ',') {
        if (row.length !== 1 || row[0]) yield row;
        row = [];
        if (c === '\r' && text[i+1] === '\n') i++;
      }
    } else if (closed || (c === '"' && field !== '')) throw new Error('Unexpected character beside a CSV quote.');
    else if (c === '"') quoted = true;
    else field += c;
    if (field.length > limits.field) throw new Error('CSV field too long. Check the file format.');
  }
}

function parseFile(text) {
  const rows = csv(text);
  const header = rows.next().value || [];
  const sets = header.includes('set_num');
  const keys = sets ? ['set_num','name','year','theme_id','num_parts'] : ['id','name','parent_id'];
  if (!keys.every(k => header.includes(k)) || new Set(header).size !== header.length)
    throw new Error('Check the column names. Choose sets.csv and optionally themes.csv from Rebrickable.');
  const index = keys.map(k => header.indexOf(k));
  const data = new Map();
  for (const row of rows) {
    const [id,name,yearOrParent,theme,parts] = index.map(i=>row[i]);
    const n = data.size + 2;
    if (data.size >= limits.rows) throw new Error('Too many entries. Try a smaller selection.');
    if (row.length !== header.length || !id || !name || id.length > 100 || name.length > 500)
      throw new Error('Missing or invalid value at CSV record ' + n + '.');
    if (data.has(id)) throw new Error('Repeated ID at CSV record ' + n + '.');
    if (sets) {
      if (!/^\d{4}$/.test(yearOrParent) || +yearOrParent < 1900 || +yearOrParent > 2200 ||
          !/^\d+$/.test(theme) || !/^\d{1,9}$/.test(parts))
        throw new Error('Check the year, theme ID and piece count at CSV record ' + n + '.');
      data.set(id,{id,name,year:+yearOrParent,theme,parts:+parts});
    } else {
      if (!/^\d+$/.test(id) || !/^\d*$/.test(yearOrParent)) throw new Error('Invalid theme ID at CSV record ' + n + '.');
      data.set(id,{name,parent:yearOrParent});
    }
  }
  if (!data.size) throw new Error('The CSV only contains a header.');
  return {sets,data};
}

export function importFiles(texts) {
  const files = texts.map(parseFile);
  const sets = files.find(f => f.sets)?.data;
  const themes = files.find(f => !f.sets)?.data ?? new Map();
  if (!sets || files.length > (themes.size ? 2 : 1))
    throw new Error('Open one sets file and optionally one themes file together.');
  const paths = new Map();
  const missing = new Set();
  const seen = new Set();
  const rows = [];
  for (const row of sets.values()) {
    if (!paths.has(row.theme)) {
      const path = [];
      for (let id=row.theme; id; id=themes.get(id)?.parent) {
        if (path.includes(id) || path.length >= 32) throw new Error('Check for circular or excessively deep theme references.');
        seen.add(id);
        if (seen.size > limits.themes) throw new Error('Too many different themes. Try a smaller selection.');
        if (!themes.has(id)) missing.add(id);
        path.unshift(id);
      }
      const themeNames = path.map(id=>themes.get(id)?.name ?? 'Theme '+id);
      const themeName = themeNames.join(' › ');
      if (themeName.length > limits.field) throw new Error('Theme path too long.');
      paths.set(row.theme,{path,themeNames,themeName});
    }
    rows.push({...row,...paths.get(row.theme)});
  }
  return {rows, missing:missing.size, named:!!themes.size};
}

export function themeOptions(rows) {
  const options = new Map();
  for (const row of rows) {
    if (options.has(row.theme)) continue;
    const names = row.themeNames ?? [row.themeName];
    row.path.forEach((id,i)=>options.set(id,names.slice(0,i+1).join(' › ')));
  }
  return [...options].sort((a,b)=>a[1].localeCompare(b[1],'en',{numeric:true}));
}

const simplify = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
export function select(rows, {query='',theme='',future=false,now=new Date().getFullYear()}) {
  const tokens = simplify(query.trim()).split(/\s+/).filter(Boolean);
  return rows.filter(row=>{
    if ((!future && row.year > now) || (theme && !row.path.includes(theme))) return false;
    if (!tokens.length) return true;
    const value = simplify([row.id,row.name,row.themeName].join(' '));
    return tokens.every(t=>value.includes(t));
  });
}

export function stats(rows) {
  const positive = rows.filter(r=>r.parts>0).sort((a,b)=>b.parts-a.parts);
  const n = positive.length, mid = Math.floor(n/2);
  return {
    count:rows.length, positive:n, largest:positive[0]?.parts ?? null,
    median:n ? (positive[mid].parts+positive[n-1-mid].parts)/2 : null,
    top:positive[0] ?? null
  };
}

export function yearly(rows) {
  const grouped = new Map();
  for (const row of rows) {
    if (!grouped.has(row.year)) grouped.set(row.year,[]);
    grouped.get(row.year).push(row);
  }
  const years = [...grouped.keys()].sort((a,b)=>a-b);
  if (!years.length) return [];
  return Array.from({length:years.at(-1)-years[0]+1}, (_,i)=>{
    const year = years[0]+i;
    return {year,...stats(grouped.get(year)??[])};
  });
}

export function compare(first,second) {
  if (first == null || second == null) return null;
  const delta = second-first;
  return {delta, percent:first ? 100*delta/first : null};
}

// Each record contributes to a single top-level theme, including nested themes.
export function byTheme(rows,a,b) {
  const groups = new Map();
  for (const row of rows) {
    if (row.year!==a && row.year!==b) continue;
    const [theme] = row.path;
    if (!groups.has(theme)) groups.set(theme, {theme,first:[],second:[]});
    const group = groups.get(theme);
    if (row.year===a) group.first.push(row);
    if (row.year===b) group.second.push(row);
  }
  return [...groups.values()].map(({theme,first,second})=>({theme,first:stats(first),second:stats(second)}))
    .sort((x,y)=>y.first.count+y.second.count-x.first.count-x.second.count);
}

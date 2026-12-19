import { readText, importFiles, yearly, themeOptions, select, compare, byTheme } from './model.mjs';
import { settings, limits, examples } from './config.mjs';

const el = id => document.getElementById(id);
const fmt = value => value == null ? '—' : value.toLocaleString('en-CA', {maximumFractionDigits:1});
const metricName = () => el('metric').selectedOptions[0].textContent;
const setText = (id,value) => { el(id).textContent = value; };
const node = (tag, text) => {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  return n;
};
const options = (id,pairs,selected) => {
  const select = el(id);
  select.replaceChildren(...pairs.map(([key,label])=>new Option(label, key)));
  if (pairs.some(([key])=>String(key) === String(selected))) select.value = selected;
};
const count = n => fmt(n)+(n === 1 ? ' entry' : ' entries');
const now = new Date().getFullYear();
const order = {
  year:(a,b)=>a.year-b.year || b.parts-a.parts,
  size:(a,b)=>b.parts-a.parts || a.year-b.year,
  name:(a,b)=>a.name.localeCompare(b.name,'en')
};
let data, years, matches, ordered, page, isDemo;

function start(rows, note='') {
  isDemo = rows === examples;
  data = rows;
  el('restore').hidden = isDemo;
  el('themes').open = false;
  el('themesBody').replaceChildren();
  const future = rows.filter(row=>row.year>now).length;
  el('futureLine').hidden = !future;
  setText('futureText', 'Include '+count(future)+' dated after '+now+' (provisional)');
  setText('origin', isDemo ? 'Selected builds · LEGO instructions' : 'Local catalogue · '+count(rows.length));
  setText('fileNote', isDemo ? count(rows.length)+' across '+themeOptions(rows).length+' themes · reviewed '+settings.reviewed : note);
  setText('recordNote', isDemo ? 'Each set links to the original instructions. Years follow those pages. Themes here are our own selections.' :
    'Numbers and piece counts come from your file. Zero counts appear here but are left out of size comparisons.');
  options('theme', [['','All themes'],...themeOptions(rows).map(([key,title])=>[key,isDemo ? title : title+' · '+key])]);
  reset();
}
function reset() {
  el('theme').value = isDemo ? settings.theme : '';
  if (el('theme').selectedIndex < 0) el('theme').selectedIndex = 0;
  el('future').checked = false;
  el('query').value = '';
  el('sort').value = 'year';
  el('metric').value = 'median';
  filter(true);
}
function filter(initial=false) {
  const a = +el('first').value, b = +el('second').value;
  matches = select(data,{query:el('query').value,theme:el('theme').value,future:el('future').checked,now});
  years = yearly(matches);
  const choices = years.filter(y=>y.count).map(y=>[y.year, y.year>now ? y.year+' *' : y.year]);
  const startYear = initial ? (isDemo ? settings.first : null) : a;
  const endYear = initial ? (isDemo ? settings.second : null) : b;
  const has = key=>choices.some(([year])=>year===key);
  const first = has(startYear) ? startYear : choices[0]?.[0];
  let second = has(endYear) ? endYear : choices.at(-1)?.[0];
  if (first === second && choices.length>1) second = first === choices[0][0] ? choices.at(-1)[0] : choices[0][0];
  options('first', choices, first);
  options('second', choices, second);
  el('empty').hidden = !!years.length;
  el('clearTheme').hidden = !el('theme').value;
  el('results').hidden = !years.length;
  el('chart').scrollLeft = 0;
  el('scope').value = 'all';
  setText('summary', count(matches.length)+(years.length ? ' · '+years[0].year+(years.length>1 ? '–'+years.at(-1).year : '') : ''));
  chart();
}
function chart() {
  const key = el('metric').value;
  const max = Math.max(1,...years.map(y=>y[key]??0));
  const group = el('chart');
  group.replaceChildren();
  setText('timelineHeading', metricName()+' by year');
  for (const year of years) {
    const button = node('button');
    const value = year[key];
    button.type = 'button';
    button.dataset.year = year.year;
    button.disabled = !year.count;
    const heading = year.year+(year.year>now ? '*' : '');
    const caption = heading+' · '+metricName()+' '+(value===null?'unavailable':fmt(value));
    button.setAttribute('aria-label', caption);
    button.title = caption;
    const pillar = node('span');
    pillar.className = 'pillar';
    pillar.style.height = 100*(value??0)/max+'%';
    pillar.hidden = !value;
    const level = node('span');
    level.className = 'level';
    level.append(pillar);
    button.append(node('span'), node('b',fmt(value)), level, node('span',heading));
    button.addEventListener('click',()=>{
      el('second').value = year.year;
      el('scope').value = 'b';
      compareYears();
    });
    group.append(button);
  }
  compareYears();
}

function showYear(id,year) {
  const key = el('metric').value;
  const size = year[key]===null ? 'No sizes' : fmt(year[key])+(year[key]===1 ? ' piece' : ' pieces');
  setText(id+'Value',key==='count' ? count(year.count) : size);
  const coverage = fmt(year.positive)+' with a piece count';
  setText(id+'Count',key==='count' ? coverage : count(year.count)+(year.positive === year.count ? '' : ' · '+coverage));
  setText(id+'Top',year.top ? (year.count===1?'':'Largest · ')+year.top.name+' ↓' : 'See entries ↓');
}
function compareYears() {
  const a = years.find(y=>y.year===+el('first').value), b = years.find(y=>y.year===+el('second').value);
  const scopes = [['all','All matches']];
  if (a && b) {
    for (const button of el('chart').children) {
      const year = +button.dataset.year;
      button.classList.toggle('a',year===a.year);
      button.classList.toggle('b',year===b.year);
      button.setAttribute('aria-pressed', String(year===b.year));
      button.firstChild.textContent = year===a.year ? year===b.year ? 'A+B' : 'A' : year===b.year ? 'B' : '';
    }
    scopes.push(['both','A + B'],['a','A · '+a.year],['b','B · '+b.year]);
    showYear('first',a);
    showYear('second',b);
    const key = el('metric').value;
    const change = compare(a[key],b[key]);
    const signed = n=>(n>0?'+':'')+fmt(n);
    const single = Math.abs(change?.delta)===1;
    const unit = key==='count' ? (single ? ' entry' : ' entries') : (single ? ' piece' : ' pieces');
    setText('difference',change ? signed(change.delta)+unit : 'Unavailable');
    setText('relative',a===b ? 'Same year selected' : change?.percent != null ?
      signed(change.percent)+'% · '+metricName().toLowerCase() : 'Both years need a size.');
  }
  if (a && b && el('themes').open) showThemes();
  options('scope',scopes,el('scope').value);
  sort();
}
function showThemes() {
  const a = +el('first').value, b = +el('second').value;
  const rows = select(data,{query:el('query').value, future:el('future').checked,now});
  const groups = byTheme(rows,a,b);
  const metric = el('metric').value;
  setText('themesNote', metricName()+' for top-level themes matching your search in either year. A dash means no matching value. Choose a theme to explore it.');
  setText('yearA', 'A · '+a);
  setText('yearB', 'B · '+b);
  const names = new Map(themeOptions(rows));
  const body = el('themesBody');
  body.replaceChildren();
  for (const group of groups) {
    const tr = node('tr'), name = node('th');
    name.scope = 'row';
    const button = node('button',names.get(group.theme)+(isDemo?'':' · '+group.theme));
    button.onclick = ()=>{
      el('theme').value = group.theme;
      el('themes').open = false;
      filter();
      el('theme').focus();
      el('workspace').scrollIntoView();
    };
    name.append(button);
    tr.append(name, node('td', group.first.count ? fmt(group.first[metric]) : '—'),
                    node('td', group.second.count ? fmt(group.second[metric]) : '—'));
    body.append(tr);
  }
}
function inspect(scope) {
  el('scope').value = scope;
  el('sort').value = 'size';
  sort();
  el('listTitle').focus();
  el('records').scrollIntoView();
}
function sort() {
  const a = +el('first').value, b = +el('second').value, scope = el('scope').value;
  ordered = matches.filter(({year})=>scope==='all' || (scope!=='a' && year===b) || (scope!=='b' && year===a))
    .sort(order[el('sort').value]);
  display(0);
}
function display(n) {
  page = n;
  const offset = n*limits.pageSize;
  const list = el('rows');
  list.replaceChildren();
  for (const row of ordered.slice(offset,offset+limits.pageSize)) {
    const tr = node('tr');
    const details = node('th');
    details.scope = 'row';
    const title = node(isDemo ? 'a' : 'strong', row.name);
    if (isDemo) {
      title.href = settings.original + row.id;
      title.target = '_blank';
      title.rel = 'noreferrer';
    }
    details.append(title,node('small','#'+row.id));
    tr.append(node('td',row.year+(row.year>now?' *':'')),details,node('td',row.themeName),node('td',fmt(row.parts)));
    list.append(tr);
  }
  setText('page',ordered.length ? fmt(offset+1)+'–'+fmt(offset+list.childElementCount)+' of '+fmt(ordered.length) : 'No matches');
  el('prev').disabled = !page;
  el('next').disabled = offset+limits.pageSize >= ordered.length;
}
function toggleLoader(visible) {
  el('loader').hidden = !visible;
  el('open').setAttribute('aria-expanded',String(visible));
  setText('open',visible ? 'Close import ↑':'Open CSV files ↓');
  if (!visible) {
    el('files').value = '';
    setText('problem','');
  }
}
el('clearTheme').onclick = ()=>{ el('theme').value=''; filter(); el('theme').focus(); };
el('themes').ontoggle = ()=>{ if(el('themes').open && years.length) showThemes(); };
el('open').onclick = ()=>toggleLoader(el('loader').hidden);
el('loader').onsubmit = async event=>{
  event.preventDefault();
  const files = [...el('files').files];
  if (!files.length || files.length>2) return setText('problem','Choose one sets file and optionally one themes file.');
  for (const id of ['files','load','open','restore']) el(id).disabled = true;
  setText('problem','Reading local files…');
  try {
    const texts = await Promise.all(files.map(readText));
    const {rows,missing,named} = importFiles(texts);
    const stamp = files.map(f=>f.name+' · '+new Date(f.lastModified).toISOString().slice(0,10)).join(' / ');
    const missingNote = named ? missing ? ' · '+fmt(missing)+' unnamed theme IDs' : '' : ' · Theme names require themes.csv';
    start(rows,'File modified dates (UTC) · '+stamp+missingNote+'. Source edition unknown.');
    toggleLoader(false);
    el('theme').focus();
  } catch (err) {
    setText('problem', err.message+' Previous data kept.');
  } finally {
    for (const id of ['files','load','open','restore']) el(id).disabled = false;
  }
};
el('restore').onclick = ()=>{ toggleLoader(false); start(examples); el('theme').focus(); };
el('reset').onclick = reset;
el('query').oninput = ()=>filter();
for (const key of ['theme','future']) el(key).onchange = ()=>filter();
for (const key of ['first','second']) el(key).onchange = compareYears;
el('metric').onchange = chart;
el('inspect').onclick = ()=>inspect('both');
el('firstTop').onclick = e=>{ e.preventDefault(); inspect('a'); };
el('secondTop').onclick = e=>{ e.preventDefault(); inspect('b'); };
el('scope').onchange = el('sort').onchange = sort;
el('prev').onclick = ()=>display(page-1);
el('next').onclick = ()=>display(page+1);
start(examples);

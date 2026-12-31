/* Shared by Node and the offline browser build. No external requests. */
const VultEngine = (() => {
  const model = typeof module === 'object' ? require('./model.js') : VultModel;
  const fields = ['report_id','date','aircraft','ata','component','description','action'];
  const fail = reason => { throw new Error(reason); };
  function csv(text) {
    if (typeof text !== 'string' || text.length > 2000000) fail('Choose a UTF-8 CSV up to 2 MB.');
    text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g,'\n');
    const lines = [];
    let row = [], value = '', quoted = false, closed = false;
    for (let i=0; i<=text.length; i++) {
      const ch = text[i] ?? '\n';
      if (quoted) {
        if (ch !== '"') value += ch;
        else if (text[i+1] === '"') { value += '"'; i++; }
        else { quoted=false; closed=true; }
      } else if (ch === ',' || ch === '\n') {
        row.push(value.trim()); value = ''; closed = false;
        if (row.length>fields.length) fail('Too many fields. Use quotes around text containing commas.');
        if (ch==='\n') { if (row.some(Boolean) || row.length>1) lines.push(row); row=[]; }
        if (lines.length>5001) fail('Limit the file to 5,000 reports.');
      } else if (closed) {
        if (!/[ \t]/.test(ch)) fail('Unexpected characters after a quoted field.');
      } else if (ch === '"') {
        if (value.trim()) fail('Unexpected quote inside an unquoted field.');
        value=''; quoted=true;
      } else value+=ch;
    }
    if (quoted) fail('Unclosed quotation mark in the CSV.');
    const header = (lines.shift() || []).map(s=>s.toLowerCase());
    if (new Set(header).size!==header.length || fields.slice(0,6).some(f=> !header.includes(f)) || header.some(f=>!fields.includes(f)))
      fail('Use these column names, with action optional: '+fields.join(', '));
    return lines.map((line,i)=>{
      if (line.length!==header.length) fail('Record '+(i+1)+' has a different number of fields from its header.');
      return Object.fromEntries(header.map((h,n)=>[h,line[n]]));
    });
  }
  function normalize(input) {
    if (!Array.isArray(input) || !input.length || input.length>5000) fail('Supply 1 to 5,000 reports.');
    const ids = new Map(), warnings=[];
    input.forEach((x,n) => {
      const error = m=>fail('Record '+(n+1)+' — '+m);
      if (!x || typeof x !=='object' || Array.isArray(x)) error('Expected a report.');
      const r={};
      for (const f of fields) {
        const v = x[f] ?? (f==='action'?'':null);
        if (typeof v!=='string' || (!v.trim() && f!=='action')) error('Missing or invalid '+f+'. Supply text.');
        if (v.length > ({description:1800,action:1400,component:110}[f]||48)) error(f+' exceeds the length limit.');
        r[f]=v.trim();
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date) || !Number.isFinite(Date.parse(r.date)) ||
          new Date(r.date).toISOString().slice(0,10)!==r.date) error('Use a real date in YYYY-MM-DD format.');
      if (!/^\d{2}$/.test(r.ata)) error('Use a two-digit ATA chapter.');
      for (const f of ['aircraft','report_id']) {
        if (!/^[a-z0-9][a-z0-9._/-]{0,47}$/i.test(r[f])) error('Invalid '+f+' identifier.');
        r[f]=r[f].toUpperCase();
      }
      r.component = r.component.replace(/\s+/g,' ');
      if (ids.has(r.report_id)) {
        if (JSON.stringify(ids.get(r.report_id))!==JSON.stringify(r)) error('Conflicting report ID '+r.report_id+'.');
        warnings.push('Ignored duplicate ID '+r.report_id+'.');
      } else ids.set(r.report_id,r);
    });
    const records=[...ids.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.report_id.localeCompare(b.report_id));
    return {records,warnings};
  }
  function analyze(input, days=30) {
    if (![7,30,90,0].includes(days)) fail('Use 7, 30, 90, or 0 (all) days.');
    const {records,warnings}=normalize(input);
    const end=records[0].date;
    const start=days?new Date(Date.parse(end)-(days-1)*86400000).toISOString().slice(0,10):records.at(-1).date;
    const reports = records.filter(r=>r.date>=start).map(r=>({...r,...model.classify(r.description)}));
    const sets = new Map(), patterns=new Map();
    for (const r of reports) {
      const family=r.family;
      const key=JSON.stringify([r.aircraft,r.ata,r.component.toLowerCase(),family,family?null:r.report_id]);
      if (!sets.has(key)) sets.set(key, {key,aircraft:r.aircraft,ata:r.ata,component:r.component,family,items:[]});
      sets.get(key).items.push(r);
      if (!family) continue;
      const pk=JSON.stringify([r.ata,r.component.toLowerCase(),family]);
      if(!patterns.has(pk)) patterns.set(pk,{ata:r.ata,component:r.component,family,tails:new Set(),ids:[]});
      const pattern=patterns.get(pk);
      pattern.tails.add(r.aircraft); pattern.ids.push(r.report_id);
    }
    const groups=[...sets.values()].map(g=>{
      const dates=[...new Set(g.items.map(r=>r.date))];
      const span=(Date.parse(dates[0])-Date.parse(dates.at(-1)))/86400000;
      return {...g,dates,span,kind: !g.family?'manual': dates.length>1?'repeat':'single'};
    }).sort((a,b)=>b.dates.length-a.dates.length || b.dates[0].localeCompare(a.dates[0]) || a.key.localeCompare(b.key));
    const fleet=[...patterns.values()].filter(p=>p.tails.size>1)
      .map(p=>({...p,tails:[...p.tails].sort()})).sort((a,b)=>b.tails.length-a.tails.length || b.ids.length-a.ids.length);
    return {model:model.version,days,start,end,uniqueRecords:records.length,warnings, reports,groups,fleet,
      notice:'Research prototype. Report similarity is not a diagnosis or a measure of risk. No inspection, dispatch, or airworthiness decisions.'};
  }
  return {csv,normalize,analyze,fields};
})();
if (typeof module === 'object') module.exports = VultEngine;

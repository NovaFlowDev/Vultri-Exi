'use strict';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const pretty=(d,y=false)=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:y?'numeric':undefined,timeZone:'UTC'});
const unique=xs=>new Set(xs).size;
const tag=(n,label)=>n+' '+label+(n===1?'':'s');
let original, analysis, days=30, demo=true, view='review', query='', filter='all', selected=0, decisions=new Map(), timer;
function flash(t){ clearTimeout(timer);$('#toast').textContent=t;timer=setTimeout(()=>$('#toast').textContent='',3800); }
function install(csv,isDemo) {
  const raw=VultEngine.csv(csv);
  const result=VultEngine.analyze(raw,30);
  analysis=result; original=raw; days=30; demo=isDemo; view='review';filter='all';query='';selected=0;decisions.clear();
  draw();
}
const key=g=>JSON.stringify(g.items.map(r=>r.report_id).sort());
const mark=g=>decisions.get(key(g)) || {flag:false,note:'',label:'Pending'};
const active=()=>analysis.groups[selected];
const icons={repeat:'Repeat candidate',manual:'Unclassified',single:'One date'};
function renderHeading(){
  const a=analysis, rows=a.reports;
  $('#source').textContent=demo?'Synthetic data':'Local CSV';
  $('#tabs').innerHTML=Object.entries({review:'Review queue',fleet:'Fleet patterns',log:'Report log'}).map(([v,label])=>
    '<button aria-current="'+(view===v?'page':'false')+'" data-action="tab" data-v="'+v+'">'+label+'</button>').join('');
  $('#top').innerHTML='<div><h1>'+({review:'Defect review',fleet:'Across the fleet',log:'Source reports'})[view]+'</h1><div class="sub">'+
    tag(rows.length,'report')+' <i>·</i> '+unique(rows.map(r=>r.aircraft))+' aircraft <i>·</i> '+tag(a.groups.filter(g=>g.kind==='repeat').length,'repeat candidate')+
    (a.warnings.length?' <button class="warning" data-action="warnings">'+tag(a.warnings.length,'duplicate')+' ignored</button>':'')+
    '</div></div><div class="tools"><span class="dateRange">'+pretty(a.start,a.start.slice(0,4)!==a.end.slice(0,4))+' – '+pretty(a.end,true)+'</span>'+
    '<select aria-label="Time window ending at latest report" id="range">'+[7,30,90,0].map(n=>'<option value="'+n+'" '+(days===n?'selected':'')+'>'+(n?n+' days':'All dates')+'</option>').join('')+'</select></div>';
}
function draw() {
  renderHeading();
  if(view==='fleet') return fleet();
  if(view==='log') return log();
  $('#body').innerHTML='<div class="layout"><aside><div class="searchbar"><input type="search" id="search" placeholder="Search aircraft, component, report…" aria-label="Search groups" value="'+esc(query)+'"></div><div class="filters" id="filters"></div><div class="groups scroll" id="groups"></div></aside><article id="detail"></article></div>';
  list();
}
function search(g) {
  const q=query.trim().toLowerCase();
  return !q || g.items.some(r=>Object.values(r).join(' ').toLowerCase().includes(q));
}
function list(){
  const groups=analysis.groups;
  const counts={all:'All',repeat:'Repeats',manual:'Unclassified',flag:'Flagged'};
  const matches=(g,f)=> f==='flag'?mark(g).flag:f==='all'||g.kind===f;
  $('#filters').innerHTML=Object.entries(counts).map(([id,name])=>'<button aria-pressed="'+(id===filter)+'" data-action="filter" data-v="'+id+'">'+name+' <small>'+groups.filter(g=>matches(g,id)).length+'</small></button>').join('');
  const indices=groups.map((g,i)=>i).filter(i=>matches(groups[i],filter)&&search(groups[i])).sort((a,b)=>Number(mark(groups[b]).flag)-Number(mark(groups[a]).flag));
  if(!indices.includes(selected)) selected=indices[0]??-1;
  $('#groups').innerHTML=indices.map(i=>{
    const g=groups[i],m=mark(g);
    return '<button data-action="pick" data-i="'+i+'" class="case '+(i===selected?'current':'')+'" aria-pressed="'+(i===selected)+'"><div class="r"><span class="mono">'+esc(g.aircraft)+'<span class="sep"> / </span> ATA '+g.ata+'</span><span class="kind '+g.kind+'">'+(m.flag?'⚑ ':'')+tag(g.dates.length,'date')+'</span></div><strong>'+esc(g.component)+'</strong><div class="r"><span>'+(g.family||icons.manual)+(m.label!=='Pending'?' · '+esc(m.label):'')+'</span><time>'+pretty(g.dates[0])+'</time></div></button>';
  }).join('') || '<div class="empty">No groups in this view.<br><button data-action="reset">Show all groups</button></div>';
  detail();
}
function detail(){
  const g=active();
  if(!g){$('#detail').innerHTML='<p class="empty">Select a report group to view its evidence.</p>';return;}
  const m=mark(g);
  const desc=g.kind==='manual'?g.items[0].reason:g.family;
  const history=g.items.map((r,i)=>{
    const d=i?Math.round((Date.parse(g.items[i-1].date)-Date.parse(r.date))/86400000):0;
    return '<div class="event"><div class="stamp"><time>'+pretty(r.date,true)+'</time><small>'+(i?(d?tag(d,'day')+' earlier':'Same date'):'Latest')+'</small></div><div class="copy"><div class="mono">'+esc(r.report_id)+'</div><p>'+esc(r.description)+'</p>'+
    (r.action?'<details><summary>Log note</summary><p>'+esc(r.action)+'</p></details>':'')+'</div></div>'
  }).join('');
  $('#detail').innerHTML='<div class="hero"><div class="caption"><span class="heroid">'+esc(g.aircraft)+' &nbsp; / &nbsp; ATA '+g.ata+'</span><h2>'+esc(g.component)+'</h2><div class="family">'+esc(desc)+'</div></div><canvas width="1024" height="332" aria-hidden="true"></canvas></div>'+
    '<div class="statline"><div class="r"><strong>'+tag(g.items.length,'report')+'</strong><i>·</i><span>'+tag(g.dates.length,'distinct date')+'</span><i>·</i><span>'+g.span+'d span</span></div><button class="why" data-action="why">'+(g.kind==='manual'?'Why unclassified?':'Match evidence')+' ↗</button></div>'+
    '<div class="history scroll">'+history+'</div><div class="actions"><div><span class="status">'+esc(m.label)+'</span>'+(m.note?'<small> · Note saved</small>':'')+'</div><div class="r"><button data-action="edit">Review notes</button><button class="'+(m.flag?'flagged':'dark')+'" data-action="flag">'+(m.flag?'⚑ Flagged':'⚐ Flag for review')+'</button></div></div>';
  airframe($('canvas'),g.aircraft);
}
function fleet(){
  const a=analysis;
  const index=new Map(a.groups.map((g,i)=>[JSON.stringify([g.aircraft,g.ata,g.component.toLowerCase(),g.family]),i]));
  $('#body').innerHTML='<div class="sheet scroll"><div class="sheethead"><h2>Similar reports on multiple aircraft</h2><p>Same ATA chapter, component and predicted symptom. Counts describe reports, not failure rates.</p></div>'+
  (a.fleet.map((p,i)=>'<section class="pattern"><div><div class="mono">ATA '+p.ata+' / '+p.tails.length+' AIRCRAFT</div><h3>'+esc(p.component)+'</h3><span>'+esc(p.family)+'</span></div><div class="bars">'+
  p.tails.map(t=>{
    const matches=index.get(JSON.stringify([t,p.ata,p.component.toLowerCase(),p.family]));
    const n=a.groups[matches].items.length;
    return '<button class="bar" data-action="open" data-i="'+matches+'"><span>'+esc(t)+'</span><span><i style="width:'+n/p.ids.length*100+'%"></i></span><b>'+tag(n,'report')+' ↗</b></button>';
  }).join('')+'</div></section>').join('')||'<p class="empty">No cross-aircraft matches in this window.</p>')+'</div>';
}
function log(){
  $('#body').innerHTML='<div class="sheet tableview"><div class="searchbar"><input type="search" id="logsearch" placeholder="Search source records…" aria-label="Search reports"></div><div class="scroll"><table><thead><tr><th>Date / ID</th><th>Aircraft</th><th>Component</th><th>Report text</th><th>Group</th></tr></thead><tbody id="records"></tbody></table></div></div>';
  table('');
}
function table(q){
  const byId=new Map();
  analysis.groups.forEach((g,i)=>g.items.forEach(r=>byId.set(r.report_id,i)));
  $('#records').innerHTML=analysis.reports.filter(r=>Object.values(r).join(' ').toLowerCase().includes(q.toLowerCase())).map(r=>
    '<tr><td>'+pretty(r.date,true)+'<small>'+esc(r.report_id)+'</small></td><td class="mono">'+esc(r.aircraft)+'</td><td>'+esc(r.component)+'<small>ATA '+r.ata+'</small></td><td>'+esc(r.description)+'</td><td><button data-action="open" data-i="'+byId.get(r.report_id)+'">'+esc(r.family||icons.manual)+' ↗</button></td></tr>').join('')||'<tr><td colspan="5">No records match your search.</td></tr>';
}
function dialog(title,content){
  const d=$('#modal');
  d.innerHTML='<div class="modalbar"><h2 id="dialogTitle">'+esc(title)+'</h2><button aria-label="Close" data-action="close">×</button></div><div class="content">'+content+'</div>';
  if(!d.open)d.showModal();
}
function download(data,name,type){
  const url=URL.createObjectURL(new Blob([data],{type}));
  const a=document.createElement('a'); a.download=name; a.href=url;
  document.body.appendChild(a); a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function saveMark(g,m){
  decisions.set(key(g),{...m,ids:g.items.map(x=>x.report_id),window:[analysis.start,analysis.end]});
  list();
}
function pick(i){selected=i;list();if(innerWidth<=820)$('#detail').scrollIntoView({block:'start'});}
const actions={
  help(){
    dialog('How Vult-Exi links reports',
      '<h3>1 · Read the description</h3><p>An offline multinomial naive Bayes model uses 60 synthetic phrases covering six symptom types. It considers the description only. It may misread abbreviations, negations and multiple symptoms. Uncertain text may be left unclassified.</p>'+
      '<h3>2 · Compare the records</h3><p>A repeat candidate requires the same aircraft, two-digit ATA chapter, component name and predicted symptom on two or more distinct dates. The time window ends on your latest report. Reports are sorted by flags, distinct dates, then recency. Exact component wording matters, including left and right.</p>'+
      '<h3>3 · Review the evidence</h3><p>Use Match evidence to check the text, then flag groups or record your assessment. Single entries may still matter. Fleet patterns compare across aircraft. The drawing is illustrative only.</p>'+
      '<h3>Limits</h3><p>Research prototype with no operational validation. No diagnosis, severity rating, maintenance scheduling or flight clearance. Follow approved procedures and qualified personnel. A reviewer label does not retrain the classifier.</p>'+
      '<p>Everything stays in this tab until export. Review notes follow the exact set of report IDs. A changed window can produce a different set. Export includes all saved assessments, even those outside the active window.</p>');
  },
  why(){
    const g=active();
    dialog('Match evidence','<p><strong>'+icons[g.kind]+'</strong> · '+esc(g.aircraft)+' · ATA '+g.ata+' · '+esc(g.component)+'</p><p>'+
      (g.family?'The model suggested <b>'+esc(g.family)+'</b>. The words below contributed to that label. '+(g.dates.length>1?'These records share an aircraft, component and ATA chapter on multiple dates.':'One report date in this window.'):esc(g.items[0].reason)+'. This entry remains separate.')+'</p>'+
      g.items.map(r=>'<div class="evidence"><b class="mono">'+esc(r.report_id)+'</b><p>'+esc(r.description)+'</p><div>'+r.terms.map(t=>'<code>'+esc(t)+'</code>').join(' ')+'</div></div>').join('')+
      '<p>Shared words can have different meanings. Check original records before treating reports as related.</p>');
  },
  load(){
    dialog('Import maintenance reports','<p>Choose a UTF-8 CSV containing synthetic or authorized de-identified records. Processing stays on this device. Maximum 5,000 rows and 2 MB.</p><div class="cols">'+VultEngine.fields.map(x=>'<code>'+x+'</code>').join(' ')+'</div><p>Use YYYY-MM-DD, a two-digit ATA chapter, and consistent component names with position. The action column is optional.</p>'+
    '<button data-action="example">↓ Example CSV</button><hr><label>Choose CSV<input type="file" id="upload" accept=".csv,text/csv"></label><p class="error" id="error" role="alert"></p><p><b>Replacing reports clears review notes and flags.</b> Export first to keep a copy.</p><div class="r">'+(!demo?'<button data-action="demo">Restore demo</button>':'')+'<button class="dark" data-action="apply">Replace reports</button></div>');
  },
  async apply(){
    const file=$('#upload').files[0];
    if(!file){$('#error').textContent='Select a file first.';return;}
    const field=$('#upload');
    try {
      if(file.size>2000000)throw Error('Choose a file under 2 MB.');
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(field!==$('#upload')||!$('#modal').open)return;
      install(text,false);$('#modal').close();flash(analysis.uniqueRecords+' records loaded · '+analysis.reports.length+' in the 30-day window');
    }catch(e){if($('#error'))$('#error').textContent=e.message;}
  },
  edit(){
    const m=mark(active());
    dialog('Review notes','<p>'+esc(active().aircraft)+' · '+esc(active().component)+'</p><label>Reviewer assessment<select id="assessment">'+['Pending','Possibly related','Separate events','More context needed','Reviewed'].map(x=>'<option '+(m.label===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label>'+
      '<label>Notes<textarea id="note" maxlength="1600" rows="5" placeholder="What in the reports supports your assessment?">'+esc(m.note)+'</textarea></label><p>Notes apply to this exact set of reports in this session. Export to keep a copy.</p><button class="dark" data-action="save">Save assessment</button>');
  },
  save(){const g=active();saveMark(g,{...mark(g),label:$('#assessment').value,note:$('#note').value.trim()});$('#modal').close();flash('Review saved in this tab');},
  warnings(){dialog('Duplicate report IDs',analysis.warnings.map(t=>'<p>'+esc(t)+'</p>').join(''));},
  flag(){const g=active(),m=mark(g);saveMark(g,{...m,flag:!m.flag});if(!m.flag)$('#groups').scrollTop=0;flash(m.flag?'Flag removed':'Flagged for human review');},
  export(){
    const reviewedIds=new Set([...decisions.values()].flatMap(m=>m.ids));
    const data={researchOnly:true,dataset:demo?'synthetic':'imported',exported:new Date().toISOString(),analysis,
      assessments:[...decisions.values()],coverage:'Full active time window including filtered groups, plus all session assessments.',
      sessionEvidence:VultEngine.normalize(original).records.filter(r=>reviewedIds.has(r.report_id))};
    download(JSON.stringify(data,null,2),'vult-exi-review-'+analysis.end+'.json','application/json');
  },
  close(){$('#modal').close();},
  demo(){install(SAMPLE,true);$('#modal').close();},
  example(){download(SAMPLE,'synthetic-reports.csv','text/csv');},
  open(b){filter='all';query='';view='review';selected=Number(b.dataset.i);draw();$('.current')?.scrollIntoView({block:'nearest'});if(innerWidth<=820)$('#detail').scrollIntoView();},
  filter(b){filter=b.dataset.v;selected=-1;list();$('#groups').scrollTop=0;},
  reset(){query='';filter='all';draw();},
  tab(b){view=b.dataset.v;draw();if(view==='review')$('.current')?.scrollIntoView({block:'nearest'});},
  pick(b){pick(Number(b.dataset.i));}
};
document.addEventListener('click',e=>{const b=e.target.closest('button[data-action]');if(b)return actions[b.dataset.action](b);});
document.addEventListener('input',e=>{
  if(e.target.id==='search'){query=e.target.value;selected=-1;list();$('#groups').scrollTop=0;}
  if(e.target.id==='logsearch')table(e.target.value);
});
document.addEventListener('change',e=>{
  if(e.target.id!=='range')return;
  days=Number(e.target.value);analysis=VultEngine.analyze(original,days);selected=0;filter='all';query='';draw();
});
install(SAMPLE,true);

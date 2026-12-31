const test=require('node:test');
const assert=require('node:assert/strict');
const server=require('../server');
const page=require('../build');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const csv=readFileSync(require('node:path').join(__dirname,'../examples/synthetic-reports.csv'),'utf8');

test('loopback dev server and complete POST /api/scan lifecycle',async t=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port;
  const post=(body,extra={})=>fetch(base+'/api/scan',{method:'POST',headers:{'Content-Type':'application/json',...extra},body});
  assert.equal(await (await fetch(base)).text(),page());
  const res=await post(JSON.stringify({reports:require('../src/engine').csv(csv),days:30}));
  assert.equal(res.status,200);
  assert.equal((await res.json()).reports.length,21);
  assert.equal((await post('{}')).status,422);
  assert.equal((await post('not json')).status,400);
  assert.equal((await post('{}',{'Content-Type':'text/plain'})).status,415);
  assert.equal((await post('{}',{origin:'https://example.invalid'})).status,403);
  assert.equal((await post('x'.repeat(2000001))).status,413);
});
/* Small DOM adapter for testing the generated JavaScript, not a rendering test. */
function harness(){
  const elements={}, events={}, downloads=[];
  function lookup(s){
    if(s==='canvas')return null;
    return elements[s]??={innerHTML:'',value:'',textContent:'',showModal(){this.open=true;},close(){this.open=false;},scrollIntoView(){}};
  }
  const document={querySelector:lookup,addEventListener:(name,fn)=>events[name]=fn,
    body:{appendChild(){}},createElement(){return {click(){},remove(){}};}};
  const ctx={document,Blob,TextDecoder,innerWidth:1280,URL:{createObjectURL(b){downloads.push(b);return 'blob:demo';},revokeObjectURL(){}},
    setTimeout(){},clearTimeout(){}};
  vm.runInNewContext(page().split('<script>')[1].split('</script>')[0],ctx);
  return {el:lookup,downloads,click:(action,v,i)=>events.click({target:{closest:()=>({dataset:{action,v,i}})}}),
    type:(id,value)=>events.input({target:{id,value}}),window:days=>events.change({target:{id:'range',value:String(days)}})};
}
test('self-contained script renders review, filters, match terms, log and fleet markup',()=>{
  const h=harness();
  assert.match(h.el('#detail').innerHTML,/4 reports/);
  h.click('why');assert.match(h.el('#modal').innerHTML,/disappears/);
  h.click('filter','manual');assert.match(h.el('#groups').innerHTML,/No |handset/i);
  h.click('reset');h.type('search','VX-316');assert.match(h.el('#detail').innerHTML,/VX-316/);
  h.click('tab','fleet');assert.match(h.el('#body').innerHTML,/Similar reports/);
  h.click('tab','log');assert.match(h.el('#records').innerHTML,/MR-1084/);
  h.type('logsearch','no-match-here');assert.match(h.el('#records').innerHTML,/No records/);
  h.click('open',null,0);assert.match(h.el('#detail').innerHTML,/VX-204/);
});
test('review flags stay attached to exact source IDs after window changes, notes export',async()=>{
  const h=harness();
  h.click('flag');h.click('edit');h.el('#assessment').value='Separate events';h.el('#note').value='Review of demo';
  h.click('save');assert.match(h.el('#detail').innerHTML,/Separate events/);
  h.window(7);assert.doesNotMatch(h.el('#detail').innerHTML,/Separate events/);
  h.click('export');const review=JSON.parse(await h.downloads[0].text());
  assert.equal(review.assessments[0].flag,true);assert.equal(review.assessments[0].note,'Review of demo');
  assert.equal(review.sessionEvidence.length,4);assert.equal(review.analysis.days,7);
  h.window(30);assert.match(h.el('#detail').innerHTML,/Separate events/);
  h.click('filter','flag');h.click('flag');assert.match(h.el('#groups').innerHTML,/No groups/);
});
test('bad import keeps current dataset, valid import replaces data, markup is escaped',async()=>{
  const h=harness();
  h.click('load');h.el('#upload').files=[new Blob(['bad'])];
  await h.click('apply');assert.ok(h.el('#error').textContent);assert.match(h.el('#detail').innerHTML,/4 reports/);
  h.el('#upload').files=[new Blob(['report_id,date,aircraft,ata,component,description\nNEW,2026-04-19,VX-8,25,<foo>,loose hinge <b>'])];
  await h.click('apply');assert.match(h.el('#detail').innerHTML,/&lt;foo&gt;/);
  assert.match(h.el('#detail').innerHTML,/&lt;b&gt;/);assert.equal(h.el('#source').textContent,'Local CSV');
  h.click('demo');assert.equal(h.el('#source').textContent,'Synthetic data');
});

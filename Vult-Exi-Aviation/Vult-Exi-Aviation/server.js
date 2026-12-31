// Optional local interface. The page runs the same analysis in the browser.
const http=require('node:http');
const page=require('./build.js');
const engine=require('./src/engine.js');
function serve(req,res) {
  const send=(status,body,html=false)=>{
    res.writeHead(status,{'Content-Type':(html?'text/html':'application/json')+'; charset=utf-8',
      'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','X-Frame-Options':'DENY'});
    res.end(html?body:JSON.stringify(body));
  };
  if (!/^127\.0\.0\.1(:\d+)?$/.test(req.headers.host||'') ||
      (req.headers.origin && req.headers.origin!=='http://'+req.headers.host)) return send(403,{error:'Loopback only.'});
  if(req.url==='/' && req.method==='GET')return send(200,page(),true);
  if(req.url!=='/api/scan')return send(404,{error:'Route unavailable.'});
  if(req.method!=='POST')return send(405,{error:'Use POST.'});
  if(req.headers['content-type']?.split(';')[0].trim().toLowerCase()!=='application/json') return send(415,{error:'Use application/json.'});
  let count=0;
  const body=[];
  req.on('data',chunk=>{
    count+=chunk.length;
    if(count>2000000){if(!res.writableEnded)send(413,{error:'Limit request to 2 MB.'});return;}
    body.push(chunk);
  });
  req.on('end',()=>{
    if(res.writableEnded)return;
    let parsed;
    try {parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(body)));}
    catch{return send(400,{error:'Expected UTF-8 JSON.'});}
    try {send(200,engine.analyze(parsed?.reports,parsed?.days));}
    catch(e){send(422,{error:e.message});}
  });
}
const server=http.createServer(serve);
if(require.main===module)server.listen(Number(process.env.PORT||3030),'127.0.0.1',()=>console.log('Vult-Exi  http://127.0.0.1:'+server.address().port));
module.exports=server;

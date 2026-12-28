#!/usr/bin/env node
// RIG//LAB — LAN-сервер рекордов и раздачи статики. Zero-deps: node server.js (Node 18+).
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os');
const ROOT=__dirname,PORT=process.env.PORT||8080,DB=path.join(ROOT,'records.json');
let records=[];try{records=JSON.parse(fs.readFileSync(DB,'utf8')).records||[];}catch(e){}
let saveT=null;const save=()=>{clearTimeout(saveT);saveT=setTimeout(()=>{try{fs.writeFileSync(DB,JSON.stringify({records},null,1));}catch(e){console.error('save:',e.message);}},400);};
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2','.md':'text/plain; charset=utf-8'};
const clean=s=>String(s??'').replace(/[<>]/g,'').slice(0,60);
const valid=r=>r&&typeof r.id==='string'&&r.id.length<40&&typeof r.name==='string'&&r.scores&&typeof r.scores==='object'
  &&Object.values(r.scores).every(v=>Number.isFinite(v)&&Math.abs(v)<1e9)&&r.metrics&&typeof r.metrics==='object'&&r.build&&typeof r.build==='object';
const cors=res=>{res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Methods','GET,POST,DELETE,OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');};
const json=(res,code,obj)=>{cors(res);res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj));};
const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://x');cors(res);
  if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
  if(u.pathname==='/api/health')return json(res,200,{ok:true,service:'riglab-records',version:1,count:records.length});
  if(u.pathname==='/api/records'&&req.method==='GET')return json(res,200,{records});
  if(u.pathname==='/api/records'&&req.method==='POST'){
    let body='',size=0;
    req.on('data',c=>{size+=c.length;if(size>300*1024){req.destroy();return;}body+=c;});
    req.on('end',()=>{try{
      const r=JSON.parse(body);
      if(!valid(r))return json(res,400,{error:'bad record'});
      r.name=clean(r.name);r.buildName=clean(r.buildName);r.ts=Number.isFinite(r.ts)?r.ts:Date.now();r.origin='lan';
      records=records.filter(x=>x.id!==r.id);records.push(r);
      if(records.length>800)records.sort((a,b)=>b.ts-a.ts).splice(800);
      save();json(res,200,{ok:true,count:records.length});
    }catch(e){json(res,400,{error:'bad json'});}});
    return;}
  if(u.pathname.startsWith('/api/records/')&&req.method==='DELETE'){
    const id=decodeURIComponent(u.pathname.split('/').pop());
    records=records.filter(x=>x.id!==id);save();return json(res,200,{ok:true});}
  // статика
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';
  const file=path.normalize(path.join(ROOT,p));
  if(!file.startsWith(ROOT))return json(res,403,{error:'forbidden'});
  fs.readFile(file,(err,data)=>{
    if(err){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});return res.end('404');}
    res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});
    res.end(data);});
});
server.listen(PORT,'0.0.0.0',()=>{
  console.log('\n  RIG//LAB LAN-сервер рекордов запущен.\n');
  console.log('  Откройте на этой машине:  http://localhost:'+PORT);
  const ifs=os.networkInterfaces();
  for(const name of Object.keys(ifs))for(const i of ifs[name]||[])
    if(i.family==='IPv4'&&!i.internal)console.log('  В локальной сети:         http://'+i.address+':'+PORT);
  console.log('\n  Рекорды пишутся в records.json. Ctrl+C — остановка.\n');
});
process.on('SIGINT',()=>{try{fs.writeFileSync(DB,JSON.stringify({records},null,1));}catch(e){};process.exit(0);});
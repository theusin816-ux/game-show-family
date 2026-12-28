const http=require('http'),fs=require('fs'),crypto=require('crypto'),QR=require('qrcode'),{WebSocketServer}=require('ws');
const Q={
Animais:[['Os polvos têm ___ corações.','três','oito','dois'],['O cocô em formato de cubo é feito pelo ___.','vombate','castor','tatu'],['O animal nacional da Escócia é o ___.','unicórnio','cervo','dragão'],['As impressões digitais do ___ são muito parecidas com as humanas.','coala','guaxinim','porco'],['Em 1932, a Austrália fez uma operação militar contra ___.','emus','coelhos','cangurus']],
Brasil:[['Antes do Rio de Janeiro, a capital do Brasil era ___.','Salvador','Recife','Ouro Preto'],['Os primeiros selos brasileiros ficaram conhecidos como Olho de ___.','boi','gato','peixe'],['A bandeira do Brasil tem 27 ___.','estrelas','letras','faixas'],['Um dos primeiros nomes dados pelos portugueses ao Brasil foi Ilha de ___.','Vera Cruz','Santa Luzia','São Tomé']],
Curiosidades:[['No calor, a Torre Eiffel fica um pouco mais ___.','alta','torta','azul'],['Para a botânica, a ___ é uma baga.','banana','maçã','amora'],['Na Inglaterra antiga, havia pessoas pagas para acordar os outros batendo na ___.','janela','panela','chaminé']]};
const rooms=new Map(),id=()=>crypto.randomBytes(9).toString('hex'),mix=a=>a.map(v=>[Math.random(),v]).sort((x,y)=>x[0]-y[0]).map(v=>v[1]);
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const send=(ws,o)=>ws&&ws.readyState===1&&ws.send(JSON.stringify(o));
const on=r=>r.players.filter(p=>p.ws);
function push(r){
 if(!on(r).some(p=>p.id===r.host))r.host=on(r)[0]?.id||r.host;
 const base={t:'state',code:r.code,qr:r.qr,url:r.url,phase:r.phase,paused:!!r.paused,left:r.paused||Math.max(0,r.end-Date.now()),
  round:r.i+1,total:r.qs.length,q:r.qs[r.i]?.[0],cats:Object.keys(Q),
  players:r.players.map(p=>({name:p.name,av:p.av,score:p.score,on:!!p.ws,host:p.id===r.host,done:r.phase==='lie'?!!p.lie:!!p.vote})),
  opts:r.phase==='vote'?r.opts.map(o=>o.text):[],
  reveal:r.phase==='reveal'?r.opts.map(o=>({text:o.text,truth:o.truth,by:o.by.map(p=>p.name),votes:r.players.filter(p=>p.vote===o.text).map(p=>p.name)})):[]};
 send(r.tv,base);
 for(const p of r.players)send(p.ws,{...base,me:{name:p.name,host:p.id===r.host,done:r.phase==='lie'?!!p.lie:!!p.vote,own:r.opts.find(o=>o.by.includes(p))?.text,err:p.err}});
}
function phase(r,ph){r.phase=ph;r.paused=0;clearTimeout(r.timer);
 if(ph==='lie'){r.opts=[];r.players.forEach(p=>{p.lie=p.vote=p.err=null});}
 if(ph==='vote'){const t=r.qs[r.i],o=[{text:t[1],truth:true,by:[]}];
  for(const p of r.players)if(p.lie){const e=o.find(x=>norm(x.text)===norm(p.lie));e?e.by.push(p):o.push({text:p.lie,by:[p]});}
  for(const lie of t.slice(2))if(o.length<4&&!o.some(x=>norm(x.text)===norm(lie)))o.push({text:lie,by:[]});
  r.opts=mix(o);}
 if(ph==='reveal')for(const p of r.players){const o=r.opts.find(x=>x.text===p.vote);if(!o)continue;
  if(o.truth)p.score+=1000;else o.by.forEach(a=>a.score+=500);}
 if(ph==='lie'||ph==='vote')run(r,r.secs*1000);else r.end=0;
}
function run(r,ms){r.end=Date.now()+ms;r.timer=setTimeout(()=>{phase(r,r.phase==='lie'?'vote':'reveal');push(r)},ms);}
function check(r){if(r.paused||!on(r).length)return;
 if(r.phase==='lie'&&on(r).every(p=>p.lie))phase(r,'vote');
 else if(r.phase==='vote'&&on(r).every(p=>p.vote))phase(r,'reveal');}
function act(r,p,m){
 const text=String(m.text||'').trim().slice(0,40);
 if(m.t==='lie'&&r.phase==='lie'&&!r.paused&&text&&!p.lie){
  if(norm(text)===norm(r.qs[r.i][1]))p.err='Essa é a verdade! Invente uma mentira.';else{p.lie=text;p.err=null;}}
 if(m.t==='vote'&&r.phase==='vote'&&!r.paused&&!p.vote&&r.opts.some(o=>o.text===m.text&&!o.by.includes(p)))p.vote=m.text;
 if(p.id!==r.host)return;
 if(m.t==='start'&&r.phase==='lobby'&&on(r).length>=2){
  const pool=Q[m.cat]||Object.values(Q).flat();r.qs=mix(pool).slice(0,Math.min(+m.rounds||5,pool.length));
  r.secs=[75,50,30][m.level]||50;r.i=0;r.players.forEach(p=>p.score=0);phase(r,'lie');}
 if(m.t==='next'&&r.phase==='reveal'){if(r.i+1<r.qs.length){r.i++;phase(r,'lie')}else phase(r,'end');}
 if(m.t==='pause'&&(r.phase==='lie'||r.phase==='vote')){
  if(r.paused){const ms=r.paused;r.paused=0;run(r,ms)}else{r.paused=Math.max(1,r.end-Date.now());clearTimeout(r.timer)}}
 if(m.t==='stop'&&r.phase!=='lobby')phase(r,'end');
 if(m.t==='again'&&r.phase==='end'){r.i=0;r.qs=[];r.players.forEach(p=>p.score=0);phase(r,'lobby');}
 if(m.t==='close'){clearTimeout(r.timer);[r.tv,...r.players.map(p=>p.ws)].forEach(w=>send(w,{t:'closed'}));rooms.delete(r.code);}
}
const server=http.createServer((q,s)=>{s.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(__dirname+'/index.html').pipe(s)});
new WebSocketServer({server,maxPayload:2000}).on('connection',ws=>{
 let r,p;ws.alive=true;ws.on('pong',()=>ws.alive=true);
 ws.on('message',async raw=>{let m;try{m=JSON.parse(raw)}catch{return}if(!m)return;
  if(m.t==='tv'){r=rooms.get(m.code);
   if(!r||r.key!==m.key){let code;do code=Array.from({length:5},()=>'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[crypto.randomInt(31)]).join('');while(rooms.has(code));
    const url=String(m.origin)+'/?sala='+code;
    r={code,url,key:id(),qr:await QR.toDataURL(url,{width:500,margin:1}),players:[],phase:'lobby',i:0,qs:[],opts:[],seen:Date.now()};rooms.set(code,r);}
   r.tv=ws;send(ws,{t:'key',code:r.code,key:r.key});return push(r);}
  if(m.t==='join'){r=rooms.get(String(m.code).toUpperCase());
   if(!r)return send(ws,{t:'error',msg:'Sala não encontrada ou encerrada.'});
   p=r.players.find(x=>x.token===m.token);
   if(!p){const name=String(m.name||'').trim().slice(0,14);
    if(!name)return send(ws,{t:'ask'});
    if(r.phase!=='lobby'||r.players.length>=12)return send(ws,{t:'error',msg:'A partida já começou ou a sala está cheia.'});
    if(r.players.some(x=>norm(x.name)===norm(name)))return send(ws,{t:'error',msg:'Esse nome já está na sala.'});
    p={id:id(),token:id(),name,av:['🦊','🐸','🐼','🦁','🐙','🦉','🐯','🐨','🐵','🦄','🐧','🐝'][r.players.length],score:0};r.players.push(p);r.host=r.host||p.id;}
   p.ws=ws;send(ws,{t:'token',token:p.token});return push(r);}
  if(r&&p&&p.ws===ws&&rooms.has(r.code)){r.seen=Date.now();act(r,p,m);if(rooms.has(r.code)){check(r);push(r)}}
 });
 ws.on('close',()=>{if(!r)return;if(p&&p.ws===ws)p.ws=null;if(r.tv===ws)r.tv=null;if(rooms.has(r.code)){check(r);push(r)}});
});
setInterval(()=>{for(const r of rooms.values()){for(const w of [r.tv,...r.players.map(p=>p.ws)])if(w){if(!w.alive)w.terminate();else{w.alive=false;w.ping()}}
 if(!r.tv&&!on(r).length&&Date.now()-r.seen>18e5)rooms.delete(r.code)}},15000);
server.listen(process.env.PORT||3000);

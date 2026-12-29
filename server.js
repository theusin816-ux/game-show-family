const http=require('http'),fs=require('fs'),crypto=require('crypto'),QR=require('qrcode'),{WebSocketServer}=require('ws');
const Q={
'Nosso Brasil':[['No folclore, quem é o personagem de uma perna só, com gorro vermelho, que adora pregar peças?','Saci-Pererê','Curupira','Boitatá','Boto'],['Inaugurada em 1960 no Planalto Central, que cidade substituiu o Rio de Janeiro como capital?','Brasília','Goiânia','Salvador','Belo Horizonte'],['Que prato, muito servido aos sábados, é feito com feijão preto e carnes de porco?','Feijoada','Moqueca','Vatapá','Baião de dois'],['Qual é o maior estado brasileiro em território, coberto em grande parte pela Floresta Amazônica?','Amazonas','Pará','Mato Grosso','Minas Gerais'],['Em que festa são comuns a quadrilha, a fogueira, a canjica e as bandeirinhas coloridas?','Festa Junina','Carnaval','Folia de Reis','Oktoberfest']],
'Ciências':[['As plantas usam a luz do Sol para produzir o próprio alimento. Como se chama esse processo?','Fotossíntese','Respiração','Digestão','Evaporação'],['Qual planeta do Sistema Solar é famoso pelos grandes anéis feitos principalmente de gelo e rocha?','Saturno','Marte','Vênus','Mercúrio'],['Ao nível do mar, a quantos graus Celsius a água pura começa a ferver?','100','50','90','212'],['Qual é o maior órgão do corpo humano, que nos protege do que vem de fora?','Pele','Fígado','Pulmão','Cérebro'],['Que gás o nosso corpo precisa retirar do ar quando respiramos?','Oxigênio','Nitrogênio','Hélio','Hidrogênio']],
'Bichos':[['Qual é o maior animal que vive hoje na Terra, podendo passar de 25 metros?','Baleia-azul','Elefante-africano','Tubarão-baleia','Girafa'],['Qual destes mamíferos voa de verdade, batendo as asas, e costuma sair à noite?','Morcego','Esquilo-voador','Pinguim','Coruja'],['Que animal de focinho comprido usa a língua pegajosa para comer formigas?','Tamanduá','Tatu','Anta','Capivara'],['Qual é o maior roedor do mundo, muito visto perto de rios e lagoas?','Capivara','Paca','Castor','Cutia'],['Antes de ganhar asas e virar borboleta, o inseto passa uma fase da vida como o quê?','Lagarta','Girino','Alevino','Minhoca']],
'Filmes e desenhos':[['Em O Rei Leão, como se chama o filhote que precisa crescer e voltar para assumir o reino?','Simba','Scar','Timão','Mufasa'],['Em Toy Story, qual é o nome do caubói de brinquedo que lidera a turma?','Woody','Buzz','Rex','Andy'],['Que turma dos quadrinhos, criada por Mauricio de Sousa, tem Cebolinha, Cascão e Magali?','Turma da Mônica','Turma do Pererê','Menino Maluquinho','Sítio do Picapau Amarelo'],['No seriado Chaves, onde o menino costuma se esconder na vila?','No barril','Na caixa-d’água','No armário','No telhado'],['Em Procurando Nemo, que tipo de peixe é o pequeno Nemo?','Peixe-palhaço','Peixe-dourado','Baiacu','Peixe-espada']],
'Música':[['Que instrumento tem teclas brancas e pretas que acionam martelos para bater em cordas?','Piano','Violão','Flauta','Sanfona'],['Que cantor é chamado de Rei no Brasil e ficou famoso com a canção Emoções?','Roberto Carlos','Caetano Veloso','Gilberto Gil','Tim Maia'],['Qual ritmo é a grande marca dos desfiles das escolas no carnaval do Rio?','Samba','Frevo','Forró','Bossa nova'],['Quantas cordas tem o violão mais comum, aquele das rodas de família?','6','4','5','8'],['Luiz Gonzaga, o Rei do Baião, ficou famoso tocando qual instrumento?','Sanfona','Cavaquinho','Berimbau','Violino']],
'Esportes':[['Quantos jogadores cada time de futebol põe em campo no começo, contando o goleiro?','11','9','10','12'],['Em que esporte a equipe manda a bola por cima da rede usando, em regra, até três toques?','Vôlei','Basquete','Handebol','Futsal'],['Qual seleção é a única pentacampeã da Copa do Mundo masculina de futebol?','Brasil','Alemanha','Itália','Argentina'],['Quantos anéis entrelaçados formam o símbolo dos Jogos Olímpicos?','5','4','6','7'],['Em que categoria do automobilismo Ayrton Senna foi três vezes campeão mundial?','Fórmula 1','Fórmula Indy','Rali','Stock Car']]};
const rooms=new Map(),id=()=>crypto.randomBytes(9).toString('hex'),mix=a=>a.map(v=>[Math.random(),v]).sort((x,y)=>x[0]-y[0]).map(v=>v[1]);
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const send=(ws,o)=>ws&&ws.readyState===1&&ws.send(JSON.stringify(o));
const on=r=>r.players.filter(p=>p.ws);
function push(r){
 if(!on(r).some(p=>p.id===r.host))r.host=on(r)[0]?.id||r.host;
 const f=r.phase,q=r.qs[r.i],show=f==='reveal';
 const base={t:'state',code:r.code,qr:r.qr,url:r.url,phase:f,paused:!!r.paused,left:r.paused||Math.max(0,r.end-Date.now()),dur:r.dur,secs:r.secs,
  round:r.i+1,total:r.qs.length,quick:r.i%2===1,final:r.i===r.qs.length-1,cats:Object.keys(Q),cat:q&&Object.keys(Q).find(c=>Q[c].includes(q)),
  turn:r.players.find(p=>p.id===r.turn)?.name,hmode:r.players.find(p=>p.id===r.turn)?.mode,
  rival:r.players.find(p=>p.id===r.rival)?.name,cover:r.cover,bonus:r.bonus,
  players:r.players.map(p=>({name:p.name,av:p.av,score:p.score,gain:p.gain,bet:p.bet,on:!!p.ws,host:p.id===r.host,done:f==='bet'?!!p.bet:!!p.vote}))};
 send(r.tv,{...base,q:f==='bet'?null:q?.[0],opts:f==='ask'||(f==='answer'&&base.hmode==='multi')||show?r.opts:[],answer:show?q[1]:null,said:show?r.said:null});
 for(const p of r.players)send(p.ws,{...base,me:{name:p.name,guess:p.guess,shield:p.shield,tip:p.tip,hide:p.hide,saved:p.saved,rival:p.id===r.rival,fan:!!r.fans?.has(p.id),host:p.id===r.host,score:p.score,bet:p.bet,gain:p.gain,done:!!p.vote,turn:p.id===r.turn,mode:p.mode,cool:p.cool>Date.now(),max:Math.max(100,Math.floor(p.score/2))}});
}
function phase(r,ph){r.phase=ph;r.paused=0;r.end=0;clearTimeout(r.timer);
 if(ph==='bet'){r.turn=r.said=r.rival=r.cover=null;r.bonus=false;r.fans=new Set();r.players.forEach(p=>{p.hide=p.guess=null;p.saved=false});r.opts=mix(r.qs[r.i].slice(1));r.players.forEach(p=>{p.vote=p.bet=p.mode=null;p.gain=p.cool=0});run(r,20000);}
 if(ph==='ask'||ph==='buzz'||ph==='answer')run(r,r.secs*1000);
 if(ph==='reveal'){const a=norm(r.qs[r.i][1]),k=r.i===r.qs.length-1?2:1;r.right=null;
  for(const p of r.players){if(r.i%2&&p.id!==r.turn)continue;
   const g=norm(p.vote||''),open=p.mode==='open';
   const ok=g===a||(open&&g.length>=a.length*.4&&g.length>=3&&a.includes(g));
   if(p.id===r.turn)r.right=ok;
   const old=p.score;if(!ok&&p.shield){p.shield=0;p.saved=true;if(p.id===r.turn)r.said=p.vote;continue;}p.score=ok?old+p.bet*k*(open?2:1):Math.max(200,old-p.bet*k);p.gain=p.score-old;
   if(p.id===r.turn)r.said=p.vote;}
  const h=r.players.find(p=>p.id===r.turn),v=r.players.find(p=>p.id===r.rival);
  if(h&&v&&r.cover){const ok=h.gain>0,x=Math.round(h.bet/2)*k*(ok?1:-1);
   for(const [p,d] of [[h,x],[v,-x]]){const old=p.score;p.score=Math.max(200,old+d);p.gain+=p.score-old;}}
  if(r.right!==null&&r.i%2)for(const p of r.players)if(p.guess!==null){const old=p.score;p.score=Math.max(200,old+p.bet*k*(p.guess===r.right?1:-1));p.gain=p.score-old;}}
}
function after(r){ // o que vem quando o tempo acaba ou todos respondem
 if(r.phase==='bet'){r.players.forEach(p=>p.bet=p.bet||100);phase(r,r.i%2?'buzz':'ask')}else phase(r,'reveal');}
function run(r,ms){if(!r.paused)r.dur=r.phase==='bet'?20000:r.secs*1000;r.end=Date.now()+ms;r.timer=setTimeout(()=>{after(r);push(r)},ms);}
function check(r){if(r.paused||!on(r).length)return;
 if((r.phase==='bet'&&on(r).every(p=>p.bet))||(r.phase==='ask'&&on(r).every(p=>p.vote))||(r.phase==='answer'&&r.players.find(p=>p.id===r.turn)?.vote&&(!r.rival||r.cover!==null)&&on(r).every(p=>p.id===r.turn||p.guess!==null||(p.id===r.rival&&r.cover))))after(r);}
function act(r,p,m){const live=!r.paused;
 if(m.t==='bet'&&r.phase==='bet'&&live&&!p.bet)p.bet=[100,200,300].includes(+m.v)?+m.v:100;
 if(m.t==='buzz'&&r.phase==='buzz'&&live&&!(p.cool>Date.now())){
  if(r.secs*1000-(r.end-Date.now())<4000){p.cool=Date.now()+2000;setTimeout(()=>push(r),2100)}
  else{r.turn=p.id;phase(r,'answer')}}
 if(m.t==='mode'&&r.phase==='answer'&&p.id===r.turn&&!p.mode)p.mode=m.v==='open'?'open':'multi';
 if(m.t==='vote'&&live&&!p.vote&&(r.phase==='ask'||(r.phase==='answer'&&p.id===r.turn&&p.mode))){
  p.vote=p.mode==='open'?String(m.v||'').trim().slice(0,40):r.opts[+m.v];}
 const mine=r.phase==='answer'&&p.id===r.turn;
 if(m.t==='guess'&&r.phase==='answer'&&live&&!mine&&p.guess===null&&!(p.id===r.rival&&r.cover))p.guess=!!m.v;
 if(m.t==='dare'&&mine&&p.mode==='open'&&!p.vote&&!r.rival){const v=r.players[+m.v];if(v&&v!==p&&v.ws)r.rival=v.id;}
 if(m.t==='cover'&&r.phase==='answer'&&p.id===r.rival&&r.cover===null)r.cover=!!m.v;
 if(m.t==='tip'&&live&&p.tip&&!p.vote&&(r.phase==='ask'||(mine&&p.mode==='multi'))){p.tip=0;p.hide=mix([0,1,2,3].filter(i=>r.opts[i]!==r.qs[r.i][1])).slice(0,2);}
 if(m.t==='fan'&&r.phase==='reveal'&&r.said&&p.id!==r.turn){r.fans.add(p.id);const h=r.players.find(x=>x.id===r.turn);
  if(h.mode==='open'&&!r.bonus&&r.fans.size>(r.players.length-1)/2){r.bonus=true;h.score+=100;h.gain+=100;}}
 if(m.t==='vote'&&mine&&p.vote&&r.end-Date.now()>8000){clearTimeout(r.timer);run(r,8000);}
 if(p.id!==r.host)return;
 if(m.t==='start'&&r.phase==='lobby'&&on(r).length>=2){
  const pool=Q[m.cat]||Object.values(Q).flat();r.qs=mix(pool).slice(0,Math.min(+m.rounds||6,pool.length));
  r.i=0;r.players.forEach(p=>{p.score=1000;p.shield=p.tip=+p.help});phase(r,'bet');}
 if(m.t==='next'&&r.phase==='reveal'){if(r.i+1<r.qs.length){r.i++;phase(r,'bet')}else phase(r,'end');}
 if(m.t==='pause'&&['bet','ask','buzz','answer'].includes(r.phase)){
  if(r.paused){run(r,r.paused);r.paused=0}else{r.paused=Math.max(1,r.end-Date.now());clearTimeout(r.timer)}}
 if(m.t==='stop'&&r.phase!=='lobby')phase(r,'end');
 if(m.t==='again'&&r.phase==='end'){r.i=0;r.qs=[];r.players.forEach(p=>p.score=1000);phase(r,'lobby');}
 if(m.t==='close'){clearTimeout(r.timer);[r.tv,...r.players.map(p=>p.ws)].forEach(w=>send(w,{t:'closed'}));rooms.delete(r.code);}
}
const server=http.createServer((q,s)=>{const img=q.url.match(/^\/(menu|botao)\.jpg/);s.writeHead(200,{'content-type':img?'image/jpeg':'text/html; charset=utf-8'});
 fs.createReadStream(__dirname+(img?'/'+img[1]+'.jpg':'/index.html')).on('error',()=>s.end()).pipe(s)});
new WebSocketServer({server,maxPayload:2000}).on('connection',ws=>{
 let r,p;ws.alive=true;ws.on('pong',()=>ws.alive=true);
 ws.on('message',async raw=>{let m;try{m=JSON.parse(raw)}catch{return}if(!m)return;
  if(m.t==='tv'){r=rooms.get(m.code);
   if(!r||r.key!==m.key){let code;do code=Array.from({length:5},()=>'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[crypto.randomInt(31)]).join('');while(rooms.has(code));
    const url=String(m.origin)+'/?sala='+code;
    r={code,url,key:id(),qr:await QR.toDataURL(url,{width:500,margin:1}),players:[],phase:'lobby',secs:40,i:0,qs:[],opts:[],seen:Date.now()};rooms.set(code,r);}
   r.tv=ws;send(ws,{t:'key',code:r.code,key:r.key});return push(r);}
  if(m.t==='join'){r=rooms.get(String(m.code).toUpperCase());
   if(!r)return send(ws,{t:'error',msg:'Sala não encontrada ou encerrada.'});
   p=r.players.find(x=>x.token===m.token);
   if(!p){const name=String(m.name||'').trim().slice(0,14);
    if(!name)return send(ws,{t:'ask'});
    if(r.phase!=='lobby'||r.players.length>=12)return send(ws,{t:'error',msg:'A partida já começou ou a sala está cheia.'});
    if(r.players.some(x=>norm(x.name)===norm(name)))return send(ws,{t:'error',msg:'Esse nome já está na sala.'});
    p={id:id(),token:id(),name,help:!!m.help,shield:+!!m.help,tip:+!!m.help,av:['🦊','🐸','🐼','🦁','🐙','🦉','🐯','🐨','🐵','🦄','🐧','🐝'][r.players.length],score:1000};r.players.push(p);r.host=r.host||p.id;}
   p.ws=ws;send(ws,{t:'token',token:p.token});return push(r);}
  if(r&&m.t==='cfg'&&r.tv===ws&&[20,40,60].includes(m.secs))r.secs=m.secs;
  if(m.t==='emoji'){if(r&&p&&p.ws===ws&&r.phase==='answer'&&p.id!==r.turn&&!(Date.now()-p.last<500)){p.last=Date.now();send(r.tv,{t:'emoji',v:+m.v});}return;}
  if(r&&p&&p.ws===ws&&rooms.has(r.code)){r.seen=Date.now();act(r,p,m);if(rooms.has(r.code)){check(r);push(r)}}
 });
 ws.on('close',()=>{if(!r)return;if(p&&p.ws===ws)p.ws=null;if(r.tv===ws)r.tv=null;if(rooms.has(r.code)){check(r);push(r)}});
});
setInterval(()=>{for(const r of rooms.values()){for(const w of [r.tv,...r.players.map(p=>p.ws)])if(w){if(!w.alive)w.terminate();else{w.alive=false;w.ping()}}
 if(!r.tv&&!on(r).length&&Date.now()-r.seen>18e5)rooms.delete(r.code)}},15000);
server.listen(process.env.PORT||3000);

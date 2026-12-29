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
 const base={t:'state',code:r.code,qr:r.qr,url:r.url,phase:r.phase,paused:!!r.paused,left:r.paused||Math.max(0,r.end-Date.now()),
  round:r.i+1,total:r.qs.length,q:r.qs[r.i]?.[0],cats:Object.keys(Q),
  players:r.players.map(p=>({name:p.name,av:p.av,score:p.score,on:!!p.ws,host:p.id===r.host,done:r.phase==='lie'?!!p.lie:!!p.vote})),
  opts:r.phase==='ask'||r.phase==='reveal'?r.opts:[],
  answer:r.phase==='reveal'?r.qs[r.i][1]:null,
  picks:r.phase==='reveal'?r.opts.map(o=>r.players.filter(p=>p.vote===o).map(p=>p.name)):[]};
 send(r.tv,base);
 for(const p of r.players)send(p.ws,{...base,me:{name:p.name,host:p.id===r.host,done:!!p.vote,gain:p.gain}});
}
function phase(r,ph){r.phase=ph;r.paused=0;r.end=0;clearTimeout(r.timer);
 if(ph==='ask'){r.opts=mix(r.qs[r.i].slice(1));r.players.forEach(p=>{p.vote=null;p.gain=0});run(r,r.secs*1000);}
 if(ph==='reveal')for(const p of r.players)p.score+=p.gain;
}
function run(r,ms){r.end=Date.now()+ms;r.timer=setTimeout(()=>{phase(r,'reveal');push(r)},ms);}
function check(r){if(!r.paused&&r.phase==='ask'&&on(r).length&&on(r).every(p=>p.vote))phase(r,'reveal');}
function act(r,p,m){
 if(m.t==='vote'&&r.phase==='ask'&&!r.paused&&!p.vote&&r.opts.includes(m.text)){p.vote=m.text;
  if(m.text===r.qs[r.i][1])p.gain=1000+Math.round(500*Math.max(0,r.end-Date.now())/(r.secs*1000));}
 if(p.id!==r.host)return;
 if(m.t==='start'&&r.phase==='lobby'&&on(r).length>=2){
  const pool=Q[m.cat]||Object.values(Q).flat();r.qs=mix(pool).slice(0,Math.min(+m.rounds||5,pool.length));
  r.secs=[60,40,20][m.level]||40;r.i=0;r.players.forEach(p=>p.score=0);phase(r,'ask');}
 if(m.t==='next'&&r.phase==='reveal'){if(r.i+1<r.qs.length){r.i++;phase(r,'ask')}else phase(r,'end');}
 if(m.t==='pause'&&r.phase==='ask'){
  if(r.paused){const ms=r.paused;r.paused=0;run(r,ms)}else{r.paused=Math.max(1,r.end-Date.now());clearTimeout(r.timer)}}
 if(m.t==='stop'&&r.phase!=='lobby')phase(r,'end');
 if(m.t==='again'&&r.phase==='end'){r.i=0;r.qs=[];r.players.forEach(p=>p.score=0);phase(r,'lobby');}
 if(m.t==='close'){clearTimeout(r.timer);[r.tv,...r.players.map(p=>p.ws)].forEach(w=>send(w,{t:'closed'}));rooms.delete(r.code);}
}
const server=http.createServer((q,s)=>{const img=q.url.startsWith('/menu.jpg');s.writeHead(200,{'content-type':img?'image/jpeg':'text/html; charset=utf-8'});
 fs.createReadStream(__dirname+(img?'/menu.jpg':'/index.html')).on('error',()=>s.end()).pipe(s)});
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

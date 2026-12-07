const main=document.querySelector('main');
const paints=[['Factory Orange',0,0],['Glacier Blue',175,100],['Ion Orchid',270,200],['Acid Circuit',60,300]];
const modes=['Single player','Multiplayer','Ranked'];
const descriptions=['Set your starting spot and launch a solo match.','Host a room or join a friend with their room code.','Find another driver for a competitive duel.'];
const initial={bolts:0,owned:[0],equipped:0,history:[],hud:true};
let save=initial;
try{save={...initial,...JSON.parse(localStorage.getItem('fieldshift-save-v1'))}}catch{}
let playlist=0,spot={red:false,y:.08},frame=0,game=null,peer=null,channel=null;
function persist(){try{localStorage.setItem('fieldshift-save-v1',JSON.stringify(save))}catch{}wallet()}
function wallet(){document.querySelector('#wallet').innerHTML='<i aria-hidden="true">ϟ</i> '+save.bolts;document.querySelector('#wallet').setAttribute('aria-label',save.bolts+' Bolts, open item shop')}
const btn=(label,action,value='',primary=false)=>'<button class="'+(primary?'primary':'')+'" data-action="'+action+'" data-value="'+value+'">'+label+'</button>';
const robot=i=>'<img src="./assets/rivet.webp" style="filter:hue-rotate('+paints[i][1]+'deg)" alt="Rivet wearing '+paints[i][0]+'">';
const panel=(label,title,body)=>'<section class="panel"><small>'+label+'</small><h1>'+title+'</h1>'+body+'</section>';
function go(route){if(location.hash==='#'+route)render();else location.hash=route}
function start(seed=crypto.getRandomValues(new Uint32Array(1))[0],replay=false,startTime=Date.now(),ranked=false){
  game={seed,replay,ranked,world:matchWorld(seed),startTime,pausedAt:0};go('match');
}
function matchPage(){
  main.innerHTML=panel('2026 · Rebuilt',game.replay?'Match replay':'Match field','<div class="hud"><b id="blue"></b><span id="clock"></span><b id="red"></b></div><canvas class="field" aria-label="Overhead Rebuilt competition field"></canvas><div class="actions">'+(!channel?btn('Pause','pause'):'')+btn('Leave match','leave')+'</div>');
  main.querySelector('.hud').hidden=!save.hud;
  const canvas=main.querySelector('canvas'),blue=main.querySelector('#blue'),red=main.querySelector('#red'),clock=main.querySelector('#clock');
  function update(){
    const elapsed=Math.max(0,((game.pausedAt||Date.now())-game.startTime)/1000),world=game.world;
    const target=Math.min(Math.floor(elapsed*60),duration*60);
    while(world.tick<target)world.step();
    blue.textContent='Blue '+world.score[0];red.textContent='Red '+world.score[1];
    const left=Math.ceil(duration-Math.min(duration,elapsed));clock.textContent=world.phase()[0]+' · '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
    drawField(canvas,world);
    if(target>=duration*60){
      if(!game.replay){save.bolts+=100;save.history.unshift({seed:game.seed,score:[...world.score],at:Date.now(),ranked:game.ranked});persist()}
      go('results');return;
    }
    frame=requestAnimationFrame(update);
  }
  update();
}
function render(){
  cancelAnimationFrame(frame);wallet();
  let page=location.hash.slice(1)||'play';
  document.body.dataset.page=page;
  if(page!=='match'&&page!=='results'&&page!=='room'&&page!=='ranked')disconnect();
  for(const a of document.querySelectorAll('nav a'))a.classList.toggle('active',a.hash==='#'+page);
  if(page==='match'&&game){matchPage();return}
  if(page==='results'&&game){
    const [blue,red]=game.world.score;main.innerHTML=panel('Final score',blue===red?'Tie game':blue>red?'Blue wins':'Red wins','<h2>Blue '+blue+' &nbsp; Red '+red+'</h2><p>'+(game.replay?'Replay complete':'Match complete · +100 Bolts')+'</p>'+btn('Return to lobby','home'));return;
  }
  if(page==='locker'||page==='shop'){
    const shop=page==='shop';main.innerHTML=panel(shop?'Cosmetics':'Owned robot · Rivet',shop?'Item shop':'Locker','<p>'+(shop?'Earn 100 Bolts for each completed match.':'Choose the wrap for your lobby robot.')+'</p><div class="cards">'+paints.map(([name,hue,price],i)=>{
      const owned=save.owned.includes(i);if(shop?!price:!owned)return '';
      const equipped=save.equipped===i;
      return '<article class="card">'+robot(i)+'<small>Rivet wrap</small><h3>'+name+'</h3>'+(shop&&!owned?'<button data-action="buy" data-value="'+i+'" '+(save.bolts<price?'disabled':'')+'>Buy · '+price+' Bolts</button>':equipped?'Equipped':btn('Equip','equip',i))+'</article>';
    }).join('')+'</div>'+(shop?'':'<div class="locker-stage">'+robot(save.equipped)+'<small>Equipped robot</small><h2>Rivet</h2><p>'+paints[save.equipped][0]+'</p></div>'));return;
  }
  if(page==='career'||page==='leaderboard'||page==='replays'){
    const rows=save.history.map((r,i)=>({...r,i}));if(page==='leaderboard')rows.sort((a,b)=>Math.max(...b.score)-Math.max(...a.score));
    main.innerHTML=panel('Driver profile',page==='career'?'Career':page,'<div class="actions"><a href="#leaderboard">Local leaderboard</a><a href="#replays">Replays</a><a href="#rules">Rules</a></div>'+rows.map(r=>'<div class="list">'+new Date(r.at).toLocaleDateString()+' · Blue '+r.score[0]+' – Red '+r.score[1]+' &nbsp; '+btn('Watch replay','replay',r.i)+'</div>').join('')+(rows.length?'':'<p>Finish a match to save your first score and replay.</p>'));return;
  }
  if(page==='settings'){main.innerHTML=panel('Match display','Settings',btn('Match HUD · '+(save.hud?'On':'Off'),'hud'));return}
  if(page==='rules'){main.innerHTML=panel('2026 · Rebuilt','Match rules','<p>Fuel entering an active HUB scores one point. Both hubs score in the 20-second autonomous period, the 10-second transition, and the last 30 seconds. Between transition and end game, the active hub alternates every 25 seconds. The alliance ahead after auto goes inactive first. A tie is broken by the match seed.</p>'+btn('Back to lobby','home'));return}
  if(page==='setup'){
    main.innerHTML=panel('Solo session','Single player','<div class="actions">'+btn('Blue alliance','team',0)+btn('Red alliance','team',1)+'</div><p>Tap the field to choose a legal starting spot.</p><canvas class="field" tabindex="0" aria-label="Starting spot. Use up and down arrows to select a lane."></canvas><div class="actions">'+btn('Start match','start','',true)+'</div>');
    for(const button of main.querySelectorAll('[data-action="team"]')){
      button.setAttribute('aria-pressed',String(Number(button.dataset.value)===Number(spot.red)));
    }
    const canvas=main.querySelector('canvas'),lanes=[.08,.3,.69,.92];drawField(canvas,null,spot);
    canvas.onpointerdown=e=>{const box=canvas.getBoundingClientRect(),y=(e.clientY-box.top)/box.height;spot.y=lanes.reduce((a,b)=>Math.abs(a-y)<Math.abs(b-y)?a:b);drawField(canvas,null,spot)};
    canvas.onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();spot.y=lanes[(lanes.indexOf(spot.y)+(e.key==='ArrowDown'?1:3))%4];drawField(canvas,null,spot)}};return;
  }
  if(page==='room'||page==='ranked'){
    main.innerHTML=panel(page==='room'?'Room play':'Competitive · 1v1',page==='room'?'Multiplayer':'Ranked', '<div class="actions">'+(page==='room'?btn('Create room','host')+'<input id="code" placeholder="Room code" maxlength="6" aria-label="Room code">'+btn('Join room','join'):btn('Find match','queue','',true))+'</div><p role="status" id="status"></p>');return;
  }
  const shortMode=['Solo','Multiplayer','Duel'][playlist];
  main.innerHTML=`<section class="lobby" aria-label="Competition lobby">
    <a class="season-poster" href="#rules"><small>FRC • Season 2026</small><strong>Field guide</strong><span>2026 Rebuilt &nbsp; ↗</span></a>
    <div class="stage"><div class="nameplate"><i aria-hidden="true">♛</i><div><b>Rivet</b><span>In lobby</span></div></div>
      <div class="platform"></div>${robot(save.equipped)}
    </div>
    <a class="party" href="#room" aria-label="Open multiplayer room"><span>+</span></a>
    <div class="launch-panel"><h1>Rebuilt</h1>
      <button class="mode-select" data-action="pick-mode" aria-haspopup="dialog"><strong>Ranked: ${playlist===2?'On':'Off'}</strong><span>${shortMode} ﹀</span></button>
      ${btn('Play','launch','',true)}
    </div>
    <footer class="lobby-footer"><b>Fieldshift</b><div><a href="#replays">Replays</a><a href="#settings">Settings</a></div></footer>
  </section>`;

}
document.onclick=e=>{
  const b=e.target.closest('[data-action]');if(!b)return;
  const v=Number(b.dataset.value);
  switch(b.dataset.action){
    case 'home':case 'leave':game=null;go('play');break;
    case 'pick-mode': {
      const picker=document.querySelector('#playlist-picker');
      picker.querySelector('.playlist-options').innerHTML=modes.map((name,i)=>
        '<button class="playlist-option" data-action="mode" data-value="'+i+'" aria-pressed="'+(i===playlist)+'"><strong>'+name+'</strong><span>'+descriptions[i]+'</span></button>').join('');
      picker.showModal();
      picker.querySelector('[aria-pressed="true"]').focus();
      break;
    }
    case 'mode':
      playlist=v;
      document.querySelector('#playlist-picker').close();
      render();
      document.querySelector('.mode-select').focus();
      break;
    case 'launch':go(['setup','room','ranked'][playlist]);break;
    case 'team':spot.red=!!v;render();break;
    case 'start':start();break;
    case 'replay':start(save.history[v].seed,true);break;
    case 'buy':if(!save.owned.includes(v)&&save.bolts>=paints[v][2]){save.bolts-=paints[v][2];save.owned.push(v);persist();render()}break;
    case 'equip':if(save.owned.includes(v)){save.equipped=v;persist();render()}break;
    case 'hud':save.hud=!save.hud;persist();render();break;
    case 'pause':if(game.pausedAt){game.startTime+=Date.now()-game.pausedAt;game.pausedAt=0}else game.pausedAt=Date.now();b.textContent=game.pausedAt?'Resume':'Pause';break;
    case 'queue':case 'host':case 'join':connect(b.dataset.action);break;
  }
};
window.addEventListener('hashchange',render);render();
function disconnect(){if(peer)peer.destroy();peer=null;channel=null}
function connect(action){
  disconnect();
  const status=document.querySelector('#status'),ranked=action==='queue';
  const code=action==='join'?document.querySelector('#code').value.trim().toUpperCase():crypto.getRandomValues(new Uint32Array(1))[0].toString(36).slice(0,6).toUpperCase().padStart(6,'0');
  if(action==='join'&&!/^[A-Z0-9]{6}$/.test(code)){status.textContent='Enter the six-character room code.';return}
  const id=ranked?'fortfrc-fieldshift-duel-v1':'fortfrc-rvt-'+code;
  function setup(host){
    const client=host?new Peer(id):new Peer();peer=client;
    status.textContent='Connecting to matchmaking…';
    function bind(conn){
      if(channel){conn.close();return}channel=conn;
      conn.on('open',()=>{
        if(host){
          client.disconnect();
          const payload={seed:crypto.getRandomValues(new Uint32Array(1))[0],time:Date.now()+1500};
          conn.send(payload);start(payload.seed,false,payload.time,ranked);
        }
      });
      if(!host)conn.on('data',p=>{if(Number.isInteger(p?.seed)&&Number.isFinite(p.time)&&!game?.networkStarted){start(p.seed,false,p.time,ranked);game.networkStarted=true}});
      conn.on('error',()=>{status.textContent='Connection interrupted. Try again.'});
    }
    client.on('open',()=>{if(host)status.textContent=ranked?'Waiting for another driver…':'Room '+code+' · Waiting for a second driver';else bind(client.connect(id,{reliable:true}))});
    client.on('connection',bind);
    client.on('error',err=>{
      if(client!==peer)return;
      if(ranked&&host&&err.type==='unavailable-id'){client.destroy();setup(false);return}
      status.textContent=err.type==='peer-unavailable'?'Room unavailable. Check the code or try again.':'Matchmaking unavailable. Check your connection and try again.';disconnect();
    });
  }
  setup(action!=='join');
}

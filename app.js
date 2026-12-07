const main=document.querySelector('main');
const paints=[['Factory Orange',0,0],['Glacier Blue',175,100],['Ion Orchid',270,200],['Acid Circuit',60,300]];
const initial={bolts:0,owned:[0],equipped:0,history:[],hud:true};
let save=initial;
try{save={...initial,...JSON.parse(localStorage.getItem('fieldshift-save-v1'))}}catch{}
let spot={red:false,y:.08},frame=0,fieldView=null,game=null,peer=null,channel=null;
function persist(){try{localStorage.setItem('fieldshift-save-v1',JSON.stringify(save))}catch{}wallet()}
function wallet(){document.querySelector('#wallet').innerHTML='<i aria-hidden="true">ϟ</i> '+save.bolts;document.querySelector('#wallet').setAttribute('aria-label',save.bolts+' Bolts, open item shop')}
const btn=(label,action,value='',primary=false)=>'<button class="'+(primary?'primary':'')+'" data-action="'+action+'" data-value="'+value+'">'+label+'</button>';
const swatch=i=>'<div class="swatch finish-'+i+'" aria-label="'+paints[i][0]+' finish preview"></div>';
let returnRoute='play';
const screenBar=(actions='')=>'<div class="screen-bar"><a href="#'+(['settings','rules'].includes(document.body.dataset.page)?returnRoute:'play')+'">Back</a>'+actions+'</div>';
const panel=(label,title,body,bar=screenBar())=>'<section class="panel"><small>'+label+'</small><h1>'+title+'</h1>'+body+bar+'</section>';
function go(route){if(location.hash==='#'+route)render();else location.hash=route}
function start(seed=crypto.getRandomValues(new Uint32Array(1))[0],replay=false,startTime=Date.now(),ranked=false,version=2){
  game={seed,replay,ranked,version,world:matchWorld(seed,version),startTime,pausedAt:0};go('match');
}
function matchPage(){
  main.innerHTML=panel('2026 · Rebuilt',game.replay?'Match replay':'Match field','<div class="match-stage"><div class="hud"><b id="blue"></b><span id="clock"></span><b id="red"></b></div><canvas class="field" aria-label="Overhead Rebuilt competition field"></canvas></div><div class="actions"><label class="camera-label">Camera <select disabled aria-label="Field camera"><option>Overhead</option></select></label>'+(!channel?btn('Pause','pause'):'')+btn('Leave match','leave')+'</div>','');
  main.querySelector('.hud').hidden=!save.hud;
  const canvas=main.querySelector('canvas'),blue=main.querySelector('#blue'),red=main.querySelector('#red'),clock=main.querySelector('#clock');
  const stage=main.querySelector('.match-stage'),select=main.querySelector('.camera-label select');
  const alive=()=>stage.isConnected;
  import('./field-view.mjs').then(module=>alive()&&module.mountView(stage,spot,alive)).then(view=>{
    if(!view)return;
    if(!alive()){view.destroy();return}
    fieldView=view;canvas.hidden=true;
    const cameras=['Field','Driver station','Starting spot','Sideline','Overhead'];
    select.replaceChildren(...cameras.map(name=>new Option(name,name)));
    select.disabled=false;select.onchange=()=>view.view(select.value);
    view.draw(game.world);
  }).catch(error=>{console.warn('3D field unavailable',error);if(alive())select.title='Overhead view is available on this device'});
  function update(){
    const elapsed=Math.max(0,((game.pausedAt||Date.now())-game.startTime)/1000),world=game.world;
    const target=Math.min(Math.floor(elapsed*60),duration*60);
    while(world.tick<target)world.step();
    blue.textContent='Blue '+world.score[0];red.textContent='Red '+world.score[1];
    const left=Math.ceil(duration-Math.min(duration,elapsed));clock.textContent=world.phase()[0]+' · '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
    if(fieldView)fieldView.draw(world);else drawField(canvas,world);
    if(target>=duration*60){
      if(!game.replay){save.bolts+=100;save.history.unshift({seed:game.seed,version:game.version,score:[...world.score],at:Date.now(),ranked:game.ranked});persist()}
      go('results');return;
    }
    frame=requestAnimationFrame(update);
  }
  update();
}
function render(){
  cancelAnimationFrame(frame);fieldView?.destroy();fieldView=null;wallet();
  let page=location.hash.slice(1)||'play';
  const previous=document.body.dataset.page;
  if(['settings','rules'].includes(page)&&previous&&!['settings','rules','match','results'].includes(previous))returnRoute=previous;
  document.body.dataset.page=page;
  if(page!=='match'&&page!=='results'&&page!=='room'&&page!=='ranked')disconnect();
  for(const a of document.querySelectorAll('nav a'))a.classList.toggle('active',a.hash==='#'+page);
  if(page==='match'&&game){matchPage();return}
  if(page==='results'&&game){
    const [blue,red]=game.world.score;main.innerHTML=panel('Final score',blue===red?'Tie game':blue>red?'Blue wins':'Red wins','<h2>Blue '+blue+' &nbsp; Red '+red+'</h2><p>'+(game.replay?'Replay complete':'Match complete · +100 Bolts')+'</p>'+btn('Return to lobby','home'),'');return;
  }
  if(page==='locker'||page==='shop'){
    const shop=page==='shop';main.innerHTML=panel(shop?'Cosmetics':'Your collection',shop?'Item shop':'Locker','<p>'+(shop?'Earn 100 Bolts for each completed match.':'Choose an owned wrap to equip.')+'</p><div class="cards">'+paints.map(([name,hue,price],i)=>{
      const owned=save.owned.includes(i);if(shop?!price:!owned)return '';
      const equipped=save.equipped===i;
      return '<article class="card">'+swatch(i)+'<small>Wrap</small><h3>'+name+'</h3>'+(shop&&!owned?'<button data-action="buy" data-value="'+i+'" '+(save.bolts<price?'disabled':'')+'>Buy · '+price+' Bolts</button>':equipped?'Equipped':btn('Equip','equip',i))+'</article>';
    }).join('')+'</div>');return;
  }
  if(page==='career'||page==='leaderboard'||page==='replays'){
    const rows=save.history.map((r,i)=>({...r,i}));if(page==='leaderboard')rows.sort((a,b)=>Math.max(...b.score)-Math.max(...a.score));
    const standings=page==='leaderboard'&&rows.length
      ? '<div class="table-wrap"><table><thead><tr><th>#</th><th>Match</th><th>Blue</th><th>Red</th><th>Replay</th></tr></thead><tbody>'+rows.map((r,index)=>'<tr><td>'+(index+1)+'</td><td>'+new Date(r.at).toLocaleDateString()+'</td><td>'+r.score[0]+'</td><td>'+r.score[1]+'</td><td>'+btn('Watch','replay',r.i)+'</td></tr>').join('')+'</tbody></table></div>'
      : '';
    main.innerHTML=panel('Driver profile',page==='career'?'Career':page, '<div class="tab-strip">'+[['career','Career'],['leaderboard','Leaderboard'],['replays','Replays']].map(([id,label])=>'<a href="#'+id+'" '+(page===id?'aria-current="page"':'')+'>'+label+'</a>').join('')+'</div>' +(standings||rows.map(r=>'<div class="list">'+new Date(r.at).toLocaleDateString()+' · Blue '+r.score[0]+' – Red '+r.score[1]+' &nbsp; '+btn('Watch replay','replay',r.i)+'</div>').join(''))+(rows.length?'':'<p class="empty">Finish a match to save your first score and replay.</p>'));return;
  }
  if(page==='settings'){main.innerHTML=panel('Match display','Settings','<div class="screen-card compact"><span class="screen-label">Display</span>'+btn('Match HUD · '+(save.hud?'On':'Off'),'hud')+'</div>');return}
  if(page==='rules'){main.innerHTML=panel('2026 · Rebuilt','Match rules','<div class="screen-card compact"><h2>Hub scoring</h2><p>Fuel entering an active HUB scores one point. Both hubs score in the 20-second autonomous period, the 10-second transition, and the last 30 seconds. Between transition and end game, the active hub alternates every 25 seconds. The alliance ahead after auto goes inactive first. A tie is broken by the match seed.</p></div>');return}
  if(page==='setup'){
    main.innerHTML=panel('2026 Rebuilt','Single player',
      '<div class="setup-grid"><section><span class="screen-label">Field session</span><div class="screen-card setup-cover"><b>Rebuilt</b><span>Normal match</span></div><span class="screen-label">Alliance</span><div class="actions">'+btn('Blue','team',0)+btn('Red','team',1)+'</div></section><section><span class="screen-label">Starting spot</span><canvas class="field" tabindex="0" aria-label="Starting spot. Use up and down arrows to select a lane."></canvas><small>Tap the field or use the arrow keys to choose a starting spot.</small></section></div>',
      screenBar('<a href="#rules">Rules</a><a href="#settings">Settings</a>'+btn('Start match','start','',true)));
    for(const button of main.querySelectorAll('[data-action="team"]')){
      button.setAttribute('aria-pressed',String(Number(button.dataset.value)===Number(spot.red)));
    }
    const canvas=main.querySelector('canvas'),lanes=[.08,.3,.69,.92];drawField(canvas,null,spot);
    canvas.onpointerdown=e=>{const box=canvas.getBoundingClientRect(),y=(e.clientY-box.top)/box.height;spot.y=lanes.reduce((a,b)=>Math.abs(a-y)<Math.abs(b-y)?a:b);drawField(canvas,null,spot)};
    canvas.onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();spot.y=lanes[(lanes.indexOf(spot.y)+(e.key==='ArrowDown'?1:3))%4];drawField(canvas,null,spot)}};return;
  }
  if(page==='room'||page==='ranked'){
    const room=page==='room';
    const content=room
      ? '<div class="network-grid"><div class="screen-card"><small>Host</small><h2>Create room</h2>'+btn('Create room','host')+'</div><div class="screen-card"><small>Guest</small><h2>Join a room</h2><div class="actions"><input id="code" placeholder="Room code" maxlength="6" aria-label="Room code">'+btn('Join room','join')+'</div></div></div>'
      : '<div class="network-grid"><div class="screen-card"><small>Mode</small><h2>1v1 Duel</h2></div><div class="screen-card"><small>Last matches</small>'+ (save.history.filter(r=>r.ranked).slice(0,5).map(r=>'<p>Blue '+r.score[0]+' – Red '+r.score[1]+'</p>').join('')||'<p>No ranked matches recorded yet.</p>')+'</div></div>';
    main.innerHTML=panel(room?'Room play':'1v1',room?'Multiplayer':'Ranked',content+'<p role="status" id="status"></p>',screenBar('<a href="#settings">Settings</a>'+(room?'':btn('Find match','queue','',true))));return;
  }
  showCarousel(main);
}
document.onclick=e=>{
  const b=e.target.closest('[data-action]');if(!b)return;
  const v=Number(b.dataset.value);
  switch(b.dataset.action){
    case 'home':case 'leave':game=null;go('play');break;
    case 'team':spot.red=!!v;render();break;
    case 'start':start();break;
    case 'replay':start(save.history[v].seed,true,Date.now(),false,save.history[v].version??1);break;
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

const playlists = [
  {name:'Quick play', type:'Singleplayer', route:'setup', description:'Choose your alliance and starting spot, then take the field for a solo match.', icon:'M14 9l18 11-18 11z'},
  {name:'Multiplayer', type:'Room play', route:'room', description:'Create a room or enter a room code to share the field with another driver.', icon:'M4 26l8-6 8 6v9H4z M20 26l8-6 8 6v9H20z M8 13a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M24 13a4 4 0 1 0 8 0a4 4 0 1 0-8 0'},
  {name:'Ranked', type:'Competitive duel', route:'ranked', description:'Queue for a head-to-head match against another driver.', icon:'M20 4L34 10v12L20 36 6 22V10z M12 22l8-8 8 8 M14 26l6-6 6 6'},
  {name:'Leaderboard', type:'Local standings', route:'leaderboard', description:'Compare your saved match scores and watch a replay from the standings.', icon:'M4 33h32 M6 31V19h8v12 M16 31V9h8v22 M26 31V14h8v17'}
];
let selectedMode=0;
function showCarousel(host){
  host.innerHTML=`<section class="mode-screen"><div class="mode-heading"><small>2026 Rebuilt</small><h1>Fieldshift</h1><p>Select a game mode</p></div>
  <div class="carousel" role="region" aria-label="Game modes"><div class="dial" aria-hidden="true"></div><div class="track">
  ${playlists.map((m,i)=>`<button class="tile" data-index="${i}"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="${m.icon}"/></svg><small>${m.type}</small><strong>${m.name}</strong></button>`).join('')}
  </div><button class="prev" aria-label="Previous mode">‹</button><button class="next" aria-label="Next mode">›</button></div>
  <div class="mode-detail" aria-live="polite"><p></p><a class="primary"></a></div>
  <footer><a href="#rules">Field guide</a><span></span><a href="#replays">Replays</a></footer></section>`;
  const ring=host.querySelector('.carousel'),cards=[...ring.querySelectorAll('.tile')],detail=host.querySelector('.mode-detail');
  function turn(to,focus=false){
    selectedMode=(to+cards.length)%cards.length;
    cards.forEach((card,i)=>{
      const offset=(i-selectedMode+cards.length)%cards.length;
      card.dataset.position=['front','right','back','left'][offset];
      card.tabIndex=offset===0?0:-1;
      card.setAttribute('aria-hidden',String(offset===2));
      card.setAttribute('aria-pressed',String(offset===0));
    });
    const m=playlists[selectedMode];
    detail.querySelector('p').textContent=m.description;
    const launch=detail.querySelector('a');launch.href='#'+m.route;launch.textContent=['Play solo','Open multiplayer','Enter ranked','View standings'][selectedMode];
    if(focus)cards[selectedMode].focus({preventScroll:true});
  }
  let startX=0, suppressUntil=0,lastWheel=-Infinity;
  ring.onpointerdown=e=>{startX=e.clientX};
  ring.onpointerup=e=>{
    const distance=e.clientX-startX;
    if(Math.abs(distance)>35){suppressUntil=performance.now()+450;turn(selectedMode-Math.sign(distance))}
  };
  ring.onclick=e=>{
    if(performance.now()<suppressUntil)return;
    if(e.target.closest('.prev'))return turn(selectedMode-1);
    if(e.target.closest('.next'))return turn(selectedMode+1);
    const tile=e.target.closest('.tile');if(!tile)return;
    const i=Number(tile.dataset.index);if(i===selectedMode)location.hash=playlists[i].route;else turn(i,true);
  };
  ring.addEventListener('wheel',e=>{
    const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
    if(!delta)return;e.preventDefault();
    if(performance.now()-lastWheel>250){turn(selectedMode+Math.sign(delta));lastWheel=performance.now()}
  },{passive:false});
  ring.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();turn(selectedMode+(e.key==='ArrowLeft'?-1:1),true)}
  };
  turn(selectedMode);
}

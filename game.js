// Fixed simulation steps keep saved matches reproducible across display refresh rates.
const duration = 160;
function matchWorld(seed,version=1) {
  let state = seed >>> 0, tick = 0, firstOff = 1;
  const random = () => ((state = (Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const balls = [], score=[0,0], auto=[0,0];
  const dynamics=version===2?fuelDynamics(balls,random,team=>{
    const active=phase()[1];
    if(active===-1||active===team){score[team]++;if(tick<1200)auto[team]++}
  }):null;
  if(!dynamics)for(let i=0;i<68;i++) balls.push({x:7+random()*2.5,y:.3+random()*7.4,z:.09,vx:0,vy:0,vz:0});
  function phase(){
    const t=tick/60;
    if(t<20)return ['Auto',-1];
    if(t<30)return ['Transition',-1];
    if(t>=130)return ['End game',-1];
    const shift=Math.floor((t-30)/25);
    return ['Shift '+(shift+1),shift%2?firstOff:1-firstOff];
  }
  function legacyStep(){
    const dt=1/60;
    if(tick%180===0){
      const team=(tick/180)%2, dir=team?-1:1;
      balls.push({x:team?16:.54,y:4+(random()-.5)*1.1,z:1.1,vx:dir*(3.8+random()*1.25),vy:random()-.5,vz:6.8+random(),team});
    }
    for(const b of balls){
      const before=b.z,dir=b.team?-1:1,hub=b.team?11.9:4.64;
      b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.vz-=9.81*dt;
      if(b.team!==undefined && !b.exited && before>=2.1 && b.z<2.1 && Math.hypot(b.x-hub,b.y-4)<.63){
        if(phase()[1]===-1||phase()[1]===b.team){score[b.team]++;if(tick<1200)auto[b.team]++}
        const lane=Math.floor(random()*4);b.exited=true;b.x=hub+dir*.6;b.y=3.55+lane*.3;b.z=.54;b.vx=dir*(1.5+random());b.vy=(lane-1.5)*.36;b.vz=0;
      }
      if(b.z<=.09){b.z=.09;b.vz=Math.abs(b.vz)>.5?-b.vz*.39:0;b.vx*=.986;b.vy*=.986}
      if(b.x<.1||b.x>16.44){b.x=Math.max(.1,Math.min(16.44,b.x));b.vx*=-.58}
      if(b.y<.1||b.y>7.97){b.y=Math.max(.1,Math.min(7.97,b.y));b.vy*=-.58}
    }
  }
  function step(){
    if(dynamics)dynamics.step(tick);else legacyStep();
    tick++;
    if(tick===1200)firstOff=auto[0]===auto[1]?Math.floor(random()*2):Number(auto[1]>auto[0]);
  }
  return {balls,score,phase,step,get tick(){return tick}};
}
function drawField(canvas,world,spot){
  const c=canvas.getContext('2d'),w=canvas.width=1000,h=canvas.height=488;
  c.fillStyle='#404956';c.fillRect(0,0,w,h);
  c.strokeStyle='#ccd5db';c.lineWidth=3;c.strokeRect(2,2,w-4,h-4);
  c.fillStyle='#c8d2da';c.fillRect(499,0,2,h);
  for(let i=0;i<2;i++){
    c.save();if(i){c.translate(w,h);c.rotate(Math.PI)}
    const color=i?'#e75359':'#4a8af4';
    c.fillStyle=i?'#693c4755':'#314e7e88';c.fillRect(3,3,239,482);
    c.fillStyle=color;c.fillRect(241,0,3,h);
    for(const y of [75,302]){
      c.fillStyle='#87929b';c.fillRect(243,y,77,108);
      for(let j=0;j<7;j++){c.fillStyle='#657382';c.fillRect(248+j*10,y,2,108)}
    }
    c.fillStyle='#26313b';c.fillRect(245,205,74,78);
    c.strokeStyle=color;c.lineWidth=8;c.strokeRect(249,210,64,67);
    for(const y of [70,407]){c.fillStyle=color;c.fillRect(240,y,85,9)}
    c.strokeStyle='#c7cfd7';c.lineWidth=3;c.strokeRect(8,188,42,90);
    for(let y=198;y<274;y+=14){c.beginPath();c.moveTo(9,y);c.lineTo(50,y);c.stroke()}
    c.restore();
  }
  for(const b of world?.balls||[]){
    const x=b.x*w/16.54,y=b.y*h/8.07;
    c.fillStyle='#161e2699';c.beginPath();c.ellipse(x+2,y+2,4,2,0,0,7);c.fill();
    c.fillStyle='#f9cd36';c.beginPath();c.arc(x,y-b.z*5,4+b.z*.4,0,7);c.fill();
  }
  if(spot){c.save();c.translate(spot.red?743:257,spot.y*h);c.rotate(spot.red?Math.PI:0);c.strokeStyle='white';c.lineWidth=3;c.strokeRect(-14,-14,28,28);c.fillStyle='white';c.beginPath();c.moveTo(14,-7);c.lineTo(24,0);c.lineTo(14,7);c.fill();c.restore()}
}

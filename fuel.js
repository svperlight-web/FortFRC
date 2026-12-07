// Simulation coordinates are metres from the blue corner, with z upwards.
const radius=.075, cellSize=.18;
function fuelDynamics(balls,random,onGoal){
  const active=new Set(),cells=new Map();
  function key(x,y,z){return (x+24)*65536+(y+24)*256+z+24}
  function relocate(b){
    const k=key(Math.floor(b.x/cellSize),Math.floor(b.y/cellSize),Math.floor(b.z/cellSize));
    if(k===b.cell)return;
    const previous=cells.get(b.cell);
    if(previous){previous.delete(b);if(!previous.size)cells.delete(b.cell)}
    if(!cells.has(k))cells.set(k,new Set());
    cells.get(k).add(b);b.cell=k;
  }
  function add(x,y,z,vx=0,vy=0,vz=0){
    const b={x,y,z,vx,vy,vz,quiet:0,returning:null};
    balls.push(b);relocate(b);
    if(vx||vy||vz)active.add(b);
  }
  for(const [x,h,y] of stagedFuel)add(x+8.27,y+4.035,h);
  function launch(team){
    const sign=team?-1:1,t=1.03+random()*.24;
    const y=3.6+random()*.87, targetY=4.035+(random()-.5)*1.65;
    add(team?16.0:.54,y,1.04,sign*(4.085+(random()-.5)*1.65)/t,(targetY-y)/t,(1.83-1.04)/t+4.905*t);
  }
  function reflect(b,nx,ny,nz,depth,restitution){
    b.x+=nx*depth;b.y+=ny*depth;b.z+=nz*depth;
    const vn=b.vx*nx+b.vy*ny+b.vz*nz;
    if(vn>=0)return;
    const impulse=(1+restitution)*vn;
    b.vx-=nx*impulse;b.vy-=ny*impulse;b.vz-=nz*impulse;
  }
  function collideField(b){
    for(const [min,max,planes] of fieldHulls){
      if(b.x<min[0]-radius||b.x>max[0]+radius||b.y<min[1]-radius||b.y>max[1]+radius||b.z<min[2]-radius||b.z>max[2]+radius)continue;
      let largest=-Infinity,normal;
      for(const plane of planes){
        const d=plane[0]*b.x+plane[1]*b.y+plane[2]*b.z+plane[3];
        if(d>largest){largest=d;normal=plane}
        if(d>=radius)break;
      }
      if(largest<radius)reflect(b,normal[0],normal[1],normal[2],radius-largest,.38);
    }
  }
  function hub(b,oldZ,team){
    const dir=team?-1:1,cx=8.27-dir*3.645,u=dir*(b.x-cx),v=b.y-4.035;
    if(Math.abs(u)>1||Math.abs(v)>.9)return;
    // The back and side net panels cover the midfield edge of the funnel.
    if(b.z>=1.66-radius&&b.z<=3.03+radius&&Math.abs(v)<.71+radius){
      const d=u-.853;
      if(Math.abs(d)<radius)reflect(b,(Math.sign(d)||-1)*dir,0,0,radius-Math.abs(d),.24);
      if(u>.18&&u<.853&&b.z<=1.66+(u-.18)*2.04+radius){
        const side=Math.abs(v)-.71;
        if(Math.abs(side)<radius)reflect(b,0,(Math.sign(side)||-1)*Math.sign(v),0,radius-Math.abs(side),.24);
      }
    }
    if(oldZ>=1.42&&b.z<1.42&&Math.hypot(u,v)<.34){
      onGoal(team);
      b.returning={cx,dir,lane:(Math.floor(random()*4)-1.5)*.262,speed:.35};
    }
  }
  function ramp(b,dt){
    const r=b.returning,u=(b.x-r.cx)*r.dir;
    const floor=1.04-u*.47+radius;
    b.vz-=9.81*dt;b.z+=b.vz*dt;
    if(b.z<=floor){b.z=floor;b.vz=0;r.speed+=3.4*dt}
    b.vx=r.dir*r.speed;b.x+=b.vx*dt;
    b.y+=(4.035+r.lane-b.y)*Math.min(1,9*dt);
    if(u>.65){b.returning=null;b.vy=r.lane*.8;b.vz=-r.speed*.47}
  }
  function collideBalls(b){
    const ix=Math.floor(b.x/cellSize),iy=Math.floor(b.y/cellSize),iz=Math.floor(b.z/cellSize);
    for(let x=ix-1;x<=ix+1;x++)for(let y=iy-1;y<=iy+1;y++)for(let z=iz-1;z<=iz+1;z++){
      const nearby=cells.get(key(x,y,z));if(!nearby)continue;
      for(const p of nearby){
        if(p===b||p.returning)continue;
        const dx=b.x-p.x,dy=b.y-p.y,dz=b.z-p.z,d2=dx*dx+dy*dy+dz*dz;
        if(d2>=4*radius*radius||d2<1e-12)continue;
        const d=Math.sqrt(d2),nx=dx/d,ny=dy/d,nz=dz/d;
        const vn=(b.vx-p.vx)*nx+(b.vy-p.vy)*ny+(b.vz-p.vz)*nz;
        const depth=(2*radius-d)*.5;
        b.x+=nx*depth;b.y+=ny*depth;b.z+=nz*depth;p.x-=nx*depth;p.y-=ny*depth;p.z-=nz*depth;
        if(vn<0){
          const j=-.69*vn;b.vx+=j*nx;b.vy+=j*ny;b.vz+=j*nz;p.vx-=j*nx;p.vy-=j*ny;p.vz-=j*nz;
          if(j>.015){active.add(p);p.quiet=0}
        }
        relocate(p);
      }
    }
  }
  function step(tick){
    if(tick%180===0)launch((tick/180)%2);
    for(let sub=0;sub<2;sub++)for(const b of Array.from(active)){
      const dt=1/120;
      if(b.returning){ramp(b,dt);relocate(b);continue}
      const oldZ=b.z;b.vz-=9.81*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;
      collideField(b);hub(b,oldZ,0);hub(b,oldZ,1);
      if(b.x<radius||b.x>16.54-radius){b.x=Math.max(radius,Math.min(16.54-radius,b.x));b.vx*=-.5}
      if(b.y<radius||b.y>8.07-radius){b.y=Math.max(radius,Math.min(8.07-radius,b.y));b.vy*=-.5}
      if(b.z<=radius){
        b.z=radius;b.vz=b.vz<-.25?-b.vz*.43:Math.max(0,b.vz);
        const speed=Math.hypot(b.vx,b.vy),drag=Math.max(0,1-.43*dt/(speed||1));b.vx*=drag;b.vy*=drag;
      }
      collideBalls(b);relocate(b);
      if(b.z<=radius+.002 && Math.hypot(b.vx,b.vy,b.vz)<.045){
        if(++b.quiet>=12){b.vx=b.vy=b.vz=0;active.delete(b)}
      }else b.quiet=0;
    }
  }
  return {step};
}

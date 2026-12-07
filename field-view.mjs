import {Scene,Color,Fog,HemisphereLight,DirectionalLight,PerspectiveCamera,WebGLRenderer,Mesh,PlaneGeometry,MeshStandardMaterial,InstancedMesh,SphereGeometry,Object3D,GLTFLoader,MeshoptDecoder,OrbitControls,BoxGeometry,Group} from './vendor/field-three.mjs';

let modelPromise;
function loadModel(){
  modelPromise??=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./assets/rebuilt/field.glb').then(({scene})=>{
    const tuned=new Set();
    scene.traverse(o=>{
      if(!o.isMesh)return;
      for(const m of [].concat(o.material)){
        if(tuned.has(m))continue;
        tuned.add(m);
        // The source field has red at negative X; match the simulator's blue origin.
        if(m.color.r>.98 && m.color.g<.01 && m.color.b<.01)m.color.setHex(0x2867c7);
        else if(m.color.b>.98 && m.color.r<.01 && m.color.g<.01)m.color.setHex(0xd83d4b);
        m.metalness=Math.min(.24,m.metalness);
        m.roughness=Math.max(.48,m.roughness);
        if(m.transparent)m.depthWrite=false;
      }
    });
    return scene;
  }).catch(error=>{modelPromise=null;throw error});
  return modelPromise;
}
export async function mountView(host,spot,alive){
  const source=await loadModel();
  if(!alive())return;
  const renderer=new WebGLRenderer({antialias:true,powerPreference:'low-power'});
  const scene=new Scene(),camera=new PerspectiveCamera(47,1,.045,90);
  scene.background=new Color(0x293343);scene.fog=new Fog(0x293343,26,60);
  scene.add(source.clone(true));
  scene.add(new HemisphereLight(0xf4f7ff,0xaaa395,2.25));
  const lamp=new DirectionalLight(0xfff3df,2);lamp.position.set(-7,12,5);scene.add(lamp);
  const ground=new Mesh(new PlaneGeometry(120,120),new MeshStandardMaterial({color:0x435063}));ground.rotation.x=-Math.PI/2;ground.position.y=-.045;scene.add(ground);
  const railGeo=new BoxGeometry(.83,.028,.019),railMat=new MeshStandardMaterial({color:0x909aa4});
  const rails=new Group();
  for(const dir of [-1,1])for(const y of [-.262,0,.262]){
    const mesh=new Mesh(railGeo,railMat);mesh.position.set(-dir*3.645+dir*.17,1.04-.17*.47+.026,y);mesh.rotation.z=-dir*Math.atan(.47);rails.add(mesh);
  }
  scene.add(rails);
  const fuel=new InstancedMesh(new SphereGeometry(.075,12,8),new MeshStandardMaterial({color:0xffc726,roughness:.82}),600);fuel.frustumCulled=false;scene.add(fuel);
  const pose=new Object3D(),canvas=renderer.domElement;
  const controls=new OrbitControls(camera,canvas);
  controls.minDistance=.45;controls.maxDistance=32;controls.maxPolarAngle=Math.PI*.49;controls.enablePan=false;
  host.append(canvas);
  canvas.setAttribute('aria-label','Interactive 3D Rebuilt field. Drag to orbit and pinch or scroll to zoom.');
  function resize(){
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.zoom=Math.min(1,camera.aspect*.97);camera.updateProjectionMatrix();
  }
  function view(name){
    const sign=spot.red?-1:1;
    controls.target.set(0,.25,0);
    if(name==='Driver station')camera.position.set(-sign*10.3,2.2,sign*1.8);
    else if(name==='Starting spot'){
      const x=-sign*3.84,z=(spot.y-.5)*8.07;
      camera.position.set(x,1.15,z);controls.target.set(x+sign*4,.9,z);
    }else if(name==='Sideline')camera.position.set(.15,5.4,12.7);
    else if(name==='Overhead')camera.position.set(0,13,.001);
    else camera.position.set(-sign*11.2,9.5,sign*13.2);
    controls.update();
  }
  const observer=new ResizeObserver(resize);observer.observe(host);resize();view('Field');
  function draw(world){
    fuel.count=world.balls.length;
    world.balls.forEach((b,i)=>{pose.position.set(b.x-8.27,b.z,b.y-4.035);pose.updateMatrix();fuel.setMatrixAt(i,pose.matrix)});
    fuel.instanceMatrix.needsUpdate=true;renderer.render(scene,camera);
  }
  function destroy(){
    observer.disconnect();controls.dispose();fuel.geometry.dispose();fuel.material.dispose();fuel.dispose();
    railGeo.dispose();railMat.dispose();ground.geometry.dispose();ground.material.dispose();
    renderer.dispose();renderer.forceContextLoss();canvas.remove();
  }
  return {draw,view,destroy};
}

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.159.0/build/three.module.js';
import { createGameRenderer } from './render.js';
import { gameState, syncGameState } from './state.js';
import { hitFeedback, playCue, setMuted, isMuted } from './engine.js';

const $=id=>document.getElementById(id);
let scene,camera,renderer,clock,queen,enemy,enemyGroup,worldGroup,particles=[],keys={},started=false,paused=true,health=100,enemyHealth=100,magicReady=true,lastMagic=0,lastHit=0,lastEnemyHit=0,weapon=0,attackUntil=0,toastTimer=0,yaw=0,pitch=0,locked=false,storyMode=false,crouched=false,currentLevel=0,cinematicTimer=null,secretMode=false;
const COMIC_IMAGES=["./assets/comic-01.png","./assets/comic-02.png","./assets/comic-03.png","./assets/comic-04.png","./assets/comic-05.png","./assets/comic-06.png","./assets/comic-07.png","./assets/comic-08.png","./assets/comic-09.png","./assets/comic-10.png","./assets/comic-11.png"];
const LEVELS=[
{name:'NORDRAK',title:'KINGDOM OF ETERNAL FROST',boss:'FROST KING',magic:'CRYSTALLIZATION',sky:0x101c35,ground:0x263344,enemy:0x9ab8d4,accent:0x78cfff},
{name:'VULKARIS',title:'KINGDOM OF LIVING FIRE',boss:'ASHEN EMPEROR',magic:'VOLCANISM',sky:0x280b0b,ground:0x38201c,enemy:0x9d3324,accent:0xff552c},
{name:'ELYNTHAR',title:'KINGDOM OF THE PRIMEVAL WILD',boss:'THORN QUEEN',magic:'BIOLOGICAL TRANSFORMATION',sky:0x10251b,ground:0x203526,enemy:0x4c8b53,accent:0x8bd66d},
{name:'THALASSOR',title:'KINGDOM OF THE DEEP',boss:'ABYSSAL SOVEREIGN',magic:'HYDROKINETIC PRESSURE',sky:0x071c2b,ground:0x102d3a,enemy:0x398da5,accent:0x50d7e8},
{name:'SOLMIR',title:'KINGDOM OF SCORCHED SAND',boss:'GLASS SULTAN',magic:'VITRIFICATION',sky:0x34200e,ground:0x594326,enemy:0xb78a45,accent:0xffd06a},
{name:'VELMORIA',title:'KINGDOM OF THE BLOOD OATH',boss:'BLOOD REGENT',magic:'HEMOMANCY',sky:0x260812,ground:0x35101e,enemy:0x8e193e,accent:0xe32d63},
{name:'ASTERION',title:'KINGDOM OF STAR PATHS',boss:'ASTRAL ORACLE',magic:'ASTRAL PROJECTION',sky:0x10132f,ground:0x25243c,enemy:0x9d9cce,accent:0xb5b7ff},
{name:'ZARVETH',title:'KINGDOM OF STORMS',boss:'STORM MARSHAL',magic:'ELECTROMAGNETIC RESONANCE',sky:0x111927,ground:0x242b3a,enemy:0x647b9b,accent:0x72aaff},
{name:'CHRONETH',title:'KINGDOM OF THE MECHANISM',boss:'TIME WARDEN',magic:'TEMPORAL DECAY',sky:0x241d14,ground:0x393126,enemy:0x9c8357,accent:0xe6bc72},
{name:'MIRRAVEN',title:'KINGDOM OF REFLECTIONS',boss:'MIRROR DUKE',magic:'MIRROR RECONSTRUCTION',sky:0x1b1229,ground:0x30263b,enemy:0xaaa0c2,accent:0xd9c8ff},
{name:'ASKHARION',title:'THE LAST WAR · THE CROWN OF CHAOS',boss:'THE USURPER KING',magic:'CHAOS',sky:0x160817,ground:0x291323,enemy:0x9a315d,accent:0xd94e9b}
];
const SECRET={name:'NOCTHYR',title:'THE KINGDOM THAT NEVER EXISTED',boss:'THE UNSEEN KING',magic:'ERASURE OF EXISTENCE'};
const weaponNames=['DAGGER','TWIN BLADES','SWORD','BOW'];
function init(){
 scene=new THREE.Scene();scene.background=new THREE.Color(0x080510);scene.fog=new THREE.FogExp2(0x10091b,.012);
 camera=new THREE.PerspectiveCamera(68,innerWidth/innerHeight,.1,180);camera.position.set(0,2.1,7);
 renderer=createGameRenderer(THREE,$('game'));$('game').appendChild(renderer.domElement);
 clock=new THREE.Clock();scene.add(new THREE.HemisphereLight(0xb9a8d7,0x09060e,1.05));
 const key=new THREE.DirectionalLight(0xffd5a0,3.2);key.position.set(-5,12,7);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=-22;key.shadow.camera.right=22;key.shadow.camera.top=22;key.shadow.camera.bottom=-22;key.shadow.bias=-0.00025;scene.add(key);
 const violet=new THREE.PointLight(0x8c25ff,85,32);violet.position.set(0,5,-4);scene.add(violet);
 const red=new THREE.PointLight(0x8b143e,50,24);red.position.set(8,3,-8);scene.add(red);
 buildArena();addAtmosphere();queen=makeWarrior(true);queen.position.set(0,0,3);scene.add(queen);enemy=makeWarrior(false);enemy.position.set(0,0,-5);scene.add(enemy);
 buildDistantArmies();buildSky();window.addEventListener('resize',resize);document.addEventListener('keydown',keydown);document.addEventListener('keyup',e=>keys[e.code]=false);
 renderer.domElement.addEventListener('click',()=>{if(started&&!paused&&!locked&&renderer.domElement.requestPointerLock)renderer.domElement.requestPointerLock()});
 document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===renderer.domElement;if(locked&&started&&!paused)say('MOUSE LOOK ENABLED');});
 document.addEventListener('mousemove',e=>{if(locked&&!paused){yaw-=e.movementX*.0025;pitch=Math.max(-.38,Math.min(.62,pitch-e.movementY*.0022))}});
 document.addEventListener('mousedown',e=>{
  if(!started||paused)return;
  if(e.button===2)e.preventDefault();
  // Request mouse capture when needed, but NEVER discard the first weapon/magic click.
  if(!locked) renderer.domElement.requestPointerLock?.();
  if(e.button===0){e.preventDefault();attack();}
  else if(e.button===2){e.preventDefault();castMagic();}
 });
 document.addEventListener('mouseup',e=>{if(e.button===0&&queen?.userData?.weapon){queen.userData.weapon.rotation.x=0;}});
 document.addEventListener('contextmenu',e=>e.preventDefault());
 $('loading').classList.add('hidden');animate();
}
function mat(color,metal=0,rough=.5,emissive=0){return new THREE.MeshStandardMaterial({color,metalness:metal,roughness:rough,emissive:emissive,emissiveIntensity:emissive?1.2:0})}
function mesh(g,m,parent,x=0,y=0,z=0){let o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function buildArena(){
 worldGroup=new THREE.Group();scene.add(worldGroup);
 const groundCanvas=document.createElement('canvas');groundCanvas.width=512;groundCanvas.height=512;
 const gctx=groundCanvas.getContext('2d');gctx.fillStyle='#211a28';gctx.fillRect(0,0,512,512);
 for(let i=0;i<2600;i++){const x=Math.random()*512,y=Math.random()*512,r=Math.random()*3+.4;gctx.fillStyle=Math.random()>.5?'rgba(155,132,165,.10)':'rgba(0,0,0,.18)';gctx.beginPath();gctx.arc(x,y,r,0,Math.PI*2);gctx.fill()}
 for(let i=0;i<42;i++){let x=Math.random()*512,y=Math.random()*512;gctx.strokeStyle='rgba(5,3,10,.42)';gctx.lineWidth=1+Math.random()*2;gctx.beginPath();gctx.moveTo(x,y);gctx.lineTo(x+(Math.random()-.5)*70,y+(Math.random()-.5)*70);gctx.stroke()}
 const groundTex=new THREE.CanvasTexture(groundCanvas);groundTex.wrapS=groundTex.wrapT=THREE.RepeatWrapping;groundTex.repeat.set(5,5);groundTex.colorSpace=THREE.SRGBColorSpace;
 const floorMat=new THREE.MeshStandardMaterial({color:0xffffff,map:groundTex,roughness:.94,metalness:.04});
 const floor=mesh(new THREE.CircleGeometry(24,96),floorMat,worldGroup,0,-.12,0);floor.rotation.x=-Math.PI/2;
 // Broken flagstones and rubble make the arena feel like an old battlefield, not a test grid.
 for(let i=0;i<70;i++){const a=Math.random()*Math.PI*2,r=2+Math.random()*18,x=Math.cos(a)*r,z=Math.sin(a)*r;const rock=mesh(new THREE.DodecahedronGeometry(.12+Math.random()*.32,0),mat(i%3===0?0x55475d:0x302938,.22,.94),worldGroup,x,-.02+Math.random()*.06,z);rock.scale.set(1+Math.random(),.35+Math.random()*.5,1+Math.random())}
 for(let i=0;i<18;i++){const a=Math.random()*Math.PI*2,r=3+Math.random()*8;const crack=mesh(new THREE.TorusGeometry(.35+Math.random()*.8,.018,4,24),new THREE.MeshStandardMaterial({color:0x6b2b83,emissive:0x351044,emissiveIntensity:.7,roughness:.7}),worldGroup,Math.cos(a)*r,.012,Math.sin(a)*r);crack.rotation.x=Math.PI/2;crack.rotation.z=Math.random()*Math.PI}
 // fractured gothic pillars
 for(let i=0;i<18;i++){let a=i/18*Math.PI*2,r=12+(i%3)*1.3,x=Math.cos(a)*r,z=Math.sin(a)*r;
  let h=3+Math.random()*5;let p=mesh(new THREE.CylinderGeometry(.42,.7,h,7),mat(i%2?0x292131:0x403044,.55,.65),worldGroup,x,h/2-.1,z);
  let cap=mesh(new THREE.CylinderGeometry(.8,.55,.35,7),mat(0x806044,.8,.35),worldGroup,x,h-.1,z);
  if(i%2===0){let broken=mesh(new THREE.BoxGeometry(1.2,.35,.8),mat(0x30263a,.4),worldGroup,x+.5,h+.35,z);broken.rotation.z=.4}
 }
 // arches behind arena
 for(let side of [-1,1]){for(let j=0;j<3;j++){let x=side*(8+j*2.5),z=-10-j*2;
  for(let dx of [-1.4,1.4])mesh(new THREE.CylinderGeometry(.28,.42,5,8),mat(0x30263a,.5),worldGroup,x+dx,2.4,z);
  let arch=mesh(new THREE.TorusGeometry(1.4,.22,8,24,Math.PI),mat(0x57405e,.65),worldGroup,x,4.7,z);arch.rotation.z=Math.PI;
 }}
 // war banners and braziers around the ruined courtyard
 for(let side of [-1,1])for(let i=0;i<3;i++){
  let x=side*(7.5+i*.9),z=-5-i*2.1;
  let pole=mesh(new THREE.CylinderGeometry(.045,.065,4.2,8),mat(0x8b6842,.7,.35),worldGroup,x,2.05,z);
  let banner=mesh(new THREE.BoxGeometry(.85,1.25,.045),mat(side<0?0x47102f:0x243b59,.2,.8),worldGroup,x-side*.38,2.9,z);banner.rotation.z=side*.08;
  mesh(new THREE.OctahedronGeometry(.12),mat(0xd0a35f,.7,.2),worldGroup,x,4.25,z);
 }
 for(let side of [-1,1])for(let i=0;i<2;i++){
  let x=side*(6.5+i*4),z=-2-i*5;
  mesh(new THREE.CylinderGeometry(.25,.38,.55,8),mat(0x4b3546,.7,.4),worldGroup,x,.25,z);
  let flame=mesh(new THREE.ConeGeometry(.22,.85,8),new THREE.MeshBasicMaterial({color:0xb34bff}),worldGroup,x,.9,z);
  let fire=new THREE.PointLight(0x9c35ed,18,9);fire.position.set(x,1.1,z);worldGroup.add(fire);flame.userData.flicker=true;
 }
 // glowing runes
 for(let i=0;i<14;i++){let a=i/14*Math.PI*2;let r=5.8;let rune=mesh(new THREE.TorusGeometry(.24,.035,6,16),mat(0x9c39d4,.2,.3,0x7d16b8),worldGroup,Math.cos(a)*r,.015,Math.sin(a)*r);rune.rotation.x=Math.PI/2}
}
function makeWarrior(isQueen){
 let root=new THREE.Group();root.userData.isQueen=isQueen;
 const dark=mat(isQueen?0x100916:0x20232d,.82,.24),cloth=mat(isQueen?0x500d2c:0x34445b,.12,.82),cloth2=mat(isQueen?0x260d24:0x263346,.08,.9),gold=mat(0xc49a59,.9,.2),goldDark=mat(0x76502e,.86,.3),skin=mat(isQueen?0xe0b29b:0x9babbc,.02,.68),hair=mat(isQueen?0x160c20:0x242b3b,.05,.72),gem=mat(0xb12cff,.62,.12,0x8617cf),silver=mat(0x9ca5b5,.92,.18);
 // fitted cuirass, corset and layered skirt
 mesh(new THREE.CapsuleGeometry(.39,.82,8,14),dark,root,0,1.66,0);
 let bodice=mesh(new THREE.SphereGeometry(.48,18,14),cloth,root,0,1.83,.08);bodice.scale.set(1,.92,.72);
 mesh(new THREE.BoxGeometry(.78,.48,.12),dark,root,0,1.52,.34);
 for(let side of [-1,1]){let seam=mesh(new THREE.TorusGeometry(.23,.025,6,24),gold,root,side*.19,1.74,.39);seam.scale.set(.85,1.2,.35)}
 mesh(new THREE.BoxGeometry(.96,.14,.56),goldDark,root,0,1.16,0);
 for(let i=0;i<5;i++){let stud=mesh(new THREE.SphereGeometry(.045,8,8),gold,root,-.38+i*.19,1.16,.31)}
 // articulated arms with ornate bracers
 for(let side of [-1,1]){
  let shoulder=mesh(new THREE.SphereGeometry(.3,14,12),goldDark,root,side*.55,2.02,0);shoulder.scale.set(1,.8,1);
  let pauldron=mesh(new THREE.SphereGeometry(.32,14,10),cloth,root,side*.58,2.1,-.03);pauldron.scale.set(1,.65,1.1);
  mesh(new THREE.TorusGeometry(.25,.035,6,16),gold,root,side*.58,2.12,.02);
  let arm=mesh(new THREE.CapsuleGeometry(.13,.62,6,10),cloth2,root,side*.68,1.62,0);arm.rotation.z=side*.16;
  let bracer=mesh(new THREE.CylinderGeometry(.17,.14,.36,10),dark,root,side*.7,1.42,.02);bracer.rotation.z=side*.13;
  mesh(new THREE.TorusGeometry(.15,.035,6,14),gold,root,side*.7,1.23,.02);
  mesh(new THREE.SphereGeometry(.15,12,10),skin,root,side*.7,1.18,.03);
  let leg=mesh(new THREE.CapsuleGeometry(.17,.8,6,10),dark,root,side*.23,.55,0);
  let thighPlate=mesh(new THREE.BoxGeometry(.31,.53,.13),cloth,root,side*.23,.72,.15);thighPlate.rotation.z=-side*.08;
  mesh(new THREE.BoxGeometry(.42,.2,.68),dark,root,side*.23,.13,.14);
  let knee=mesh(new THREE.SphereGeometry(.2,10,8),goldDark,root,side*.23,.37,.11);knee.scale.set(1,.55,.55);
  mesh(new THREE.TorusGeometry(.18,.035,6,12),gold,root,side*.23,.38,0).rotation.x=Math.PI/2;
 }
 // neck, face, ears, eyes and hairline
 mesh(new THREE.CylinderGeometry(.13,.16,.25,12),skin,root,0,2.23,0);
 mesh(new THREE.SphereGeometry(.33,24,20),skin,root,0,2.58,0);
 for(let side of [-1,1]){
  mesh(new THREE.SphereGeometry(.055,10,8),skin,root,side*.32,2.57,.01);
  let eye=mesh(new THREE.SphereGeometry(.035,10,8),mat(isQueen?0x6d1ba3:0x8db7d2,.2,.15,isQueen?0x7d1fc4:0x4b8cb4),root,side*.13,2.62,.293);eye.scale.set(1,.65,.45);
  let brow=mesh(new THREE.BoxGeometry(.14,.035,.035),hair,root,side*.13,2.69,.29);brow.rotation.z=side*.08;
 }
 mesh(new THREE.ConeGeometry(.055,.15,8),skin,root,0,2.55,.31).rotation.x=Math.PI/2;
 mesh(new THREE.SphereGeometry(.065,10,8),mat(0x8e354d,.05,.35),root,0,2.46,.29).scale.set(1,.45,.5);
 // hair cap and long separate locks
 mesh(new THREE.SphereGeometry(.37,20,16,0,Math.PI*2,0,Math.PI*.65),hair,root,0,2.7,-.04);
 for(let i=0;i<13;i++){let side=i%2?1:-1;let x=side*(.18+(i%4)*.055),len=.8+(i%5)*.16;let lock=mesh(new THREE.CapsuleGeometry(.075,len,6,9),hair,root,x,2.13-(i%3)*.07,-.12-(i%4)*.08);lock.rotation.z=side*(.12+(i%3)*.1);lock.rotation.x=-.15-(i%4)*.035}
 if(isQueen){
  // crown with open circlet, pointed gold rays and amethyst centerpiece
  let circlet=mesh(new THREE.TorusGeometry(.31,.045,8,32),gold,root,0,2.91,0);circlet.scale.set(1,.62,1);
  for(let i=0;i<9;i++){let a=(i/8-.5)*Math.PI*.95;let spike=mesh(new THREE.ConeGeometry(.055,.32+(i%2)*.12,6),gold,root,Math.sin(a)*.31,2.99+Math.cos(a)*.025,.01);spike.rotation.z=-a}
  mesh(new THREE.OctahedronGeometry(.13),gem,root,0,2.9,.31);
  // layered burgundy mantle and long dramatic cape panels
  let cape=mesh(new THREE.ConeGeometry(1.05,2.25,12,2,true),cloth2,root,0,1.02,-.38);cape.rotation.x=Math.PI;
  for(let side of [-1,1]){let panel=mesh(new THREE.BoxGeometry(.42,1.7,.09),cloth,root,side*.48,1.1,-.35);panel.rotation.z=side*.2;for(let j=0;j<5;j++){let trim=mesh(new THREE.TorusGeometry(.17+j*.025,.018,5,20),gold,root,side*(.45+j*.025),.5+j*.23,-.28);trim.scale.set(1,.55,.4)}}
  // necklace and glowing royal gem
  let necklace=mesh(new THREE.TorusGeometry(.23,.025,6,32),gold,root,0,2.03,.29);necklace.scale.set(1,.65,.6);
  mesh(new THREE.OctahedronGeometry(.16),gem,root,0,1.91,.43);
  // belt chains, pouch and key-shaped pendant
  for(let i=0;i<4;i++){let chain=mesh(new THREE.TorusGeometry(.09,.018,5,14),gold,root,-.3+i*.2,1.1,.34);chain.rotation.x=Math.PI/2}
  let pouch=mesh(new THREE.BoxGeometry(.32,.4,.18),cloth,root,.54,.88,.15);pouch.rotation.z=-.16;mesh(new THREE.TorusGeometry(.09,.025,6,16),gold,root,.54,1.12,.25);
  let lock=mesh(new THREE.BoxGeometry(.14,.17,.035),gold,root,-.4,.84,.29);mesh(new THREE.TorusGeometry(.055,.018,6,14),gold,root,-.4,.96,.29);
  // embroidered gold sigils on skirt panels
  for(let side of [-1,1]){let sigil=mesh(new THREE.TorusGeometry(.22,.025,6,24),gold,root,side*.55,.57,.18);sigil.scale.set(1,.8,.3);let jewel=mesh(new THREE.OctahedronGeometry(.08),gem,root,side*.55,.57,.23)}
 }else{
  for(let side of [-1,1]){let horn=mesh(new THREE.ConeGeometry(.16,.7,7),gold,root,side*.25,2.98,-.02);horn.rotation.z=-side*.55}
  mesh(new THREE.BoxGeometry(.55,.18,.18),gold,root,0,2.58,.29);
  let shield=mesh(new THREE.IcosahedronGeometry(.58,1),mat(0x394b60,.8,.28),root,-.8,1.35,.2);shield.scale.set(.55,.9,.18);
 }
 let weaponMesh=new THREE.Group();root.add(weaponMesh);weaponMesh.position.set(.78,1.1,.2);weaponMesh.rotation.x=.3;
 mesh(new THREE.CylinderGeometry(.045,.055,.72,8),gold,weaponMesh,0,.4,0);
 mesh(new THREE.ConeGeometry(.13,.62,6),mat(isQueen?0xb7a3d8:0x91a9c5,.8,.2),weaponMesh,0,1.03,0);
 root.userData.weapon=weaponMesh;return root;
}
function buildDistantArmies(){
 let group=new THREE.Group();scene.add(group);
 for(let side of [-1,1])for(let i=0;i<13;i++){
  let x=side*(5+Math.random()*5),z=-12-Math.random()*5;
  let soldier=new THREE.Group();group.add(soldier);
  mesh(new THREE.CapsuleGeometry(.18,.65,4,6),mat(side<0?0x3c1736:0x34445a,.4,.6),soldier,x,.75,z);
  mesh(new THREE.SphereGeometry(.16,8,8),mat(0x9e8d9f,.3),soldier,x,1.3,z);
  let spear=mesh(new THREE.CylinderGeometry(.025,.025,2.1,5),mat(0x9a805c,.5),soldier,x+.22,1.5,z);spear.rotation.z=.12;
 }
}
function buildSky(){
 let moon=mesh(new THREE.SphereGeometry(3,32,24),new THREE.MeshBasicMaterial({color:0x9d69d8}),scene,-12,14,-28);
 let glow=new THREE.PointLight(0x8c45df,100,65);glow.position.copy(moon.position);scene.add(glow);
 let stars=new THREE.BufferGeometry(),pts=[];for(let i=0;i<900;i++)pts.push((Math.random()-.5)*100,Math.random()*45-5,(Math.random()-.5)*100);
 stars.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));scene.add(new THREE.Points(stars,new THREE.PointsMaterial({color:0xbba3d8,size:.09,transparent:true,opacity:.8})));
}
function addAtmosphere(){
 const ashGeo=new THREE.BufferGeometry(),positions=[];
 for(let i=0;i<520;i++)positions.push((Math.random()-.5)*48,Math.random()*16-1,(Math.random()-.5)*48);
 ashGeo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 const ash=new THREE.Points(ashGeo,new THREE.PointsMaterial({color:0xc9a8dc,size:.055,transparent:true,opacity:.38,depthWrite:false}));
 ash.userData.isAsh=true;scene.add(ash);
 const rim=new THREE.PointLight(0x7025a8,34,26);rim.position.set(-7,4,-2);scene.add(rim);
 const warm=new THREE.PointLight(0xa34b58,22,22);warm.position.set(7,2,2);scene.add(warm);
}
function particleBurst(pos,color=0xb34bff,count=28){for(let i=0;i<count;i++){let o=mesh(new THREE.SphereGeometry(.045+Math.random()*.06,6,6),new THREE.MeshBasicMaterial({color,transparent:true}),scene,pos.x,pos.y,pos.z);o.userData.v=new THREE.Vector3((Math.random()-.5)*.22,Math.random()*.2,(Math.random()-.5)*.22);o.userData.life=1+Math.random();particles.push(o)}}
function say(t){$('toast').textContent=t;$('toast').style.opacity=1;toastTimer=1.5}
function attack(){let now=performance.now()/1000;if(now-lastHit<.55)return;lastHit=now;playCue('attack');queen.userData.weapon.rotation.x=-1.1;attackUntil=now+.2;
 let toEnemy=enemy.position.clone().sub(queen.position);toEnemy.y=0;toEnemy.normalize();let facing=new THREE.Vector3(Math.sin(queen.rotation.y),0,-Math.cos(queen.rotation.y));if(queen.position.distanceTo(enemy.position)<3.3&&facing.dot(toEnemy)>-.05&&!secretMode){enemyHealth=Math.max(0,enemyHealth-(weapon===3?10:weapon===2?18:weapon===1?15:21));hitFeedback($('game'),'attack');particleBurst(enemy.position.clone().add(new THREE.Vector3(0,1.5,0)),0xe7b4ff,12);say('STRIKE');updateHud();if(enemyHealth<=0)win()}
}
function castMagic(){let now=performance.now()/1000;if(!magicReady){say('MAGIC RECHARGING');return}magicReady=false;lastMagic=now;playCue('magic');let origin=queen.position.clone().add(new THREE.Vector3(0,1.8,0));particleBurst(origin,0xc12cff,80);let orb=mesh(new THREE.IcosahedronGeometry(.6,2),new THREE.MeshBasicMaterial({color:0x9e2aff,wireframe:true}),scene,origin.x,origin.y,origin.z);let target=enemy.position.clone().add(new THREE.Vector3(0,1.5,0));let start=performance.now();let duration=420;function fly(){let t=Math.min(1,(performance.now()-start)/duration);orb.position.lerpVectors(origin,target,t);orb.scale.setScalar(1+Math.sin(t*20)*.2);if(t<1)requestAnimationFrame(fly);else{scene.remove(orb);if(!secretMode)enemyHealth=Math.max(0,enemyHealth-38);particleBurst(target,0xd18cff,45);say('CHAOS UNLEASHED');updateHud();if(enemyHealth<=0)win()}}fly();updateHud()}
function updateHud(){syncGameState({started,paused,health,enemyHealth,currentLevel,secretMode});$('hp').style.width=health+'%';$('ehp').style.width=enemyHealth+'%';$('weaponName').textContent=weaponNames[weapon];$('cool').textContent=magicReady?'READY':Math.max(0,10-(performance.now()/1000-lastMagic)).toFixed(1)+'s'}
function keydown(e){if(e.code==='ShiftLeft'||e.code==='ShiftRight'){if(!keys.KeyW&&!keys.KeyA&&!keys.KeyS&&!keys.KeyD){crouched=!crouched;if(queen)queen.scale.y=crouched?.78:1;say(crouched?'CROUCH':'STAND')}}keys[e.code]=true;if(e.code==='Escape'&&started){paused=!paused;$('pause').classList.toggle('hidden',!paused);if(paused&&document.pointerLockElement)document.exitPointerLock();else if(!paused)renderer.domElement.requestPointerLock?.()}
 if(e.code==='KeyE'&&started&&!paused){weapon=(weapon+1)%weaponNames.length;updateHud();say('EQUIPPED: '+weaponNames[weapon])}
 if(e.code==='Enter'&&storyMode){storyMode=false;$('story').classList.add('hidden');if(currentLevel>=11){secretMode=true;beginBattle()}else beginBattle()}
}
function applyLevel(){
 const data=secretMode?SECRET:LEVELS[currentLevel];
 $('levelLabel').textContent=secretMode?'?? / ?? · UNKNOWN KINGDOM':`LEVEL ${currentLevel+1} / 11 · ${data.name} · THREAT ${currentLevel+1}`;
 $('enemyHud').querySelector('.hudlabel').textContent=data.boss;
 if(!secretMode){
  scene.background.setHex(data.sky);scene.fog.color.setHex(data.sky);
  worldGroup.children.forEach(o=>{if(o.material&&o.material.color&&o.geometry&&o.geometry.type==='CircleGeometry')o.material.color.setHex(data.ground)});
  enemy.children.forEach(o=>{if(o.material&&o.material.color&&o.material.color.getHex()!==0xb78a4c&&o.material.color.getHex()!==0x9babbc)o.material.color.setHex(data.enemy)});
  say(data.name+' · '+data.magic);
 }else{scene.background.setHex(0x000000);scene.fog.color.setHex(0x000000);say('NOCTHYR HAS FOUND YOU')}
}
function beginBattle(){started=true;paused=false;health=secretMode?2:100;enemyHealth=secretMode?999999:([100,112,124,138,154,172,184,194,204,216,230][currentLevel]||100);magicReady=true;crouched=false;if(queen)queen.scale.y=1;queen.position.set(0,0,3);enemy.position.set(0,0,-5);$('hud').style.display='block';$('menu').classList.add('hidden');$('dead').classList.add('hidden');$('pause').classList.add('hidden');applyLevel();updateHud()}
function win(){
 if(paused)return;
 paused=true;playCue('victory');syncGameState({started,paused,health,enemyHealth,currentLevel,secretMode});
 if(document.pointerLockElement)document.exitPointerLock();
 if(secretMode)return;
 $('cinematic').classList.remove('hidden');
 $('hud').style.display='none';
 $('continueLevel').classList.add('hidden');
 const data=LEVELS[currentLevel];
 $('cineEyebrow').textContent=`THE FALL OF ${data.name}`;
 $('comicArt').src=COMIC_IMAGES[currentLevel];
 $('cineTitle').textContent='A KINGDOM FALLS';
 $('cineText').textContent=`The armies of ${data.name} have fallen. Ansaj stands victorious, while the same mysterious man watches from the shadows.`;
 $('cineHint').textContent='THE BATTLE’S LAST MOMENTS…';
 if(cinematicTimer)clearTimeout(cinematicTimer);
 cinematicTimer=setTimeout(()=>{
   $('cineHint').textContent='THE NEXT WAR AWAITS';
   $('continueLevel').classList.remove('hidden');
 },6500);
}
function continueAfterVictory(){
 $('cinematic').classList.add('hidden');
 currentLevel++;
 if(currentLevel < 11){
   // The opening lore screen is shown only when the player first starts a new game.
   // After each victory, move straight into the next kingdom.
   secretMode=false;
   beginBattle();
 }else{
   // After the eleventh victory, reveal the forbidden realm without replaying the opening intro.
   secretMode=true;
   beginBattle();
   say('THE FORBIDDEN KINGDOM · NOCTHYR');
 }
}

function enemyAI(dt){
 if(!started||paused)return;
 const d=enemy.position.distanceTo(queen.position);
 const level=Math.min(currentLevel,10);
 // Each kingdom's champion closes distance faster than the previous one.
 const chaseSpeed=secretMode?2.0:Math.min(1.48,0.82+level*0.065);
 if(d>2.15){
  const dir=queen.position.clone().sub(enemy.position).normalize();
  enemy.position.addScaledVector(dir,dt*chaseSpeed);
  enemy.rotation.y=Math.atan2(dir.x,dir.z);
 }else{
  const now=performance.now()/1000;
  // Attack cadence tightens at every level; damage also rises.
  const attackInterval=secretMode?0.85:Math.max(1.05,1.42-level*0.035);
  if(now-lastEnemyHit>attackInterval){
   lastEnemyHit=now;
   const damage=secretMode?1:(3+Math.floor(level*0.32)+(Math.random()<0.18?1:0));
   health=Math.max(0,health-damage);
   hitFeedback($('game'),'hurt');
   particleBurst(queen.position.clone().add(new THREE.Vector3(0,1.3,0)),0xd34b72,8+level);
   say(secretMode?'REALITY FRACTURES':`HIT · -${damage} HP`);
   updateHud();
   if(health<=0){
    paused=true;
    if(document.pointerLockElement)document.exitPointerLock();
    if(secretMode){$('hud').style.display='none';$('finalWedding').classList.remove('hidden');}else{$('dead').classList.remove('hidden');}
   }
  }
 }
}
function animate(){requestAnimationFrame(animate);let dt=Math.min(clock.getDelta(),.04),now=performance.now()/1000;
 if(started&&!paused){
  let moving=keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD;let speed=(keys.ShiftLeft||keys.ShiftRight)&&moving?6:(crouched?1.5:3.1);let forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)),right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw)),move=new THREE.Vector3();
  if(keys.KeyW)move.add(forward);if(keys.KeyS)move.sub(forward);if(keys.KeyD)move.add(right);if(keys.KeyA)move.sub(right);if(move.lengthSq()){move.normalize();queen.position.addScaledVector(move,speed*dt);queen.rotation.y=Math.atan2(move.x,-move.z)}else{queen.rotation.y=yaw}
  queen.position.x=THREE.MathUtils.clamp(queen.position.x,-9,9);queen.position.z=THREE.MathUtils.clamp(queen.position.z,-10,8);
  // Smooth third-person orbit camera: mouse movement rotates the view around Ansaj and tilts it up/down.
  const distance=6.2, horizontal=distance*Math.cos(pitch);let desiredCamera=queen.position.clone().add(new THREE.Vector3(Math.sin(yaw)*horizontal,2.15+Math.sin(pitch)*distance,Math.cos(yaw)*horizontal));
  camera.position.lerp(desiredCamera,.16);let look=queen.position.clone().add(new THREE.Vector3(0,1.75,0));camera.lookAt(look);
  enemyAI(dt);if(!magicReady&&now-lastMagic>=10){magicReady=true;updateHud()}
 }
 for(let i=particles.length-1;i>=0;i--){let p=particles[i];p.position.add(p.userData.v);p.userData.life-=dt;p.material.opacity=Math.max(0,p.userData.life);if(p.userData.life<=0){scene.remove(p);p.geometry.dispose();particles.splice(i,1)}}
 if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('toast').style.opacity=0}
 if(queen&&queen.userData.weapon)queen.userData.weapon.rotation.x=THREE.MathUtils.lerp(queen.userData.weapon.rotation.x,0,.16);
 renderer.render(scene,camera);
}
function resize(){const host=$('game');const w=host.clientWidth||innerWidth,h=host.clientHeight||innerHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h)}
 $('continueLevel').onclick=continueAfterVictory;
$('endingToMenu').onclick=()=>{$('finalWedding').classList.add('hidden');$('menu').classList.remove('hidden');started=false;paused=true;secretMode=false;currentLevel=0;};
$('start').onclick=()=>{storyMode=true;$('menu').classList.add('hidden');$('story').classList.remove('hidden')};
$('tutorialBtn').onclick=()=>{$('tutorial').classList.remove('hidden')};$('tutorialBack').onclick=()=>$('tutorial').classList.add('hidden');
$('closeBtn').onclick=()=>{$('menu').querySelector('.small').textContent='YOU MAY CLOSE THIS BROWSER TAB';};
$('resume').onclick=()=>{$('pause').classList.add('hidden');paused=false;};$('restart').onclick=()=>{$('pause').classList.add('hidden');beginBattle()};$('toMenu').onclick=()=>{currentLevel=0;secretMode=false;started=false;paused=true;$('hud').style.display='none';$('pause').classList.add('hidden');$('menu').classList.remove('hidden')};
$('retry').onclick=()=>beginBattle();$('deadMenu').onclick=()=>{currentLevel=0;secretMode=false;$('dead').classList.add('hidden');$('hud').style.display='none';$('menu').classList.remove('hidden');started=false};
const muteButton=$('muteBtn');
muteButton?.addEventListener('click',()=>{const next=!isMuted();setMuted(next);muteButton.textContent=next?'♪ SOUND OFF':'♪ SOUND ON';muteButton.setAttribute('aria-pressed',String(next));muteButton.setAttribute('aria-label',next?'Vklopi zvok':'Izklopi zvok');});
init();

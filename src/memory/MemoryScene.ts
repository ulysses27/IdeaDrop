import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {layoutMemory} from './model.mjs';
// 背景：NASA/ESA Hubble 船底座星云（Carina Nebula, GSFC_20171208_Archive_e002076），NASA 影像为公共领域。
// 从 NASA Images 官方资产库加载 large 版，材质染色压暗保节点可读，加载失败回退纯色星尘。
const universeBgUrl='https://images-assets.nasa.gov/image/GSFC_20171208_Archive_e002076/GSFC_20171208_Archive_e002076~large.jpg';

type Node={id:string,sourceId:string,title:string,type:string,kind:string,localDate:string|null,groupId:string};
type Graph={nodes:Node[],links:{source:string,target:string}[],groups:{id:string,label:string,memberIds:string[]}[]};
type Visual={node:Node,position:THREE.Vector3,from:THREE.Vector3,target:THREE.Vector3,mesh:THREE.InstancedMesh,index:number};
const colors:Record<string,string>={idea:'#f1fa00',note:'#d7dce3',todo:'#9fd66e',file:'#c9a7e8',achievement:'#ffb84d'};

// 常驻场景：变换投影只更新目标坐标，不销毁相机、控制器和节点缓冲。
export class MemoryScene{
 private scene=new THREE.Scene();
 private camera=new THREE.PerspectiveCamera(46,1,.1,300);
 private renderer:THREE.WebGLRenderer;
 private controls:OrbitControls;
 private visuals=new Map<string,Visual>();
 private graph:Graph={nodes:[],links:[],groups:[]};
 private bodies=new THREE.Group();
 private guides=new THREE.Group();
 private labels:{el:HTMLSpanElement,position:THREE.Vector3}[]=[];
 private labelHost=document.createElement('div');
 private lines=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:'#e8ec9a',transparent:true,opacity:.34}));
 private glowTexture:THREE.CanvasTexture;
 private glow:THREE.Points;
 private selection:THREE.Sprite;
 private photo:THREE.Sprite|null=null;
 private universeBg:THREE.Mesh|null=null;
 private starfield:THREE.Points|null=null;
 private nebulaMist=new THREE.Group();
 private previewVersion=0;
 private geometry=new THREE.SphereGeometry(.3,16,12);
 private geometryLow=new THREE.SphereGeometry(.3,10,8); // 大库降级：节点多时低多边形
 private basePixelRatio=1;private lastRenderAt=0;
 private achievementGeometry=new THREE.OctahedronGeometry(.42);
 private dummy=new THREE.Object3D();
 private ray=new THREE.Raycaster();
 private pointer=new THREE.Vector2();
 private mode='universe';
 private bgTint='#7d828c';
 private selected:string|null=null;
 private reduced=false;
 private visible=true;
 private intersecting=true;
 private rotating=false;
 private disposed=false;
 private frame=0;
 private start=0;
 private lastTime=0;
 private dirty=true;
 private positionsDirty=true; // 审计第三批：位置安定后不再每帧全量更新实例矩阵
 private fitPending=true;
 private returnPosition:THREE.Vector3|null=null;
 private observer:ResizeObserver;
 private intersection:IntersectionObserver;
 private down={x:0,y:0};
 private hovered:string|null=null;
 private hoverQueued=false;
 private slowFrames=0;
 private onSelect:(id:string|null)=>void;
 constructor(private host:HTMLDivElement,onSelect:(id:string|null)=>void,private onInteract:()=>void=()=>{},private onHover:(title:string|null,x:number,y:number)=>void=()=>{},private onBgState:(state:'loaded'|'failed')=>void=()=>{}){
  this.onSelect=onSelect;this.camera.position.set(0,5,24);this.scene.fog=new THREE.FogExp2('#17181b',.012);
  this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
  const coarse=matchMedia('(pointer:coarse)').matches;this.basePixelRatio=Math.min(devicePixelRatio,coarse?1.25:1.75);this.renderer.setPixelRatio(this.basePixelRatio);this.renderer.setClearColor('#17181b',0);
  this.renderer.domElement.setAttribute('role','img');this.renderer.domElement.setAttribute('aria-label','记忆空间，可通过下方列表选择同一份内容');
  host.appendChild(this.renderer.domElement);this.labelHost.className='memory-projection-labels';this.labelHost.setAttribute('aria-hidden','true');host.appendChild(this.labelHost);
  this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping=true;this.controls.dampingFactor=.085;this.controls.minDistance=6;this.controls.maxDistance=110;this.controls.enablePan=!matchMedia('(pointer:coarse)').matches;this.controls.rotateSpeed=.75;this.controls.zoomSpeed=.85;
  this.controls.addEventListener('change',this.invalidate);this.controls.addEventListener('start',this.stopRotation);
  const textureCanvas=document.createElement('canvas');textureCanvas.width=64;textureCanvas.height=64;
  const context=textureCanvas.getContext('2d')!;const gradient=context.createRadialGradient(32,32,0,32,32,32);gradient.addColorStop(0,'rgba(255,255,255,.9)');gradient.addColorStop(.16,'rgba(255,255,255,.55)');gradient.addColorStop(.45,'rgba(255,255,255,.12)');gradient.addColorStop(1,'rgba(255,255,255,0)');context.fillStyle=gradient;context.fillRect(0,0,64,64);
  this.glowTexture=new THREE.CanvasTexture(textureCanvas);
  this.glow=new THREE.Points(new THREE.BufferGeometry(),new THREE.PointsMaterial({map:this.glowTexture,size:2.9,transparent:true,opacity:.85,vertexColors:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  this.selection=new THREE.Sprite(new THREE.SpriteMaterial({map:this.glowTexture,color:'#f1fa00',transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending}));this.selection.scale.set(2.8,2.8,1);this.selection.visible=false;
  this.scene.add(this.bodies,this.guides,this.lines,this.glow,this.selection);
  // 背景星尘仅为装饰，不参与节点计数、选择或关系。
  const dustPositions=[],dustColors=[];let seed=82;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<(matchMedia('(pointer:coarse)').matches?180:420);i++){dustPositions.push((random()-.5)*100,(random()-.5)*70,(random()-.5)*80-14);dustColors.push(.45,.48,.51);}
  const dustGeometry=new THREE.BufferGeometry();dustGeometry.setAttribute('position',new THREE.Float32BufferAttribute(dustPositions,3));dustGeometry.setAttribute('color',new THREE.Float32BufferAttribute(dustColors,3));
  const dust=new THREE.Points(dustGeometry,new THREE.PointsMaterial({size:.045,vertexColors:true,transparent:true,opacity:.4}));dust.name='decoration';this.scene.add(dust);
  // 真实宇宙照片背景球（仅时间宇宙显示）：内表面贴图+暗色罩保证节点可读，失败则保持纯色星尘。
  this.universeBg=new THREE.Mesh(new THREE.SphereGeometry(150,32,20),new THREE.MeshBasicMaterial({side:THREE.BackSide,transparent:true,opacity:0,depthWrite:false,fog:false}));
  this.universeBg.name='universe-background';this.universeBg.renderOrder=-1;this.scene.add(this.universeBg);
  // 程序化发光星体 + 星云雾（与底图融合，底图只作远景氛围）
  {const pos:number[]=[],col:number[]=[];let sd=12345;const rnd=()=>{sd=(sd*1664525+1013904223)>>>0;return sd/4294967296;};
   const palette=[[1,1,1],[.65,.8,1],[1,.85,.7],[.7,1,.95],[1,.75,.9]];
   for(let i=0;i<1100;i++){const th=rnd()*Math.PI*2,ph=Math.acos(2*rnd()-1),r=88+rnd()*42;
    pos.push(r*Math.sin(ph)*Math.cos(th),r*Math.cos(ph)*.72,r*Math.sin(ph)*Math.sin(th)-18);
    const c=palette[Math.floor(rnd()*palette.length)],b=.45+rnd()*.55;col.push(c[0]*b,c[1]*b,c[2]*b);}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
   this.starfield=new THREE.Points(g,new THREE.PointsMaterial({map:this.glowTexture,size:2.7,transparent:true,opacity:1,vertexColors:true,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true}));
   this.starfield.name='glowing-stars';this.scene.add(this.starfield);
   const mistColors=['#2e7f9e','#3b5bbf','#7a4fa3','#b0527d','#2a9d8f'];
   for(let i=0;i<80;i++){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:this.glowTexture,color:mistColors[i%mistColors.length],transparent:true,opacity:.11+rnd()*.11,depthWrite:false,blending:THREE.AdditiveBlending}));
    const th=rnd()*Math.PI*2,ph=Math.acos(2*rnd()-1),r=72+rnd()*38;
    sp.position.set(r*Math.sin(ph)*Math.cos(th),r*Math.cos(ph)*.6,r*Math.sin(ph)*Math.sin(th)-22);
    const sc=20+rnd()*30;sp.scale.set(sc,sc*.62,1);this.nebulaMist.add(sp);}
   this.nebulaMist.name='nebula-mist';this.scene.add(this.nebulaMist);}
  new THREE.TextureLoader().load(universeBgUrl,texture=>{if(this.disposed){texture.dispose();return;}texture.colorSpace=THREE.SRGBColorSpace;
   try{const img=texture.image as HTMLImageElement,cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;const cx=cv.getContext('2d')!;cx.drawImage(img,0,0);
    const strip=Math.floor(img.width*.09);for(let i=0;i<strip;i++){const a=1-i/strip;cx.globalAlpha=a*.85;cx.drawImage(img,img.width-strip+i,0,1,img.height,i,0,1,img.height);cx.globalAlpha=a*.85;cx.drawImage(img,strip-i,0,1,img.height,img.width-1-i,0,1,img.height);}cx.globalAlpha=1;
    const feathered=new THREE.CanvasTexture(cv);feathered.colorSpace=THREE.SRGBColorSpace;feathered.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());texture.dispose();(this.universeBg!.material as THREE.MeshBasicMaterial).map=feathered;}
   catch{/* 羽化失败用原图 */}
   if(!(this.universeBg!.material as THREE.MeshBasicMaterial).map)(this.universeBg!.material as THREE.MeshBasicMaterial).map=texture;texture.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=true;(this.universeBg!.material as THREE.MeshBasicMaterial).color.set(this.bgTint);this.updateUniverseBg();this.onBgState('loaded');},undefined,()=>{/* 回退纯色星尘，并告知界面改文案 */this.onBgState('failed');});
  this.renderer.domElement.addEventListener('pointerdown',this.pointerDown);this.renderer.domElement.addEventListener('click',this.click);this.renderer.domElement.addEventListener('pointermove',this.pointerMove);this.renderer.domElement.addEventListener('pointerleave',this.pointerLeave);
  this.renderer.domElement.addEventListener('webglcontextlost',this.contextLost);
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);
  this.intersection=new IntersectionObserver(entries=>{this.intersecting=entries[0]?.isIntersecting??true;this.wake();});this.intersection.observe(host);
  document.addEventListener('visibilitychange',this.visibilityChange);this.resize();this.wake();
 }
 private invalidate=()=>{this.dirty=true;this.wake();};
 private stopRotation=()=>{this.rotating=false;this.returnPosition=null;this.onInteract();};
 private contextLost=(event:Event)=>{event.preventDefault();this.visible=false;this.host.dispatchEvent(new CustomEvent('memory-render-error',{bubbles:true}));};
 private visibilityChange=()=>{this.lastTime=0;this.wake();};
 private pointerDown=(e:PointerEvent)=>{this.down={x:e.clientX,y:e.clientY};};
 private hit=(e:MouseEvent|PointerEvent)=>{
  const rect=this.renderer.domElement.getBoundingClientRect();this.pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);this.ray.setFromCamera(this.pointer,this.camera);
  const hit=this.ray.intersectObjects(this.bodies.children,false)[0];if(!hit||hit.instanceId===undefined)return null;
  return [...this.visuals.values()].find(v=>v.mesh===hit.object&&v.index===hit.instanceId)||null;
 };
 private click=(e:MouseEvent)=>{if(Math.hypot(e.clientX-this.down.x,e.clientY-this.down.y)>5)return;const hit=this.hit(e);this.onSelect(hit?hit.node.id:null);};
 private pointerMove=(e:PointerEvent)=>{
  if(this.hoverQueued)return;this.hoverQueued=true;
  requestAnimationFrame(()=>{this.hoverQueued=false;if(this.disposed)return;const hit=this.hit(e);const id=hit?.node.id||null;
   if(id!==this.hovered){this.hovered=id;this.positionsDirty=true;this.invalidate();}
   this.renderer.domElement.style.cursor=hit?'pointer':'grab';
   const rect=this.host.getBoundingClientRect();
   this.onHover(hit?hit.node.title:null,Math.min(Math.max(e.clientX-rect.left+14,8),rect.width-170),Math.max(e.clientY-rect.top-34,8));
  });
 };
 private pointerLeave=()=>{this.renderer.domElement.style.cursor='grab';this.hovered=null;this.onHover(null,0,0);this.invalidate();};
 setGraph(graph:Graph){
  // 审计第三批上限降级：节点 >1200 时低多边形 + 像素比 1，三视图与交互不变，只降渲染成本。
  const large=graph.nodes.length>1200;
  this.renderer.setPixelRatio(large?1:this.basePixelRatio);this.resize();
  const previous=this.visuals;this.graph=graph;this.visuals=new Map();
  for(const object of [...this.bodies.children]){this.bodies.remove(object);const mesh=object as THREE.InstancedMesh;mesh.dispose();(mesh.material as THREE.Material).dispose();}
  for(const achievement of [false,true]){
   const nodes=graph.nodes.filter(n=>(n.type==='achievement')===achievement);if(!nodes.length)continue;
   const mesh=new THREE.InstancedMesh(achievement?this.achievementGeometry:(large?this.geometryLow:this.geometry),new THREE.MeshBasicMaterial(),nodes.length);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;this.bodies.add(mesh);
   nodes.forEach((node,index)=>{const position=previous.get(node.id)?.position.clone()||new THREE.Vector3();this.visuals.set(node.id,{node,position,from:position.clone(),target:position.clone(),mesh,index});mesh.setColorAt(index,new THREE.Color(colors[node.kind]||colors.idea));});
  }
  const positions=new Float32Array(graph.nodes.length*3),glowColors=new Float32Array(graph.nodes.length*3);
  graph.nodes.forEach((n,i)=>new THREE.Color(colors[n.kind]||colors.idea).toArray(glowColors,i*3));
  this.glow.geometry.dispose();this.glow.geometry=new THREE.BufferGeometry();this.glow.geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));this.glow.geometry.setAttribute('color',new THREE.BufferAttribute(glowColors,3));
  this.glow.frustumCulled=false;
  if(this.selected&&!this.visuals.has(this.selected))this.selected=null;
  this.renderer.domElement.setAttribute('aria-label',`记忆空间，${graph.nodes.length} 个真实条目；下方列表可选择全部内容`);
  this.setMode(this.mode);this.invalidate();
 }
 setMode(mode:string){
  this.positionsDirty=true;
  this.mode=['tree','sphere','universe'].includes(mode)?mode:'universe';const positions=layoutMemory(this.graph,this.mode);
  for(const [id,v]of this.visuals){v.from.copy(v.position);const p=positions.get(id);v.target.set(p?.x||0,p?.y||0,p?.z||0);}
  this.start=performance.now();this.renderer.domElement.dataset.mode=this.mode;
  this.buildGuides();this.updateUniverseBg();if(this.fitPending&&this.visuals.size){this.fitPending=false;this.fit(true);}else this.ensureDistance();
  this.invalidate();
 }
 private updateUniverseBg(){if(!this.universeBg)return;const material=this.universeBg.material as THREE.MeshBasicMaterial;this.universeBg.visible=this.mode==='universe'&&!!material.map;material.opacity=this.universeBg.visible?.62:0;if(this.starfield)this.starfield.visible=this.mode==='universe';this.nebulaMist.visible=this.mode==='universe';this.invalidate();}
 private clearGuides(){
  this.guides.traverse((o:any)=>{o.geometry?.dispose();o.material?.dispose();});this.guides.clear();this.labelHost.replaceChildren();this.labels=[];
 }
 private addLine(points:THREE.Vector3[],opacity=.22){const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:'#a9aeb5',transparent:true,opacity}));this.guides.add(line);}
 private addLabel(text:string,position:THREE.Vector3){const el=document.createElement('span');el.textContent=text;this.labelHost.appendChild(el);this.labels.push({el,position});}
 private buildGuides(){
  this.clearGuides();if(!this.graph.nodes.length)return;
  if(this.mode==='universe'){
   const groups=new Map<string,Visual[]>();for(const v of this.visuals.values()){const month=v.node.localDate?.slice(0,7)||'未标注日期';if(!groups.has(month))groups.set(month,[]);groups.get(month)!.push(v);}
   for(const [month,members]of groups){
    const center=new THREE.Vector3();members.forEach(v=>center.add(v.target));center.divideScalar(members.length);
    const radius=Math.max(2.5,...members.map(v=>Math.hypot(v.target.x-center.x,v.target.y-center.y)))+1;
    this.addLine(Array.from({length:97},(_,i)=>{const angle=i/96*Math.PI*2;return new THREE.Vector3(center.x+Math.cos(angle)*radius,center.y+Math.sin(angle)*radius*.55,center.z);}),.15);
    this.addLabel(month==='未标注日期'?month:month.replace('-',' 年 ')+' 月',new THREE.Vector3(center.x-radius-.5,center.y,center.z));
   }
  }else if(this.mode==='tree'){
   for(const group of this.graph.groups){const members=group.memberIds.map(id=>this.visuals.get(id)).filter(Boolean) as Visual[];if(!members.length)continue;const center=members.reduce((p,v)=>p.add(v.target),new THREE.Vector3()).divideScalar(members.length);center.y=Math.max(...members.map(v=>v.target.y))+1.5;
    this.addLabel(group.label+' · 分组',center.clone().add(new THREE.Vector3(0,.7,0)));for(const v of members)this.addLine([center,new THREE.Vector3(center.x,v.target.y,0),v.target.clone()],.2);
   }
  }else{
   for(const plane of [0,1])this.addLine(Array.from({length:97},(_,i)=>{const a=i/96*Math.PI*2;return plane?new THREE.Vector3(0,Math.cos(a)*8,Math.sin(a)*8):new THREE.Vector3(Math.cos(a)*8,0,Math.sin(a)*8);}),.12);
   for(const g of this.graph.groups){const members=g.memberIds.map(id=>this.visuals.get(id)).filter(Boolean) as Visual[];const p=members.reduce((v,m)=>v.add(m.target),new THREE.Vector3()).divideScalar(members.length||1);this.addLabel(g.label,p.multiplyScalar(1.18));}
  }
 }
 select(id:string|null){this.selected=id;this.positionsDirty=true;this.invalidate();}
 setPreview(id:string|null,url?:string){
  const version=++this.previewVersion;
  if(this.photo){this.scene.remove(this.photo);const material=this.photo.material as THREE.SpriteMaterial;material.map?.dispose();material.dispose();this.photo=null;}
  if(!id||!url)return;
  new THREE.TextureLoader().load(url,texture=>{
   if(this.disposed||version!==this.previewVersion){texture.dispose();return;}
   texture.colorSpace=THREE.SRGBColorSpace;const image=texture.image,ratio=image.width/image.height;
   this.photo=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false}));this.photo.userData.id=id;
   this.photo.scale.set(ratio>=1?2.2:2.2*ratio,ratio>=1?2.2/ratio:2.2,1);this.scene.add(this.photo);this.invalidate();
  });
 }
 setBgTint(tint:string){this.bgTint=tint;if(this.universeBg)(this.universeBg.material as THREE.MeshBasicMaterial).color.set(tint);this.invalidate();}
 setReduced(reduced:boolean){this.reduced=reduced;this.controls.enableDamping=!reduced;if(reduced)this.rotating=false;this.invalidate();}
 setVisible(visible:boolean){this.visible=visible;this.wake();}
 setRotating(rotating:boolean){this.rotating=rotating&&!this.reduced;this.wake();}
 private extent(){let radius=this.mode==='sphere'?8.6:5;for(const v of this.visuals.values())radius=Math.max(radius,v.target.length()+2);return radius;}
 private ensureDistance(){const distance=Math.max(18,this.extent()/Math.sin(THREE.MathUtils.degToRad(this.camera.fov/2))/Math.min(1,this.camera.aspect));this.controls.maxDistance=Math.max(110,distance*1.5);this.camera.far=Math.max(300,distance+this.extent()*3);this.camera.updateProjectionMatrix();if(this.camera.position.distanceTo(this.controls.target)<distance*.8)this.returnPosition=this.camera.position.clone().sub(this.controls.target).normalize().multiplyScalar(distance).add(this.controls.target);}
 fit(instant=false){const distance=Math.max(19,this.extent()/Math.sin(THREE.MathUtils.degToRad(this.camera.fov/2))/Math.min(1,this.camera.aspect));this.controls.maxDistance=Math.max(110,distance*1.5);this.camera.far=Math.max(300,distance+this.extent()*3);this.camera.updateProjectionMatrix();const position=new THREE.Vector3(.85,.3,1).normalize().multiplyScalar(distance);if(instant||this.reduced){this.camera.position.copy(position);this.controls.target.set(0,0,0);this.controls.update();}else this.returnPosition=position;this.invalidate();}
 resize(){
  const w=this.host.clientWidth,h=this.host.clientHeight;if(!w||!h)return;
  this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h);this.ensureDistance();this.invalidate();
 }
 private wake(){if(!this.disposed&&!this.frame&&this.visible&&this.intersecting&&!document.hidden)this.frame=requestAnimationFrame(this.render);}
 private render=(now:number)=>{
  this.frame=0;if(this.disposed||!this.visible||!this.intersecting||document.hidden)return;
  const rawDt=this.lastTime?(now-this.lastTime)/1000:1/60,dt=Math.min(.05,rawDt);this.lastTime=now;
  if(rawDt>.04&&this.renderer.getPixelRatio()>1){if(++this.slowFrames>45){this.slowFrames=0;this.renderer.setPixelRatio(Math.max(1,this.renderer.getPixelRatio()-.25));this.resize();}}else this.slowFrames=Math.max(0,this.slowFrames-1);
  const progress=this.reduced?1:Math.min(1,(now-this.start)/850),eased=progress<.5?4*progress**3:1-(-2*progress+2)**3/2;
  // 安定后只剩星尘闪烁：限到约 15fps，不持续占满主线程/GPU；交互（dirty）立即渲染。
  const idleTwinkle=progress>=1&&!this.positionsDirty&&!this.returnPosition&&!this.rotating&&!this.dirty;
  if(idleTwinkle&&now-this.lastRenderAt<66){this.wake();return;}
  this.lastRenderAt=now;
  // 位置过渡中或选中/悬停变化时才全量更新实例矩阵与连线；安定后每帧只渲染（星尘闪烁不占主线程）。
  if(progress<1||this.positionsDirty){
   const glowPositions=this.glow.geometry.getAttribute('position') as THREE.BufferAttribute;
   let index=0;for(const v of this.visuals.values()){
    v.position.lerpVectors(v.from,v.target,eased);this.dummy.position.copy(v.position);this.dummy.scale.setScalar(v.node.id===this.selected?1.6:v.node.id===this.hovered?1.35:1);this.dummy.updateMatrix();v.mesh.setMatrixAt(v.index,this.dummy.matrix);v.mesh.instanceMatrix.needsUpdate=true;
    glowPositions.setXYZ(index++,v.position.x,v.position.y,v.position.z);
   }
   glowPositions.needsUpdate=true;
   const edges:number[]=[];for(const link of this.graph.links){const a=this.visuals.get(link.source),b=this.visuals.get(link.target);if(a&&b)edges.push(...a.position.toArray(),...b.position.toArray());}
   const old=this.lines.geometry.getAttribute('position');if(!old||old.count*3!==edges.length){this.lines.geometry.dispose();this.lines.geometry=new THREE.BufferGeometry();this.lines.geometry.setAttribute('position',new THREE.Float32BufferAttribute(edges,3));}else{(old.array as Float32Array).set(edges);old.needsUpdate=true;}this.lines.frustumCulled=false;
   if(progress>=1)this.positionsDirty=false;
  }
  const selected=this.selected?this.visuals.get(this.selected):null;this.selection.visible=!!selected;if(selected)this.selection.position.copy(selected.position);
  if(this.photo){const v=this.visuals.get(this.photo.userData.id);this.photo.visible=!!v&&v.node.id===this.selected;if(v)this.photo.position.copy(v.position).add(new THREE.Vector3(0,1.5,0));}
  if(this.returnPosition){this.camera.position.lerp(this.returnPosition,this.reduced?1:1-Math.exp(-dt*6));this.controls.target.lerp(new THREE.Vector3(),this.reduced?1:1-Math.exp(-dt*6));if(this.camera.position.distanceTo(this.returnPosition)<.01)this.returnPosition=null;}
  this.controls.autoRotate=this.rotating&&!this.reduced;this.controls.autoRotateSpeed=.2;
  const moved=this.controls.update(dt);this.renderer.render(this.scene,this.camera);
  const width=this.host.clientWidth,height=this.host.clientHeight,occupied:{x:number,y:number}[]=[];
  for(const label of this.labels){const p=label.position.clone().project(this.camera),x=(p.x*.5+.5)*width,y=(-p.y*.5+.5)*height;
   const show=p.z<1&&p.z>-1&&x>65&&x<width-65&&y>35&&y<height-65&&!occupied.some(o=>Math.abs(o.x-x)<105&&Math.abs(o.y-y)<28);
   label.el.hidden=!show;if(show){label.el.style.transform=`translate(-50%,-50%) translate(${x}px,${y}px)`;occupied.push({x,y});}
  }
  if(this.mode==='universe'&&!this.reduced){const tw=.82+Math.sin(now/900)*.13;if(this.starfield)(this.starfield.material as THREE.PointsMaterial).opacity=tw;this.nebulaMist.rotation.z=Math.sin(now/24000)*.02;}
  const more=progress<1||this.returnPosition||this.rotating||moved||this.dirty||(this.mode==='universe'&&!this.reduced);this.dirty=false;if(more)this.wake();
 };
 dispose(){
  this.disposed=true;this.setPreview(null);cancelAnimationFrame(this.frame);this.observer.disconnect();this.intersection.disconnect();document.removeEventListener('visibilitychange',this.visibilityChange);
  const canvas=this.renderer.domElement;canvas.removeEventListener('pointerdown',this.pointerDown);canvas.removeEventListener('click',this.click);canvas.removeEventListener('pointermove',this.pointerMove);canvas.removeEventListener('pointerleave',this.pointerLeave);canvas.removeEventListener('webglcontextlost',this.contextLost);
  this.controls.removeEventListener('change',this.invalidate);this.controls.removeEventListener('start',this.stopRotation);this.controls.dispose();
  const geometries=new Set<THREE.BufferGeometry>([this.geometry,this.achievementGeometry]),materials=new Set<THREE.Material>();this.scene.traverse((o:any)=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);if(o.isInstancedMesh)o.dispose();});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());this.glowTexture.dispose();this.renderer.dispose();canvas.remove();this.labelHost.remove();
 }
}

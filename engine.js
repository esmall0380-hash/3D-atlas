/* Belief Systems Atlas: render engine.
   One THREE.Points draw call for every node (sphere / ring / dot imposters in a shader), one LineSegments for every
   link, fat lines only for the highlighted few, a 2D canvas for labels, screen-space picking, and an n-body
   simulation (Barnes–Hut octree + springs) running in a Web Worker so the page never stalls. */
(function(){
"use strict";
const THREE = window.THREE;

// ---------------- physics worker (inline) ----------------
const WORKER_SRC = `
let N=0, X, Y, Z, VX, VY, VZ, STR, FX, FY, FZ, PIN, FIXY, L=0, LS, LT, LD, LW, BIAS, dims=3;
let alpha=1, alphaMin=0.002, alphaDecay=0.0228, alphaTarget=0, velDecay=0.4, theta2=0.81, dMax2=900*900, dMin2=1, gather=1;
let running=false, timer=null;
// pooled octree
let cap=0, CX, CY, CZ, CH, CM, CWX, CWY, CWZ, KID, LEAF, NEXT, ncell=0;
function ensure(n){ const need=n*4+64; if(cap>=need) return; cap=need; CX=new Float64Array(cap);CY=new Float64Array(cap);CZ=new Float64Array(cap);CH=new Float64Array(cap);CM=new Float64Array(cap);CWX=new Float64Array(cap);CWY=new Float64Array(cap);CWZ=new Float64Array(cap);KID=new Int32Array(cap*8);LEAF=new Int32Array(cap);NEXT=new Int32Array(N+1); }
function newCell(x,y,z,h){ if(ncell>=cap){ grow(); } const c=ncell++; CX[c]=x;CY[c]=y;CZ[c]=z;CH[c]=h;CM[c]=0;CWX[c]=0;CWY[c]=0;CWZ[c]=0;LEAF[c]=-1; KID.fill(-1,c*8,c*8+8); return c; }
function grow(){ const o={CX,CY,CZ,CH,CM,CWX,CWY,CWZ,KID,LEAF}; const nc=cap*2; cap=nc; CX=new Float64Array(nc);CY=new Float64Array(nc);CZ=new Float64Array(nc);CH=new Float64Array(nc);CM=new Float64Array(nc);CWX=new Float64Array(nc);CWY=new Float64Array(nc);CWZ=new Float64Array(nc);KID=new Int32Array(nc*8);LEAF=new Int32Array(nc); CX.set(o.CX);CY.set(o.CY);CZ.set(o.CZ);CH.set(o.CH);CM.set(o.CM);CWX.set(o.CWX);CWY.set(o.CWY);CWZ.set(o.CWZ);KID.set(o.KID);LEAF.set(o.LEAF); }
function oct(c,x,y,z){ return (x>=CX[c]?1:0)|(y>=CY[c]?2:0)|(dims===3&&z>=CZ[c]?4:0); }
function insert(root,i){
  let c=root, depth=0;
  for(;;){
    if(LEAF[c]===-2){ // internal
      const o=oct(c,X[i],Y[i],Z[i]); let k=KID[c*8+o];
      if(k<0){ const h=CH[c]/2; k=newCell(CX[c]+((o&1)?h:-h),CY[c]+((o&2)?h:-h),dims===3?CZ[c]+((o&4)?h:-h):0,h); KID[c*8+o]=k; LEAF[k]=i; NEXT[i]=-1; return; }
      c=k; depth++; continue;
    }
    if(LEAF[c]===-1){ LEAF[c]=i; NEXT[i]=-1; return; }
    // leaf with points: if coincident or too deep, chain
    const j=LEAF[c];
    if(depth>40 || (Math.abs(X[j]-X[i])<1e-6 && Math.abs(Y[j]-Y[i])<1e-6 && Math.abs(Z[j]-Z[i])<1e-6)){ NEXT[i]=NEXT[j]; NEXT[j]=i; return; }
    LEAF[c]=-2; let p=j; while(p>=0){ const nx=NEXT[p]; const o=oct(c,X[p],Y[p],Z[p]); let k=KID[c*8+o]; if(k<0){ const h=CH[c]/2; k=newCell(CX[c]+((o&1)?h:-h),CY[c]+((o&2)?h:-h),dims===3?CZ[c]+((o&4)?h:-h):0,h); KID[c*8+o]=k; } if(LEAF[k]===-1){ LEAF[k]=p; NEXT[p]=-1; } else { NEXT[p]=NEXT[LEAF[k]]; NEXT[LEAF[k]]=p; } p=nx; }
  }
}
function accumulate(c){
  if(LEAF[c]>=0){ let m=0,wx=0,wy=0,wz=0; for(let p=LEAF[c];p>=0;p=NEXT[p]){ const s=STR[p]; m+=s; wx+=s*X[p]; wy+=s*Y[p]; wz+=s*Z[p]; } CM[c]=m; if(m!==0){ CWX[c]=wx/m; CWY[c]=wy/m; CWZ[c]=wz/m; } else { CWX[c]=X[LEAF[c]]; CWY[c]=Y[LEAF[c]]; CWZ[c]=Z[LEAF[c]]; } return; }
  if(LEAF[c]===-1){ CM[c]=0; return; }
  let m=0,wx=0,wy=0,wz=0, aw=0;
  for(let o=0;o<8;o++){ const k=KID[c*8+o]; if(k<0) continue; accumulate(k); const mk=CM[k]; const a=Math.abs(mk); m+=mk; aw+=a; wx+=a*CWX[k]; wy+=a*CWY[k]; wz+=a*CWZ[k]; }
  CM[c]=m; if(aw>0){ CWX[c]=wx/aw; CWY[c]=wy/aw; CWZ[c]=wz/aw; }
}
const stack=new Int32Array(4096);
function manyBody(){
  // bounds
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  for(let i=0;i<N;i++){ if(X[i]<x0)x0=X[i]; if(X[i]>x1)x1=X[i]; if(Y[i]<y0)y0=Y[i]; if(Y[i]>y1)y1=Y[i]; if(Z[i]<z0)z0=Z[i]; if(Z[i]>z1)z1=Z[i]; }
  const h=Math.max(x1-x0,y1-y0,dims===3?z1-z0:0)/2+1; ncell=0;
  const root=newCell((x0+x1)/2,(y0+y1)/2,dims===3?(z0+z1)/2:0,h);
  for(let i=0;i<N;i++) insert(root,i);
  accumulate(root);
  for(let i=0;i<N;i++){
    const xi=X[i],yi=Y[i],zi=Z[i]; let fx=0,fy=0,fz=0, sp=0; stack[sp++]=root;
    while(sp>0){
      const c=stack[--sp]; if(CM[c]===0) continue;
      let dx=CWX[c]-xi, dy=CWY[c]-yi, dz=dims===3?CWZ[c]-zi:0; let l=dx*dx+dy*dy+dz*dz; const w=CH[c]*2;
      if(LEAF[c]===-2 && w*w/theta2>=l){ for(let o=0;o<8;o++){ const k=KID[c*8+o]; if(k>=0 && sp<4096) stack[sp++]=k; } continue; }
      if(LEAF[c]>=0){ // leaf: exact sum
        for(let p=LEAF[c];p>=0;p=NEXT[p]){ if(p===i) continue; let ex=X[p]-xi, ey=Y[p]-yi, ez=dims===3?Z[p]-zi:0; let ll=ex*ex+ey*ey+ez*ez; if(ll>=dMax2) continue; if(ex===0){ ex=(Math.random()-.5)*1e-3; ll+=ex*ex; } if(ll<dMin2) ll=Math.sqrt(dMin2*ll); const s=STR[p]*alpha/ll; fx+=ex*s; fy+=ey*s; fz+=ez*s; }
        continue;
      }
      if(l>=dMax2) continue; if(l<dMin2) l=Math.sqrt(dMin2*l);
      const s=CM[c]*alpha/l; fx+=dx*s; fy+=dy*s; fz+=dz*s;
    }
    VX[i]+=fx; VY[i]+=fy; if(dims===3) VZ[i]+=fz;
  }
}
function links(){
  for(let k=0;k<L;k++){ const s=LS[k], t=LT[k];
    let x=X[t]+VX[t]-X[s]-VX[s], y=Y[t]+VY[t]-Y[s]-VY[s], z=dims===3?Z[t]+VZ[t]-Z[s]-VZ[s]:0;
    let l=Math.sqrt(x*x+y*y+z*z)||1e-6; l=(l-LD[k])/l*alpha*LW[k]; x*=l; y*=l; z*=l; const b=BIAS[k];
    VX[t]-=x*b; VY[t]-=y*b; VZ[t]-=z*b; VX[s]+=x*(1-b); VY[s]+=y*(1-b); VZ[s]+=z*(1-b);
  }
}
function tick(){
  alpha+=(alphaTarget-alpha)*alphaDecay;
  manyBody(); links();
  const g=0.012*gather*alpha, gi=0.06*gather*alpha;
  let mx=0,my=0,mz=0;
  for(let i=0;i<N;i++){ const k=DEG[i]?g:gi; VX[i]-=X[i]*k; VY[i]-=Y[i]*k; if(dims===3) VZ[i]-=Z[i]*k; }
  for(let i=0;i<N;i++){
    if(PIN[i]){ X[i]=FX[i]; Y[i]=FY[i]; Z[i]=FZ[i]; VX[i]=VY[i]=VZ[i]=0; continue; }
    VX[i]*=1-velDecay; VY[i]*=1-velDecay; VZ[i]*=1-velDecay;
    X[i]+=VX[i]; Y[i]+=VY[i]; if(dims===3) Z[i]+=VZ[i]; else { Z[i]=0; VZ[i]=0; }
    if(FIXY[i]===FIXY[i]){ Y[i]=FIXY[i]; VY[i]=0; }
    mx+=X[i]; my+=Y[i]; mz+=Z[i];
  }
  mx/=N||1; my/=N||1; mz/=N||1; // keep the center of mass at the origin (except pinned / height-fixed axes)
  for(let i=0;i<N;i++){ if(PIN[i]) continue; X[i]-=mx; if(FIXY[i]!==FIXY[i]) Y[i]-=my; Z[i]-=dims===3?mz:Z[i]; }
}
let DEG;
function loop(){
  timer=null; if(!running) return;
  const t0=performance.now(); let n=0;
  while(performance.now()-t0<12 && alpha>alphaMin){ tick(); n++; }
  const out=new Float32Array(N*3); for(let i=0;i<N;i++){ out[i*3]=X[i]; out[i*3+1]=Y[i]; out[i*3+2]=Z[i]; }
  postMessage({ type:'pos', pos:out, alpha, ticks:n }, [out.buffer]);
  if(alpha>alphaMin) timer=setTimeout(loop, 4); else { running=false; postMessage({ type:'settled' }); }
}
onmessage=e=>{ const m=e.data;
  if(m.type==='init'){
    N=m.n; dims=m.dims||3; X=new Float64Array(N);Y=new Float64Array(N);Z=new Float64Array(N);VX=new Float64Array(N);VY=new Float64Array(N);VZ=new Float64Array(N);
    for(let i=0;i<N;i++){ X[i]=m.pos[i*3]; Y[i]=m.pos[i*3+1]; Z[i]=m.pos[i*3+2]; }
    STR=Float64Array.from(m.str); FX=new Float64Array(N);FY=new Float64Array(N);FZ=new Float64Array(N);PIN=new Uint8Array(N); FIXY=new Float64Array(N).fill(NaN);
    L=m.ls.length; LS=Int32Array.from(m.ls); LT=Int32Array.from(m.lt); LD=Float64Array.from(m.ld); LW=Float64Array.from(m.lw);
    const cnt=new Float64Array(N); for(let k=0;k<L;k++){ cnt[LS[k]]++; cnt[LT[k]]++; } DEG=new Uint8Array(N); for(let i=0;i<N;i++) DEG[i]=cnt[i]>0?1:0;
    BIAS=new Float64Array(L); for(let k=0;k<L;k++){ const a=cnt[LS[k]], b=cnt[LT[k]]; BIAS[k]=a/(a+b); LW[k]=LW[k]/Math.min(a,b); }
    ensure(N); alpha=m.alpha===undefined?1:m.alpha; return;
  }
  if(m.type==='params'){ if(m.charge!==undefined){ for(let i=0;i<N;i++) STR[i]=m.str?m.str[i]:STR[i]; } if(m.gather!==undefined) gather=m.gather; if(m.dims) dims=m.dims; if(m.alphaDecay!==undefined) alphaDecay=m.alphaDecay; return; }
  if(m.type==='str'){ STR=Float64Array.from(m.str); return; }
  if(m.type==='fixY'){ FIXY=new Float64Array(N).fill(NaN); if(m.y) for(let i=0;i<N;i++) FIXY[i]=m.y[i]; return; }
  if(m.type==='pin'){ if(m.i>=0&&m.i<N){ PIN[m.i]=m.on?1:0; FX[m.i]=m.x; FY[m.i]=m.y; FZ[m.i]=m.z; } return; }
  if(m.type==='unpinAll'){ PIN.fill(0); return; }
  if(m.type==='setPos'){ for(let i=0;i<N;i++){ X[i]=m.pos[i*3]; Y[i]=m.pos[i*3+1]; Z[i]=m.pos[i*3+2]; VX[i]=VY[i]=VZ[i]=0; } return; }
  if(m.type==='start'){ if(m.alpha!==undefined) alpha=Math.max(alpha,m.alpha); running=true; if(!timer) timer=setTimeout(loop,0); return; }
  if(m.type==='stop'){ running=false; if(timer){ clearTimeout(timer); timer=null; } return; }
};`;

// ---------------- shaders ----------------
const NODE_VS = `
attribute vec4 acolor; attribute float asize; attribute float ashape;
uniform float uScale; uniform float uPx; uniform float uFogNear; uniform float uFogFar; uniform float uFogOn;
varying vec4 vColor; varying float vShape; varying float vFog; varying float vPx;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = max(-mv.z, 1.0);
  float s = asize * uScale / d;
  gl_PointSize = clamp(s, 2.5 * uPx, 220.0 * uPx);
  vPx = 1.0 / max(gl_PointSize, 1.0);
  vColor = acolor; vShape = ashape;
  vFog = uFogOn > 0.5 ? smoothstep(uFogNear, uFogFar, d) : 0.0;
}`;
const NODE_FS = `
uniform vec3 uBg; uniform float uDark;
varying vec4 vColor; varying float vShape; varying float vFog; varying float vPx;
void main(){
  vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
  float aa = 2.5 * vPx * 2.0;
  vec3 c = vColor.rgb; float a = vColor.a;
  if (vShape < 0.5) {
    float z = sqrt(max(0.0, 1.0 - r * r)); vec3 n = vec3(p.x, -p.y, z);
    float lit = 0.62 + 0.38 * max(dot(n, normalize(vec3(-0.45, 0.55, 0.75))), 0.0);
    float spec = pow(max(dot(n, normalize(vec3(-0.3, 0.45, 0.85))), 0.0), 28.0) * 0.28;
    c = c * lit + spec;
    a *= 1.0 - smoothstep(1.0 - aa, 1.0, r);
  } else if (vShape < 1.5) {
    float ring = smoothstep(0.66 - aa, 0.66, r) * (1.0 - smoothstep(1.0 - aa, 1.0, r));
    float core = 1.0 - smoothstep(0.24, 0.24 + aa, r);
    a *= max(ring, core);
  } else if (vShape < 2.5) {
    a *= 1.0 - smoothstep(0.62, 1.0, r);
  } else {
    a *= pow(1.0 - r, 1.6);
  }
  c = mix(c, uBg, vFog * 0.88);
  if (a < 0.02) discard;
  gl_FragColor = vec4(c, a);
}`;
const LINE_VS = `
attribute vec4 acolor; uniform float uFogNear; uniform float uFogFar; uniform float uFogOn;
varying vec4 vColor; varying float vFog;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vColor = acolor; float d = -mv.z; vFog = uFogOn > 0.5 ? smoothstep(uFogNear, uFogFar, d) : 0.0; }`;
const LINE_FS = `
uniform vec3 uBg; varying vec4 vColor; varying float vFog;
void main(){ vec3 c = mix(vColor.rgb, uBg, vFog * 0.9); float a = vColor.a * (1.0 - vFog * 0.6); if (a < 0.01) discard; gl_FragColor = vec4(c, a); }`;

const hexToRgb = (() => { const c = new THREE.Color(); return h => { c.set(h); return [c.r, c.g, c.b]; }; })();

class Engine {
  constructor(host, labelCanvas){
    this.host = host; this.lc = labelCanvas; this.lctx = labelCanvas.getContext("2d");
    const R = this.renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:"high-performance", alpha:false });
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.prepend(R.domElement); R.domElement.style.display = "block";
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 1, 40000);
    this.camera.position.set(0, 0, 1600);
    const ctl = this.controls = new THREE.OrbitControls(this.camera, R.domElement);
    ctl.enableDamping = true; ctl.dampingFactor = 0.09; ctl.rotateSpeed = 0.7; ctl.zoomSpeed = 1.1; ctl.panSpeed = 0.8; ctl.autoRotateSpeed = 0.35;
    ctl.screenSpacePanning = true; ctl.addEventListener("change", () => this.dirty = true);
    this.bg = [0, 0, 0]; this.fogOn = true; this.fogNear = 600; this.fogFar = 3000;
    this.nodes = []; this.links = []; this.idx = new Map();
    this.dirty = true; this.labelsDirty = true; this.tweens = []; this.frameHooks = [];
    this.uniforms = { uScale:{ value:1 }, uPx:{ value:R.getPixelRatio() }, uFogNear:{ value:600 }, uFogFar:{ value:3000 }, uFogOn:{ value:1 }, uBg:{ value:new THREE.Color(0,0,0) }, uDark:{ value:1 } };
    this.nodeMat = new THREE.ShaderMaterial({ uniforms:this.uniforms, vertexShader:NODE_VS, fragmentShader:NODE_FS, transparent:true, depthWrite:true, depthTest:true });
    this.lineMat = new THREE.ShaderMaterial({ uniforms:this.uniforms, vertexShader:LINE_VS, fragmentShader:LINE_FS, transparent:true, depthWrite:false });
    this.hiMat = new THREE.LineMaterial({ color:0xffffff, linewidth:1.25, vertexColors:true, transparent:true, depthWrite:false, worldUnits:false });
    this.partMat = new THREE.ShaderMaterial({ uniforms:this.uniforms, vertexShader:NODE_VS, fragmentShader:NODE_FS, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending });
    this.points = null; this.lineObj = null; this.hiObj = null; this.partObj = null; this.extras = [];
    this.screen = new Float32Array(0); this.sdepth = new Float32Array(0); this.sr = new Float32Array(0);
    this.labels = []; this.labelFont = "Jost, 'Helvetica Neue', Arial, sans-serif";
    this.worker = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type:"application/javascript" })));
    this.worker.onmessage = e => this._onWorker(e.data);
    this.simActive = false; this.simAlpha = 0; this.onSettled = null;
    this._resize(); new ResizeObserver(() => this._resize()).observe(host);
    this._loop = this._loop.bind(this); requestAnimationFrame(this._loop);
  }
  _resize(){
    const r = this.host.getBoundingClientRect(); const w = Math.max(1, r.width), h = Math.max(1, r.height);
    this.W = w; this.H = h; this.renderer.setSize(w, h, false); this.renderer.domElement.style.width = w + "px"; this.renderer.domElement.style.height = h + "px";
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    const pr = this.renderer.getPixelRatio(); this.lc.width = Math.round(w * pr); this.lc.height = Math.round(h * pr); this.lc.style.width = w + "px"; this.lc.style.height = h + "px"; this.lctx.setTransform(pr, 0, 0, pr, 0, 0);
    this.uniforms.uScale.value = (h * pr / 2) / Math.tan(this.camera.fov * Math.PI / 360);
    this.hiMat.resolution.set(w * pr, h * pr);
    this.dirty = true;
  }
  setTheme(bg, dark){ this.bg = hexToRgb(bg); this.renderer.setClearColor(bg, 1); this.uniforms.uBg.value.set(bg); this.uniforms.uDark.value = dark ? 1 : 0; this.dirty = true; }
  setFog(on){ this.fogOn = on; this.uniforms.uFogOn.value = on ? 1 : 0; this.dirty = true; }
  setFov(f){ this.camera.fov = f; this.camera.updateProjectionMatrix(); this._resize(); }

  // ---- data ----
  // nodes: [{ id, x,y,z, color:[r,g,b,a], size, shape }]; links: [{ s, t (node indices), color:[r,g,b,a] }]
  setGraph(nodes, links){
    this.nodes = nodes; this.links = links; this.idx = new Map(nodes.map((n, i) => [n.id, i]));
    const N = nodes.length, L = links.length;
    if (this.points) { this.scene.remove(this.points); this.points.geometry.dispose(); }
    if (this.lineObj) { this.scene.remove(this.lineObj); this.lineObj.geometry.dispose(); }
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(Math.max(1, N) * 3); this.col = new Float32Array(Math.max(1, N) * 4); this.siz = new Float32Array(Math.max(1, N)); this.shp = new Float32Array(Math.max(1, N));
    nodes.forEach((n, i) => { this.pos[i*3] = n.x; this.pos[i*3+1] = n.y; this.pos[i*3+2] = n.z; });
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("acolor", new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("asize", new THREE.BufferAttribute(this.siz, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("ashape", new THREE.BufferAttribute(this.shp, 1));
    g.setDrawRange(0, N);
    this.points = new THREE.Points(g, this.nodeMat); this.points.frustumCulled = false; this.points.renderOrder = 2; this.scene.add(this.points);
    const lg = new THREE.BufferGeometry();
    this.lpos = new Float32Array(Math.max(1, L) * 6); this.lcol = new Float32Array(Math.max(1, L) * 8);
    lg.setAttribute("position", new THREE.BufferAttribute(this.lpos, 3).setUsage(THREE.DynamicDrawUsage));
    lg.setAttribute("acolor", new THREE.BufferAttribute(this.lcol, 4).setUsage(THREE.DynamicDrawUsage));
    lg.setDrawRange(0, L * 2);
    this.lineObj = new THREE.LineSegments(lg, this.lineMat); this.lineObj.frustumCulled = false; this.lineObj.renderOrder = 1; this.scene.add(this.lineObj);
    this.screen = new Float32Array(N * 2); this.sdepth = new Float32Array(N); this.sr = new Float32Array(N);
    this.restyle(); this._syncLinks(); this.dirty = true;
  }
  restyle(){ // copy colors / sizes / shapes from node and link objects into the GPU buffers
    const N = this.nodes.length;
    for (let i = 0; i < N; i++) { const n = this.nodes[i], c = n.color; this.col[i*4] = c[0]; this.col[i*4+1] = c[1]; this.col[i*4+2] = c[2]; this.col[i*4+3] = c[3] === undefined ? 1 : c[3]; this.siz[i] = n.size; this.shp[i] = n.shape || 0; }
    if (this.points) { const g = this.points.geometry; g.attributes.acolor.needsUpdate = true; g.attributes.asize.needsUpdate = true; g.attributes.ashape.needsUpdate = true; }
    const L = this.links.length;
    for (let k = 0; k < L; k++) { const c = this.links[k].color; for (let v = 0; v < 2; v++) { const o = k * 8 + v * 4; this.lcol[o] = c[0]; this.lcol[o+1] = c[1]; this.lcol[o+2] = c[2]; this.lcol[o+3] = c[3]; } }
    if (this.lineObj) this.lineObj.geometry.attributes.acolor.needsUpdate = true;
    this.dirty = true; this.labelsDirty = true;
  }
  _syncPositions(){ const N = this.nodes.length; for (let i = 0; i < N; i++) { const n = this.nodes[i]; this.pos[i*3] = n.x; this.pos[i*3+1] = n.y; this.pos[i*3+2] = n.z; } if (this.points) { this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.computeBoundingSphere = () => {}; } this._syncLinks(); this._syncHi(); this.dirty = true; this.labelsDirty = true; }
  _syncLinks(){
    const L = this.links.length, p = this.pos;
    for (let k = 0; k < L; k++) { const l = this.links[k], a = l.s * 3, b = l.t * 3, o = k * 6; this.lpos[o] = p[a]; this.lpos[o+1] = p[a+1]; this.lpos[o+2] = p[a+2]; this.lpos[o+3] = p[b]; this.lpos[o+4] = p[b+1]; this.lpos[o+5] = p[b+2]; }
    if (this.lineObj) this.lineObj.geometry.attributes.position.needsUpdate = true;
  }
  // highlighted links drawn as fat lines: [{ s, t, color:[r,g,b,a] }]
  setHighlight(list){
    this.hiList = list || [];
    if (this.hiObj) { this.scene.remove(this.hiObj); this.hiObj.geometry.dispose(); this.hiObj = null; }
    if (!this.hiList.length) { this.dirty = true; return; }
    const g = new THREE.LineSegmentsGeometry(); this.hiObj = new THREE.LineSegments2(g, this.hiMat); this.hiObj.renderOrder = 3; this.hiObj.frustumCulled = false; this.scene.add(this.hiObj);
    this._syncHi(true); this.dirty = true;
  }
  _syncHi(colors){
    if (!this.hiObj) return; const p = this.pos, arr = new Float32Array(this.hiList.length * 6);
    this.hiList.forEach((l, k) => { const a = l.s * 3, b = l.t * 3; arr.set([p[a], p[a+1], p[a+2], p[b], p[b+1], p[b+2]], k * 6); });
    this.hiObj.geometry.setPositions(arr);
    if (colors || !this._hiColSet) { const ca = new Float32Array(this.hiList.length * 6); this.hiList.forEach((l, k) => { const c = l.color; ca.set([c[0], c[1], c[2], c[0], c[1], c[2]], k * 6); }); this.hiObj.geometry.setColors(ca); this._hiColSet = true; }
    this.hiObj.computeLineDistances && this.hiObj.computeLineDistances();
  }
  // additive particles (flows, walkers): Float32Array positions (3 per), colors [r,g,b,a], size
  setParticles(n, size){
    if (this.partObj) { this.scene.remove(this.partObj); this.partObj.geometry.dispose(); this.partObj = null; }
    if (!n) { this.dirty = true; return null; }
    const g = new THREE.BufferGeometry(); const pp = new Float32Array(n * 3), pc = new Float32Array(n * 4), ps = new Float32Array(n).fill(size || 6), sh = new Float32Array(n).fill(3);
    g.setAttribute("position", new THREE.BufferAttribute(pp, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("acolor", new THREE.BufferAttribute(pc, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("asize", new THREE.BufferAttribute(ps, 1).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("ashape", new THREE.BufferAttribute(sh, 1));
    this.partObj = new THREE.Points(g, this.partMat); this.partObj.frustumCulled = false; this.partObj.renderOrder = 4; this.scene.add(this.partObj);
    this.dirty = true; return { pos:pp, col:pc, size:ps, commit:() => { g.attributes.position.needsUpdate = true; g.attributes.acolor.needsUpdate = true; g.attributes.asize.needsUpdate = true; this.dirty = true; } };
  }
  addExtra(obj){ this.scene.add(obj); this.extras.push(obj); this.dirty = true; return obj; }
  clearExtras(){ for (const o of this.extras) { this.scene.remove(o); o.traverse && o.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material && x.material.dispose) x.material.dispose(); }); } this.extras = []; this.dirty = true; }

  // ---- physics ----
  simInit(opts){ // { dims, str:Float32Array, ls, lt, ld, lw, alpha }
    const N = this.nodes.length; const pos = new Float32Array(N * 3); this.nodes.forEach((n, i) => { pos[i*3] = n.x; pos[i*3+1] = n.y; pos[i*3+2] = n.z; });
    this.worker.postMessage({ type:"stop" });
    this.worker.postMessage({ type:"init", n:N, dims:opts.dims || 3, pos, str:opts.str, ls:opts.ls, lt:opts.lt, ld:opts.ld, lw:opts.lw, alpha: opts.alpha });
    if (opts.fixY) this.worker.postMessage({ type:"fixY", y:opts.fixY });
    if (opts.gather !== undefined) this.worker.postMessage({ type:"params", gather:opts.gather });
  }
  simStart(alpha){ this.simActive = true; this.worker.postMessage({ type:"start", alpha }); }
  simStop(){ this.simActive = false; this.worker.postMessage({ type:"stop" }); }
  simParams(p){ this.worker.postMessage(Object.assign({ type:"params" }, p)); }
  simStrength(str){ this.worker.postMessage({ type:"str", str }); }
  simPin(i, on){ const n = this.nodes[i]; if (!n) return; this.worker.postMessage({ type:"pin", i, on, x:n.x, y:n.y, z:n.z }); }
  simUnpinAll(){ this.worker.postMessage({ type:"unpinAll" }); }
  simSetPositions(){ const N = this.nodes.length, pos = new Float32Array(N * 3); this.nodes.forEach((n, i) => { pos[i*3] = n.x; pos[i*3+1] = n.y; pos[i*3+2] = n.z; }); this.worker.postMessage({ type:"setPos", pos }); }
  _onWorker(m){
    if (m.type === "pos") {
      if (!this.simActive) return;
      const p = m.pos, N = Math.min(this.nodes.length, p.length / 3);
      for (let i = 0; i < N; i++) { const n = this.nodes[i]; n.x = p[i*3]; n.y = p[i*3+1]; n.z = p[i*3+2]; }
      this.simAlpha = m.alpha; this._syncPositions();
    } else if (m.type === "settled") { this.simActive = false; if (this.onSettled) this.onSettled(); }
  }

  // ---- camera ----
  tweenCamera(pos, target, ms){
    const c0 = this.camera.position.clone(), t0 = this.controls.target.clone(), c1 = new THREE.Vector3(pos.x, pos.y, pos.z), t1 = new THREE.Vector3(target.x, target.y, target.z);
    const start = performance.now(); ms = ms || 900;
    this.tweens = this.tweens.filter(t => t.kind !== "cam");
    this.tweens.push({ kind:"cam", step: now => { const p = Math.min(1, (now - start) / ms), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      this.camera.position.lerpVectors(c0, c1, e); this.controls.target.lerpVectors(t0, t1, e); this.dirty = true; return p >= 1; } });
  }
  fit(filter, ms, pad){
    const ns = this.nodes.filter((n, i) => !filter || filter(n, i)); if (!ns.length) return;
    let cx = 0, cy = 0, cz = 0; for (const n of ns) { cx += n.x; cy += n.y; cz += n.z; } cx /= ns.length; cy /= ns.length; cz /= ns.length;
    let r = 1; for (const n of ns) r = Math.max(r, Math.hypot(n.x - cx, n.y - cy, n.z - cz));
    const fov = this.camera.fov * Math.PI / 180, aspect = Math.min(1, this.camera.aspect);
    const d = r * (pad || 1.15) / Math.sin(Math.atan(Math.tan(fov / 2) * aspect));
    const dir = this.camera.position.clone().sub(this.controls.target); if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1); dir.normalize();
    this.tweenCamera({ x: cx + dir.x * d, y: cy + dir.y * d, z: cz + dir.z * d }, { x:cx, y:cy, z:cz }, ms || 900);
  }
  zoomBy(f){ const t = this.controls.target, c = this.camera.position; this.tweenCamera({ x: t.x + (c.x - t.x) * f, y: t.y + (c.y - t.y) * f, z: t.z + (c.z - t.z) * f }, t, 350); }
  project(x, y, z){ const v = new THREE.Vector3(x, y, z).project(this.camera); return { x: (v.x + 1) / 2 * this.W, y: (1 - v.y) / 2 * this.H, front: v.z < 1 }; }

  // ---- per-frame ----
  _computeScreen(){ // screen coords + apparent radius of every node, for labels and picking
    const N = this.nodes.length; const m = new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse).elements;
    const W = this.W, H = this.H, k = this.uniforms.uScale.value / this.renderer.getPixelRatio();
    const ve = this.camera.matrixWorldInverse.elements;
    for (let i = 0; i < N; i++) {
      const x = this.pos[i*3], y = this.pos[i*3+1], z = this.pos[i*3+2];
      const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
      const vz = -(ve[2] * x + ve[6] * y + ve[10] * z + ve[14]);
      if (cw <= 0 || vz <= 1) { this.screen[i*2] = -1e5; this.screen[i*2+1] = -1e5; this.sdepth[i] = -1; this.sr[i] = 0; continue; }
      const cx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / cw, cy = (m[1] * x + m[5] * y + m[9] * z + m[13]) / cw;
      this.screen[i*2] = (cx + 1) / 2 * W; this.screen[i*2+1] = (1 - cy) / 2 * H; this.sdepth[i] = vz;
      this.sr[i] = Math.max(1.5, this.siz[i] * k / vz / 2);
    }
  }
  pick(mx, my){ // nearest node under the pointer
    let best = -1, bd = Infinity; const N = this.nodes.length;
    for (let i = 0; i < N; i++) { if (this.sdepth[i] < 0 || this.col[i*4+3] < 0.15) continue; const dx = this.screen[i*2] - mx, dy = this.screen[i*2+1] - my; const r = this.sr[i] + 4; const d2 = dx * dx + dy * dy; if (d2 < r * r) { const score = d2 / (r * r) + this.sdepth[i] * 1e-5; if (score < bd) { bd = score; best = i; } } }
    return best;
  }
  pickLink(mx, my, maxPx, filter){
    let best = -1, bd = (maxPx || 4) * (maxPx || 4);
    for (let k = 0; k < this.links.length; k++) {
      const l = this.links[k]; if (filter && !filter(l, k)) continue; if (this.sdepth[l.s] < 0 || this.sdepth[l.t] < 0) continue;
      const ax = this.screen[l.s*2], ay = this.screen[l.s*2+1], bx = this.screen[l.t*2], by = this.screen[l.t*2+1];
      const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy; if (len2 < 4) continue;
      let t = ((mx - ax) * dx + (my - ay) * dy) / len2; if (t < 0.04 || t > 0.96) continue;
      const px = ax + t * dx - mx, py = ay + t * dy - my, d2 = px * px + py * py; if (d2 < bd) { bd = d2; best = k; }
    }
    return best;
  }
  // labels: [{ i (node index), text, kind:'g'|'h'|'tick'|'sector'|'hi', prio, x?,y?,z? (for free labels) }]
  setLabels(list){ this.labels = list; this.labelsDirty = true; }
  _drawLabels(){
    const ctx = this.lctx, W = this.W, H = this.H; ctx.clearRect(0, 0, W, H);
    const ink = this.labelInk || "#f2f1ed", halo = this.labelHalo || "#000", ink2 = this.labelInk2 || "#a9a7a0";
    const placed = []; let count = 0; const items = [];
    for (const L of this.labels) {
      let x, y, depth;
      if (L.i !== undefined) { if (this.sdepth[L.i] < 0) continue; x = this.screen[L.i*2] + this.sr[L.i] + 5; y = this.screen[L.i*2+1]; depth = this.sdepth[L.i]; }
      else { const p = this.project(L.x, L.y, L.z); if (!p.front) continue; x = p.x; y = p.y; depth = 0; }
      if (x < -50 || y < 6 || x > W - 10 || y > H - 6) continue;
      items.push({ L, x, y, depth });
    }
    items.sort((a, b) => b.L.prio - a.L.prio);
    for (const it of items) {
      const L = it.L; const hub = L.kind === "h", hi = L.kind === "hi", free = L.kind === "tick" || L.kind === "sector";
      const fs = hi ? 13 : hub || free ? 10.5 : 12, weight = hi ? 600 : hub ? 500 : 400;
      ctx.font = weight + " " + fs + "px " + this.labelFont;
      const text = hub || L.kind === "sector" ? L.text.toUpperCase() : L.text;
      if ("letterSpacing" in ctx) ctx.letterSpacing = hub || free ? "1.3px" : "0px";
      const w = ctx.measureText(text).width + (hub ? text.length * 0 : 0);
      let x = it.x, y = it.y; if (free) x -= w / 2;
      const b = { x1: x - 2, y1: y - fs * 0.7, x2: x + w + 2, y2: y + fs * 0.7 };
      if (b.x2 > W - 4) continue;
      let hit = false; if (!L.force) for (const q of placed) if (!(b.x2 < q.x1 || b.x1 > q.x2 || b.y2 < q.y1 || b.y1 > q.y2)) { hit = true; break; }
      if (hit) continue; placed.push(b);
      // fade with depth so near labels read first
      const fade = this.fogOn && it.depth > 0 ? 1 - 0.65 * Math.min(1, Math.max(0, (it.depth - this.fogNear) / (this.fogFar - this.fogNear))) : 1;
      ctx.globalAlpha = L.alpha !== undefined ? L.alpha : fade;
      ctx.lineJoin = "round"; ctx.lineWidth = 3.5; ctx.strokeStyle = halo; ctx.textBaseline = "middle";
      ctx.strokeText(text, x, y); ctx.fillStyle = L.color || (free ? ink2 : ink); ctx.fillText(text, x, y);
      if (++count > (this.maxLabels || 160)) break;
    }
    ctx.globalAlpha = 1; if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  }
  _loop(now){
    requestAnimationFrame(this._loop);
    if (this.tweens.length) { this.tweens = this.tweens.filter(t => !t.step(now)); this.dirty = true; }
    for (const h of this.frameHooks) if (h(now) !== false) this.dirty = true;
    const moved = this.controls.update(); if (moved || this.controls.autoRotate) this.dirty = true;
    if (!this.dirty && !this.labelsDirty) return;
    // fog that follows the zoom: near things crisp, far things recede
    const d = this.camera.position.distanceTo(this.controls.target);
    this.fogNear = d * 0.6; this.fogFar = d * 2.7; this.uniforms.uFogNear.value = this.fogNear; this.uniforms.uFogFar.value = this.fogFar;
    this.renderer.render(this.scene, this.camera);
    this._computeScreen(); this._drawLabels();
    this.dirty = false; this.labelsDirty = false;
    if (this.afterFrame) this.afterFrame();
  }
}
window.AtlasEngine = Engine;
window.AtlasEngine.hexToRgb = hexToRgb;
})();

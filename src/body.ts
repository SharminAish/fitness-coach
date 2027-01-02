import type { Muscle } from './library';

// The recovery figure: a body made of simple rounded shapes, drawn by the phone's graphics chip. No library and no pictures,
// so it works offline. It draws only when something changes; while he stands still nothing runs.

/** The order the drawing program knows the muscle groups by. */
export const GROUPS: Muscle[] = ['Shoulders', 'Arms', 'Chest', 'Back', 'Core', 'Legs'];
/** Each group's own color at its strongest, for a muscle that was just worked. */
export const RICH: Record<Muscle, string> = { Legs: '#587534', Chest: '#a5bf57', Back: '#306592', Core: '#6fb0da', Shoulders: '#734a90', Arms: '#b985d3' };
type Rgb = number[];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const rgb = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
// Colors are mixed the way the eye sees them (Oklab), so the fade to white looks even.
const lab = (h: string): Rgb => {
  const [r, g, b] = rgb(h).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const unlab = ([L, a, b]: Rgb): Rgb => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map((c) => clamp(c, 0, 1)).map((c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
};
const WHITE = '#e6dccb'; // the stick man's white
/** From the full color (heat 1) to white (0). Until a muscle is ready it keeps a visible tint, so "nearly" never looks like "ready". */
export const shade = (muscle: Muscle, heat: number): Rgb => {
  const k = heat > 0 ? 0.2 + 0.8 * Math.min(1, heat) : 0, white = lab(WHITE), rich = lab(RICH[muscle]);
  return unlab(white.map((w, i) => w + (rich[i] - w) * k));
};

/** The soft tan seen in the gaps between muscles. */
const SEAM = [0.49, 0.44, 0.37];

const VERTEX = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
/** For every dot of the picture: step toward the body until it is touched, then color that spot by the muscle group it belongs to. */
const FRAGMENT = `precision highp float;
uniform vec2 res;uniform float yaw,pick,sel;uniform vec3 col[8];uniform vec2 at;uniform float fine;
float id;
float el(vec3 p,vec3 c,vec3 r){vec3 q=(p-c)/r;float k=length(q);return k*(k-1.)/max(length(q/r),.001);}
float cone(vec3 p,vec3 a,vec3 b,float ra,float rb){vec3 v=p-a,w=b-a;float h=clamp(dot(v,w)/dot(w,w),0.,1.);return length(v-w*h)-mix(ra,rb,h);}
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
float smin(float a,float b,float k){return -smax(-a,-b,k);}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
float torso(vec3 p){
  float y=p.y,w=mix(.156,.130,ss(.93,1.08,y)),d=mix(.104,.088,ss(.93,1.08,y));
  w=mix(w,.182,ss(1.08,1.32,y));d=mix(d,.112,ss(1.08,1.3,y));
  w=mix(w,.055,ss(1.38,1.53,y));d=mix(d,.05,ss(1.40,1.53,y));
  float e=(length(p.xz/vec2(w,d))-1.)*d;
  return max(e,max(y-1.53,.84-y))*.8;}
void put(inout float d,float e,float i){if(e<d){d=e;id=i;}}
float map(vec3 p){
  p.x=abs(p.x);float d=9.,g=.0045,T=torso(p),y=p.y;id=7.;
  // the tan body underneath, seen only in the gaps
  put(d,max(T+.001,y-1.462),7.);
  // neutral parts
  if(y>1.40){
  put(d,el(p,vec3(0.,1.685,.014),vec3(.080,.112,.096)),6.);
  float nk=smin(cone(p,vec3(0.,1.46,-.010),vec3(0.,1.60,0.),.050,.044),el(p,vec3(0.,1.452,-.006),vec3(.112,.040,.058)),.06);
  put(d,smax(smax(nk,1.462-p.y,.014),-(p.z+.030),.014),6.);
  }
  if(y<.86&&y>.64)put(d,el(p,vec3(.371,.737,.035),vec3(.025,.058,.034)),6.);
  if(y<.16)put(d,smax(cone(p,vec3(.118,.040,-.03),vec3(.134,.030,.115),.038,.030),-p.y+.006,.02),6.);
  // hips: a simple brief shape in front, neutral
  float leg=(p.x-.022)*.74-(p.y-.775)*.67; 
  put(d,smax(smax(T-.008,p.y-.942,.02),smax(leg-.030,-p.z-.030,.02),.02),6.);
  float del=9.,gl=9.;
  if(y>.74){
  // shoulders
  del=smin(el(p,vec3(.212,1.372,-.004),vec3(.074,.100,.080)),el(p,vec3(.176,1.418,-.006),vec3(.070,.046,.062)),.05);
  put(d,del,0.);
  // arms
  float ua=cone(p,vec3(.248,1.30,-.004),vec3(.290,1.085,-.002),.051,.042);
  ua=smin(ua,el(p,vec3(.266,1.20,.014),vec3(.049,.085,.048)),.03);
  put(d,smax(ua,-(del-.012),.016),1.);
  put(d,smin(cone(p,vec3(.303,1.015,.004),vec3(.354,.825,.028),.040,.025),el(p,vec3(.311,.985,.006),vec3(.043,.07,.042)),.03),1.);
  // chest: two plates
  float lo=1.235+.35*(p.x-.07)*(p.x-.07)*6.;
  float ch=smax(T-.013,smax(smax(lo-p.y,p.y-1.452,.03),smax(g-p.x,.02-p.z,.02),.03),.026);
  put(d,smax(ch,-(del-.013),.016),2.);
  // core: front panel and sides
  float cy=smax(.948-p.y,p.y-(lo-.016),.02);
  float seam=abs(p.y-1.095)-.005;
  put(d,smax(smax(smax(T-.006,cy,.022),p.x-.078,.02),smax(.02-p.z,-seam,.012),.016),4.);
  put(d,smax(smax(T-.003,cy,.022),smax(.091-p.x,-.022-p.z,.02),.016),4.);
  // back: wings that narrow to the waist, then the lower back
  float vy=1.10-.55*(p.x-.05);
  float bk=smax(T-.010,smax(smax(vy-p.y-.0,p.y-1.49,.03),smax(g-p.x,p.z+.0+.034*ss(1.25,1.1,p.y),.02),.03),.026);
  put(d,smax(bk,-(del-.013),.016),3.);
  put(d,smax(smax(T-.004,smax(.948-p.y,p.y-vy+.014,.02),.02),smax(g-p.x,p.z+.034,.02),.02),3.);
  }
  if(y<1.02){
  // legs: glutes, front and back of the thigh, lower leg
  gl=el(p,vec3(.081,.872,-.044),vec3(.087,.090,.078));
  gl=smin(gl,smax(smax(T-.006,smax(.84-y,y-.938,.02),.02),p.z+.036,.02),.035); // fills the back of the hips
  put(d,smax(gl,g-p.x,.01),5.);
  float th=cone(p,vec3(.094,.80,.002),vec3(.108,.520,.004),.083,.054);
  th=smin(th,el(p,vec3(.104,.70,.012),vec3(.082,.16,.082)),.03);
  th=smax(th,-(gl-.012),.016);
  float top=smax(-(leg-.045),p.y-.915,.02);
  put(d,smax(smax(th,g-p.x,.01),smax(.004-p.z,top,.02),.02),5.);
  put(d,smax(smax(th,g-p.x,.01),p.z+.010,.02),5.);
  float cf=cone(p,vec3(.110,.425,.0),vec3(.116,.125,-.014),.045,.027);
  put(d,smin(cf,el(p,vec3(.111,.35,-.020),vec3(.050,.105,.050)),.03),5.);
  }
  return d;}
vec3 cam(vec2 f){return vec3((f-.5*res)/res.y*1.93+vec2(0.,.905),.5);}
mat2 R(){float c=cos(yaw),s=sin(yaw);return mat2(c,s,-s,c);}
vec3 pal(float m){for(int i=0;i<7;i++)if(abs(float(i)-m)<.5)return col[i];return col[7];}
// The phone copies the whole body shape into the program wherever map() is used, so it is used in only two places. More made the first opening slow.
vec4 shot(vec2 f){
  vec3 o=cam(f);mat2 r=R();float t=0.,d=9.;
  if(abs(o.x)>.46)return vec4(0.);
  for(int i=0;i<72;i++){vec3 p=vec3(o.xy,o.z-t);p.xz=r*p.xz;d=map(p);if(d<.0008||t>1.)break;t+=d*.92;}
  if(d>=.004)return vec4(0.);
  vec3 p=vec3(o.xy,o.z-t),n=vec3(0.),e=vec3(0.);p.xz=r*p.xz;
  // four looks around the spot give its slope; the fifth, at the spot itself, tells which muscle it is
  for(int i=0;i<5;i++){
    e=i==0?vec3(1.,-1.,-1.):i==1?vec3(-1.,-1.,1.):i==2?vec3(-1.,1.,-1.):i==3?vec3(1.):vec3(0.);
    n+=e*map(p+e*.0015);}
  float m=id;
  if(pick>.5)return vec4((m+1.)/255.,0.,0.,1.);
  n=normalize(n);n.xz=n.xz*r; // back to the viewer's side, so the light stays put while he turns
  vec3 c=pal(m)*(.80+.23*ss(-.45,.95,dot(n,normalize(vec3(-.35,.55,.75)))));
  if(sel>=0.&&abs(sel-m)>.5)c=mix(c,vec3(.114,.082,.071),.5);
  return vec4(c,1.);}
void main(){
  vec4 c=vec4(0.);float passes=fine>.5&&pick<.5?2.:1.;
  for(int i=0;i<2;i++){
    if(float(i)>=passes)break;
    c+=shot(pick>.5?at:gl_FragCoord.xy+(passes>1.5?float(i)*.5-.25:0.));}
  gl_FragColor=c/passes;}`;

export interface Body { set(colors: Rgb[], selected: number): void; face(side: 'front' | 'back'): void; remove(): void; angle(): number }
const TURN = 0.0115; // how far he turns for each point the finger moves
const BACK_TO_FRONT = 3000;

/** Puts the figure into an element. Returns null, or calls onFail a moment later, if this phone can't draw it. Tapping reports a group, or null beside him. */
export function body(host: HTMLElement, onTap: (muscle: Muscle | null) => void, onFail: () => void): Body | null {
  const canvas = document.createElement('canvas'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Keeping the last picture lets the page slide copy it.
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  if (!gl) return null;
  let at: Record<string, WebGLUniformLocation | null> = {};
  let ok = false, waiting = 0;
  /** Gets the drawing program ready in the background where the phone allows it, so opening the section doesn't freeze the page. */
  const setUp = (then: () => void) => {
    const p = gl.createProgram()!, parallel = gl.getExtension('KHR_parallel_shader_compile');
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p);
    const finish = () => {
      if (gl.isContextLost()) return;
      if (parallel && !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) { waiting = requestAnimationFrame(finish); return; }
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return onFail();
      gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(p, 'a');
      gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      at = Object.fromEntries(['res', 'yaw', 'pick', 'sel', 'col', 'at', 'fine'].map((n) => [n, gl.getUniformLocation(p, n)]));
      ok = true; then();
    };
    waiting = requestAnimationFrame(finish);
  };

  let yaw = 0, colors: Rgb[] = GROUPS.map(() => rgb(WHITE)), selected = -1;
  // While he moves, edges get one pass instead of two, and a slow phone also gets a smaller picture. Once he stops he is drawn in full.
  let moving = false, quality = 1, slow = 0;
  const resize = (q: number) => { const d = Math.min(2.5, devicePixelRatio || 1) * q; canvas.width = Math.round(canvas.clientWidth * d); canvas.height = Math.round(canvas.clientHeight * d); };
  const send = (pick: boolean) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(at.res, canvas.width, canvas.height); gl.uniform1f(at.yaw, yaw); gl.uniform1f(at.sel, selected);
    gl.uniform1f(at.fine, moving ? 0 : 1); gl.uniform1f(at.pick, pick ? 1 : 0);
    gl.uniform3fv(at.col, [...colors.flat(), ...rgb(WHITE), ...SEAM]);
  };
  const paint = () => { if (!ok || !canvas.width) return; send(false); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  /** What is under the finger: the same program answers for that one dot. */
  const touched = (e: PointerEvent): Muscle | null => {
    if (!ok) return null;
    const r = canvas.getBoundingClientRect(), k = canvas.width / r.width, out = new Uint8Array(4);
    send(true); gl.uniform2f(at.at, (e.clientX - r.left) * k, canvas.height - (e.clientY - r.top) * k);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out); gl.disable(gl.SCISSOR_TEST);
    paint();
    return GROUPS[out[0] - 1] ?? null;
  };

  let frame = 0, rest: ReturnType<typeof setTimeout> | undefined, last = 0;
  let down: { id: number; x: number; x0: number; moved: boolean; t: number } | null = null, speed = 0, goal = 0;
  const begin = (t: number) => {
    if (last) { slow = t - last > 21 ? slow + 1 : Math.max(0, slow - 0.25); if (slow > 4 && quality > 0.5) { quality -= 0.17; slow = 0; resize(quality); } }
    if (!moving) { moving = true; if (quality < 1) resize(quality); }
    const dt = last ? Math.min(40, t - last) : 16;
    last = t;
    return dt;
  };
  const still = () => { cancelAnimationFrame(frame); frame = last = 0; if (moving) { moving = false; if (quality < 1) resize(1); paint(); } };
  /** Three seconds after he last moved he faces front again, unless a muscle's details are open. */
  const settle = () => { clearTimeout(rest); rest = setTimeout(() => { if (!down && !frame && selected < 0 && Math.abs(Math.sin(yaw / 2)) > 0.01) turnTo(0, 1100); }, BACK_TO_FRONT); };
  function turnTo(to: number, ms = 600) {
    still();
    const from = yaw, by = Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)); // the short way round
    if (calm) { yaw = to; paint(); return settle(); }
    let start = 0;
    const step = (t: number) => {
      begin(t); start ||= t;
      const k = Math.min(1, (t - start) / ms);
      yaw = from + by * k * k * k * (k * (6 * k - 15) + 10); paint(); // starts and stops gently
      if (k < 1) frame = requestAnimationFrame(step); else { still(); settle(); }
    };
    frame = requestAnimationFrame(step);
  }
  /** He follows the finger with a very short lag that hides its jitter, then glides to a stop. */
  const follow = (t: number) => {
    const dt = begin(t), was = yaw;
    if (down) { yaw += (goal - yaw) * (1 - Math.exp(-dt / 32)); speed += ((yaw - was) / dt - speed) * (1 - Math.exp(-dt / 45)); }
    else { const drag = Math.exp(-dt / 420); yaw += speed * 420 * (1 - drag); speed *= drag; }
    paint();
    if (down ? Math.abs(goal - yaw) > 0.0005 : Math.abs(speed) > 0.00012) frame = requestAnimationFrame(follow); else { still(); if (!down) settle(); }
  };
  const go = () => { if (!frame) frame = requestAnimationFrame(follow); };

  canvas.addEventListener('pointerdown', (e) => {
    if (down) return;
    still(); clearTimeout(rest); speed = 0; goal = yaw;
    down = { id: e.pointerId, x: e.clientX, x0: e.clientX, moved: false, t: e.timeStamp };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== down?.id) return;
    if (!down.moved) { if (Math.abs(e.clientX - down.x0) < 5) return; down.moved = true; down.x = e.clientX; } // start from here, so there is no jump
    goal += (e.clientX - down.x) * TURN; down.x = e.clientX; down.t = e.timeStamp; go();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerId !== down?.id) return;
    const d = down; down = null;
    if (!d.moved) { onTap(touched(e)); return settle(); }
    speed = calm || e.timeStamp - d.t > 90 ? 0 : clamp(speed, -0.012, 0.012); go();
  });
  // The phone takes over when the finger scrolls the page instead.
  canvas.addEventListener('pointercancel', () => { down = null; speed = 0; still(); settle(); });
  canvas.addEventListener('keydown', (e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by) { e.preventDefault(); turnTo(yaw + (by * Math.PI) / 4, 200); } });
  // iPhones may take the graphics chip away from an app in the background and give it back later.
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ok = false; still(); });
  canvas.addEventListener('webglcontextrestored', () => setUp(paint));
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Figure showing muscle recovery. The left and right arrow keys turn it.');
  host.append(canvas);
  const watch = new ResizeObserver(() => { resize(moving ? quality : 1); paint(); });
  watch.observe(canvas);
  setUp(paint);

  let drawn = '';
  return {
    set(next, sel) { const key = JSON.stringify([next, sel]); if (key === drawn) return; drawn = key; colors = next; selected = sel; paint(); if (sel < 0) settle(); },
    face(side) { const front = Math.cos(yaw); if (side === 'back' ? front > -0.3 : front < 0.3) turnTo(side === 'back' ? Math.PI - 0.35 : 0.35); },
    angle: () => yaw,
    remove() { clearTimeout(rest); cancelAnimationFrame(frame); cancelAnimationFrame(waiting); watch.disconnect(); ok = false; gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); }
  };
}

/** Sheets of silk, folding slowly, drawn with WebGL. "ribbon" sweeps across the home page. "waves" fill a panel. */
export type SilkKind = "ribbon" | "waves";
export interface SilkState {
  /** Five colors, such as "#0a9f86". */
  colors: string[];
  dark: boolean;
  still: boolean;
}

const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
// r: size, t: time, m: pointer, c: colors, mode: 0 for the ribbon and 1 for waves.
const FRAGMENT = `precision highp float;uniform vec2 r;uniform float t,dark,mode;uniform vec2 m;uniform vec3 c[5];
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 pal(float x){x=clamp(x,0.,1.)*4.;vec3 a=mix(c[0],c[1],smoothstep(0.,1.,x));a=mix(a,c[2],smoothstep(1.,2.,x));a=mix(a,c[3],smoothstep(2.,3.,x));return mix(a,c[4],smoothstep(3.,4.,x));}
vec4 sheet(vec2 p,float k){float s=t*.11+k*2.3;
 float tall=step(r.x,r.y);float mid=mode>.5?.30*sin(p.x*1.15+s+k*1.7)+.12*sin(p.x*2.3-s*.8+k)+(k-1.)*.13:-.40+.80*smoothstep(-.20,.95,p.x*mix(1.,2.4,tall))+.07*sin(p.x*2.2+s+k*1.6)+(k-1.)*.10*(1.+p.x)-.22*tall;
 float turn=p.x*1.05+s*.55+k*1.25+.45*sin(p.x*.9-s*.4);float w=.31*(.22+.78*abs(cos(turn)))+.02;float side=cos(turn);
 float v=(p.y-mid)/w;float a=abs(v);if(a>1.15)return vec4(0.);
 float u=v*clamp(side*1.5,-1.,1.);float across=u*.5+.5;
 float fold=u+.34*sin(p.x*2.1+s+u*1.6);
 vec3 col=pal(.5+.5*sin(across*2.3+p.x*1.1+k*1.5+s*.5));
 float thread=.5+.5*sin((across+.05*sin(p.x*1.7+s))*r.y*.62*w*2.);float strand=.5+.5*sin(across*46.+p.x*3.+k*5.);
 float wavef=sin(fold*3.1+p.x*.8+s);float lum=dot(col,vec3(.3,.59,.11));vec3 deep=mix(vec3(lum),col,1.35)*.93;col=mix(col,deep,smoothstep(.2,-1.,wavef)*.7);
 col=mix(col,vec3(1.),(.05+.42*pow(max(wavef,0.),4.)+.12*pow(strand,4.))*(1.-dark*.55));col=mix(col,vec3(1.),.06*thread*(1.-dark));
 float soft=.05+.42*smoothstep(-.3,1.,side)*step(0.,v)+.012;float al=smoothstep(1.,1.-soft,v)*smoothstep(-1.,-1.+.05+.3*smoothstep(.2,-1.,side),v);
 return vec4(col,al*(.93-.10*k*.5));}
void main(){vec2 q=gl_FragCoord.xy/r;vec2 p=(q-.5)*vec2(r.x/r.y,1.)*mix(1.,1.35,mode);p.x+=m.x*.05;p.y+=m.y*.03+mix(.02,0.,mode);
 vec4 o=vec4(0.);for(int i=0;i<3;i++){vec4 s=sheet(p,float(i));o=vec4(s.rgb*s.a+o.rgb*(1.-s.a),s.a+o.a*(1.-s.a));}o.rgb/=max(o.a,.001);
 o.rgb*=mix(1.,.86,dark);o.rgb+=(h(gl_FragCoord.xy)-.5)*.03;
 float edge=mode<.5?smoothstep(0.,.10,q.y)*smoothstep(1.,.86,q.y):1.;o.a*=edge;gl_FragColor=vec4(clamp(o.rgb,0.,1.)*o.a,o.a);}`;

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
const SLOW_FRAME = 26;
const SMALLEST = 0.4;

/** Returns null when the browser has no WebGL. The page then shows a still gradient. */
export function startSilk(canvas: HTMLCanvasElement, kind: SilkKind, startAt: number, state: () => SilkState) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: true, premultipliedAlpha: true });
  const program = gl?.createProgram();
  if (!gl || !program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const triangle = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const uniform = { size: at("r"), time: at("t"), dark: at("dark"), mode: at("mode"), pointer: at("m"), colors: at("c") };

  let time = startAt;
  let colors: number[] | null = null;
  const pointer = { x: 0, y: 0, goalX: 0, goalY: 0 };
  const paint = (seconds: number) => {
    const { colors: names, dark, still } = state();
    const goal = names.flatMap(channels);
    // New colors flow in instead of jumping.
    const step = still ? 1 : Math.min(1, seconds * 3.5);
    colors = (colors ?? goal).map((value, i) => value + (goal[i] - value) * step);
    pointer.x += (pointer.goalX - pointer.x) * 0.04;
    pointer.y += (pointer.goalY - pointer.y) * 0.04;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniform.size, canvas.width, canvas.height);
    gl.uniform1f(uniform.time, time);
    gl.uniform1f(uniform.dark, dark ? 1 : 0);
    gl.uniform1f(uniform.mode, kind === "waves" ? 1 : 0);
    gl.uniform2f(uniform.pointer, pointer.x, pointer.y);
    gl.uniform3fv(uniform.colors, colors);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  let scale = 1;
  const fit = () => {
    const density = Math.min(devicePixelRatio || 1, 1.5) * scale;
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * density));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * density));
    paint(0);
  };

  let frame = 0;
  let last = 0;
  let cost = 16;
  let frames = 0;
  let seen = false;
  const tick = (now: number) => {
    const seconds = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += seconds;
    paint(seconds);
    // A slow graphics card gets fewer pixels, not fewer frames.
    cost += (seconds * 1000 - cost) * 0.12;
    if (++frames > 14 && cost > SLOW_FRAME && scale > SMALLEST) {
      scale = Math.max(SMALLEST, scale * 0.7);
      frames = 0;
      cost = 16;
      fit();
    }
    frame = requestAnimationFrame(tick);
  };
  const update = () => {
    cancelAnimationFrame(frame);
    if (!seen) return;
    if (state().still) return paint(1);
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const resizing = new ResizeObserver(fit);
  const watching = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    update();
  });
  const onPointer = (event: PointerEvent) => {
    pointer.goalX = event.clientX / innerWidth - 0.5;
    pointer.goalY = 0.5 - event.clientY / innerHeight;
  };
  resizing.observe(canvas);
  watching.observe(canvas);
  window.addEventListener("pointermove", onPointer, { passive: true });
  return {
    /** Call this after the colors, the theme or the motion setting changes. */
    update,
    stop() {
      cancelAnimationFrame(frame);
      resizing.disconnect();
      watching.disconnect();
      window.removeEventListener("pointermove", onPointer);
      gl.deleteBuffer(triangle);
      gl.deleteProgram(program);
    },
  };
}

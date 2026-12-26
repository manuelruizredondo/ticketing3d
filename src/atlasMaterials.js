import * as THREE from 'three';

// ============================================================================
// Materiales del A380. El color de cada pieza sale de una paleta; encima, el
// sombreador le pone su textura: hilo del paño, moqueta, grano del cuero, veta
// de la madera, plástico moldeado o metal cepillado. Los dibujos (pantallas,
// fundas, tarjetas) van en arte.webp. Todo es propio; ver tools/a380.
// ============================================================================

const ROWS = 16; // escalones de oclusión ambiental en vertical
const srgb = (v) => Math.round(255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));

// Paleta en textura: una columna por material (dos téxeles, para que el filtrado
// no mezcle vecinos) y en vertical la oclusión calculada por vértice.
export function paletteTextures(palette) {
  const w = palette.length * 2;
  const color = new Uint8Array(w * ROWS * 4);
  const surface = new Uint8Array(w * ROWS * 4);
  const glow = new Uint8Array(w * ROWS * 4);
  const finish = new Uint8Array(palette.length * 4);
  palette.forEach(([r, g, b, rough, metal, emit, kind], i) => {
    finish.set([kind || 0, Math.min(255, Math.round(emit * 32)), 0, 255], i * 4);
    for (let y = 0; y < ROWS; y++) {
      const ao = 0.14 + 0.86 * Math.pow((y + 0.5) / ROWS, 0.6);
      // lo claro rebota luz en sus propios rincones: ahí la sombra pesa menos
      const lit = (c) => srgb((c * ao) / (1 - c * 0.85 * (1 - ao)));
      const e = Math.min(1, emit * 0.42);
      for (const x of [i * 2, i * 2 + 1]) {
        const o = (y * w + x) * 4;
        color.set([lit(r), lit(g), lit(b), 255], o);
        surface.set([0, Math.round(255 * Math.max(0.2, rough)), Math.round(255 * metal), 255], o);
        glow.set([srgb(r * e), srgb(g * e), srgb(b * e), 255], o);
      }
    }
  });
  const make = (data, W, H, encoding, filter) => {
    const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
    t.magFilter = t.minFilter = filter;
    t.encoding = encoding;
    t.needsUpdate = true;
    return t;
  };
  return {
    color: make(color, w, ROWS, THREE.sRGBEncoding, THREE.LinearFilter),
    surface: make(surface, w, ROWS, THREE.LinearEncoding, THREE.LinearFilter),
    glow: make(glow, w, ROWS, THREE.sRGBEncoding, THREE.LinearFilter),
    finish: make(finish, palette.length, 1, THREE.LinearEncoding, THREE.NearestFilter),
    detail: detailTexture(),
  };
}

// Una sola textura que se repite. R: sarga, dos hilos por encima y dos por debajo.
// G: grano de cuero y plástico. B: fibra suelta. A: veta, a lo largo de V.
function detailTexture() {
  const N = 256;
  let seed = 1278;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  // ruido que casa por los bordes
  const noise = (nx, ny) => {
    const g = Float32Array.from({ length: nx * ny }, rnd);
    const s = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const u = (x / N) * nx, v = (y / N) * ny, i = Math.floor(u), j = Math.floor(v), a = s(u - i), b = s(v - j);
      const at = (p, q) => g[(p % nx) + (q % ny) * nx];
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    };
  };
  const n8 = noise(8, 8), n32 = noise(32, 32), n96 = noise(96, 96), ring = noise(24, 2), pore = noise(128, 8);
  const warp = Float32Array.from({ length: 64 }, rnd), weft = Float32Array.from({ length: 64 }, rnd);
  const cells = Array.from({ length: 24 * 24 }, () => [rnd(), rnd()]);
  const round = [0.18, 0.86, 1, 0.42]; // perfil de un hilo
  const f = [new Float32Array(N * N), new Float32Array(N * N), new Float32Array(N * N), new Float32Array(N * N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = x + y * N, u = x >> 2, v = y >> 2;
    const over = ((u + v) & 3) < 2;
    f[0][i] = (over ? round[x & 3] : round[y & 3] * 0.8) + 0.35 * (over ? warp[u] : weft[v]) + 0.3 * rnd();
    // distancia entre las dos celdas más cercanas: surcos del cuero
    const cx = (x / N) * 24, cy = (y / N) * 24;
    let d1 = 9, d2 = 9;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
      const gx = Math.floor(cx) + p, gy = Math.floor(cy) + q;
      const c = cells[((gx + 24) % 24) + ((gy + 24) % 24) * 24];
      const d = Math.hypot(gx + c[0] - cx, gy + c[1] - cy);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    f[1][i] = Math.min(1, (d2 - d1) * 2.2) + 0.25 * n96(x, y);
    f[2][i] = 0.9 * rnd() + 0.9 * n96(x, y) + 0.8 * n32(x, y) + 0.5 * n8(x, y);
    f[3][i] = 0.9 * ring((x + 9 * n8(x, y)) % N, y) + 0.5 * pore(x, y) + 0.12 * rnd();
  }
  const data = new Uint8Array(N * N * 4);
  f.forEach((a, c) => {
    // media 0,5: así de lejos el color no cambia
    const mean = a.reduce((s, v) => s + v, 0) / a.length;
    const dev = Math.sqrt(a.reduce((s, v) => s + (v - mean) ** 2, 0) / a.length);
    a.forEach((v, i) => { data[i * 4 + c] = Math.max(0, Math.min(255, Math.round(127.5 + ((v - mean) / dev) * 52))); });
  });
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

const PARS = `
  uniform sampler2D finishMap; uniform sampler2D detailMap; varying vec3 vPlace;
  #ifdef ARTE
    uniform sampler2D arteMap; varying vec2 vArte;
  #endif
  vec4 around(vec3 p, vec3 w){ return texture2D(detailMap,p.zy)*w.x+texture2D(detailMap,p.xz)*w.y+texture2D(detailMap,p.xy)*w.z; }
`;
const COLOR = `
  #include <map_fragment>
  vec4 finish=texture2D(finishMap,vec2(vUv.x,.5));
  int kind=int(finish.r*255.+.5);
  float shade=.14+.86*pow(clamp(vUv.y,0.,1.),.6);
  #ifdef ARTE
    vec4 arte=texture2D(arteMap,vArte);
    arte.rgb=pow(arte.rgb,vec3(2.2));
    diffuseColor.rgb=arte.rgb*shade*(finish.g>0.?.3:1.); // lo que se ilumina solo no recoge apenas luz
  #endif
  vec3 plane=pow(abs(normalize(cross(dFdx(vPlace),dFdy(vPlace)))),vec3(4.));
  plane/=plane.x+plane.y+plane.z;
  float fineScale=kind==1?21.:kind==2?13.:kind==3?15.:kind==5?30.:kind==7?31.:1.;
  // el arce de First lleva la veta tumbada, a lo largo del avión
  vec3 grain=kind==8?vPlace.yxz:vPlace;
  if(kind==8) plane=plane.yxz;
  vec3 stretch=kind==4||kind==8?vec3(4.,.42,4.):kind==6?vec3(9.,.5,9.):vec3(fineScale);
  vec4 fine=around(grain*stretch,plane)-.5;
  vec4 broad=around(vPlace.zxy*(kind==2?1.7:4.3),plane.zxy)-.5;
  float relief=0.,dull=0.;
  if(kind==1){ diffuseColor.rgb*=1.+.4*fine.r+.24*fine.b+.1*broad.b; relief=.00042*(fine.r+.5*fine.b); }
  else if(kind==2){ diffuseColor.rgb*=1.+.95*fine.b+.42*broad.b; relief=.0015*fine.b; }
  else if(kind==3){ diffuseColor.rgb*=1.+.3*fine.g+.16*broad.b; relief=.0004*fine.g; dull=-.16*fine.g; }
  else if(kind==4){ diffuseColor.rgb*=1.+vec3(.62,.8,.95)*fine.a+.12*broad.b; dull=-.12*fine.a; }
  else if(kind==8){ diffuseColor.rgb*=1.+vec3(.2,.27,.34)*fine.a+.06*broad.b; dull=-.1*fine.a; }
  else if(kind==5){ diffuseColor.rgb*=1.+.035*broad.b; relief=.00005*fine.g; dull=.07*broad.b; }
  else if(kind==6){ diffuseColor.rgb*=1.+.1*fine.a; dull=.2*fine.a; }
  else if(kind==7){ diffuseColor.rgb*=1.+.34*fine.r+.2*fine.b+.12*broad.b; relief=.0003*fine.r; }
`;
const RELIEF = `
  #include <normal_fragment_maps>
  if(relief!=0.||kind==1||kind==2){
    vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
    vec2 dh=vec2(dFdx(relief),dFdy(relief));
    vec3 ra=cross(py,normal),rb=cross(normal,px);
    float det=dot(px,ra);
    vec3 slope=(ra*dh.x+rb*dh.y)*sign(det)/max(1.e-18,abs(det));
    normal=normalize(normal-slope*min(1.,.55/max(.0001,length(slope))));
    // pelusa del tejido: se aclara al mirarlo de canto
    if(kind==1||kind==2) diffuseColor.rgb*=1.+.55*pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
  }
`;

// añade a un material estándar la textura de cada acabado
export function textured(material, tex, arte) {
  if (arte) material.defines = { ...material.defines, ARTE: 1 };
  material.extensions = { derivatives: true };
  material.onBeforeCompile = (s) => {
    s.uniforms.finishMap = { value: tex.finish };
    s.uniforms.detailMap = { value: tex.detail };
    if (arte) s.uniforms.arteMap = { value: arte };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPlace;${arte ? '\nattribute vec2 uv2; varying vec2 vArte;' : ''}`)
      .replace('#include <project_vertex>', `
        vec4 place=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          place=instanceMatrix*place;
        #endif
        vPlace=(modelMatrix*place).xyz;${arte ? '\nvArte=uv2;' : ''}
        #include <project_vertex>`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <map_fragment>', COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+dull,.08,1.);')
      .replace('#include <normal_fragment_maps>', RELIEF)
      .replace('#include <emissivemap_fragment>', arte
        ? 'totalEmissiveRadiance*=arte.rgb*finish.g*7.97;'
        : '#include <emissivemap_fragment>')
      // en los rincones tampoco hay reflejos
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular*=mix(.2,1.,shade*shade);');
  };
  material.customProgramCacheKey = () => `t3d${arte ? '-arte' : ''}`;
  return material;
}

// contorno translúcido: solo se marcan los bordes que se ven de canto
export function ghostMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `varying vec3 n; varying vec3 v;
      void main(){ vec4 p=modelViewMatrix*vec4(position,1.); v=-normalize(p.xyz); n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec3 n; varying vec3 v;
      void main(){ float f=1.-abs(dot(normalize(n),v)); gl_FragColor=vec4(.78,.86,.95,.022+.26*pow(f,3.)); }`,
  });
}

// fondo de estudio, para ver el avión por fuera
export function studioBackdrop() {
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,1.,1.); }',
      fragmentShader: `varying vec2 u;
        void main(){
          vec3 c=mix(vec3(.115,.135,.165),vec3(.33,.385,.45),smoothstep(0.,1.,u.y));
          c+=.13*exp(-6.*dot(u-vec2(.5,.52),u-vec2(.5,.52)));
          c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; // sin bandas
          gl_FragColor=vec4(c,1.);
        }`,
    })
  );
  bg.frustumCulled = false;
  bg.renderOrder = -10;
  return bg;
}

// cielo a 11.000 metros, para lo que se ve por la ventanilla
export function cruiseSky() {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { sun: { value: new THREE.Vector3(0, 1, 0) } },
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 sun;
        float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
        void main(){
          vec3 v=normalize(d); float up=max(v.y,0.); float s=max(dot(v,sun),0.);
          vec3 sky=mix(vec3(.66,.79,.93),vec3(.06,.19,.47),pow(up,.42));
          sky+=vec3(1.,.86,.66)*(.35*pow(s,18.)+.6*pow(s,220.));
          vec3 c=sky;
          if(v.y<.02){
            float y=min(v.y,-.0016); vec2 p=v.xz/-y*.62;
            float far=smoothstep(-.012,-.16,v.y);
            float q=fbm(p),lit=fbm(p+sun.xz*.16);
            float cover=smoothstep(.36,.62,q);
            vec3 sea=vec3(.09,.2,.34);
            vec3 cloud=mix(vec3(.62,.7,.82),vec3(1.08,1.05,1.),smoothstep(-.1,.16,q-lit+.05));
            c=mix(vec3(.74,.83,.93),mix(sea,cloud,cover),far);
            c=mix(sky,c,smoothstep(.02,-.012,v.y));
          }
          gl_FragColor=vec4(c*1.25,1.);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`,
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = -9;
  sky.visible = false;
  return sky;
}

// reflejos de estudio: cielo claro, horizonte y dos paneles de luz
export function studioEnvironment(renderer) {
  const s = new THREE.Scene();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(50, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d;
        void main(){
          float y=normalize(d).y;
          vec3 c=y>0.?mix(vec3(.62,.69,.78),vec3(.30,.38,.5),pow(y,.6)):mix(vec3(.42,.43,.45),vec3(.17,.18,.2),pow(-y,.5));
          c+=vec3(3.2,3.,2.7)*smoothstep(.93,.97,dot(normalize(d),normalize(vec3(-.2,.75,.62))));
          c+=vec3(1.2,1.35,1.6)*smoothstep(.95,.98,dot(normalize(d),normalize(vec3(.5,.55,-.7))));
          gl_FragColor=vec4(c,1.);
          #include <encodings_fragment>
        }`,
    })
  );
  s.add(dome);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(s, 0.015);
  pmrem.dispose();
  dome.geometry.dispose();
  dome.material.dispose();
  return rt;
}

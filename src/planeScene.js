import * as THREE from 'three';

// ============================================================================
// Entorno del avión: cúpula de cielo, mar de nubes con relieve y marcos de
// ventanilla. El ruido de las nubes se calcula una vez en la GPU y se guarda
// en una textura que se repite, así que en cada fotograma solo se lee.
// ============================================================================

const NOISE = `
  varying vec2 vUv;
  vec2 hash2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
  float worley(vec2 p,float per){
    vec2 i=floor(p),f=fract(p); float d=1.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 g=vec2(float(x),float(y)); vec2 o=hash2(mod(i+g,per)); vec2 r=g+o-f; d=min(d,dot(r,r));
    }
    return sqrt(max(0.,1.-d*1.25)); // cúpulas, no conos: cúmulos en vez de montañas
  }
  float grad(vec2 i,vec2 f,float per){ vec2 h=hash2(mod(i,per)+17.)*2.-1.; return dot(h,f); }
  float perlin(vec2 p,float per){
    vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
    return mix(mix(grad(i,f,per),grad(i+vec2(1,0),f-vec2(1,0),per),u.x),
               mix(grad(i+vec2(0,1),f-vec2(0,1),per),grad(i+vec2(1,1),f-vec2(1,1),per),u.x),u.y);
  }
  void main(){
    float base=0.,a=.6,s=3.;
    for(int k=0;k<4;k++){ base+=a*perlin(vUv*s,s); s*=2.; a*=.5; }
    float puff=0.; a=.52; s=7.;
    for(int k=0;k<5;k++){ puff+=a*worley(vUv*s,s); s*=2.; a*=.5; }
    float h=clamp(puff*.98+base*.95-.34,0.,1.);
    gl_FragColor=vec4(h,h,h,1.);
  }`;

const UV_VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

function bakeClouds(renderer) {
  const rt = new THREE.WebGLRenderTarget(1024, 1024, {
    type: THREE.HalfFloatType,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    depthBuffer: false,
  });
  rt.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const mat = new THREE.ShaderMaterial({ vertexShader: UV_VERT, fragmentShader: NOISE, depthTest: false });
  const geo = new THREE.PlaneGeometry(2, 2);
  const sc = new THREE.Scene();
  const quad = new THREE.Mesh(geo, mat);
  quad.frustumCulled = false;
  sc.add(quad);
  renderer.setRenderTarget(rt);
  renderer.render(sc, new THREE.Camera());
  renderer.setRenderTarget(null);
  geo.dispose();
  mat.dispose();
  return rt;
}

const HAZE = 'vec3(.36,.56,.86)';

export function buildSky(renderer, scene) {
  const rt = bakeClouds(renderer);
  const uniforms = {
    map: { value: rt.texture },
    shift: { value: new THREE.Vector2(0.1, 0) },
    sunDir: { value: new THREE.Vector3(0.6, 0.6, 0.3).normalize() },
  };

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(780, 32, 24),
    new THREE.ShaderMaterial({
      uniforms: { sunDir: uniforms.sunDir },
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `
        varying vec3 vDir; uniform vec3 sunDir;
        void main(){
          vec3 d=normalize(vDir); float y=max(d.y,0.);
          vec3 c=mix(${HAZE},vec3(.055,.20,.66),smoothstep(0.,.26,y));
          c=mix(c,vec3(.022,.10,.42),smoothstep(.25,1.,y));
          c+=vec3(1.,.86,.62)*(.20*pow(max(dot(d,sunDir),0.),10.));
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`,
    })
  );
  dome.renderOrder = -2;
  dome.frustumCulled = false;

  // rejilla más densa bajo el avión y más abierta hacia el horizonte
  const geo = new THREE.PlaneGeometry(2, 2, 300, 300);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position');
  const warp = (v) => Math.sign(v) * Math.pow(Math.abs(v), 1.9) * 760;
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, warp(pos.getX(i)), 0, warp(pos.getZ(i)));
  const sea = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
        uniform sampler2D map; uniform vec2 shift; varying vec2 vP; varying float vDist;
        void main(){
          vec3 p=position; vP=p.xz/170.+shift;
          float far=smoothstep(520.,120.,length(p.xz));
          float h=texture2D(map,vP).r*.72+texture2D(map,vP*.37+.31).r*.42;
          p.y+=(h-.45)*46.*mix(.35,1.,far);
          vec4 w=modelMatrix*vec4(p,1.); vDist=length(w.xyz-cameraPosition);
          gl_Position=projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader: `
        uniform sampler2D map; uniform vec3 sunDir; varying vec2 vP; varying float vDist;
        float H(vec2 p){ return texture2D(map,p).r*.72+texture2D(map,p*.37+.31).r*.42; }
        float D(vec2 p){ return H(p)+texture2D(map,p*3.1+.13).r*.24; }
        void main(){
          float e=.0022;
          float h=H(vP);
          float dx=D(vP+vec2(e,0.))-D(vP-vec2(e,0.)), dz=D(vP+vec2(0.,e))-D(vP-vec2(0.,e));
          vec3 n=normalize(vec3(-dx*36.,1.,-dz*36.));
          float l=clamp(dot(n,sunDir)*.95+.14,0.,1.);
          // sombra propia: ¿hay una nube más alta en dirección al sol?
          float occ=max(H(vP+sunDir.xz*.022)-h,0.)+max(H(vP+sunDir.xz*.05)-h-.04,0.);
          l*=1.-clamp(occ*3.2,0.,.8);
          float deep=smoothstep(.30,.74,h);
          vec3 shade=mix(vec3(.07,.12,.25),vec3(.27,.35,.52),deep);
          vec3 c=mix(shade,vec3(.98,.90,.80),l*mix(.45,1.,deep));
          // bancos en sombra a gran escala: dan volumen visto desde arriba
          float bank=texture2D(map,vP*.21+.57).r;
          c*=mix(vec3(.50,.57,.72),vec3(1.06),smoothstep(.30,.62,bank));
          c=mix(vec3(.012,.05,.17),c,smoothstep(.30,.52,h));
          c=mix(c,${HAZE},smoothstep(190.,680.,vDist)*.9);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`,
    })
  );
  sea.position.y = -52;
  sea.frustumCulled = false;
  sea.renderOrder = -1;
  scene.add(dome, sea);

  return {
    // el avión vuela hacia -Z: las nubes pasan hacia +Z
    drift(dt) { uniforms.shift.value.y = (uniforms.shift.value.y - dt * 0.011) % 100; },
    setSun(v) { uniforms.sunDir.value.copy(v).normalize(); },
    dispose() { rt.dispose(); },
  };
}

// contorno de ventanilla: rectángulo muy redondeado (superelipse)
export function windowOutline(a, b, n = 2.9, steps = 48) {
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    pts.push(new THREE.Vector2(
      Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * a,
      Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * b
    ));
  }
  return pts;
}

const ring = (a, b, ia, ib, opts) => {
  const sh = new THREE.Shape(windowOutline(a, b));
  sh.holes.push(new THREE.Path(windowOutline(ia, ib).reverse()));
  return new THREE.ExtrudeGeometry(sh, opts);
};

// marco interior de una ventanilla, con el +Z local hacia dentro de la cabina
export function windowFrameParts() {
  const bezel = ring(0.2, 0.3, 0.158, 0.25, {
    depth: 0.022, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016, bevelSegments: 4,
  });
  const lip = ring(0.165, 0.256, 0.143, 0.231, {
    depth: 0.012, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 3,
  });
  lip.translate(0, 0, -0.035);
  const tunnel = ring(0.17, 0.262, 0.146, 0.234, { depth: 0.1, bevelEnabled: false });
  tunnel.translate(0, 0, -0.11);
  return [bezel, lip, tunnel];
}

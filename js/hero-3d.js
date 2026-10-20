/* Inicio en 3D: el gato con profundidad, luz que sigue al cursor y sombra en la pared. Si WebGL o el CDN fallan, se quedan las imágenes del HTML. */
import * as THREE from 'three';

const stage = document.querySelector('#inicio .avatar-stage');
const hero = document.querySelector('#inicio');
const frames = [...stage.querySelectorAll('.avatar-frame')];
const desktop = window.matchMedia('(min-width: 701px)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

// En PC manda el botón «Activar efectos»; en móvil, el ajuste de movimiento reducido del sistema.
const motionAllowed = () => (desktop.matches ? document.body.classList.contains('site-effects-on') : !reducedMotion.matches);
const lite = () => !desktop.matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
} catch {
  renderer = undefined;
}

if (renderer) {
  const canvas = renderer.domElement;
  canvas.className = 'avatar-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0e0f12, 6, 13);
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 40);
  const rig = new THREE.Group();
  scene.add(rig);

  // Luz compartida por todos los materiales, en el plano del gato (-1..1).
  const light = { uLight: { value: new THREE.Vector2(-.45, .35) }, uGlow: { value: 0 } };

  // Pared del fondo y suelo con rejilla que se pierde en la niebla.
  const wallMaterial = new THREE.ShaderMaterial({
    uniforms: light,
    transparent: true,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec2 uLight; uniform float uGlow; varying vec2 vUv;
      void main() {
        vec2 p = (vUv - .5) * vec2(2.4, 2.0);
        float spot = smoothstep(1.35, 0.0, distance(p, uLight * 1.1));
        vec2 grid = abs(fract(vUv * vec2(26.0, 20.0) - .5) - .5) / fwidth(vUv * vec2(26.0, 20.0));
        float line = 1.0 - min(min(grid.x, grid.y), 1.0);
        float fade = smoothstep(0.0, .25, vUv.y) * smoothstep(1.0, .6, vUv.y);
        float a = spot * (.16 + uGlow * .12) + line * fade * (.02 + spot * .06);
        gl_FragColor = vec4(vec3(.82, .83, .85), a);
        #include <colorspace_fragment>
      }`
  });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 6), wallMaterial);
  wall.position.set(0, .4, -1.6);
  rig.add(wall);

  const floorMaterial = new THREE.ShaderMaterial({
    uniforms: light,
    transparent: true,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec2 uLight; varying vec2 vUv;
      void main() {
        vec2 cell = vUv * 18.0;
        vec2 grid = abs(fract(cell - .5) - .5) / fwidth(cell);
        float line = 1.0 - min(min(grid.x, grid.y), 1.0);
        float near = smoothstep(.05, .75, vUv.y) * smoothstep(1.0, .55, abs(vUv.x - .5) * 2.0 + .3);
        float lit = .6 + .4 * smoothstep(1.2, 0.0, abs(vUv.x - .5 - uLight.x * .3));
        gl_FragColor = vec4(vec3(.85, .86, .88), line * near * lit * .22);
        #include <colorspace_fragment>
      }`
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -1, .6);
  rig.add(floor);

  // Gato: un plano con las dos caras (normal y boca abierta) y luz de borde calculada desde la silueta.
  const loader = new THREE.TextureLoader();
  const loadTexture = (src) => new Promise((resolve, reject) => loader.load(src, (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    resolve(texture);
  }, undefined, reject));

  const catUniforms = {
    ...light,
    uNeutral: { value: null },
    uTalk: { value: null },
    uMouth: { value: 0 },
    uTexel: { value: 1 / 1254 }
  };
  const catVertex = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const sampleCat = `
    uniform sampler2D uNeutral; uniform sampler2D uTalk; uniform float uMouth;
    vec4 cat(vec2 uv) { return mix(texture2D(uNeutral, uv), texture2D(uTalk, uv), uMouth); }`;
  const catMaterial = new THREE.ShaderMaterial({
    uniforms: catUniforms,
    vertexShader: catVertex,
    fragmentShader: `
      ${sampleCat}
      uniform vec2 uLight; uniform float uGlow; uniform float uTexel; varying vec2 vUv;
      void main() {
        vec4 base = cat(vUv);
        if (base.a < .5) discard;
        // Normal aproximada: hacia fuera de la silueta, a partir del gradiente del alfa.
        float r = uTexel * 14.0;
        float ax = cat(vUv + vec2(r, 0.0)).a - cat(vUv - vec2(r, 0.0)).a;
        float ay = cat(vUv + vec2(0.0, r)).a - cat(vUv - vec2(0.0, r)).a;
        vec2 outward = -vec2(ax, ay);
        float edge = clamp(length(outward), 0.0, 1.0);
        vec2 toLight = normalize(uLight - (vUv - .5) * 2.0);
        float rim = edge * max(dot(normalize(outward + 1e-5), toLight), 0.0);
        float key = .82 + .28 * smoothstep(2.2, 0.0, distance((vUv - .5) * 2.0, uLight));
        vec3 color = base.rgb * key + vec3(.95, .96, 1.0) * rim * (.55 + uGlow * .6);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`
  });
  // Sombra: la misma silueta, desenfocada y desplazada al lado contrario de la luz.
  const shadowMaterial = new THREE.ShaderMaterial({
    uniforms: catUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: catVertex,
    fragmentShader: `
      ${sampleCat}
      uniform float uTexel; varying vec2 vUv;
      void main() {
        float a = 0.0;
        for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) a += cat(vUv + vec2(float(x), float(y)) * uTexel * 9.0).a;
        gl_FragColor = vec4(0.0, 0.0, 0.0, a / 25.0 * .62);
      }`
  });
  const catGroup = new THREE.Group();
  const catPlane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), catMaterial);
  const catShadow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shadowMaterial);
  catShadow.position.z = -1.55;
  catShadow.scale.setScalar(1.08);
  catGroup.add(catPlane);
  rig.add(catGroup, catShadow);

  // Sombra de contacto bajo las zapatillas.
  const contact = new THREE.Mesh(new THREE.CircleGeometry(.5, 40), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .45, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2;
  contact.scale.set(1.1, .4, 1);
  contact.position.set(0, -.99, .1);
  rig.add(contact);

  // Órbitas: anillos de verdad que cruzan por delante y por detrás del gato.
  const ringMaterial = new THREE.LineBasicMaterial({ color: 0xd5d6d9, transparent: true, opacity: .32 });
  const ringPoints = (radius) => Array.from({ length: 129 }, (_, i) => {
    const angle = i / 128 * Math.PI * 2;
    return new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
  });
  const rings = [[1.55, .32, -.38], [1.18, -.42, .5]].map(([radius, tiltX, tiltZ]) => {
    const pivot = new THREE.Group();
    pivot.rotation.set(tiltX, 0, tiltZ);
    pivot.position.y = .05;
    const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPoints(radius)), ringMaterial);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(.028, 12, 8), new THREE.MeshBasicMaterial({ color: 0xf2f3f6 }));
    bead.position.x = radius;
    ring.add(bead);
    pivot.add(ring);
    rig.add(pivot);
    return ring;
  });

  // Polvo en suspensión a varias profundidades: el parallax sale solo al mover la cámara.
  let dust;
  function buildDust() {
    if (dust) {
      rig.remove(dust);
      dust.geometry.dispose();
    }
    const count = lite() ? 70 : 220;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - .5) * 6;
      positions[i * 3 + 1] = Math.random() * 3.4 - 1.1;
      positions[i * 3 + 2] = Math.random() * 3.6 - 1.5;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    dust = new THREE.Points(geometry, dustMaterial);
    rig.add(dust);
  }
  const dustMaterial = new THREE.PointsMaterial({ color: 0xe6e7ea, size: .022, transparent: true, opacity: .55, depthWrite: false, sizeAttenuation: true });
  buildDust();

  // Estado: el cursor fija un objetivo y todo se acerca a él suavizado.
  const target = { x: 0, y: 0 };
  const current = { x: 0, y: 0 };
  let pointerActive = false;
  let visible = true;
  let running = false;
  let ready = false;
  let frameId = 0;
  let lastTime = 0;
  let elapsed = 0;

  function layout() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, lite() ? 1.5 : 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Encuadre tipo «contain»: el gato (2x2) cabe entero tanto en un escenario alto como en uno ancho.
    const fitHeight = 2.2 /(2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const fitWidth = fitHeight * Math.max(1, 1.15 / camera.aspect);
    camera.userData.distance = Math.max(fitHeight, fitWidth);
    camera.updateProjectionMatrix();
  }

  function update(delta) {
    const ease = 1 - Math.exp(-delta * 4.5);
    if (!pointerActive && motionAllowed()) {
      // Sin ratón (táctil o fuera del inicio) la luz da vueltas despacio.
      target.x = Math.sin(elapsed * .35) * .55;
      target.y = Math.cos(elapsed * .27) * .3;
    }
    current.x += (target.x - current.x) * ease;
    current.y += (target.y - current.y) * ease;
    light.uLight.value.set(current.x * 1.2, .2 + current.y * .9);
    light.uGlow.value *= Math.exp(-delta * 2.6);

    const distance = camera.userData.distance || 5;
    camera.position.set(current.x * .55, .1 + current.y * .3, distance);
    camera.lookAt(0, -.02, 0);
    catGroup.rotation.y = current.x * .12;
    catGroup.position.y = motionAllowed() ? Math.sin(elapsed * .9) * .025 : 0;
    catShadow.position.x = -current.x * .5 + .18;
    catShadow.position.y = -current.y * .25 - .04;
    contact.position.x = -current.x * .12;
    rings.forEach((ring, index) => { ring.rotation.y = elapsed * (index ? -.22 : .16); });
    dust.rotation.y = elapsed * .02;
    dust.position.y = Math.sin(elapsed * .2) * .06;
  }

  function draw() {
    renderer.render(scene, camera);
  }

  function tick(time) {
    frameId = 0;
    const delta = Math.min(.05, lastTime ? (time - lastTime) / 1000 : 0);
    lastTime = time;
    elapsed += delta;
    update(delta);
    draw();
    if (running) frameId = window.requestAnimationFrame(tick);
  }

  // Un solo bucle: corre solo con movimiento permitido, el inicio en pantalla y la pestaña visible.
  function refresh() {
    if (!ready) return;
    const shouldRun = motionAllowed() && visible && !document.hidden;
    if (shouldRun && !running) {
      running = true;
      lastTime = 0;
      frameId = window.requestAnimationFrame(tick);
    } else if (!shouldRun) {
      running = false;
      window.cancelAnimationFrame(frameId);
      frameId = 0;
      if (!motionAllowed()) {
        pointerActive = false;
        target.x = current.x = -.35;
        target.y = current.y = .2;
        elapsed = 0;
      }
      update(0);
      draw();
    }
  }
  const redraw = () => { if (ready && !running) { update(0); draw(); } };

  hero.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !finePointer.matches || !motionAllowed()) return;
    const rect = stage.getBoundingClientRect();
    target.x = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - .5) * 2));
    target.y = Math.max(-1, Math.min(1, (.5 - (event.clientY - rect.top) / rect.height) * 2));
    pointerActive = true;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { pointerActive = false; });

  // La boca la sigue moviendo main.js sobre las imágenes; aquí solo se copia el estado.
  new MutationObserver(() => {
    catUniforms.uMouth.value = frames[1]?.classList.contains('is-visible') ? 1 : 0;
    redraw();
  }).observe(frames[1], { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(() => {
    if (stage.classList.contains('is-greeting') && motionAllowed()) light.uGlow.value = 1;
  }).observe(stage, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(refresh).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  reducedMotion.addEventListener('change', refresh);
  desktop.addEventListener('change', () => { buildDust(); layout(); refresh(); redraw(); });
  document.addEventListener('visibilitychange', refresh);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      refresh();
    }, { threshold: .05 }).observe(stage);
  }
  if ('ResizeObserver' in window) new ResizeObserver(() => { layout(); redraw(); }).observe(stage);
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    running = false;
    window.cancelAnimationFrame(frameId);
    stage.classList.remove('is-3d');
  });
  canvas.addEventListener('webglcontextrestored', () => { stage.classList.add('is-3d'); refresh(); redraw(); });

  Promise.all(frames.map((frame) => loadTexture(frame.currentSrc || frame.src))).then(([neutral, talk]) => {
    catUniforms.uNeutral.value = neutral;
    catUniforms.uTalk.value = talk || neutral;
    catUniforms.uTexel.value = 1 / (neutral.image.width || 1254);
    catUniforms.uMouth.value = frames[1]?.classList.contains('is-visible') ? 1 : 0;
    stage.prepend(canvas);
    layout();
    ready = true;
    update(0);
    draw();
    stage.classList.add('is-3d');
    refresh();
  }).catch(() => renderer.dispose());
}

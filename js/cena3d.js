(() => {
  const { SERVICOS: S, $, calmo } = window.Erinaldo;
  const palco = $('palco');

  let renderer;
  try {
    if (!window.THREE) throw 0;
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    palco.style.display = 'none';
    $('modos').style.display = 'none';
    $('legenda').style.display = 'none';
    document.querySelectorAll('.mini').forEach(m => m.style.visibility = 'hidden');
    return;
  }

  const T = THREE;
  const mats = {};
  const mat = (c, extra = {}) => {
    const key = c + JSON.stringify(extra);
    if (!mats[key]) {
      mats[key] = new T.MeshStandardMaterial(Object.assign({
        color: new T.Color(c).convertSRGBToLinear(),
        roughness: .82,
        flatShading: true
      }, extra));
    }
    return mats[key];
  };
  const mesh = (g, c, x = 0, y = 0, z = 0, p, extra) => {
    const m = new T.Mesh(g, typeof c === 'string' ? mat(c, extra) : c);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    p && p.add(m);
    return m;
  };
  const box = (w, h, d, c, x, y, z, p, extra) => mesh(new T.BoxGeometry(w, h, d), c, x, y, z, p, extra);
  const cyl = (a, b, h, c, x, y, z, p, n = 10, extra) => mesh(new T.CylinderGeometry(a, b, h, n), c, x, y, z, p, extra);
  const bola = (r, c, x, y, z, p, det = 1, extra) => mesh(new T.IcosahedronGeometry(r, det), c, x, y, z, p, extra);
  const grupo = (p, x = 0, y = 0, z = 0) => {
    const g = new T.Group();
    g.position.set(x, y, z);
    p.add(g);
    return g;
  };

  let seed = 7;
  const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);

  /* ---------- Modelos reutilizáveis ---------- */
  function palmeira(p, x, z, h) {
    const g = grupo(p, x, 0, z);
    let px = 0;
    for (let i = 0; i < 8; i++) {
      px = Math.pow(i / 8, 2) * .45;
      const s = cyl(.1 - i * .005, .13 - i * .005, h / 8 + .03, i % 2 ? '#8a6a45' : '#7a5a39', px, h / 16 + i * h / 8, 0, g, 7);
      s.rotation.z = -i * .018;
    }
    const copa = grupo(g, .46, h, 0);
    for (let i = 0; i < 9; i++) {
      const f = grupo(copa);
      f.rotation.y = i / 9 * Math.PI * 2;
      for (let j = 0; j < 7; j++) {
        const t = (j + 1) / 7;
        const l = box(.27, .025, .36 * (1 - t * .75), i % 2 ? '#2f7d46' : '#3f9554', t * 1.35, Math.sin(t * 2.6) * .38 - t * .2, 0, f);
        l.rotation.z = .75 - t * 1.55;
      }
    }
    for (let i = 0; i < 3; i++) bola(.11, '#7b5b2e', Math.cos(i * 2.1) * .13, -.1, Math.sin(i * 2.1) * .13, copa);
    return copa;
  }

  function arvore(p, x, z, s = 1) {
    const g = grupo(p, x, 0, z);
    cyl(.07, .11, .9 * s, '#6f4f33', 0, .45 * s, 0, g);
    const c = grupo(g, 0, 1.15 * s, 0);
    bola(.52 * s, '#3f7d4a', 0, 0, 0, c);
    bola(.34 * s, '#4f9457', .35 * s, .14 * s, .1, c);
    bola(.3 * s, '#356e41', -.32 * s, .05, -.15, c);
    return c;
  }

  function flor(p, x, z, cor, s = 1) {
    const g = grupo(p, x, 0, z);
    cyl(.014, .014, .24, '#2f6b3c', 0, .12, 0, g, 5);
    bola(.07 * s, cor, 0, .27, 0, g, 0);
    bola(.085, '#4c8f4f', 0, .05, 0, g, 0).scale.y = .5;
    return g;
  }

  function cortador(p) {
    const g = grupo(p);
    box(.55, .2, .42, '#c93a5e', 0, .2, 0, g, { roughness: .45 });
    box(.28, .14, .26, '#2a2f2c', -.02, .36, 0, g);
    [[-.2, -.25], [.22, -.25], [-.2, .25], [.22, .25]].forEach(([x, z]) => {
      const r = cyl(.1, .1, .07, '#222824', x, .1, z, g, 12);
      r.rotation.x = Math.PI / 2;
    });
    [-.17, .17].forEach(z => {
      const h = box(.66, .035, .035, '#8d948f', -.48, .5, z, g);
      h.rotation.z = -.6;
    });
    box(.05, .05, .42, '#2a2f2c', -.75, .7, 0, g);
    return g;
  }

  /* ---------- Cena, renderer e iluminação ---------- */
  const cena = new T.Scene();
  const cam = new T.PerspectiveCamera(30, 1, .1, 120);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const hemi = new T.HemisphereLight(0xf6fbff, 0x6f8a6a, .8);
  const sol = new T.DirectionalLight(0xfff1d6, 1.05);
  sol.position.set(6, 10, 5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -7.5, right: 7.5, top: 7.5, bottom: -7.5, near: 1, far: 30 });
  sol.shadow.bias = -.0005;
  cena.add(hemi, sol);

  /* luzes noturnas / aconchegantes */
  const luzVaranda = new T.PointLight(0xffcb80, 0, 7.5, 1.6);
  const luzPiscina = new T.PointLight(0x3ad7f2, 0, 5.5, 1.5);
  const luzCaminho = new T.PointLight(0xffd48f, 0, 5.5, 1.6);

  const mundo = grupo(cena);
  luzVaranda.position.set(-2.3, 1.5, -1.7);
  luzPiscina.position.set(1.55, .28, .25);
  luzCaminho.position.set(-1.7, .65, 1.6);
  mundo.add(luzVaranda, luzPiscina, luzCaminho);

  /* ---------- Terreno em camadas ---------- */
  const W = 8.4, D = 6.4;
  box(W, .22, D, '#6fae55', 0, -.11, 0, mundo);
  box(W, .45, D, '#8b6443', 0, -.445, 0, mundo);
  box(W, .3, D, '#6d4c34', 0, -.82, 0, mundo);
  for (let i = 0; i < 60; i++) {
    const lado = i % 2, x = lado ? rnd(-4, 4) : 4.2, z = lado ? 3.2 : rnd(-3, 3);
    bola(rnd(.04, .11), '#b9a47f', x, rnd(-.9, -.3), z, mundo, 0);
  }

  /* ---------- Muro e cerca viva ---------- */
  box(W, .9, .14, '#f4f1e8', 0, .45, -D / 2 + .07, mundo);
  box(W, .09, .2, '#d9c7a0', 0, .93, -D / 2 + .07, mundo);
  box(.14, .9, D - .14, '#f4f1e8', -W / 2 + .07, .45, .07, mundo);
  box(.2, .09, D - .14, '#d9c7a0', -W / 2 + .07, .93, .07, mundo);

  const cerca = [];
  for (let i = 0; i < 13; i++) {
    const g = grupo(mundo, -3.55 + i * .54, 0, -2.77);
    box(.5, .62, .36, i % 2 ? '#2f6b3c' : '#37774a', 0, .31, 0, g);
    const tufos = grupo(g, 0, .62, 0);
    for (let j = 0; j < 4; j++) bola(rnd(.1, .19), '#3f8a4e', rnd(-.2, .2), rnd(0, .14), rnd(-.12, .12), tufos, 0);
    cerca.push(tufos);
  }

  /* ---------- Fachada de casa de praia + pergolado ---------- */
  const casa = grupo(mundo, -2.55, 0, -2.25);
  box(2.7, 1.85, .85, '#f6f2e9', 0, .925, -.4, casa);
  /* telhado inclinado */
  const telhado = box(3.05, .14, 1.4, '#c27b52', 0, 1.92, -.22, casa);
  telhado.rotation.x = .14;
  /* porta de vidro da varanda que brilha à noite */
  const vidroMat = new T.MeshStandardMaterial({
    color: new T.Color('#7eb7c9').convertSRGBToLinear(),
    emissive: new T.Color('#ffb85c').convertSRGBToLinear(),
    emissiveIntensity: .04,
    roughness: .15,
    metalness: .35
  });
  box(1.5, 1.32, .06, '#5c4636', 0, .7, .02, casa);
  mesh(new T.BoxGeometry(1.36, 1.2, .08), vidroMat, 0, .7, .03, casa);
  box(.05, 1.22, .1, '#5c4636', 0, .7, .04, casa);
  /* pergolado de madeira saindo da varanda */
  [-1.2, 1.2].forEach(x => box(.1, 1.68, .1, '#8c613b', x, .84, .85, casa));
  box(2.6, .1, .12, '#8c613b', 0, 1.68, .85, casa);
  for (let i = 0; i < 7; i++) box(.07, .08, 1.0, '#a37248', -1.1 + i * .366, 1.75, .42, casa);
  /* luminária pendente da varanda */
  const lampMat = new T.MeshStandardMaterial({
    color: new T.Color('#fff5dc').convertSRGBToLinear(),
    emissive: new T.Color('#ffcc70').convertSRGBToLinear(),
    emissiveIntensity: .15,
    roughness: .3
  });
  cyl(.015, .015, .28, '#2a2f2c', 0, 1.54, .65, casa, 6);
  mesh(new T.IcosahedronGeometry(.09, 1), lampMat, 0, 1.38, .65, casa);

  /* ---------- Balizadores de iluminação do jardim ---------- */
  const balizadorPos = [[-3.15, 2.35], [-1.35, 1.5], [-.1, 1.65], [3.45, 1.65]];
  balizadorPos.forEach(([x, z]) => {
    const g = grupo(mundo, x, 0, z);
    cyl(.045, .055, .36, '#23302a', 0, .18, 0, g, 8);
    mesh(new T.CylinderGeometry(.042, .042, .1, 8), lampMat, 0, .38, 0, g);
    cyl(.058, .058, .03, '#23302a', 0, .44, 0, g, 8);
  });

  /* ---------- Piscina aprimorada ---------- */
  const pis = { x: 1.55, z: .25, w: 3, d: 2.1 };
  const borda = (w, d, x, z) => box(w, .14, d, '#f6f2e7', x, .07, z, mundo);
  borda(pis.w + .44, .22, pis.x, pis.z - pis.d / 2 - .11);
  borda(pis.w + .44, .22, pis.x, pis.z + pis.d / 2 + .11);
  borda(.22, pis.d, pis.x - pis.w / 2 - .11, pis.z);
  borda(.22, pis.d, pis.x + pis.w / 2 + .11, pis.z);
  box(pis.w, .02, pis.d, '#24859d', pis.x, .012, pis.z, mundo);
  for (let i = 1; i < 10; i++) box(.012, .004, pis.d, '#8fd3df', pis.x - pis.w / 2 + i * .3, .025, pis.z, mundo);

  /* reflexo / caustics suaves no fundo */
  const causticMat = new T.MeshBasicMaterial({ color: 0xb7f4ff, transparent: true, opacity: .22 });
  const caustics = [];
  for (let i = 0; i < 12; i++) {
    const c = new T.Mesh(new T.RingGeometry(.08, .15, 6), causticMat);
    c.rotation.x = -Math.PI / 2;
    c.position.set(pis.x + rnd(-1.15, 1.15), .03, pis.z + rnd(-.75, .75));
    c.userData = { bx: c.position.x, bz: c.position.z, ph: rnd(0, 6.28) };
    mundo.add(c);
    caustics.push(c);
  }

  const aguaG = new T.PlaneGeometry(pis.w, pis.d, 32, 24);
  aguaG.rotateX(-Math.PI / 2);
  const aguaM = new T.MeshStandardMaterial({
    color: 0x2aa9c4,
    emissive: new T.Color('#137a94').convertSRGBToLinear(),
    emissiveIntensity: .05,
    transparent: true,
    opacity: .8,
    roughness: .08,
    metalness: .24,
    flatShading: true
  });
  const agua = new T.Mesh(aguaG, aguaM);
  agua.position.set(pis.x, .085, pis.z);
  agua.receiveShadow = true;
  mundo.add(agua);

  [-.18, .18].forEach(o => {
    cyl(.022, .022, .34, '#cfd6d4', pis.x + pis.w / 2 + .04, .28, pis.z - .5 + o, mundo, 10, { metalness: .5, roughness: .3 });
    box(.3, .035, .035, '#cfd6d4', pis.x + pis.w / 2 - .08, .45, pis.z - .5 + o, mundo, { metalness: .5, roughness: .3 });
  });

  const folhas = [];
  for (let i = 0; i < 14; i++) {
    const f = box(.13, .012, .075, ['#8a7a2e', '#a5672f', '#5d7d34'][i % 3], pis.x + rnd(-1.3, 1.3), .13, pis.z + rnd(-.85, .85), mundo);
    f.rotation.y = rnd(0, 3);
    folhas.push(f);
  }
  const boia = mesh(new T.TorusGeometry(.24, .08, 8, 20), '#c93a5e', pis.x + .6, .15, pis.z + .35, mundo, { roughness: .35 });
  boia.rotation.x = Math.PI / 2;

  /* ---------- Deck e espreguiçadeiras ---------- */
  for (let i = 0; i < 11; i++) box(.27, .07, 1.05, i % 2 ? '#b98a57' : '#ad7f4f', .15 + i * .285, .035, 2.45, mundo);
  [.8, 2.6].forEach(x => {
    const g = grupo(mundo, x, .07, 2.45);
    box(.46, .07, .72, '#fbfcfa', 0, .16, .08, g);
    const e = box(.46, .07, .42, '#fbfcfa', 0, .3, -.4, g);
    e.rotation.x = .75;
    [-.19, .19].forEach(a => [-.3, .35].forEach(b => box(.05, .16, .05, '#7a5a39', a, .07, b, g)));
  });
  cyl(.022, .022, 1.3, '#e8e4d8', 1.7, .7, 2.35, mundo);
  mesh(new T.ConeGeometry(.68, .32, 10), '#d9c7a0', 1.7, 1.45, 2.35, mundo);

  /* ---------- Caminho, vegetação e canteiros ---------- */
  const caminho = [];
  [[-3.5, 2.7], [-2.9, 2.25], [-2.35, 1.75], [-1.75, 1.4], [-1.05, 1.25], [-.5, .85], [-.35, .2]].forEach(([x, z]) => {
    const s = cyl(.24, .26, .05, '#d8d3c4', x, .025, z, mundo, 7);
    s.rotation.y = rnd(0, 3);
    caminho.push(s);
  });

  const palmas = [palmeira(mundo, 3.55, -1.9, 2.5), palmeira(mundo, 2.75, -2.15, 1.8)];
  const copas = [arvore(mundo, -3.55, -1.1, 1.05), arvore(mundo, -.85, -2.15, .82)];
  for (let i = 0; i < 9; i++) bola(rnd(.16, .3), i % 2 ? '#4f9457' : '#3a7444', -3.85 + rnd(-.1, .15), .17, -.8 + i * .36, mundo);
  for (let i = 0; i < 7; i++) {
    const r = bola(rnd(.09, .22), '#b7b6ac', 3.85 + rnd(-.1, .1), .08, -.8 + i * .3, mundo, 0);
    r.scale.y = .65;
  }

  const cores = ['#c93a5e', '#f2b23a', '#fbfcfa', '#e8739a'];
  const canteiro = grupo(mundo, -2.55, 0, .05);
  box(1.5, .09, 1.05, '#5f4330', 0, .045, 0, canteiro);
  for (let i = 0; i < 26; i++) flor(canteiro, rnd(-.65, .65), rnd(-.42, .42), cores[i % 4], rnd(.8, 1.2));

  box(1.3, .07, .75, '#5f4330', -1.45, .035, 2.5, mundo);
  const mudas = [];
  for (let i = 0; i < 8; i++) {
    const m = flor(mundo, -1.95 + (i % 4) * .33, 2.32 + Math.floor(i / 4) * .34, cores[(i + 1) % 4], 1.2);
    mudas.push(m);
  }

  /* ---------- Nuvens suaves ---------- */
  const nuvemMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .95, transparent: true, opacity: .82, flatShading: true });
  const nuvens = [];
  [[-3.2, 4.1, -2.6, 1], [1.4, 4.4, -3.1, .85], [3.6, 3.9, 1.2, .7]].forEach(([x, y, z, s]) => {
    const g = grupo(mundo, x, y, z);
    [[-.45, 0, 0, .42], [0, .14, .05, .56], [.5, -.02, -.05, .44], [.18, -.06, .25, .36]].forEach(([cx, cy, cz, r]) => {
      const m = new T.Mesh(new T.IcosahedronGeometry(r * s, 1), nuvemMat);
      m.position.set(cx * s, cy * s, cz * s);
      g.add(m);
    });
    g.userData = { bx: x, spd: .12 + rnd(0, .08) };
    nuvens.push(g);
  });

  /* ---------- Borboletas (dia) e vaga-lumes (noite) ---------- */
  const borboletas = [];
  ['#f2b23a', '#e8739a', '#fbfcfa', '#5cc6d8'].forEach((corB, i) => {
    const g = grupo(mundo);
    const asaE = box(.09, .01, .06, corB, -.045, 0, 0, g);
    const asaD = box(.09, .01, .06, corB, .045, 0, 0, g);
    asaE.castShadow = asaD.castShadow = false;
    g.userData = { asaE, asaD, ph: i * 1.7, r: .7 + i * .35 };
    borboletas.push(g);
  });

  const vagalumes = [];
  const vagaMat = new T.MeshBasicMaterial({ color: 0xffe484 });
  for (let i = 0; i < 16; i++) {
    const v = new T.Mesh(new T.IcosahedronGeometry(.028, 0), vagaMat);
    v.userData = { x: rnd(-3.6, 3.6), y: rnd(.4, 1.6), z: rnd(-2.2, 2.6), ph: rnd(0, 6.28) };
    v.visible = false;
    mundo.add(v);
    vagalumes.push(v);
  }

  /* ---------- Grama instanciada ---------- */
  const livre = (x, z) =>
    !(x > pis.x - pis.w / 2 - .3 && x < pis.x + pis.w / 2 + .3 && z > pis.z - pis.d / 2 - .3 && z < pis.z + pis.d / 2 + .3) &&
    !(x > -.1 && z > 1.85) &&
    !(x > -3.35 && x < -1.75 && z > -.55 && z < .65) &&
    !(x > -2.15 && x < -.75 && z > 2.05) &&
    !(x < -1.0 && z < -1.2) &&
    !caminho.some(c => Math.hypot(c.position.x - x, c.position.z - z) < .3);

  const tufos = [];
  while (tufos.length < 2600) {
    const x = rnd(-3.95, 4.1), z = rnd(-2.5, 3.1);
    if (livre(x, z)) tufos.push({ x, z, r: rnd(0, 3), h: rnd(.7, 1.35), c: 1 });
  }

  const laminaG = new T.ConeGeometry(.028, .17, 3);
  laminaG.translate(0, .085, 0);
  const grama = new T.InstancedMesh(laminaG, mat('#ffffff').clone(), tufos.length);
  grama.receiveShadow = true;
  mundo.add(grama);

  const obj = new T.Object3D(), cor = new T.Color();
  tufos.forEach((t, i) => grama.setColorAt(i, cor.set(['#5c9c45', '#72b356', '#66a84e'][i % 3]).convertSRGBToLinear()));

  /* ---------- Ferramentas e partículas dos serviços ---------- */
  const maq = cortador(mundo);

  const pragas = [];
  for (let i = 0; i < 12; i++) {
    const g = grupo(mundo);
    bola(.055, i % 2 ? '#c93a5e' : '#2a2f2c', 0, 0, 0, g, 0);
    bola(.033, '#2a2f2c', .06, 0, 0, g, 0);
    pragas.push(g);
  }

  const spray = [];
  for (let i = 0; i < 50; i++) {
    const s = bola(.022, '#dff4f6', 0, 0, 0, mundo, 0);
    s.castShadow = false;
    spray.push(s);
  }

  /* partículas de aparas (grama e poda) e gotas (piscina) */
  const aparas = [];
  for (let i = 0; i < 28; i++) {
    const a = box(.045, .018, .022, i % 2 ? '#5c9c45' : '#80c462', 0, -5, 0, mundo);
    a.castShadow = false;
    a.visible = false;
    aparas.push(a);
  }

  const gotas = [];
  for (let i = 0; i < 20; i++) {
    const g = bola(.024, '#aef0ff', 0, -5, 0, mundo, 0);
    g.castShadow = false;
    g.visible = false;
    gotas.push(g);
  }

  const rede = grupo(mundo);
  mesh(new T.TorusGeometry(.22, .018, 6, 18), '#cfd6d4', 0, 0, 0, rede).rotation.x = Math.PI / 2;
  const cabo = cyl(.018, .018, 1.5, '#cfd6d4', .7, .38, 0, rede);
  cabo.rotation.z = -1.08;

  const tesoura = grupo(mundo);
  [-1, 1].forEach(s => {
    const g = grupo(tesoura);
    box(.55, .045, .07, '#cfd6d4', .27, 0, 0, g);
    box(.34, .06, .09, '#c93a5e', -.17, 0, 0, g);
    g.userData.s = s;
  });

  /* ---------- Clima / Horário (Dia, Pôr do sol, Noite) ---------- */
  const CLIMAS = {
    dia: {
      hemiSky: 0xf6fbff, hemiGnd: 0x6f8a6a, hemiInt: .82,
      solCor: 0xfff1d6, solInt: 1.05, solPos: [6, 10, 5],
      nuvem: 0xffffff, nuvemOp: .82,
      varanda: 0, piscina: 0, caminho: 0,
      vidroEm: .04, lampEm: .15, aguaEm: .04
    },
    tarde: {
      hemiSky: 0xffd1a4, hemiGnd: 0x6c5652, hemiInt: .68,
      solCor: 0xff9d5c, solInt: 1.25, solPos: [9, 4.2, 3],
      nuvem: 0xffd7ba, nuvemOp: .86,
      varanda: .7, piscina: .4, caminho: .6,
      vidroEm: .45, lampEm: .85, aguaEm: .12
    },
    noite: {
      hemiSky: 0x3b5978, hemiGnd: 0x16241f, hemiInt: .48,
      solCor: 0x9ec4ff, solInt: .38, solPos: [-5, 9, -4],
      nuvem: 0x4c6278, nuvemOp: .4,
      varanda: 1.85, piscina: 1.75, caminho: 1.45,
      vidroEm: 1.1, lampEm: 1.9, aguaEm: .38
    }
  };
  let climaAtual = 'dia';
  const cTmp = new T.Color();
  const vTmp = new T.Vector3();

  function setClima(nome) {
    climaAtual = nome;
    palco.dataset.clima = nome;
    document.querySelectorAll('.clima button').forEach(b => b.setAttribute('aria-pressed', b.dataset.clima === nome));
  }
  document.querySelectorAll('.clima button').forEach(b => b.onclick = () => setClima(b.dataset.clima));

  /* ---------- Câmera interativa + foco automático por serviço ---------- */
  const VISTA_PADRAO = { rotY: -.55, pitch: .52, zoom: 1, tx: 0, ty: .1, tz: 0 };
  const VISTAS = {
    grama:      { rotY: -.45, pitch: .56, zoom: .92, tx: 0,     ty: .1,  tz: .2  },
    mensal:     { rotY: -.58, pitch: .50, zoom: 1.0, tx: 0,     ty: .15, tz: 0   },
    podas:      { rotY: -.12, pitch: .48, zoom: .78, tx: -.4,   ty: .45, tz: -1.8 },
    pragas:     { rotY: .32,  pitch: .58, zoom: .72, tx: -2.4,  ty: .25, tz: .1  },
    piscina:    { rotY: -.78, pitch: .56, zoom: .74, tx: 1.55,  ty: .15, tz: .25 },
    plantio:    { rotY: .22,  pitch: .60, zoom: .72, tx: -1.45, ty: .2,  tz: 2.3 },
    paisagismo: { rotY: -.35, pitch: .48, zoom: .86, tx: -.5,   ty: .25, tz: .5  }
  };

  let modo = '', t0 = 0, limpa = 0, tempo = 0, mexeu = 0;
  let alvo = { ...VISTA_PADRAO };
  let atual = { ...VISTA_PADRAO };
  let arrasto = false, ux = 0, uy = 0;
  const olhar = new T.Vector3(0, .1, 0);

  window.Erinaldo.mostrar = id => {
    modo = modo === id ? '' : id;
    t0 = tempo;
    mexeu = tempo;
    tufos.forEach(t => t.c = modo === 'mensal' ? .5 : 1);
    document.querySelectorAll('#modos button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === modo));
    $('legenda').textContent = modo ? S.find(s => s[0] === modo)[3] : 'Toque em um serviço e veja o que ele faz no jardim.';
    alvo = modo ? { ...VISTAS[modo] } : { ...VISTA_PADRAO };
  };

  const clampZoom = z => Math.max(.58, Math.min(1.38, z));
  const clampPitch = p => Math.max(.26, Math.min(1.05, p));

  $('zoom-in').onclick = () => { alvo.zoom = clampZoom(alvo.zoom - .14); mexeu = tempo; };
  $('zoom-out').onclick = () => { alvo.zoom = clampZoom(alvo.zoom + .14); mexeu = tempo; };
  $('cam-reset').onclick = () => { alvo = { ...VISTA_PADRAO }; mexeu = tempo; };

  /* suporte a arraste (giro + inclinação) e pinça (touch) */
  const ponteiros = new Map();
  let distPinca = 0;

  palco.onpointerdown = e => {
    if (e.target.closest('.palco-hud')) return;
    ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ponteiros.size === 1) {
      arrasto = true;
      ux = e.clientX;
      uy = e.clientY;
    } else if (ponteiros.size === 2) {
      arrasto = false;
      const [a, b] = [...ponteiros.values()];
      distPinca = Math.hypot(a.x - b.x, a.y - b.y);
    }
    palco.setPointerCapture(e.pointerId);
  };

  palco.onpointermove = e => {
    if (!ponteiros.has(e.pointerId)) return;
    ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ponteiros.size === 2) {
      const [a, b] = [...ponteiros.values()];
      const nd = Math.hypot(a.x - b.x, a.y - b.y);
      if (distPinca > 0) alvo.zoom = clampZoom(alvo.zoom - (nd - distPinca) * .003);
      distPinca = nd;
      mexeu = tempo;
      return;
    }
    if (arrasto) {
      alvo.rotY = Math.max(-1.6, Math.min(.9, alvo.rotY + (e.clientX - ux) * .0075));
      alvo.pitch = clampPitch(alvo.pitch + (e.clientY - uy) * .005);
      ux = e.clientX;
      uy = e.clientY;
      mexeu = tempo;
    }
  };

  const solta = e => {
    ponteiros.delete(e.pointerId);
    if (ponteiros.size < 2) distPinca = 0;
    if (ponteiros.size === 0) arrasto = false;
  };
  palco.onpointerup = palco.onpointercancel = solta;

  palco.onkeydown = e => {
    if (e.key === 'ArrowLeft')  { e.preventDefault(); alvo.rotY = Math.max(-1.6, alvo.rotY - .18); mexeu = tempo; }
    if (e.key === 'ArrowRight') { e.preventDefault(); alvo.rotY = Math.min(.9, alvo.rotY + .18); mexeu = tempo; }
    if (e.key === 'ArrowUp')    { e.preventDefault(); alvo.pitch = clampPitch(alvo.pitch + .08); mexeu = tempo; }
    if (e.key === 'ArrowDown')  { e.preventDefault(); alvo.pitch = clampPitch(alvo.pitch - .08); mexeu = tempo; }
    if (e.key === '+' || e.key === '=') { e.preventDefault(); alvo.zoom = clampZoom(alvo.zoom - .12); mexeu = tempo; }
    if (e.key === '-')          { e.preventDefault(); alvo.zoom = clampZoom(alvo.zoom + .12); mexeu = tempo; }
    if (e.key === '0')          { e.preventDefault(); alvo = { ...VISTA_PADRAO }; mexeu = tempo; }
  };

  palco.prepend(renderer.domElement);

  let baseDist = 17;
  function medir() {
    const w = palco.clientWidth, h = palco.clientHeight;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    baseDist = Math.max(16.5, 21.5 / cam.aspect);
    cam.updateProjectionMatrix();
  }
  new ResizeObserver(medir).observe(palco);
  medir();

  /* ---------- Loop principal ---------- */
  function quadro(dt) {
    tempo += dt;
    const t = tempo, q = t - t0;
    const k = Math.min(1, dt * 4.5);

    /* interpolação suave do clima/iluminação */
    const cl = CLIMAS[climaAtual];
    hemi.color.lerp(cTmp.set(cl.hemiSky), k);
    hemi.groundColor.lerp(cTmp.set(cl.hemiGnd), k);
    hemi.intensity += (cl.hemiInt - hemi.intensity) * k;
    sol.color.lerp(cTmp.set(cl.solCor), k);
    sol.intensity += (cl.solInt - sol.intensity) * k;
    sol.position.lerp(vTmp.set(...cl.solPos), k);
    nuvemMat.color.lerp(cTmp.set(cl.nuvem), k);
    nuvemMat.opacity += (cl.nuvemOp - nuvemMat.opacity) * k;
    luzVaranda.intensity += (cl.varanda - luzVaranda.intensity) * k;
    luzPiscina.intensity += (cl.piscina - luzPiscina.intensity) * k;
    luzCaminho.intensity += (cl.caminho - luzCaminho.intensity) * k;
    vidroMat.emissiveIntensity += (cl.vidroEm - vidroMat.emissiveIntensity) * k;
    lampMat.emissiveIntensity += (cl.lampEm - lampMat.emissiveIntensity) * k;
    aguaM.emissiveIntensity += (cl.aguaEm - aguaM.emissiveIntensity) * k;

    /* câmera suave com rotação orbital, inclinação, zoom e foco */
    const auto = !calmo && !modo && t - mexeu > 4 ? Math.sin(t * .18) * .16 : 0;
    atual.rotY += (alvo.rotY + auto - atual.rotY) * k;
    atual.pitch += (alvo.pitch - atual.pitch) * k;
    atual.zoom += (alvo.zoom - atual.zoom) * k;
    atual.tx += (alvo.tx - atual.tx) * k;
    atual.ty += (alvo.ty - atual.ty) * k;
    atual.tz += (alvo.tz - atual.tz) * k;

    mundo.rotation.y = atual.rotY;
    const dist = baseDist * atual.zoom;
    const sinP = Math.sin(atual.pitch), cosP = Math.cos(atual.pitch);
    /* rotaciona o ponto alvo junto com o mundo */
    const cosY = Math.cos(atual.rotY), sinY = Math.sin(atual.rotY);
    const wx = atual.tx * cosY + atual.tz * sinY;
    const wz = -atual.tx * sinY + atual.tz * cosY;
    olhar.set(wx, atual.ty, wz);
    cam.position.set(wx, atual.ty + dist * sinP, wz + dist * cosP);
    cam.lookAt(olhar);

    /* nuvens */
    nuvens.forEach(n => {
      if (!calmo) n.position.x = ((n.userData.bx + t * n.userData.spd + 6) % 12) - 6;
    });

    /* borboletas (dia/tarde) e vaga-lumes (noite) */
    const ehNoite = climaAtual === 'noite';
    borboletas.forEach(b => {
      b.visible = !ehNoite;
      if (!b.visible) return;
      const a = t * .65 + b.userData.ph;
      const r = b.userData.r;
      b.position.set(-2.2 + Math.cos(a) * r, .75 + Math.sin(t * 2.3 + b.userData.ph) * .22, .2 + Math.sin(a * 1.3) * r * .8);
      b.rotation.y = -a;
      const bater = calmo ? .3 : Math.sin(t * 18 + b.userData.ph) * .65;
      b.userData.asaE.rotation.z = bater;
      b.userData.asaD.rotation.z = -bater;
    });

    vagalumes.forEach(v => {
      v.visible = ehNoite;
      if (!ehNoite) return;
      const d = v.userData;
      v.position.set(d.x + Math.sin(t * .7 + d.ph) * .35, d.y + Math.sin(t * 1.3 + d.ph) * .2, d.z + Math.cos(t * .6 + d.ph) * .35);
      v.scale.setScalar(.65 + Math.sin(t * 4 + d.ph) * .45);
    });

    /* grama e cortador + aparas voando */
    maq.visible = modo === 'grama';
    let mx = 99, mz = 99, ida = true;
    if (maq.visible) {
      const faixas = 8, u = (q * .85) % faixas, i = Math.floor(u), f = u - i;
      mz = -2.2 + i * .7;
      ida = i % 2 === 0;
      mx = ida ? -3.6 + f * 7.3 : 3.7 - f * 7.3;
      const sobre = (mx > pis.x - pis.w / 2 - .4 && mx < pis.x + pis.w / 2 + .4 && Math.abs(mz - pis.z) < pis.d / 2 + .4) || (mx < -1.0 && mz < -1.2);
      maq.position.set(mx, sobre ? .65 : 0, mz);
      maq.rotation.y = ida ? 0 : Math.PI;
    }

    tufos.forEach((b, i) => {
      if (Math.abs(b.x - mx) < .35 && Math.abs(b.z - mz) < .42) b.c = .4;
      obj.position.set(b.x, 0, b.z);
      obj.rotation.set(0, b.r, calmo ? 0 : Math.sin(t * 1.8 + b.x * 1.7 + b.z) * .14 * b.c);
      obj.scale.set(1, b.h * b.c, 1);
      obj.updateMatrix();
      grama.setMatrixAt(i, obj.matrix);
    });
    grama.instanceMatrix.needsUpdate = true;

    /* partículas de aparas (para grama ou podas) */
    const posTesouraX = -3.55 + Math.min(q / .22, 12) * .54;
    aparas.forEach((a, i) => {
      if (modo === 'grama' && !calmo) {
        a.visible = true;
        const u = (t * 2.2 + i * .17) % 1;
        const dir = ida ? -1 : 1;
        a.position.set(mx + dir * (.25 + u * .75), .12 + Math.sin(u * Math.PI) * .38, mz + Math.sin(i * 3.1) * .25);
        a.rotation.set(u * 5, i, u * 4);
      } else if (modo === 'podas' && q < 3.4 && !calmo) {
        a.visible = true;
        const u = (t * 1.6 + i * .21) % 1;
        a.position.set(posTesouraX + Math.sin(i * 2.7) * .28, .98 - u * .92, -2.65 + Math.cos(i * 1.9) * .22);
        a.rotation.set(u * 6, i, u * 3);
      } else {
        a.visible = false;
      }
    });

    /* água e caustics */
    const p = aguaG.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, calmo ? 0 : Math.sin(x * 4 + t * 2) * .014 + Math.cos(z * 5 + t * 1.6) * .012);
    }
    p.needsUpdate = true;

    const quer = modo === 'piscina' ? Math.min(1, q / 4) : modo === 'mensal' ? 1 : 0;
    limpa += (quer - limpa) * Math.min(1, dt * 2);
    aguaM.color.set(0x4f9b8c).lerp(new T.Color(0x35c4df), limpa).convertSRGBToLinear();
    causticMat.opacity = (.12 + limpa * .2) * (ehNoite ? 1.2 : 1);
    caustics.forEach(c => {
      if (!calmo) {
        c.position.x = c.userData.bx + Math.sin(t * 1.4 + c.userData.ph) * .08;
        c.position.z = c.userData.bz + Math.cos(t * 1.2 + c.userData.ph) * .06;
        c.scale.setScalar(.85 + Math.sin(t * 2 + c.userData.ph) * .25);
      }
    });

    folhas.forEach((f, i) => {
      f.visible = limpa < (i + 1) / 15;
      f.position.y = .11 + (calmo ? 0 : Math.sin(t * 2 + i) * .012);
    });
    rede.visible = modo === 'piscina';
    rede.position.set(pis.x + Math.sin(q * 1.3) * 1.05, .17, pis.z + Math.cos(q * .9) * .65);
    gotas.forEach((g, i) => {
      g.visible = modo === 'piscina' && !calmo;
      if (!g.visible) return;
      const u = (t * 2 + i * .19) % 1;
      const ang = i * 2.1;
      g.position.set(rede.position.x + Math.cos(ang) * u * .35, .14 + Math.sin(u * Math.PI) * .35, rede.position.z + Math.sin(ang) * u * .35);
    });

    boia.position.y = .14 + (calmo ? 0 : Math.sin(t * 1.7) * .02);
    boia.position.x = pis.x + .6 + (calmo ? 0 : Math.sin(t * .4) * .3);

    /* podas */
    const podado = modo === 'podas' || modo === 'mensal';
    cerca.forEach((g, i) => {
      const alvoS = podado && (modo === 'mensal' || q > i * .22) ? .02 : 1;
      g.scale.y += (alvoS - g.scale.y) * Math.min(1, dt * 5);
    });
    copas.forEach(c => {
      const s = c.scale.x + ((podado ? .82 : 1) - c.scale.x) * Math.min(1, dt * 2);
      c.scale.setScalar(s);
    });
    tesoura.visible = modo === 'podas';
    tesoura.position.set(posTesouraX, 1.02, -2.55);
    tesoura.rotation.y = Math.PI / 2;
    tesoura.children.forEach(g => g.rotation.y = g.userData.s * (.15 + Math.abs(Math.sin(t * 7)) * .35));

    /* pragas */
    const some = modo === 'pragas' ? Math.max(0, 1 - q / 4) : modo === 'mensal' ? 0 : 1;
    pragas.forEach((g, i) => {
      const a = t * (.5 + i * .04) + i * 2;
      g.visible = modo === 'pragas' && some * 12 > i;
      g.position.set(-2.55 + Math.cos(a) * (.4 + i % 3 * .22), .42 + Math.sin(t * 3 + i) * .12, .05 + Math.sin(a) * (.3 + i % 4 * .14));
      g.rotation.y = -a;
    });
    spray.forEach((s, i) => {
      s.visible = modo === 'pragas' && q < 6;
      const u = (t * .9 + i * .137) % 1, a = i * 2.4;
      s.position.set(-2.55 + Math.cos(a) * u * .95, 1.15 - u * .95, .05 + Math.sin(a) * u * .7);
    });

    /* plantio e paisagismo */
    mudas.forEach((m, i) => {
      const s = modo === 'plantio' ? Math.max(.01, Math.min(1.5, (q - i * .3) * 1.3)) : 1;
      m.scale.setScalar(s);
    });
    const pg = modo === 'paisagismo';
    caminho.forEach((c, i) => c.position.y = .025 + (pg ? Math.max(0, Math.sin(q * 3 - i * .6)) * .18 : 0));
    canteiro.scale.y = pg ? 1 + Math.sin(q * 3) * .25 : 1;
    palmas.forEach((c, i) => {
      c.rotation.z = calmo ? 0 : Math.sin(t * 1.1 + i * 2) * .035;
      c.scale.setScalar(pg ? 1.1 : 1);
    });

    renderer.render(cena, cam);
  }

  /* ---------- Miniaturas 3D dos serviços ---------- */
  (function () {
    const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(390, 330, false);
    r.outputEncoding = T.sRGBEncoding;
    const c = new T.PerspectiveCamera(28, 390 / 330, .1, 50);
    c.position.set(2.6, 2.3, 3.6);
    c.lookAt(0, .45, 0);

    const luzMini = s => {
      s.add(new T.HemisphereLight(0xffffff, 0x6f8a6a, .85));
      const d = new T.DirectionalLight(0xfff0d6, .95);
      d.position.set(5, 9, 4);
      s.add(d);
    };

    const faz = {
      grama: g => {
        cortador(g).position.x = .2;
        for (let i = 0; i < 70; i++) mesh(laminaG, '#5c9c45', rnd(-.9, .9), 0, rnd(.35, .7), g).scale.set(1.5, rnd(1, 1.8), 1.5);
      },
      mensal: g => {
        box(1.2, 1.05, .14, '#fbfcfa', 0, .6, 0, g);
        box(1.2, .26, .17, '#c93a5e', 0, 1.02, 0, g);
        [-.3, .3].forEach(x => cyl(.04, .04, .24, '#143528', x, 1.17, 0, g));
        for (let i = 0; i < 12; i++) box(.17, .14, .03, i === 6 ? '#3f7d4a' : '#d9c7a0', -.39 + (i % 4) * .26, .7 - Math.floor(i / 4) * .22, .09, g);
      },
      podas: g => {
        bola(.45, '#3f7d4a', -.3, .45, -.2, g);
        [-1, 1].forEach(s => {
          const a = grupo(g, .25, .5, .35);
          a.rotation.z = .6 + s * .32;
          box(.75, .07, .06, '#aeb8b4', .37, 0, s * .03, a);
          box(.45, .1, .1, '#c93a5e', -.25, 0, s * .03, a);
        });
      },
      pragas: g => {
        const f = bola(.8, '#4f9457', 0, .2, 0, g);
        f.scale.set(1.1, .16, .8);
        const j = bola(.36, '#c93a5e', 0, .42, 0, g);
        j.scale.y = .75;
        bola(.17, '#222824', .38, .4, 0, g);
        box(.7, .02, .025, '#222824', -.02, .7, 0, g);
        [[-.12, .17], [.14, -.17], [-.2, -.18]].forEach(([x, z]) => bola(.065, '#222824', x, .65, z, g, 0));
      },
      piscina: g => {
        box(1.6, .22, 1.15, '#f6f2e7', 0, .2, 0, g);
        box(1.3, .03, .85, '#35c4df', 0, .33, 0, g);
        mesh(new T.TorusGeometry(.2, .075, 8, 20), '#c93a5e', .25, .4, 0, g).rotation.x = Math.PI / 2;
        [-.1, .1].forEach(z => cyl(.022, .022, .35, '#8d948f', -.6, .48, z, g));
      },
      plantio: g => {
        cyl(.48, .34, .55, '#b9704a', 0, .28, 0, g, 14);
        cyl(.44, .44, .06, '#5f4330', 0, .56, 0, g, 14);
        cyl(.035, .035, .55, '#2f6b3c', 0, .85, 0, g);
        [-1, 1].forEach(s => {
          const f = bola(.27, '#5aa352', s * .22, 1.0 + s * .06, 0, g);
          f.scale.set(1, .28, .6);
          f.rotation.z = s * .5;
        });
        bola(.14, '#f2b23a', 0, 1.18, 0, g);
      },
      paisagismo: g => {
        cyl(.95, .95, .16, '#6fae55', 0, .08, 0, g, 24);
        const p = grupo(g, -.3, .16, -.2);
        palmeira(p, 0, 0, .95);
        p.scale.setScalar(.72);
        [[.4, .3], [.2, -.4], [.6, -.1]].forEach(([x, z], i) => flor(g, x, z, cores[i], 1.6).position.y = .16);
        [[-.4, .55], [0, .4], [.25, .65]].forEach(([x, z]) => cyl(.13, .13, .04, '#e8e4d8', x, .18, z, g, 7));
      }
    };

    S.forEach(([id]) => {
      const s = new T.Scene();
      luzMini(s);
      faz[id](grupo(s));
      r.render(s, c);
      $('mini-' + id).src = r.domElement.toDataURL();
    });
    r.dispose();
    r.forceContextLoss();
  })();

  let visivel = true, antes = performance.now();
  new IntersectionObserver(e => visivel = e[0].isIntersecting).observe(palco);

  (function loop(agora) {
    requestAnimationFrame(loop);
    const dt = Math.min(.05, ((agora || antes) - antes) / 1000);
    antes = agora || antes;
    if (visivel) quadro(Math.max(0, dt));
  })();
})();

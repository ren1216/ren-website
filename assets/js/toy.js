/* 软糖玩具：软体小熊、3D 渲染与抓取交互
   依赖本地文件 assets/vendor/three.min.js；加载失败或没有 WebGL 时页面会给出提示。 */
(function () {
  'use strict';

  var doc = document;
  var stage = doc.querySelector('[data-toy]');
  if (!stage) return;

  var canvas = stage.querySelector('[data-toy-canvas]');
  var hint = stage.querySelector('[data-toy-hint]');
  var fallback = stage.querySelector('[data-toy-fallback]');
  var wobbleInput = doc.querySelector('[data-toy-wobble]');
  var wobbleOut = doc.querySelector('[data-toy-wobble-out]');
  var pourBtn = doc.querySelector('[data-toy-pour]');

  /* ---------- 依赖或 WebGL 不可用时的提示 ---------- */
  function showFallback(title, text) {
    stage.classList.add('is-fallback');
    if (hint) hint.hidden = true;
    if (fallback) {
      var strong = fallback.querySelector('strong');
      var para = fallback.querySelector('p');
      if (strong && title) strong.textContent = title;
      if (para && text) para.textContent = text;
      fallback.hidden = false;
    }
    if (wobbleInput) wobbleInput.disabled = true;
    if (pourBtn) pourBtn.disabled = true;
  }

  function setHint(text) {
    if (!hint) return;
    if (text) { hint.textContent = text; hint.hidden = false; }
    else { hint.hidden = true; }
  }

  var forced = /[?&]no3d=1(&|$)/.test(window.location.search);
  if (forced || typeof window.THREE === 'undefined') {
    showFallback('3D 组件没能加载出来',
      '这个玩具要用到本地的 three.js 文件（assets/vendor/three.min.js）。请确认它还在 assets/vendor 文件夹里，然后刷新页面。');
    return;
  }

  var THREE = window.THREE;
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
  } catch (err) {
    showFallback('没能开启 3D 画面',
      '当前浏览器或设备没有可用的 WebGL，软糖玩具暂时玩不了。换一个浏览器，或在设置里打开硬件加速后再试试。');
    return;
  }

  /* ---------- 场景 ---------- */
  var BG = 0xFFF4DC;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(BG, 1);

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 14, 30);

  var camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);

  function makeTableTexture() {
    var c = doc.createElement('canvas');
    c.width = 512; c.height = 512;
    var g = c.getContext('2d');
    var grad = g.createRadialGradient(256, 256, 20, 256, 256, 256);
    grad.addColorStop(0, '#FFE58F');
    grad.addColorStop(0.55, '#FFD872');
    grad.addColorStop(1, '#FFC95E');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);
    return new THREE.CanvasTexture(c);
  }

  function makeShadowTexture() {
    var c = doc.createElement('canvas');
    c.width = 128; c.height = 128;
    var g = c.getContext('2d');
    var grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(176,102,20,0.55)');
    grad.addColorStop(0.6, 'rgba(176,102,20,0.2)');
    grad.addColorStop(1, 'rgba(176,102,20,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  var table = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 36),
    new THREE.MeshBasicMaterial({ map: makeTableTexture() })
  );
  table.rotation.x = -Math.PI / 2;
  scene.add(table);

  /* 背景里的吉祥物：图片内嵌成数据地址（assets/js/toy-mascot.js），双击打开也能显示 */
  if (window.__toyMascot) {
    new THREE.TextureLoader().load(window.__toyMascot, function (tex) {
      var h = 3.3, w = h * tex.image.width / tex.image.height;
      var backdrop = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.82, depthWrite: false, fog: false })
      );
      backdrop.position.set(0, h / 2 - 0.05, -3.6);
      backdrop.renderOrder = -1;
      scene.add(backdrop);
      /* 吉祥物脚下的一小块影子，让它像是站在桌面上 */
      var mark = new THREE.Mesh(
        new THREE.CircleGeometry(1, 40),
        new THREE.MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, depthWrite: false, opacity: 0.5, fog: false })
      );
      mark.rotation.x = -Math.PI / 2;
      mark.position.set(0, 0.02, -3.5);
      mark.scale.set(w * 0.36, w * 0.13, 1);
      mark.renderOrder = -1;
      scene.add(mark);
    });
  }

  var shadowTex = makeShadowTexture();
  var shadowGeo = new THREE.CircleGeometry(1, 40);
  var sphereGeo = new THREE.SphereGeometry(1, 40, 28);

  /* ---------- 软糖材质：厚处颜色更深，逆光时透亮 ---------- */
  var LIGHT_DIR = new THREE.Vector3(0.35, 0.8, 0.55).normalize();
  var BACK_DIR = new THREE.Vector3(-0.2, 0.45, -0.85).normalize();
  /* 五种软糖颜色：红、橙、黄、绿、透明；薄处用 thin，厚处用 deep */
  var COLORS = [
    { key: 'red', thin: 0xFF9A8C, deep: 0xD42A2A, rim: 0xFFD9D2, alpha: 1 },
    { key: 'orange', thin: 0xFFC46B, deep: 0xF07A0C, rim: 0xFFE9C4, alpha: 1 },
    { key: 'yellow', thin: 0xFFE060, deep: 0xE58E0C, rim: 0xFFF4BE, alpha: 1 },
    { key: 'green', thin: 0xC8F07C, deep: 0x3E9B2F, rim: 0xECFFD0, alpha: 1 },
    { key: 'clear', thin: 0xFFFFFF, deep: 0xFFE9BF, rim: 0xFFFFFF, alpha: 0.42 }
  ];

  var VERT = [
    'varying vec3 vNormalV;',
    'varying vec3 vPosV;',
    'void main(){',
    '  vNormalV = normalize(normalMatrix * normal);',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
    '  vPosV = mv.xyz;',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var FRAG = [
    'uniform float uThick;',
    'uniform float uAlpha;',
    'uniform vec3 uThin;',
    'uniform vec3 uDeep;',
    'uniform vec3 uRim;',
    'uniform vec3 uLightDir;',
    'uniform vec3 uBackDir;',
    'varying vec3 vNormalV;',
    'varying vec3 vPosV;',
    'void main(){',
    '  vec3 N = normalize(vNormalV);',
    '  vec3 V = normalize(-vPosV);',
    '  vec3 L = normalize((viewMatrix * vec4(uLightDir, 0.0)).xyz);',
    '  vec3 B = normalize((viewMatrix * vec4(uBackDir, 0.0)).xyz);',
    '  float ndv = clamp(dot(N, V), 0.0, 1.0);',
    '  float wrap = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);',
    '  float thick = clamp(uThick * (0.5 + 0.5 * ndv), 0.0, 1.0);',
    '  vec3 base = mix(uThin, uDeep, thick);',
    '  vec3 col = base * (0.62 + 0.5 * wrap);',
    '  float back = pow(clamp(dot(V, -B) * 0.5 + 0.5, 0.0, 1.0), 2.0);',
    '  col += vec3(1.0, 0.88, 0.5) * back * (0.34 - 0.2 * thick);',
    '  float fres = pow(1.0 - ndv, 2.6);',
    '  col += uRim * fres * 0.3;',
    '  vec3 H = normalize(L + V);',
    '  float spec = pow(clamp(dot(N, H), 0.0, 1.0), 46.0);',
    '  col += vec3(1.0) * spec * 0.5;',
    '  float a = uAlpha >= 0.999 ? 1.0 : clamp(uAlpha * (0.7 + 0.55 * thick), 0.0, 1.0);',
    '  gl_FragColor = vec4(col, a);',
    '}'
  ].join('\n');

  function makeGummy(thick, ci) {
    var c = COLORS[ci];
    var mat = new THREE.ShaderMaterial({
      uniforms: {
        uThick: { value: thick },
        uThin: { value: new THREE.Color(c.thin) },
        uDeep: { value: new THREE.Color(c.deep) },
        uRim: { value: new THREE.Color(c.rim) },
        uLightDir: { value: LIGHT_DIR },
        uBackDir: { value: BACK_DIR },
        uAlpha: { value: c.alpha }
      },
      vertexShader: VERT,
      fragmentShader: FRAG
    });
    if (c.alpha < 1) mat.transparent = true;
    return mat;
  }

  var eyeRingMat = new THREE.MeshBasicMaterial({ color: 0xEDF0C2 });
  var eyePupilMat = new THREE.MeshBasicMaterial({ color: 0x191919 });
  var eyeShineMat = new THREE.MeshBasicMaterial({ color: 0xFFFFFF });
  var smileMat = new THREE.MeshBasicMaterial({ color: 0x7A4A12 });
  var noseMat = new THREE.MeshBasicMaterial({ color: 0x5C3A1A });
  var smileGeo = new THREE.TorusGeometry(0.2, 0.022, 8, 24, 0.95);

  function decorateHead(headMesh, ci) {
    [-1, 1].forEach(function (side) {
      var ring = new THREE.Mesh(sphereGeo, eyeRingMat);
      ring.position.set(0.34 * side, 0.24, 0.9);
      ring.scale.set(0.26, 0.31, 0.1);
      headMesh.add(ring);
      var pupil = new THREE.Mesh(sphereGeo, eyePupilMat);
      pupil.position.set(0.34 * side, 0.24, 0.93);
      pupil.scale.set(0.18, 0.23, 0.08);
      headMesh.add(pupil);
      var shine = new THREE.Mesh(sphereGeo, eyeShineMat);
      shine.position.set(0.34 * side + 0.07, 0.31, 0.99);
      shine.scale.set(0.05, 0.06, 0.03);
      headMesh.add(shine);
    });
    var snout = new THREE.Mesh(sphereGeo, makeGummy(0.3, ci));
    snout.position.set(0, -0.18, 0.84);
    snout.scale.set(0.42, 0.3, 0.3);
    headMesh.add(snout);
    var nose = new THREE.Mesh(sphereGeo, noseMat);
    nose.position.set(0, -0.1, 1.12);
    nose.scale.set(0.13, 0.09, 0.06);
    headMesh.add(nose);
    var smile = new THREE.Mesh(smileGeo, smileMat);
    smile.position.set(0, -0.34, 0.96);
    smile.rotation.z = -(Math.PI / 2 + 0.95 / 2);
    headMesh.add(smile);
  }

  /* ---------- 小熊的骨架：身体、头、两只耳朵、两只手、两条腿 ---------- */
  var BODY = 0, HEAD = 1, EARL = 2, EARR = 3, ARML = 4, ARMR = 5, LEGL = 6, LEGR = 7;
  var PARTS = [
    { key: 'body', r: 0.5, x: 0, y: 0.54, z: 0 },
    { key: 'head', r: 0.46, x: 0, y: 1.2, z: 0 },
    { key: 'earL', r: 0.19, x: -0.38, y: 1.6, z: 0 },
    { key: 'earR', r: 0.19, x: 0.38, y: 1.6, z: 0 },
    { key: 'armL', r: 0.17, x: -0.55, y: 0.7, z: 0.06 },
    { key: 'armR', r: 0.17, x: 0.55, y: 0.7, z: 0.06 },
    { key: 'legL', r: 0.19, x: -0.27, y: 0.19, z: 0 },
    { key: 'legR', r: 0.19, x: 0.27, y: 0.19, z: 0 }
  ];
  function restLen(a, b) {
    var A = PARTS[a], B = PARTS[b];
    return Math.sqrt((A.x - B.x) * (A.x - B.x) + (A.y - B.y) * (A.y - B.y) + (A.z - B.z) * (A.z - B.z));
  }
  var REST_UP = restLen(BODY, HEAD);
  var REST_RIGHT = restLen(ARML, ARMR);
  var REST_ARM = restLen(BODY, ARML);
  var REST_LEG = restLen(BODY, LEGL);
  var REST_EAR = restLen(HEAD, EARL);
  var LIMB_THICK = [0.45, 0.45, 0.5, 0.5, 0.5, 0.5];
  /* 耳朵长在头上，手脚长在身体上 */
  function anchorOf(i) { return (i === EARL || i === EARR) ? PARTS[HEAD] : PARTS[BODY]; }
  var POSE_OFFSET = PARTS.map(function (d, i) {
    var base = anchorOf(i);
    return { x: d.x - base.x, y: d.y - base.y, z: d.z - base.z };
  });

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function Mascot(x, y, z, rotY, ci) {
    var cos = Math.cos(rotY), sin = Math.sin(rotY);
    var i, j;
    this.parts = [];
    this.links = [];
    this.squash = 0;
    for (i = 0; i < PARTS.length; i++) {
      var d = PARTS[i];
      this.parts.push({
        x: x + d.x * cos + d.z * sin,
        y: y + d.y,
        z: z - d.x * sin + d.z * cos,
        vx: 0, vy: 0, vz: 0,
        r: d.r,
        m: 0.35 + d.r,
        key: d.key
      });
    }
    for (i = 0; i < PARTS.length; i++) {
      for (j = i + 1; j < PARTS.length; j++) {
        var A = PARTS[i], B = PARTS[j];
        this.links.push({
          a: i, b: j,
          rest: Math.sqrt((A.x - B.x) * (A.x - B.x) + (A.y - B.y) * (A.y - B.y) + (A.z - B.z) * (A.z - B.z))
        });
      }
    }

    this.colorIndex = ci;
    this.bodyMat = makeGummy(1, ci);
    this.headMat = makeGummy(0.85, ci);
    this.limbMats = [];
    this.limbMeshes = [];
    for (i = 2; i < PARTS.length; i++) {
      var lm = makeGummy(LIMB_THICK[i - 2], ci);
      this.limbMats.push(lm);
      this.limbMeshes.push(new THREE.Mesh(sphereGeo, lm));
    }
    this.bodyMesh = new THREE.Mesh(sphereGeo, this.bodyMat);
    this.headMesh = new THREE.Mesh(sphereGeo, this.headMat);
    decorateHead(this.headMesh, ci);
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex, transparent: true, depthWrite: false, opacity: 0.9
    });
    this.shadow = new THREE.Mesh(shadowGeo, this.shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.group = new THREE.Group();
    this.group.add(this.bodyMesh, this.headMesh);
    for (i = 0; i < this.limbMeshes.length; i++) this.group.add(this.limbMeshes[i]);
    this.group.add(this.shadow);
    scene.add(this.group);
  }

  var _up = new THREE.Vector3(), _right = new THREE.Vector3(), _fwd = new THREE.Vector3();
  var _basis = new THREE.Matrix4(), _quat = new THREE.Quaternion(), _dir = new THREE.Vector3();
  var Y_AXIS = new THREE.Vector3(0, 1, 0);

  Mascot.prototype.sync = function () {
    var P = this.parts, i;
    var body = P[BODY], head = P[HEAD];

    _up.set(head.x - body.x, head.y - body.y, head.z - body.z);
    var lenUp = _up.length();
    if (lenUp < 1e-4) { _up.set(0, 1, 0); lenUp = 1e-4; }
    else { _up.multiplyScalar(1 / lenUp); }

    _right.set(P[ARMR].x - P[ARML].x, P[ARMR].y - P[ARML].y, P[ARMR].z - P[ARML].z);
    var lenRight = _right.length();
    _right.addScaledVector(_up, -_right.dot(_up));
    if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0).addScaledVector(_up, -_up.x);
    _right.normalize();
    _fwd.crossVectors(_right, _up).normalize();
    _quat.setFromRotationMatrix(_basis.makeBasis(_right, _up, _fwd));

    var sUp = clamp(lenUp / REST_UP, 0.55, 1.9);
    var sRight = clamp(lenRight / REST_RIGHT, 0.6, 1.7);
    var sq = this.squash;
    var vUp = sUp * (1 - sq * 0.75);
    var vRight = sRight * (1 + sq * 0.4);
    var vFwd = clamp(1 / Math.sqrt(Math.max(0.25, vUp * vRight)), 0.6, 1.7);
    var area = vUp * vRight;

    this.bodyMesh.position.set(body.x, body.y, body.z);
    this.bodyMesh.quaternion.copy(_quat);
    this.bodyMesh.scale.set(body.r * vRight, body.r * 0.98 * vUp, body.r * 0.9 * vFwd);
    this.bodyMat.uniforms.uThick.value = clamp(1 / area, 0.25, 1);

    this.headMesh.position.set(head.x, head.y, head.z);
    this.headMesh.quaternion.copy(_quat);
    this.headMesh.scale.set(head.r * 0.95 * vRight, head.r * 1.12 * vUp, head.r * 0.95 * vFwd);
    this.headMat.uniforms.uThick.value = clamp(0.85 / area, 0.2, 1);

    for (i = 2; i < P.length; i++) {
      var p = P[i];
      var isEar = (i === EARL || i === EARR);
      var ax = isEar ? head.x : body.x, ay = isEar ? head.y : body.y, az = isEar ? head.z : body.z;
      var dx = p.x - ax, dy = p.y - ay, dz = p.z - az;
      var L = Math.sqrt(dx * dx + dy * dy + dz * dz);
      var mesh = this.limbMeshes[i - 2];
      var inner = (isEar ? head.r : body.r) * 0.75;
      var span = Math.max(0, L - inner);
      var ux = 0, uy = 1, uz = 0;
      if (L > 1e-4) { ux = dx / L; uy = dy / L; uz = dz / L; }
      var mid = inner + span / 2;
      mesh.position.set(ax + ux * mid, ay + uy * mid, az + uz * mid);
      mesh.quaternion.setFromUnitVectors(Y_AXIS, _dir.set(ux, uy, uz));
      mesh.scale.set(p.r, Math.max(p.r, span / 2 + p.r * 0.6), p.r);
      var rest = isEar ? REST_EAR : (i <= ARMR ? REST_ARM : REST_LEG);
      var stretch = L / rest;
      this.limbMats[i - 2].uniforms.uThick.value = clamp(LIMB_THICK[i - 2] / Math.pow(stretch, 1.2), 0.15, 1);
    }

    var cx = (body.x + head.x) / 2, cz = (body.z + head.z) / 2;
    var spread = Math.max(0.85, Math.abs(P[ARMR].x - P[ARML].x) * 0.55 + 0.5);
    var hgt = (body.y + head.y) / 2;
    this.shadow.position.set(cx, 0.02, cz);
    this.shadow.scale.set(spread, spread * 0.72, 1);
    this.shadowMat.opacity = clamp(0.95 - hgt * 0.11, 0.25, 0.95);
  };

  /* ---------- 物理 ---------- */
  var GRAVITY = -15;
  var POSE_K = 75;
  var SUBSTEPS = 4;
  var MAX_STRETCH = 2.3;
  var STICK = 0.7;
  var MAX_MASCOTS = 12;
  var stiffness = 400, springDamp = 6, linDamp = 1.8;
  var wallX = 3.5, wallZBack = -1.9, wallZFront = 2.0;
  var spawnHalfX = 2.2;

  var mascots = [];
  var grab = null;

  /* 调试统计（仅地址带 ?debug=1 时启用） */
  var dbg = { enabled: false, frames: 0, maxGap: 0, peakStretch: 0, peakSquash: 0, grabs: 0, releases: [] };

  function isGrabbed(m, i) {
    return grab !== null && grab.mascot === m && grab.idx === i;
  }

  function collide() {
    var n = mascots.length;
    for (var a = 0; a < n; a++) {
      var A = mascots[a], pa = A.parts;
      for (var b = a + 1; b < n; b++) {
        var B = mascots[b], pb = B.parts;
        for (var i = 0; i < pa.length; i++) {
          var p = pa[i];
          for (var j = 0; j < pb.length; j++) {
            var q = pb[j];
            var dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
            var rr = p.r + q.r;
            var d2 = dx * dx + dy * dy + dz * dz;
            if (d2 >= rr * rr || d2 < 1e-8) continue;
            var d = Math.sqrt(d2);
            var nx = dx / d, ny = dy / d, nz = dz / d;
            var pen = rr - d;
            var ip = isGrabbed(A, i) ? 0 : 1 / p.m;
            var iq = isGrabbed(B, j) ? 0 : 1 / q.m;
            var sum = ip + iq;
            if (sum <= 0) continue;
            p.x -= nx * pen * (ip / sum); p.y -= ny * pen * (ip / sum); p.z -= nz * pen * (ip / sum);
            q.x += nx * pen * (iq / sum); q.y += ny * pen * (iq / sum); q.z += nz * pen * (iq / sum);
            var rvx = q.vx - p.vx, rvy = q.vy - p.vy, rvz = q.vz - p.vz;
            var rv = rvx * nx + rvy * ny + rvz * nz;
            if (rv < 0) {
              var imp = -0.4 * rv / sum;
              p.vx -= nx * imp * ip; p.vy -= ny * imp * ip; p.vz -= nz * imp * ip;
              q.vx += nx * imp * iq; q.vy += ny * imp * iq; q.vz += nz * imp * iq;
            }
            /* 软糖之间有点黏：削减切向相对速度，这样叠在一起不会马上滑下去 */
            var tx = rvx - rv * nx, ty = rvy - rv * ny, tz = rvz - rv * nz;
            var fa = STICK * ip / sum, fb = STICK * iq / sum;
            p.vx += tx * fa; p.vy += ty * fa; p.vz += tz * fa;
            q.vx -= tx * fb; q.vy -= ty * fb; q.vz -= tz * fb;
            var hit = Math.min(0.38, pen * 3);
            if (hit > A.squash) A.squash = hit;
            if (hit > B.squash) B.squash = hit;
          }
        }
      }
    }
  }

  function stepPhysics(dtFrame) {
    var dt = dtFrame / SUBSTEPS;
    var s, k, i, j, m;
    for (s = 0; s < SUBSTEPS; s++) {
      for (k = 0; k < mascots.length; k++) {
        m = mascots[k];
        var parts = m.parts;
        var damp = Math.max(0, 1 - linDamp * dt);
        for (i = 0; i < parts.length; i++) {
          if (isGrabbed(m, i)) continue;
          var p = parts[i];
          p.vy += GRAVITY * dt;
          p.vx *= damp; p.vy *= damp; p.vz *= damp;
        }
        /* 姿态回正：头回到身体正上方、四肢回到身体两侧，被撞倒或抛出后能自己站直 */
        var hd = parts[HEAD], bd = parts[BODY];
        var pk = POSE_K * dt;
        if (!isGrabbed(m, HEAD)) {
          hd.vx += (bd.x - hd.x) * pk;
          hd.vy += (bd.y + REST_UP - hd.y) * pk;
          hd.vz += (bd.z - hd.z) * pk;
        }
        for (i = 2; i < parts.length; i++) {
          if (isGrabbed(m, i)) continue;
          var lp = parts[i], off = POSE_OFFSET[i];
          var an = (i === EARL || i === EARR) ? hd : bd;
          lp.vx += (an.x + off.x - lp.x) * pk;
          lp.vy += (an.y + off.y - lp.y) * pk;
          lp.vz += (an.z + off.z - lp.z) * pk;
        }
        var links = m.links;
        for (j = 0; j < links.length; j++) {
          var L = links[j];
          var pa = parts[L.a], pb = parts[L.b];
          var dx = pb.x - pa.x, dy = pb.y - pa.y, dz = pb.z - pa.z;
          var len = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (len < 1e-5) continue;
          var nx = dx / len, ny = dy / len, nz = dz / len;
          var rel = (pb.vx - pa.vx) * nx + (pb.vy - pa.vy) * ny + (pb.vz - pa.vz) * nz;
          var force = stiffness * (len - L.rest) + springDamp * rel;
          if (!isGrabbed(m, L.a)) {
            var ia = force / pa.m * dt;
            pa.vx += nx * ia; pa.vy += ny * ia; pa.vz += nz * ia;
          }
          if (!isGrabbed(m, L.b)) {
            var ib = force / pb.m * dt;
            pb.vx -= nx * ib; pb.vy -= ny * ib; pb.vz -= nz * ib;
          }
        }
        for (i = 0; i < parts.length; i++) {
          if (isGrabbed(m, i)) continue;
          var q = parts[i];
          q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        }
      }

      if (grab) {
        var g = grab.mascot.parts[grab.idx];
        var t = (s + 1) / SUBSTEPS;
        g.x = grab.prev.x + (grab.target.x - grab.prev.x) * t;
        g.y = grab.prev.y + (grab.target.y - grab.prev.y) * t;
        g.z = grab.prev.z + (grab.target.z - grab.prev.z) * t;
        g.vx = (grab.target.x - grab.prev.x) / dtFrame;
        g.vy = (grab.target.y - grab.prev.y) / dtFrame;
        g.vz = (grab.target.z - grab.prev.z) / dtFrame;
      }

      for (k = 0; k < mascots.length; k++) {
        m = mascots[k];
        var ps = m.parts, ls = m.links;
        for (j = 0; j < ls.length; j++) {
          var lk = ls[j];
          var A = ps[lk.a], B = ps[lk.b];
          var ex = B.x - A.x, ey = B.y - A.y, ez = B.z - A.z;
          var l2 = Math.sqrt(ex * ex + ey * ey + ez * ez);
          var limit = lk.rest * MAX_STRETCH;
          if (l2 <= limit || l2 < 1e-5) continue;
          var over = l2 - limit;
          var ux = ex / l2, uy = ey / l2, uz = ez / l2;
          var ga = isGrabbed(m, lk.a), gb = isGrabbed(m, lk.b);
          if (ga && gb) continue;
          var wa = ga ? 0 : (gb ? 1 : (1 / A.m) / (1 / A.m + 1 / B.m));
          var wb = gb ? 0 : (ga ? 1 : 1 - wa);
          A.x += ux * over * wa; A.y += uy * over * wa; A.z += uz * over * wa;
          B.x -= ux * over * wb; B.y -= uy * over * wb; B.z -= uz * over * wb;
        }
        var fr = Math.max(0, 1 - 5 * dt);
        for (i = 0; i < ps.length; i++) {
          if (isGrabbed(m, i)) continue;
          var w = ps[i];
          if (w.y < w.r) {
            w.y = w.r;
            if (w.vy < 0) w.vy = -w.vy * 0.3;
            w.vx *= fr; w.vz *= fr;
          }
          if (w.x < -wallX + w.r) { w.x = -wallX + w.r; if (w.vx < 0) w.vx = -w.vx * 0.3; }
          else if (w.x > wallX - w.r) { w.x = wallX - w.r; if (w.vx > 0) w.vx = -w.vx * 0.3; }
          if (w.z < wallZBack + w.r) { w.z = wallZBack + w.r; if (w.vz < 0) w.vz = -w.vz * 0.3; }
          else if (w.z > wallZFront - w.r) { w.z = wallZFront - w.r; if (w.vz > 0) w.vz = -w.vz * 0.3; }
        }
      }

      collide();
    }

    if (grab) grab.prev.copy(grab.target);

    var decay = Math.exp(-dtFrame * 7);
    for (k = 0; k < mascots.length; k++) mascots[k].squash *= decay;
  }

  /* ---------- 倒出来 ---------- */
  var spawnQueue = [];
  var spawnCount = 0;

  function refreshPourButton() {
    if (!pourBtn) return;
    var full = mascots.length + spawnQueue.length >= MAX_MASCOTS;
    pourBtn.disabled = full;
    pourBtn.textContent = full ? '桌面倒满啦' : '再倒一把';
  }

  function pour(count) {
    var room = MAX_MASCOTS - mascots.length - spawnQueue.length;
    var n = Math.max(0, Math.min(count, room));
    for (var i = 0; i < n; i++) spawnQueue.push({ wait: i * 0.17 });
    refreshPourButton();
    return n;
  }

  function spawnOne() {
    var x = (Math.random() * 2 - 1) * spawnHalfX;
    var z = (Math.random() * 2 - 1) * 0.9;
    var m = new Mascot(x, 7.2 + Math.random() * 1.2, z, Math.random() * Math.PI * 2, spawnCount % COLORS.length);
    spawnCount += 1;
    for (var i = 0; i < m.parts.length; i++) {
      m.parts[i].vx = (Math.random() * 2 - 1) * 0.8;
      m.parts[i].vy = -1.5;
      m.parts[i].vz = (Math.random() * 2 - 1) * 0.5;
    }
    mascots.push(m);
    refreshPourButton();
  }

  function updateSpawns(dt) {
    if (!spawnQueue.length) return;
    for (var i = 0; i < spawnQueue.length; i++) spawnQueue[i].wait -= dt;
    while (spawnQueue.length && spawnQueue[0].wait <= 0) {
      spawnQueue.shift();
      spawnOne();
    }
  }

  /* ---------- 晃动程度 ---------- */
  var wobble = 0.55;

  function applyWobble() {
    stiffness = 620 - 380 * wobble;
    springDamp = 10 - 6.5 * wobble;
    linDamp = 3.2 - 2.4 * wobble;
    if (wobbleOut) wobbleOut.textContent = Math.round(wobble * 100) + '%';
  }

  function poke() {
    for (var k = 0; k < mascots.length; k++) {
      var parts = mascots[k].parts;
      for (var i = 0; i < parts.length; i++) {
        parts[i].vx += (Math.random() * 2 - 1) * 1.5;
        parts[i].vy += 2.4 + Math.random() * 1.2;
        parts[i].vz += (Math.random() * 2 - 1) * 0.8;
      }
    }
  }

  if (wobbleInput) {
    wobble = clamp(Number(wobbleInput.value) / 100, 0, 1);
    wobbleInput.addEventListener('input', function () {
      wobble = clamp(Number(wobbleInput.value) / 100, 0, 1);
      applyWobble();
      poke();
    });
  }
  applyWobble();

  /* ---------- 抓取 ---------- */
  var raycaster = new THREE.Raycaster();
  var ndc = new THREE.Vector2();
  var dragPlane = new THREE.Plane();
  var hitPoint = new THREE.Vector3();
  var tmp = new THREE.Vector3();
  var camDir = new THREE.Vector3();

  function setRay(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
  }

  function pickPart(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    var px = clientX - rect.left, py = clientY - rect.top;
    var focal = (rect.height / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    var best = null, bestScore = 1e9;
    for (var k = 0; k < mascots.length; k++) {
      var parts = mascots[k].parts;
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        tmp.set(p.x, p.y, p.z);
        var dist = tmp.distanceTo(camera.position);
        tmp.project(camera);
        var sx = (tmp.x * 0.5 + 0.5) * rect.width;
        var sy = (-tmp.y * 0.5 + 0.5) * rect.height;
        var sr = (p.r / dist) * focal;
        var score = Math.sqrt((sx - px) * (sx - px) + (sy - py) * (sy - py)) - sr;
        if (score < 8 && score < bestScore) { best = { mascot: mascots[k], idx: i }; bestScore = score; }
      }
    }
    return best;
  }

  function onDown(e) {
    if (e.button !== undefined && e.button > 0) return;
    var hit = pickPart(e.clientX, e.clientY);
    if (!hit) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    var p = hit.mascot.parts[hit.idx];
    camera.getWorldDirection(camDir);
    dragPlane.setFromNormalAndCoplanarPoint(camDir, tmp.set(p.x, p.y, p.z));
    setRay(e.clientX, e.clientY);
    if (!raycaster.ray.intersectPlane(dragPlane, hitPoint)) hitPoint.set(p.x, p.y, p.z);
    grab = {
      mascot: hit.mascot,
      idx: hit.idx,
      off: new THREE.Vector3(p.x - hitPoint.x, p.y - hitPoint.y, p.z - hitPoint.z),
      target: new THREE.Vector3(p.x, p.y, p.z),
      prev: new THREE.Vector3(p.x, p.y, p.z),
      samples: [],
      pointerId: e.pointerId
    };
    canvas.classList.add('is-grabbing');
    if (dbg.enabled) { dbg.grabs += 1; dbg.lastGrabKey = p.key; }
  }

  function onMove(e) {
    if (!grab) return;
    setRay(e.clientX, e.clientY);
    if (!raycaster.ray.intersectPlane(dragPlane, hitPoint)) return;
    grab.target.set(
      clamp(hitPoint.x + grab.off.x, -wallX - 0.6, wallX + 0.6),
      clamp(hitPoint.y + grab.off.y, 0.12, 7.5),
      clamp(hitPoint.z + grab.off.z, wallZBack - 0.4, wallZFront + 0.4)
    );
    var now = performance.now();
    grab.samples.push({ t: now, x: grab.target.x, y: grab.target.y, z: grab.target.z });
    while (grab.samples.length > 12) grab.samples.shift();
  }

  function onUp(e) {
    if (!grab) return;
    var m = grab.mascot, idx = grab.idx;
    var now = performance.now();
    var throwSpeed = 0;
    var first = grab.samples[0];
    for (var i = 0; i < grab.samples.length; i++) {
      if (now - grab.samples[i].t <= 140) { first = grab.samples[i]; break; }
    }
    if (first && now - first.t > 8) {
      var span = (now - first.t) / 1000;
      var vx = (grab.target.x - first.x) / span;
      var vy = (grab.target.y - first.y) / span;
      var vz = (grab.target.z - first.z) / span;
      var speed = Math.sqrt(vx * vx + vy * vy + vz * vz);
      var maxSpeed = 16;
      if (speed > maxSpeed) { var sc = maxSpeed / speed; vx *= sc; vy *= sc; vz *= sc; }
      throwSpeed = Math.min(speed, maxSpeed);
      for (var k = 0; k < m.parts.length; k++) {
        var p = m.parts[k];
        var w = k === idx ? 1 : 0.6;
        p.vx = p.vx * (1 - w) + vx * w;
        p.vy = p.vy * (1 - w) + vy * w;
        p.vz = p.vz * (1 - w) + vz * w;
      }
    }
    try { canvas.releasePointerCapture(grab.pointerId); } catch (err) { /* 忽略 */ }
    grab = null;
    canvas.classList.remove('is-grabbing');
    if (dbg.enabled) dbg.releases.push({ key: m.parts[idx].key, speed: Math.round(throwSpeed * 100) / 100 });
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('dragstart', function (e) { e.preventDefault(); });

  if (pourBtn) {
    pourBtn.addEventListener('click', function () {
      var added = pour(3);
      if (!added) {
        setHint('桌面倒满啦，先把多的请出去再倒～');
        window.setTimeout(function () { setHint(''); }, 1800);
      }
    });
  }

  /* ---------- 画面尺寸 ---------- */
  function fitCamera() {
    var w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    var halfW = w < 640 ? 2.7 : 3.6;
    var vHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    var need = halfW / (vHalf * camera.aspect);
    var dist = Math.max(9.2, need);
    camera.position.set(0, 1.05 + dist * 0.26, dist * 0.965);
    camera.lookAt(0, 1.05, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    wallX = halfW + 0.15;
    spawnHalfX = Math.max(1.1, halfW - 1.4);
  }

  fitCamera();
  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      fitCamera();
      renderer.render(scene, camera);
    }).observe(stage);
  } else {
    window.addEventListener('resize', function () {
      fitCamera();
      renderer.render(scene, camera);
    });
  }

  /* ---------- 主循环 ---------- */
  var last = performance.now();
  var hintTimer = 0;

  function frame(now) {
    var gap = now - last;
    var dt = Math.min(0.033, gap / 1000);
    last = now;
    if (dbg.enabled) { dbg.frames += 1; if (gap > dbg.maxGap) dbg.maxGap = gap; }
    if (dt > 0) {
      updateSpawns(dt);
      stepPhysics(dt);
    }
    if (dbg.enabled) {
      for (var d = 0; d < mascots.length; d++) {
        var dm = mascots[d];
        if (dm.squash > dbg.peakSquash) dbg.peakSquash = dm.squash;
        for (var e = 0; e < dm.links.length; e++) {
          var lk = dm.links[e], la = dm.parts[lk.a], lb = dm.parts[lk.b];
          var lx = lb.x - la.x, ly = lb.y - la.y, lz = lb.z - la.z;
          var ratio = Math.sqrt(lx * lx + ly * ly + lz * lz) / lk.rest;
          if (ratio > dbg.peakStretch) dbg.peakStretch = ratio;
        }
      }
    }
    for (var k = 0; k < mascots.length; k++) mascots[k].sync();
    renderer.render(scene, camera);
    if (hintTimer === 0) { hintTimer = now; }
    else if (hintTimer > 0 && now - hintTimer > 900) { hintTimer = -1; setHint(''); }
    window.requestAnimationFrame(frame);
  }

  /* 仅在地址带 ?debug=1 时启用的只读调试接口，方便检查抓取与堆叠 */
  if (/[?&]debug=1(&|$)/.test(window.location.search)) {
    dbg.enabled = true;
    window.__toyDebug = {
      stats: function () {
        return {
          frames: dbg.frames,
          maxGapMs: Math.round(dbg.maxGap * 10) / 10,
          peakStretch: Math.round(dbg.peakStretch * 1000) / 1000,
          peakSquash: Math.round(dbg.peakSquash * 1000) / 1000,
          grabs: dbg.grabs,
          lastGrabKey: dbg.lastGrabKey || '',
          releases: dbg.releases.slice(-8)
        };
      },
      resetStats: function () {
        dbg.frames = 0; dbg.maxGap = 0; dbg.peakStretch = 0; dbg.peakSquash = 0;
        dbg.grabs = 0; dbg.lastGrabKey = ''; dbg.releases = [];
      },
      snapshot: function () {
        var rect = canvas.getBoundingClientRect();
        var focal = (rect.height / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        return {
          count: mascots.length,
          queued: spawnQueue.length,
          wobble: wobble,
          stiffness: stiffness,
          canvas: { w: rect.width, h: rect.height, left: rect.left, top: rect.top },
          mascots: mascots.map(function (m) {
            return m.parts.map(function (part) {
              tmp.set(part.x, part.y, part.z);
              var dist = tmp.distanceTo(camera.position);
              tmp.project(camera);
              return {
                key: part.key,
                x: part.x, y: part.y, z: part.z,
                vy: part.vy,
                sx: rect.left + (tmp.x * 0.5 + 0.5) * rect.width,
                sy: rect.top + (-tmp.y * 0.5 + 0.5) * rect.height,
                sr: (part.r / dist) * focal
              };
            });
          })
        };
      }
    };
  }

  pour(5);
  window.requestAnimationFrame(frame);
})();

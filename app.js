// 1. Scene, camera, lighting and controls
const $ = (id) => document.getElementById(id),
  view = $("view");
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
view.appendChild(renderer.domElement);
const scene = new THREE.Scene(),
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1e5);
let orthoHalfHeight = 1;
function updateCameraFrustum() {
  const aspect = Math.max(1, view.clientWidth) / Math.max(1, view.clientHeight);
  camera.left = -orthoHalfHeight * aspect;
  camera.right = orthoHalfHeight * aspect;
  camera.top = orthoHalfHeight;
  camera.bottom = -orthoHalfHeight;
  camera.updateProjectionMatrix();
}
scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 0.8), camera);
const sun = new THREE.DirectionalLight(0xffffff, 0.55);
sun.position.set(1, 1, 2);
camera.add(sun);
const controls = new THREE.OrbitControls(camera, renderer.domElement);
// Stop immediately when the pointer or touch is released.
controls.enableDamping = false;
controls.enableRotate = false;
controls.touches.ONE = null;
controls.touches.TWO = null;
controls.minZoom = 0.05;
controls.maxZoom = 100;
controls.mouseButtons.MIDDLE = THREE.MOUSE.PAN;
const mat = new THREE.MeshStandardMaterial({
  color: 0xf28c28,
  roughness: 0.4,
  metalness: 0.05,
  side: THREE.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 1,
});
const lineMat = new THREE.LineBasicMaterial({ color: 0x10202f });
const xrayLineMat = new THREE.LineBasicMaterial({
  color: 0x78bafa,
  transparent: true,
  opacity: 0.9,
  depthTest: false,
  depthWrite: false,
});
let xrayEnabled = false;
const xrayTransparency = 90;
let lastSilhouetteDirection = null;
const silhouetteCache = new WeakMap();

// Find mesh edges where a front-facing triangle meets a back-facing one.
// These edges form the changing outline of curved surfaces.
function makeSilhouette(mesh) {
  const geometry = mesh.geometry, position = geometry.getAttribute("position");
  const index = geometry.getIndex(), count = index ? index.count : position.count;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const epsilon = Math.max(box.getSize(new THREE.Vector3()).length() * 1e-7, 1e-12);
  const ids = new Map(), edges = new Map();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const u = new THREE.Vector3(), v = new THREE.Vector3();
  function vertexId(i) {
    const key = [
      Math.round((position.getX(i) - box.min.x) / epsilon),
      Math.round((position.getY(i) - box.min.y) / epsilon),
      Math.round((position.getZ(i) - box.min.z) / epsilon),
    ].join(",");
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key);
  }
  for (let i = 0; i + 2 < count; i += 3) {
    const tri = [0, 1, 2].map(j => index ? index.getX(i + j) : i + j);
    a.fromBufferAttribute(position, tri[0]);
    b.fromBufferAttribute(position, tri[1]);
    c.fromBufferAttribute(position, tri[2]);
    const normal = u.subVectors(b, a).cross(v.subVectors(c, a)).normalize().clone();
    if (!normal.lengthSq()) continue;
    const keys = tri.map(vertexId);
    for (let j = 0; j < 3; j++) {
      const k = (j + 1) % 3, x = keys[j], y = keys[k];
      if (x === y) continue;
      const key = x < y ? x + ":" + y : y + ":" + x;
      const edge = edges.get(key);
      if (edge) {
        if (!edge.other) edge.other = normal;
        else edge.nonManifold = true;
      } else edges.set(key, { a: tri[j], b: tri[k], normal });
    }
  }
  const paired = [...edges.values()].filter(e => e.other && !e.nonManifold);
  const lines = new THREE.BufferGeometry();
  lines.setAttribute("position", new THREE.Float32BufferAttribute(paired.length * 6, 3));
  lines.setDrawRange(0, 0);
  const outline = new THREE.LineSegments(lines, xrayLineMat);
  outline.frustumCulled = false;
  outline.userData.silhouette = true;
  outline.renderOrder = 3;
  mesh.add(outline);
  return { position, paired, outline };
}
function updateSilhouettes() {
  if (!xrayEnabled || !model) return;
  // All imported mesh transforms are baked into their geometry.
  const direction = new THREE.Vector3(0, 0, 1)
    .applyQuaternion(camera.quaternion)
    .applyQuaternion(model.quaternion.clone().invert());
  if (lastSilhouetteDirection && direction.distanceToSquared(lastSilhouetteDirection) < 1e-10) return;
  lastSilhouetteDirection = direction.clone();
  for (const mesh of model.children) {
    if (!mesh.isMesh) continue;
    let data = silhouetteCache.get(mesh);
    if (!data) {
      data = makeSilhouette(mesh);
      silhouetteCache.set(mesh, data);
    }
    const { position, paired, outline } = data;
    outline.visible = true;
    const out = outline.geometry.getAttribute("position");
    let n = 0;
    for (const edge of paired) {
      if ((edge.normal.dot(direction) >= 0) === (edge.other.dot(direction) >= 0)) continue;
      out.setXYZ(n++, position.getX(edge.a), position.getY(edge.a), position.getZ(edge.a));
      out.setXYZ(n++, position.getX(edge.b), position.getY(edge.b), position.getZ(edge.b));
    }
    outline.geometry.setDrawRange(0, n);
    out.needsUpdate = true;
  }
}
function updateXrayOpacity() {
  mat.opacity = xrayEnabled ? 1 - xrayTransparency / 100 : 1;
}
function updateModelEdges() {
  if (!model) return;
  const showEdges = xrayEnabled || $("edge").getAttribute("aria-pressed") === "true";
  model.traverse((object) => {
    if (!object.isLineSegments) return;
    if (object.userData.silhouette) {
      object.visible = xrayEnabled;
      return;
    }
    object.visible = showEdges;
    object.material = xrayEnabled ? xrayLineMat : lineMat;
    object.renderOrder = xrayEnabled ? 2 : 0;
  });
}
function setXray(enabled) {
  xrayEnabled = enabled;
  $("xray").setAttribute("aria-pressed", String(enabled));
  mat.transparent = enabled;
  updateXrayOpacity();
  lastSilhouetteDirection = null;
  mat.depthWrite = !enabled;
  mat.needsUpdate = true;
  if (enabled) {
    mat.wireframe = false;
    $("wire").setAttribute("aria-pressed", "false");
  }
  updateModelEdges();
}
let model = null,
  radius = 1;

// 2. Display and frame a model
function show(geos, name, points = false) {
  if (model) {
    scene.remove(model);
    model.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.isPoints) o.material.dispose();
    });
  }
  model = new THREE.Group();
  const box = new THREE.Box3();
  geos.forEach((g) => {
    g.computeBoundingBox();
    box.union(g.boundingBox);
  });
  const c = box.getCenter(new THREE.Vector3()),
    s = box.getSize(new THREE.Vector3());
  geos.forEach((g) => {
    g.translate(-c.x, -c.y, -c.z);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (points) {
      const pm = new THREE.PointsMaterial({
        color: mat.color,
        size: Math.max(s.length() / 450, 0.00001),
      });
      const m = new THREE.Points(g, pm);
      model.add(m);
      return;
    }
    const m = new THREE.Mesh(g, mat),
      e = new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), lineMat);
    e.visible = $("edge").getAttribute("aria-pressed") === "true";
    m.add(e);
    model.add(m);
  });
  geos.forEach((g) => {
    const p = g.attributes.position,
      col = new Float32Array(p.count * 3),
      k = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      k.setHSL(
        (Math.atan2(p.getY(i), p.getX(i)) / (Math.PI * 2) +
          1 +
          p.getZ(i) / (s.length() || 1)) %
          1,
        0.95,
        0.56,
      );
      col.set([k.r, k.g, k.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  });
  scene.add(model);
  lastSilhouetteDirection = null;
  updateModelEdges();
  radius = s.length() / 2 || 1;
  const f = (n) => n.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
  $("length").textContent = f(Math.max(s.x, s.z)) + " mm";
  $("width").textContent = f(Math.min(s.x, s.z)) + " mm";
  $("height").textContent = f(s.y) + " mm";
  look(1, 0.8, 1.4);
}
function look(x, y, z, resetOrientation = true) {
  if (model) model.position.set(0, 0, 0);
  if (model && resetOrientation) model.quaternion.identity();
  const aspect = Math.max(1, view.clientWidth) / Math.max(1, view.clientHeight);
  orthoHalfHeight = (radius * 1.15) / Math.min(1, aspect);
  const d = radius * 4 || 4;
  camera.zoom = 1;
  camera.position.set(x, y, z).setLength(d);
  camera.near = d / 1000;
  camera.far = d * 100;
  updateCameraFrustum();
  controls.target.set(0, 0, 0);
  controls.update();
}
function sample() {
  const sh = new THREE.Shape(),
    p = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    if (!i) sh.moveTo(...p(30, a));
    sh.quadraticCurveTo(...p(12, a + 0.15), ...p(30, a + 0.35));
    sh.quadraticCurveTo(...p(34, a + 0.7), ...p(30, a + 1.1));
    sh.quadraticCurveTo(...p(4, a + 1.6), ...p(30, a + (Math.PI * 2) / 3));
  }
  const body = new THREE.ExtrudeGeometry(sh, {
    depth: 3,
    bevelSize: 0.8,
    bevelThickness: 0.8,
    bevelSegments: 3,
    curveSegments: 32,
  });
  const tip = new THREE.ConeGeometry(10, 16, 64);
  tip.rotateX(Math.PI / 2);
  tip.translate(0, 0, 11.5);
  show([body, tip], "Mẫu: con quay 3 cánh");
}
// 3. File formats and third-party loaders
const modelFormats = new Set([
  "stl",
  "obj",
  "ply",
  "glb",
  "gltf",
  "3mf",
  "amf",
  "fbx",
  "dae",
  "pcd",
  "xyz",
  "vtk",
  "wrl",
  "vrml",
  "step",
  "stp",
  "iges",
  "igs",
  "brep",
  "brp",
  "sldprt",
  "sldasm",
]);
const extension = (name) => name.split(".").pop().toLowerCase();
const scriptsLoaded = new Map();
const threeExamples = "https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/";
function includeScript(url) {
  if (!scriptsLoaded.has(url)) {
    scriptsLoaded.set(
      url,
      new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = url;
        script.onload = resolve;
        script.onerror = () => {
          scriptsLoaded.delete(url);
          script.remove();
          reject(Error("Không tải được bộ đọc định dạng."));
        };
        document.head.appendChild(script);
      }),
    );
  }
  return scriptsLoaded.get(url);
}
async function threeLoader(name) {
  if (["ThreeMFLoader", "AMFLoader", "FBXLoader", "VTKLoader"].includes(name))
    await includeScript(new URL("vendor/three/fflate.min.js", document.baseURI).href);
  if (name === "FBXLoader") {
    await includeScript(threeExamples + "curves/NURBSUtils.js");
    await includeScript(threeExamples + "curves/NURBSCurve.js");
  }
  if (name === "VRMLLoader")
    await includeScript(threeExamples + "libs/chevrotain.min.js");
  if (!THREE[name]) {
    const filename = name === "ThreeMFLoader" ? "3MFLoader" : name;
    const url = ["ThreeMFLoader", "AMFLoader"].includes(name)
      ? new URL("vendor/three/" + filename + ".js", document.baseURI).href
      : threeExamples + "loaders/" + filename + ".js";
    await includeScript(url);
  }
  if (!THREE[name]) throw Error("Bộ đọc " + name + " chưa sẵn sàng.");
  return THREE[name];
}
function sceneGeometries(root, scale = 1) {
  const out = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (scale !== 1) g.scale(scale, scale, scale);
    out.push(g);
  });
  return out;
}

// Smooth 3MF shading across connected, shallow-angle edges only.
// Keep sharp edges and separate mesh components independent.
function smooth3mfNormals(input, creaseDegrees = 40) {
  const g = input.index ? input.toNonIndexed() : input.clone();
  const p = g.getAttribute("position");
  if (!p || p.count < 3) return g;
  g.computeBoundingBox();
  const box = g.boundingBox;
  const tolerance = Math.max(box.getSize(new THREE.Vector3()).length() * 1e-7, 1e-12);
  const vertexIds = new Int32Array(p.count);
  const vertices = new Map();
  const parent = Int32Array.from({ length: p.count }, (_, i) => i);
  const faceNormals = new Float64Array(p.count * 3);
  const weights = new Float64Array(p.count);
  const edges = new Map();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const u = new THREE.Vector3(), v = new THREE.Vector3(), n = new THREE.Vector3();

  function find(i) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }
  function join(i, j) {
    parent[find(i)] = find(j);
  }
  for (let i = 0; i < p.count; i++) {
    const key = [
      Math.round((p.getX(i) - box.min.x) / tolerance),
      Math.round((p.getY(i) - box.min.y) / tolerance),
      Math.round((p.getZ(i) - box.min.z) / tolerance),
    ].join(",");
    if (!vertices.has(key)) vertices.set(key, vertices.size);
    vertexIds[i] = vertices.get(key);
  }
  function cornerAngle(origin, first, second) {
    u.subVectors(first, origin);
    v.subVectors(second, origin);
    const dot = u.dot(v);
    return Math.atan2(n.crossVectors(u, v).length(), dot);
  }
  for (let i = 0; i + 2 < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    const normal = new THREE.Vector3().subVectors(b, a)
      .cross(new THREE.Vector3().subVectors(c, a));
    if (normal.lengthSq() === 0) continue;
    normal.normalize();
    normal.toArray(faceNormals, i * 3);
    weights[i] = cornerAngle(a, b, c);
    weights[i + 1] = cornerAngle(b, c, a);
    weights[i + 2] = cornerAngle(c, a, b);
    for (let j = 0; j < 3; j++) {
      let x = i + j, y = i + (j + 1) % 3;
      if (vertexIds[x] === vertexIds[y]) continue;
      if (vertexIds[x] > vertexIds[y]) [x, y] = [y, x];
      const key = vertexIds[x] + ":" + vertexIds[y];
      const list = edges.get(key) || [];
      list.push([x, y, i]);
      edges.set(key, list);
    }
  }
  const limit = Math.cos(THREE.MathUtils.degToRad(creaseDegrees));
  for (const list of edges.values()) {
    // Leave boundaries and non-manifold edges sharp.
    if (list.length !== 2) continue;
    const [e, f] = list;
    a.fromArray(faceNormals, e[2] * 3);
    b.fromArray(faceNormals, f[2] * 3);
    if (a.dot(b) >= limit) {
      join(e[0], f[0]);
      join(e[1], f[1]);
    }
  }
  const sums = new Float64Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const root = find(i) * 3;
    const face = (i - i % 3) * 3;
    for (let k = 0; k < 3; k++) sums[root + k] += faceNormals[face + k] * weights[i];
  }
  const normals = new THREE.Float32BufferAttribute(p.count * 3, 3);
  for (let i = 0; i < p.count; i++) {
    n.fromArray(sums, find(i) * 3).normalize();
    normals.setXYZ(i, n.x, n.y, n.z);
  }
  g.setAttribute("normal", normals);
  return g;
}
// 4. CAD and SolidWorks import
// CAD tessellation runs in a worker so the viewer remains interactive.
function cadWorker() {
  self.onmessage = async (e) => {
    try {
      const scriptUrl = URL.createObjectURL(
        new Blob([e.data.source], { type: "text/javascript" }),
      );
      try {
        importScripts(scriptUrl);
      } finally {
        URL.revokeObjectURL(scriptUrl);
      }
      const occt = await occtimportjs({
        wasmBinary: new Uint8Array(e.data.wasm),
      });
      const methods = {
        step: "ReadStepFile",
        stp: "ReadStepFile",
        iges: "ReadIgesFile",
        igs: "ReadIgesFile",
        brep: "ReadBrepFile",
        brp: "ReadBrepFile",
      };
      const result = occt[methods[e.data.ext]](new Uint8Array(e.data.buffer), {
        linearUnit: "millimeter",
        linearDeflectionType: "bounding_box_ratio",
        linearDeflection: 0.001,
        angularDeflection: 0.5,
      });
      if (!result || !result.success)
        throw Error("Không đọc được hình học CAD.");
      self.postMessage({ result });
    } catch (err) {
      self.postMessage({ error: err.message || String(err) });
    }
  };
}
let cadAssets;
async function getCadAssets() {
  if (!cadAssets) {
    cadAssets = includeScript(
      new URL("vendor/occt/assets.js", document.baseURI).href,
    )
      .then(() => {
        const decode = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
        return {
          source: new TextDecoder().decode(decode(window.occtAssets.source)),
          wasm: decode(window.occtAssets.wasm),
        };
      })
      .catch((err) => {
        cadAssets = null;
        throw err;
      });
  }
  return cadAssets;
}
async function readCad(buffer, ext) {
  const assets = await getCadAssets();
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(
      new Blob(["(" + cadWorker.toString() + ")()"], {
        type: "text/javascript",
      }),
    );
    let worker;
    try {
      worker = new Worker(url);
    } catch (err) {
      URL.revokeObjectURL(url);
      reject(err);
      return;
    }
    URL.revokeObjectURL(url);
    const timer = setTimeout(
      () => finish(Error("Đọc CAD quá thời gian.")),
      180000,
    );
    function finish(error, result) {
      clearTimeout(timer);
      worker.terminate();
      if (error) reject(error);
      else resolve(result);
    }
    worker.onmessage = (e) =>
      e.data.error ? finish(Error(e.data.error)) : finish(null, e.data.result);
    worker.onerror = () => finish(Error("Không khởi động được bộ đọc CAD."));
    try {
      const wasm = assets.wasm.slice().buffer;
      worker.postMessage({ buffer, ext, source: assets.source, wasm }, [
        buffer,
        wasm,
      ]);
    } catch (err) {
      finish(err);
    }
  });
}
function cadGeometries(result) {
  return (result.meshes || [])
    .map((m) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(m.attributes.position.array, 3),
      );
      if (m.attributes.normal)
        g.setAttribute(
          "normal",
          new THREE.Float32BufferAttribute(m.attributes.normal.array, 3),
        );
      if (m.index) g.setIndex(m.index.array);
      // CAD is normally Z-up; the viewer uses Y-up.
      g.rotateX(-Math.PI / 2);
      return g;
    })
    .filter((g) => g.attributes.position.count > 0);
}
// SolidWorks files contain cached display meshes. Decode locally in the browser.
let solidWorksModules;
async function readSolidWorks(file) {
  if (!solidWorksModules) {
    solidWorksModules = Promise.all([
      import("https://esm.sh/@wintaru/part-viewer@1.0.0"),
      import("https://esm.sh/@wintaru/part-viewer@1.0.0/three"),
    ]).catch((err) => {
      solidWorksModules = null;
      throw err;
    });
  }
  try {
    const [{ ModelLoader }, { toThree }] = await solidWorksModules;
    const wasmUrl = URL.createObjectURL(
      new Blob([(await getCadAssets()).wasm], { type: "application/wasm" }),
    );
    try {
      const loader = new ModelLoader(undefined, undefined, wasmUrl);
      const decoded = await loader.load(file);
      return sceneGeometries(toThree(decoded));
    } finally {
      URL.revokeObjectURL(wasmUrl);
    }
  } catch (err) {
    throw Error(
      "Không đọc được SolidWorks. Hãy kiểm tra kết nối hoặc xuất cả mô hình sang STEP. " +
        (err.message || ""),
    );
  }
}
// 5. Open a local or remote model
async function load(file, options = {}) {
  if (!file) return false;
  const ext = extension(file.name),
    status = $("importStatus");
  if (!modelFormats.has(ext)) {
    alert("Định dạng mô hình chưa được hỗ trợ.");
    return false;
  }
  status.textContent = "Đang đọc " + file.name + "…";
  status.hidden = false;
  const urls = [];
  try {
    const manager = new THREE.LoadingManager(),
      local = new Map();
    for (const f of options.files || []) {
      const url = URL.createObjectURL(f);
      urls.push(url);
      local.set(f.name.toLowerCase(), url);
    }
    manager.setURLModifier((url) => {
      if (/^(data:|blob:)/i.test(url)) return url;
      let leaf;
      try {
        leaf = decodeURIComponent(
          new URL(url, location.href).pathname.split("/").pop(),
        ).toLowerCase();
      } catch (_) {
        return url;
      }
      return local.get(leaf) || url;
    });
    const base = options.base || "";
    let geos = [],
      points = false;
    if (["sldprt", "sldasm"].includes(ext)) geos = await readSolidWorks(file);
    else if (ext === "stl")
      geos = [new THREE.STLLoader().parse(await file.arrayBuffer())];
    else if (ext === "obj") {
      const root = new THREE.OBJLoader(manager).parse(await file.text());
      geos = sceneGeometries(root);
    } else if (["step", "stp", "iges", "igs", "brep", "brp"].includes(ext)) {
      geos = cadGeometries(await readCad(await file.arrayBuffer(), ext));
    } else if (ext === "ply") {
      const Loader = await threeLoader("PLYLoader"),
        g = new Loader(manager).parse(await file.arrayBuffer());
      points = !g.index;
      geos = [g];
    } else if (ext === "pcd") {
      const Loader = await threeLoader("PCDLoader"),
        root = new Loader(manager).parse(await file.arrayBuffer());
      root.updateMatrixWorld(true);
      geos = [root.geometry.clone().applyMatrix4(root.matrixWorld)];
      points = true;
    } else if (ext === "xyz") {
      const coords = [];
      for (const line of (await file.text()).split(/\r?\n/)) {
        const a = line
          .trim()
          .split(/[\s,;]+/)
          .slice(0, 3)
          .map(Number);
        if (a.length === 3 && a.every(Number.isFinite)) coords.push(...a);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(coords, 3));
      geos = [g];
      points = true;
    } else if (ext === "glb" || ext === "gltf") {
      const Loader = await threeLoader("GLTFLoader"),
        loader = new Loader(manager);
      const data = await file.arrayBuffer();
      const root = await new Promise((resolve, reject) =>
        loader.parse(data, base, resolve, reject),
      );
      geos = sceneGeometries(root.scene, 1000);
    } else if (ext === "3mf" || ext === "amf") {
      const Loader = await threeLoader(
        ext === "3mf" ? "ThreeMFLoader" : "AMFLoader",
      );
      const data = await file.arrayBuffer();
      const root = new Loader(manager).parse(data);
      if (!root) throw Error("Không đọc được mô hình.");
      root.rotateX(-Math.PI / 2);
      if (ext === "3mf") {
        // 3MF coordinates are expressed in the unit declared by the model.
        const entries = fflate.unzipSync(new Uint8Array(data));
        const modelPath = Object.keys(entries).find((path) => /\.model$/i.test(path));
        if (modelPath) {
          const xml = new DOMParser().parseFromString(
            new TextDecoder().decode(entries[modelPath]), "application/xml",
          );
          const unit = xml.documentElement.getAttribute("unit") || "millimeter";
          const mm = { micron: 0.001, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1000 };
          root.scale.setScalar(mm[unit] || 1);
        }
      }
      geos = sceneGeometries(root);
      if (ext === "3mf") {
        geos = geos.map((geometry) => {
          const smoothed = smooth3mfNormals(geometry);
          geometry.dispose();
          return smoothed;
        });
      }
    } else if (ext === "fbx") {
      const Loader = await threeLoader("FBXLoader");
      geos = sceneGeometries(
        new Loader(manager).parse(await file.arrayBuffer(), base),
      );
    } else if (ext === "dae") {
      const Loader = await threeLoader("ColladaLoader");
      geos = sceneGeometries(
        new Loader(manager).parse(await file.text(), base).scene,
      );
    } else if (ext === "wrl" || ext === "vrml") {
      const Loader = await threeLoader("VRMLLoader");
      geos = sceneGeometries(
        new Loader(manager).parse(await file.text(), base),
      );
    } else if (ext === "vtk") {
      const Loader = await threeLoader("VTKLoader");
      geos = [new Loader(manager).parse(await file.arrayBuffer())];
    }
    geos = geos.filter(
      (g) => g && g.attributes.position && g.attributes.position.count > 0,
    );
    if (!geos.length) throw Error("File không chứa hình học có thể hiển thị.");
    show(geos, file.name, points);
    return true;
  } catch (e) {
    alert(
      'Không đọc được "' +
        file.name +
        '". ' +
        (e.message || "Hãy kiểm tra file và kết nối mạng."),
    );
    return false;
  } finally {
    status.hidden = true;
    urls.forEach((url) => URL.revokeObjectURL(url));
  }
}
$("open").onclick = () => $("file").click();
$("file").onchange = (e) => {
  const files = [...e.target.files],
    primary = files.find((f) => modelFormats.has(extension(f.name)));
  if (primary) load(primary, { files: files.filter((f) => f !== primary) });
  else if (files.length) alert("Không tìm thấy file mô hình trong lựa chọn.");
  e.target.value = "";
};

const githubOverlay = $("githubOverlay"),
  githubError = $("githubError"),
  githubList = $("githubList");
let githubRequest = 0;
// 6. Browse models in this GitHub repository
function appRepo() {
  const configured = document
    .querySelector('meta[name="github-repository"]')
    .content.trim();
  if (/^[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(configured)) return configured;
  const pages = location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i);
  if (!pages) return "";
  const first = location.pathname.split("/").filter(Boolean)[0];
  const repo = first && !first.includes(".") ? first : pages[1] + ".github.io";
  return pages[1] + "/" + repo;
}
function closeGithub() {
  githubRequest++;
  githubOverlay.hidden = true;
  githubError.textContent = "";
}
async function listGithub() {
  const request = ++githubRequest,
    repo = appRepo();
  githubList.replaceChildren();
  $("githubManage").hidden = true;
  if (!repo) {
    githubError.textContent = "Chưa xác định được repo của ứng dụng.";
    return;
  }
  try {
    githubError.textContent = "Đang tải danh sách…";
    const base = "https://api.github.com/repos/" + repo;
    const meta = await fetch(base);
    if (!meta.ok)
      throw Error("Không đọc được repo công khai hoặc đã đạt giới hạn GitHub.");
    const branch = (await meta.json()).default_branch;
    const res = await fetch(
      base + "/git/trees/" + encodeURIComponent(branch) + "?recursive=1",
    );
    if (!res.ok) throw Error("Không tải được danh sách từ GitHub.");
    const tree = await res.json();
    if (request !== githubRequest) return;
    const manage = $("githubManage");
    manage.href = "https://github.com/" + repo;
    manage.hidden = false;
    const files = (tree.tree || [])
      .filter((x) => x.type === "blob" && modelFormats.has(extension(x.path)))
      .sort((a, b) => a.path.localeCompare(b.path));
    githubError.textContent =
      files.length +
      " mô hình" +
      (tree.truncated ? " · Danh sách có thể chưa đầy đủ." : "");
    for (const file of files) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = file.path;
      b.onclick = async () => {
        const raw =
          "https://raw.githubusercontent.com/" +
          repo +
          "/" +
          encodeURIComponent(branch) +
          "/" +
          file.path.split("/").map(encodeURIComponent).join("/");
        githubError.textContent = "Đang tải " + file.path + "…";
        b.disabled = true;
        try {
          const r = await fetch(raw);
          if (!r.ok) throw Error("Không tải được mô hình.");
          const modelFile = new File(
            [await r.blob()],
            file.path.split("/").pop(),
          );
          if (
            await load(modelFile, {
              base: raw.slice(0, raw.lastIndexOf("/") + 1),
            })
          )
            closeGithub();
          else githubError.textContent = "File mô hình không hợp lệ.";
        } catch (err) {
          githubError.textContent = err.message;
        } finally {
          b.disabled = false;
        }
      };
      githubList.appendChild(b);
    }
  } catch (err) {
    if (request === githubRequest) githubError.textContent = err.message;
  }
}
$("githubOpen").onclick = () => {
  githubOverlay.hidden = false;
  listGithub();
};

$("githubCancel").onclick = closeGithub;
githubOverlay.addEventListener("click", (e) => {
  if (e.target === githubOverlay) closeGithub();
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !githubOverlay.hidden) closeGithub();
});
$("githubForm").onsubmit = (e) => {
  e.preventDefault();
  listGithub();
};
$("brand").onclick = () => location.reload();
// 7. Mobile layout and interaction
function defaultModel() {
  try {
    const raw = atob(window.defaultStlBase64);
    const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
    show([new THREE.STLLoader().parse(bytes.buffer)], "spinner body.stl");
  } catch (e) {
    sample();
  }
}
let mobile = false,
  moveTouch = false,
  touchDrag = null;
function syncLandscape() {
  const rotated = mobile && phone && window.innerHeight > window.innerWidth;
  document.body.classList.toggle("landscape-rotated", rotated);
  document.documentElement.classList.toggle("landscape-root", rotated);
}
function setMobile(on) {
  mobile = on;
  document.body.classList.remove("hide", "info-open");
  document.body.classList.toggle("mobile-mode", on);
  document.documentElement.classList.toggle("mobile-mode-root", on);
  syncLandscape();

  $("mobileInfo").setAttribute("aria-expanded", "false");
  moveTouch = false;
  touchDrag = null;
  $("touchMove").setAttribute("aria-pressed", "false");
  requestAnimationFrame(resize);
}

// In the rotated layout, feed landscape coordinates to the orbit controls.
const mappedPointers = new WeakSet();
for (const type of [
  "pointerdown",
  "pointermove",
  "pointerup",
  "pointercancel",
]) {
  document.addEventListener(
    type,
    (e) => {
      if (
        !document.body.classList.contains("landscape-rotated") ||
        mappedPointers.has(e)
      )
        return;
      const x = e.clientY,
        y = window.innerWidth - e.clientX;
      try {
        Object.defineProperties(e, {
          clientX: { value: x, configurable: true },
          clientY: { value: y, configurable: true },
          pageX: { value: x, configurable: true },
          pageY: { value: y, configurable: true },
        });
        mappedPointers.add(e);
      } catch (_) {}
    },
    true,
  );
}
$("mobileInfo").onclick = () => {
  const open = document.body.classList.toggle("info-open");
  $("mobileInfo").setAttribute("aria-expanded", String(open));
};
$("touchMove").onclick = () => {
  moveTouch = !moveTouch;
  touchDrag = null;
  $("touchMove").setAttribute("aria-pressed", String(moveTouch));
};
function moveModel(dx, dy) {
  if (!model) return;
  const k =
    (camera.top - camera.bottom) / camera.zoom / Math.max(1, view.clientHeight);
  const delta = new THREE.Vector3(dx * k, -dy * k, 0).applyQuaternion(
    camera.quaternion,
  );
  model.position.add(delta);
}

// Rotate about the model's centered origin in 5-degree increments.
const rotationStep = THREE.MathUtils.degToRad(5);
const pixelsPerStep = 10;
const rotationPointers = new Map();
let rotationRemainder = new THREE.Vector2();
const canvas = renderer.domElement;

function rotateFromDrag(dx, dy) {
  if (!model) return;
  rotationRemainder.add(new THREE.Vector2(dx, dy));
  while (rotationRemainder.length() >= pixelsPerStep) {
    const direction = rotationRemainder.clone().normalize();
    // Snap the drag direction to the nearest 5 degrees on the screen.
    const angle = Math.round(Math.atan2(direction.y, direction.x) / rotationStep) * rotationStep;
    const sx = Math.cos(angle), sy = Math.sin(angle);
    const axis = new THREE.Vector3(sy, sx, 0)
      .applyQuaternion(camera.quaternion).normalize();
    model.rotateOnWorldAxis(axis, rotationStep);
    rotationRemainder.addScaledVector(direction, -pixelsPerStep);
    if (selectedView) clearSelectedView();
  }
}

function touchPair() {
  const [a, b] = [...rotationPointers.values()];
  if (!a || !b) return null;
  return {
    center: new THREE.Vector2((a.x + b.x) / 2, (a.y + b.y) / 2),
    distance: Math.hypot(a.x - b.x, a.y - b.y),
  };
}

canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "touch" && (e.button !== 0 || e.shiftKey)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  rotationPointers.set(e.pointerId, new THREE.Vector2(e.clientX, e.clientY));
  rotationRemainder.set(0, 0);
  canvas.setPointerCapture(e.pointerId);
}, true);

canvas.addEventListener("pointermove", (e) => {
  const previous = rotationPointers.get(e.pointerId);
  if (!previous) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  const before = rotationPointers.size >= 2 ? touchPair() : null;
  const next = new THREE.Vector2(e.clientX, e.clientY);
  rotationPointers.set(e.pointerId, next);
  if (before) {
    const after = touchPair();
    if (after && before.distance > 0 && after.distance > 0) {
      camera.zoom = THREE.MathUtils.clamp(camera.zoom * after.distance / before.distance, controls.minZoom, controls.maxZoom);
      camera.updateProjectionMatrix();
      const delta = after.center.clone().sub(before.center);
      const k = (camera.top - camera.bottom) / camera.zoom / Math.max(1, view.clientHeight);
      const pan = new THREE.Vector3(-delta.x * k, delta.y * k, 0).applyQuaternion(camera.quaternion);
      camera.position.add(pan);
      controls.target.add(pan);
      controls.update();
    }
    rotationRemainder.set(0, 0);
  } else {
    rotateFromDrag(next.x - previous.x, next.y - previous.y);
  }
}, true);

for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  canvas.addEventListener(type, (e) => {
    if (!rotationPointers.has(e.pointerId)) return;
    e.stopImmediatePropagation();
    rotationPointers.delete(e.pointerId);
    rotationRemainder.set(0, 0);
  }, true);
}
view.addEventListener(
  "pointerdown",
  (e) => {
    if (!mobile || !moveTouch || e.pointerType !== "touch") return;
    e.stopPropagation();
    if (!touchDrag) {
      touchDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      view.setPointerCapture(e.pointerId);
    }
  },
  true,
);
view.addEventListener(
  "pointermove",
  (e) => {
    if (!touchDrag || e.pointerId !== touchDrag.id) return;
    e.stopPropagation();
    moveModel(e.clientX - touchDrag.x, e.clientY - touchDrag.y);
    touchDrag.x = e.clientX;
    touchDrag.y = e.clientY;
  },
  true,
);
for (const ev of ["pointerup", "pointercancel", "lostpointercapture"])
  view.addEventListener(
    ev,
    (e) => {
      if (touchDrag && e.pointerId === touchDrag.id) {
        e.stopPropagation();
        touchDrag = null;
      }
    },
    true,
  );
$("toggle").onclick = () => {
  document.body.classList.toggle("hide");
  resize();
};
$("fit").onclick = () => {
  const v = camera.position.clone().sub(controls.target);
  look(v.x, v.y, v.z, false);
};
$("home").onclick = () => look(1, 0.8, 1.4);
const viewButtons = [...document.querySelectorAll("[data-v]")];
let selectedView = null,
  selectedOrientation = null;
function clearSelectedView() {
  selectedView = null;
  selectedOrientation = null;
  viewButtons.forEach((b) => b.setAttribute("aria-pressed", "false"));
}
clearSelectedView();
viewButtons.forEach(
  (b) =>
    (b.onclick = () => {
      look(...b.dataset.v.split(",").map(Number));
      selectedView = b;
      selectedOrientation = camera.quaternion.clone();
      viewButtons.forEach((x) =>
        x.setAttribute("aria-pressed", String(x === b)),
      );
    }),
);
controls.addEventListener("change", () => {
  // Zooming and panning keep the selected view. Rotating clears it.
  if (
    selectedView &&
    selectedOrientation &&
    camera.quaternion.angleTo(selectedOrientation) > 0.012
  ) {
    clearSelectedView();
  }
});
function toggle(id, fn) {
  $(id).onclick = () => {
    const on = $(id).getAttribute("aria-pressed") !== "true";
    $(id).setAttribute("aria-pressed", on);
    fn(on);
  };
}
toggle("wire", (on) => {
  if (on && xrayEnabled) setXray(false);
  mat.wireframe = on;
});
toggle("edge", updateModelEdges);
toggle("xray", setXray);
toggle("spin", (on) => (controls.autoRotate = on));
[
  "#f28c28",
  "#2b86d9",
  "#2fae8f",
  "#e8606f",
  "conic-gradient(red,orange,yellow,lime,cyan,blue,magenta,red)",
].forEach((c, i) => {
  const b = document.createElement("button");
  b.style.background = c;
  b.title = "Đổi màu";
  b.setAttribute("aria-label", "Màu " + (i + 1));
  b.setAttribute("aria-pressed", !i);
  b.onclick = () => {
    mat.vertexColors = i === 4;
    mat.color.set(i === 4 ? "#ffffff" : c);
    mat.needsUpdate = true;
    if (model)
      model.traverse((o) => {
        if (o.isPoints) {
          o.material.color.copy(mat.color);
          o.material.vertexColors = i === 4;
          o.material.needsUpdate = true;
        }
      });
    [...$("sw").children].forEach((x) =>
      x.setAttribute("aria-pressed", x === b),
    );
  };
  $("sw").appendChild(b);
});

// Shift + kéo: di chuyển vật thể
let drag = null;
view.addEventListener(
  "pointerdown",
  (e) => {
    if (e.shiftKey && e.button === 0) {
      e.stopPropagation();
      drag = [e.clientX, e.clientY];
      view.setPointerCapture(e.pointerId);
    }
  },
  true,
);
view.addEventListener("pointermove", (e) => {
  if (!drag || !model) return;
  moveModel(e.clientX - drag[0], e.clientY - drag[1]);
  drag = [e.clientX, e.clientY];
});
addEventListener("pointerup", () => (drag = null));
addEventListener("dragover", (e) => {
  e.preventDefault();
  $("drop").style.display = "grid";
});
addEventListener("dragleave", (e) => {
  if (!e.relatedTarget) $("drop").style.display = "none";
});
addEventListener("drop", (e) => {
  e.preventDefault();
  $("drop").style.display = "none";
  load(e.dataTransfer.files[0]);
});

// 8. Resize and render
function resize() {
  if (!view.clientWidth || !view.clientHeight) return;
  renderer.setSize(view.clientWidth, view.clientHeight);
  updateCameraFrustum();
}
if (typeof ResizeObserver !== "undefined")
  new ResizeObserver(resize).observe(view);
const phone =
  matchMedia("(pointer: coarse)").matches &&
  Math.min(innerWidth, innerHeight) <= 600 &&
  Math.max(innerWidth, innerHeight) <= 1000;
setMobile(true);
addEventListener("resize", () => {
  syncLandscape();
  resize();
});
addEventListener("orientationchange", () => {
  syncLandscape();
  requestAnimationFrame(resize);
});
resize();
defaultModel();
(function loop() {
  requestAnimationFrame(loop);
  controls.update();
  updateSilhouettes();
  renderer.render(scene, camera);
  const q = camera.quaternion.clone().invert();
  $("axes").innerHTML = [
    ["X", "#d9483b", 1, 0, 0],
    ["Y", "#2b9a5b", 0, 1, 0],
    ["Z", "#2f7ddb", 0, 0, 1],
  ]
    .map(([n, c, ...a]) => {
      const v = new THREE.Vector3(...a).applyQuaternion(q),
        x = v.x * 24,
        y = -v.y * 24;
      return `<path d="M0 0L${x} ${y}" stroke="${c}" stroke-width="2"/><text x="${x * 1.3 - 4}" y="${y * 1.3 + 4}" fill="${c}" font-weight="600">${n}</text>`;
    })
    .join("");
})();

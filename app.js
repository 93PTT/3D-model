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
  "slddrw",
  "pdf",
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
// Decode SolidWorks' cached display mesh in a local worker.
async function readSolidWorks(file) {
  const buffer = await file.arrayBuffer();
  const result = await new Promise((resolve, reject) => {
    const source = Uint8Array.from(atob(solidWorksWorkerData), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
    let worker;
    try {
      worker = new Worker(url);
    } finally {
      URL.revokeObjectURL(url);
    }
    const timer = setTimeout(() => finish(Error("Đọc SolidWorks quá thời gian.")), 180000);
    function finish(error, value) {
      clearTimeout(timer);
      worker.terminate();
      if (error) reject(error);
      else resolve(value);
    }
    worker.onmessage = (e) => e.data.error
      ? finish(Error(e.data.error)) : finish(null, e.data);
    worker.onerror = () => finish(Error("Không tải được bộ đọc SolidWorks. Hãy mở qua GitHub Pages hoặc máy chủ HTTP."));
    worker.postMessage(buffer, [buffer]);
  });
  return result.meshes.map((mesh) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(mesh.normals, 3));
    geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    return geometry;
  });
}
let drawingUrl = null;
function closeDrawing() {
  $("drawingOverlay").hidden = true;
  $("drawingFrame").removeAttribute("src");
  $("drawingOpen").removeAttribute("href");
  if (drawingUrl) URL.revokeObjectURL(drawingUrl);
  drawingUrl = null;
}
function showDrawing(file) {
  if (!$("drawingOverlay")) {
    alert("Hãy cập nhật index.html để xem bản vẽ PDF.");
    return;
  }
  closeDrawing();
  drawingUrl = URL.createObjectURL(new Blob([file], { type: "application/pdf" }));
  $("drawingName").textContent = file.name;
  $("drawingFrame").src = drawingUrl;
  $("drawingOpen").href = drawingUrl;
  $("drawingOverlay").hidden = false;
}
$("drawingClose")?.addEventListener("click", closeDrawing);
// 5. Open a local or remote model
async function load(file, options = {}) {
  if (!file) return false;
  const ext = extension(file.name),
    status = $("importStatus");
  if (!modelFormats.has(ext)) {
    alert("Định dạng mô hình chưa được hỗ trợ.");
    return false;
  }
  if (ext === "slddrw") {
    alert("Bản vẽ .slddrw chưa được hỗ trợ trực tiếp. Trong SolidWorks, hãy Save As → PDF rồi mở file PDF tại đây.");
    return false;
  }
  if (ext === "pdf") {
    showDrawing(file);
    return true;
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
  "#85899b",
  "conic-gradient(red,orange,yellow,lime,cyan,blue,magenta,red)",
].forEach((c, i) => {
  const b = document.createElement("button");
  b.style.background = c;
  b.title = "Đổi màu";
  b.setAttribute("aria-label", "Màu " + (i + 1));
  b.setAttribute("aria-pressed", !i);
  b.onclick = () => {
    const rainbow = c.startsWith("conic-gradient");
    mat.vertexColors = rainbow;
    mat.color.set(rainbow ? "#ffffff" : c);
    mat.needsUpdate = true;
    if (model)
      model.traverse((o) => {
        if (o.isPoints) {
          o.material.color.copy(mat.color);
          o.material.vertexColors = rainbow;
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

// Embedded SolidWorks worker. Source and licenses are in vendor/solidworks/.
const solidWorksWorkerData = "KGZ1bmN0aW9uKGUsdCl7dHlwZW9mIGV4cG9ydHM9PWBvYmplY3RgJiZ0eXBlb2YgbW9kdWxlPGB1YD90KGV4cG9ydHMpOnR5cGVvZiBkZWZpbmU9PWBmdW5jdGlvbmAmJmRlZmluZS5hbWQ/ZGVmaW5lKFtgZXhwb3J0c2BdLHQpOihlPXR5cGVvZiBnbG9iYWxUaGlzPGB1YD9nbG9iYWxUaGlzOmV8fHNlbGYsdChlLnBha289e30pKX0pKHRoaXMsZnVuY3Rpb24oZSl7T2JqZWN0LmRlZmluZVByb3BlcnR5KGUsU3ltYm9sLnRvU3RyaW5nVGFnLHt2YWx1ZTpgTW9kdWxlYH0pO3ZhciB0PTQsbj0wLHI9MSxpPTI7ZnVuY3Rpb24gYShlKXtsZXQgdD1lLmxlbmd0aDtmb3IoOy0tdD49MDspZVt0XT0wfXZhciBvPTAscz0xLGM9MixsPTI5LHU9MjU2LGQ9Mjg2LGY9MzAscD0xOSxtPTU3MyxoPTE1LGc9MTYsXz03LHY9MjU2LHk9MTYsYj0xNyx4PTE4LFM9bmV3IFVpbnQ4QXJyYXkoWzAsMCwwLDAsMCwwLDAsMCwxLDEsMSwxLDIsMiwyLDIsMywzLDMsMyw0LDQsNCw0LDUsNSw1LDUsMF0pLEM9bmV3IFVpbnQ4QXJyYXkoWzAsMCwwLDAsMSwxLDIsMiwzLDMsNCw0LDUsNSw2LDYsNyw3LDgsOCw5LDksMTAsMTAsMTEsMTEsMTIsMTIsMTMsMTNdKSx3PW5ldyBVaW50OEFycmF5KFswLDAsMCwwLDAsMCwwLDAsMCwwLDAsMCwwLDAsMCwwLDIsMyw3XSksVD1uZXcgVWludDhBcnJheShbMTYsMTcsMTgsMCw4LDcsOSw2LDEwLDUsMTEsNCwxMiwzLDEzLDIsMTQsMSwxNV0pLEU9NTEyLEQ9QXJyYXkoMjg4KjIpO2EoRCk7dmFyIE89QXJyYXkoZioyKTthKE8pO3ZhciBrPUFycmF5KEUpO2Eoayk7dmFyIEE9QXJyYXkoMjU2KTthKEEpO3ZhciBqPUFycmF5KGwpO2Eoaik7dmFyIGVlPUFycmF5KGYpO2EoZWUpO3ZhciB0ZT1jbGFzc3tjb25zdHJ1Y3RvcihlLHQsbixyLGkpe3RoaXMuc3RhdGljX3RyZWU9ZSx0aGlzLmV4dHJhX2JpdHM9dCx0aGlzLmV4dHJhX2Jhc2U9bix0aGlzLmVsZW1zPXIsdGhpcy5tYXhfbGVuZ3RoPWksdGhpcy5oYXNfc3RyZWU9ZSYmZS5sZW5ndGh9fSxuZSxyZSxpZSxhZT1jbGFzc3tjb25zdHJ1Y3RvcihlLHQpe3RoaXMuZHluX3RyZWU9ZSx0aGlzLm1heF9jb2RlPTAsdGhpcy5zdGF0X2Rlc2M9dH19LG9lPWU9PmU8MjU2P2tbZV06a1syNTYrKGU+Pj43KV0sc2U9KGUsdCk9PntlLnBlbmRpbmdfYnVmW2UucGVuZGluZysrXT10JjI1NSxlLnBlbmRpbmdfYnVmW2UucGVuZGluZysrXT10Pj4+OCYyNTV9LE09KGUsdCxuKT0+e2UuYmlfdmFsaWQ+Zy1uPyhlLmJpX2J1Znw9dDw8ZS5iaV92YWxpZCY2NTUzNSxzZShlLGUuYmlfYnVmKSxlLmJpX2J1Zj10Pj5nLWUuYmlfdmFsaWQsZS5iaV92YWxpZCs9bi1nKTooZS5iaV9idWZ8PXQ8PGUuYmlfdmFsaWQmNjU1MzUsZS5iaV92YWxpZCs9bil9LE49KGUsdCxuKT0+e00oZSxuW3QqMl0sblt0KjIrMV0pfSxjZT0oZSx0KT0+e2xldCBuPTA7ZG8gbnw9ZSYxLGU+Pj49MSxuPDw9MTt3aGlsZSgtLXQ+MCk7cmV0dXJuIG4+Pj4xfSxsZT1lPT57ZS5iaV92YWxpZD09PTE2PyhzZShlLGUuYmlfYnVmKSxlLmJpX2J1Zj0wLGUuYmlfdmFsaWQ9MCk6ZS5iaV92YWxpZD49OCYmKGUucGVuZGluZ19idWZbZS5wZW5kaW5nKytdPWUuYmlfYnVmJjI1NSxlLmJpX2J1Zj4+PTgsZS5iaV92YWxpZC09OCl9LHVlPShlLHQpPT57bGV0IG49dC5keW5fdHJlZSxyPXQubWF4X2NvZGUsaT10LnN0YXRfZGVzYy5zdGF0aWNfdHJlZSxhPXQuc3RhdF9kZXNjLmhhc19zdHJlZSxvPXQuc3RhdF9kZXNjLmV4dHJhX2JpdHMscz10LnN0YXRfZGVzYy5leHRyYV9iYXNlLGM9dC5zdGF0X2Rlc2MubWF4X2xlbmd0aCxsLHUsZCxmLHAsZyxfPTA7Zm9yKGY9MDtmPD1oO2YrKyllLmJsX2NvdW50W2ZdPTA7Zm9yKG5bZS5oZWFwW2UuaGVhcF9tYXhdKjIrMV09MCxsPWUuaGVhcF9tYXgrMTtsPG07bCsrKXU9ZS5oZWFwW2xdLGY9bltuW3UqMisxXSoyKzFdKzEsZj5jJiYoZj1jLF8rKyksblt1KjIrMV09ZiwhKHU+cikmJihlLmJsX2NvdW50W2ZdKysscD0wLHU+PXMmJihwPW9bdS1zXSksZz1uW3UqMl0sZS5vcHRfbGVuKz1nKihmK3ApLGEmJihlLnN0YXRpY19sZW4rPWcqKGlbdSoyKzFdK3ApKSk7aWYoXyE9PTApe2Rve2ZvcihmPWMtMTtlLmJsX2NvdW50W2ZdPT09MDspZi0tO2UuYmxfY291bnRbZl0tLSxlLmJsX2NvdW50W2YrMV0rPTIsZS5ibF9jb3VudFtjXS0tLF8tPTJ9d2hpbGUoXz4wKTtmb3IoZj1jO2YhPT0wO2YtLSlmb3IodT1lLmJsX2NvdW50W2ZdO3UhPT0wOylkPWUuaGVhcFstLWxdLCEoZD5yKSYmKG5bZCoyKzFdIT09ZiYmKGUub3B0X2xlbis9KGYtbltkKjIrMV0pKm5bZCoyXSxuW2QqMisxXT1mKSx1LS0pfX0sZGU9KGUsdCxuKT0+e2xldCByPUFycmF5KDE2KSxpPTAsYSxvO2ZvcihhPTE7YTw9aDthKyspaT1pK25bYS0xXTw8MSxyW2FdPWk7Zm9yKG89MDtvPD10O28rKyl7bGV0IHQ9ZVtvKjIrMV07dCE9PTAmJihlW28qMl09Y2Uoclt0XSsrLHQpKX19LGZlPSgpPT57bGV0IGUsdCxuLHIsaSxhPUFycmF5KDE2KTtmb3Iobj0wLHI9MDtyPGwtMTtyKyspZm9yKGpbcl09bixlPTA7ZTwxPDxTW3JdO2UrKylBW24rK109cjtmb3IoQVtuLTFdPXIsaT0wLHI9MDtyPDE2O3IrKylmb3IoZWVbcl09aSxlPTA7ZTwxPDxDW3JdO2UrKylrW2krK109cjtmb3IoaT4+PTc7cjxmO3IrKylmb3IoZWVbcl09aTw8NyxlPTA7ZTwxPDxDW3JdLTc7ZSsrKWtbMjU2K2krK109cjtmb3IodD0wO3Q8PWg7dCsrKWFbdF09MDtmb3IoZT0wO2U8PTE0MzspRFtlKjIrMV09OCxlKyssYVs4XSsrO2Zvcig7ZTw9MjU1OylEW2UqMisxXT05LGUrKyxhWzldKys7Zm9yKDtlPD0yNzk7KURbZSoyKzFdPTcsZSsrLGFbN10rKztmb3IoO2U8PTI4NzspRFtlKjIrMV09OCxlKyssYVs4XSsrO2ZvcihkZShELDI4NyxhKSxlPTA7ZTxmO2UrKylPW2UqMisxXT01LE9bZSoyXT1jZShlLDUpO25lPW5ldyB0ZShELFMsMjU3LGQsaCkscmU9bmV3IHRlKE8sQywwLGYsaCksaWU9bmV3IHRlKFtdLHcsMCxwLF8pfSxwZT1lPT57bGV0IHQ7Zm9yKHQ9MDt0PGQ7dCsrKWUuZHluX2x0cmVlW3QqMl09MDtmb3IodD0wO3Q8Zjt0KyspZS5keW5fZHRyZWVbdCoyXT0wO2Zvcih0PTA7dDxwO3QrKyllLmJsX3RyZWVbdCoyXT0wO2UuZHluX2x0cmVlW3YqMl09MSxlLm9wdF9sZW49ZS5zdGF0aWNfbGVuPTAsZS5zeW1fbmV4dD1lLm1hdGNoZXM9MH0sbWU9ZT0+e2UuYmlfdmFsaWQ+OD9zZShlLGUuYmlfYnVmKTplLmJpX3ZhbGlkPjAmJihlLnBlbmRpbmdfYnVmW2UucGVuZGluZysrXT1lLmJpX2J1ZiksZS5iaV9idWY9MCxlLmJpX3ZhbGlkPTB9LGhlPShlLHQsbixyKT0+e2xldCBpPXQqMixhPW4qMjtyZXR1cm4gZVtpXTxlW2FdfHxlW2ldPT09ZVthXSYmclt0XTw9cltuXX0sZ2U9KGUsdCxuKT0+e2xldCByPWUuaGVhcFtuXSxpPW48PDE7Zm9yKDtpPD1lLmhlYXBfbGVuJiYoaTxlLmhlYXBfbGVuJiZoZSh0LGUuaGVhcFtpKzFdLGUuaGVhcFtpXSxlLmRlcHRoKSYmaSsrLCFoZSh0LHIsZS5oZWFwW2ldLGUuZGVwdGgpKTspZS5oZWFwW25dPWUuaGVhcFtpXSxuPWksaTw8PTE7ZS5oZWFwW25dPXJ9LF9lPShlLHQsbik9PntsZXQgcixpLGE9MCxvLHM7aWYoZS5zeW1fbmV4dCE9PTApZG8gcj1lLnBlbmRpbmdfYnVmW2Uuc3ltX2J1ZithKytdJjI1NSxyKz0oZS5wZW5kaW5nX2J1ZltlLnN5bV9idWYrYSsrXSYyNTUpPDw4LGk9ZS5wZW5kaW5nX2J1ZltlLnN5bV9idWYrYSsrXSxyPT09MD9OKGUsaSx0KToobz1BW2ldLE4oZSxvK3UrMSx0KSxzPVNbb10scyE9PTAmJihpLT1qW29dLE0oZSxpLHMpKSxyLS0sbz1vZShyKSxOKGUsbyxuKSxzPUNbb10scyE9PTAmJihyLT1lZVtvXSxNKGUscixzKSkpO3doaWxlKGE8ZS5zeW1fbmV4dCk7TihlLHYsdCl9LHZlPShlLHQpPT57bGV0IG49dC5keW5fdHJlZSxyPXQuc3RhdF9kZXNjLnN0YXRpY190cmVlLGk9dC5zdGF0X2Rlc2MuaGFzX3N0cmVlLGE9dC5zdGF0X2Rlc2MuZWxlbXMsbyxzLGM9LTEsbDtmb3IoZS5oZWFwX2xlbj0wLGUuaGVhcF9tYXg9bSxvPTA7bzxhO28rKyluW28qMl09PT0wP25bbyoyKzFdPTA6KGUuaGVhcFsrK2UuaGVhcF9sZW5dPWM9byxlLmRlcHRoW29dPTApO2Zvcig7ZS5oZWFwX2xlbjwyOylsPWUuaGVhcFsrK2UuaGVhcF9sZW5dPWM8Mj8rK2M6MCxuW2wqMl09MSxlLmRlcHRoW2xdPTAsZS5vcHRfbGVuLS0saSYmKGUuc3RhdGljX2xlbi09cltsKjIrMV0pO2Zvcih0Lm1heF9jb2RlPWMsbz1lLmhlYXBfbGVuPj4xO28+PTE7by0tKWdlKGUsbixvKTtsPWE7ZG8gbz1lLmhlYXBbMV0sZS5oZWFwWzFdPWUuaGVhcFtlLmhlYXBfbGVuLS1dLGdlKGUsbiwxKSxzPWUuaGVhcFsxXSxlLmhlYXBbLS1lLmhlYXBfbWF4XT1vLGUuaGVhcFstLWUuaGVhcF9tYXhdPXMsbltsKjJdPW5bbyoyXStuW3MqMl0sZS5kZXB0aFtsXT0oZS5kZXB0aFtvXT49ZS5kZXB0aFtzXT9lLmRlcHRoW29dOmUuZGVwdGhbc10pKzEsbltvKjIrMV09bltzKjIrMV09bCxlLmhlYXBbMV09bCsrLGdlKGUsbiwxKTt3aGlsZShlLmhlYXBfbGVuPj0yKTtlLmhlYXBbLS1lLmhlYXBfbWF4XT1lLmhlYXBbMV0sdWUoZSx0KSxkZShuLGMsZS5ibF9jb3VudCl9LHllPShlLHQsbik9PntsZXQgcixpPS0xLGEsbz10WzFdLHM9MCxjPTcsbD00O2ZvcihvPT09MCYmKGM9MTM4LGw9MyksdFsobisxKSoyKzFdPTY1NTM1LHI9MDtyPD1uO3IrKylhPW8sbz10WyhyKzEpKjIrMV0sISgrK3M8YyYmYT09PW8pJiYoczxsP2UuYmxfdHJlZVthKjJdKz1zOmE9PT0wP3M8PTEwP2UuYmxfdHJlZVtiKjJdKys6ZS5ibF90cmVlW3gqMl0rKzooYSE9PWkmJmUuYmxfdHJlZVthKjJdKyssZS5ibF90cmVlW3kqMl0rKykscz0wLGk9YSxvPT09MD8oYz0xMzgsbD0zKTphPT09bz8oYz02LGw9Myk6KGM9NyxsPTQpKX0sYmU9KGUsdCxuKT0+e2xldCByLGk9LTEsYSxvPXRbMV0scz0wLGM9NyxsPTQ7Zm9yKG89PT0wJiYoYz0xMzgsbD0zKSxyPTA7cjw9bjtyKyspaWYoYT1vLG89dFsocisxKSoyKzFdLCEoKytzPGMmJmE9PT1vKSl7aWYoczxsKWRvIE4oZSxhLGUuYmxfdHJlZSk7d2hpbGUoLS1zIT09MCk7ZWxzZSBhPT09MD9zPD0xMD8oTihlLGIsZS5ibF90cmVlKSxNKGUscy0zLDMpKTooTihlLHgsZS5ibF90cmVlKSxNKGUscy0xMSw3KSk6KGEhPT1pJiYoTihlLGEsZS5ibF90cmVlKSxzLS0pLE4oZSx5LGUuYmxfdHJlZSksTShlLHMtMywyKSk7cz0wLGk9YSxvPT09MD8oYz0xMzgsbD0zKTphPT09bz8oYz02LGw9Myk6KGM9NyxsPTQpfX0seGU9ZT0+e2xldCB0O2Zvcih5ZShlLGUuZHluX2x0cmVlLGUubF9kZXNjLm1heF9jb2RlKSx5ZShlLGUuZHluX2R0cmVlLGUuZF9kZXNjLm1heF9jb2RlKSx2ZShlLGUuYmxfZGVzYyksdD1wLTE7dD49MyYmZS5ibF90cmVlW1RbdF0qMisxXT09PTA7dC0tKTtyZXR1cm4gZS5vcHRfbGVuKz0zKih0KzEpKzUrNSs0LHR9LFNlPShlLHQsbixyKT0+e2xldCBpO2ZvcihNKGUsdC0yNTcsNSksTShlLG4tMSw1KSxNKGUsci00LDQpLGk9MDtpPHI7aSsrKU0oZSxlLmJsX3RyZWVbVFtpXSoyKzFdLDMpO2JlKGUsZS5keW5fbHRyZWUsdC0xKSxiZShlLGUuZHluX2R0cmVlLG4tMSl9LENlPWU9PntsZXQgdD00MDkzNjI0NDQ3LGk7Zm9yKGk9MDtpPD0zMTtpKyssdD4+Pj0xKWlmKHQmMSYmZS5keW5fbHRyZWVbaSoyXSE9PTApcmV0dXJuIG47aWYoZS5keW5fbHRyZWVbMThdIT09MHx8ZS5keW5fbHRyZWVbMjBdIT09MHx8ZS5keW5fbHRyZWVbMjZdIT09MClyZXR1cm4gcjtmb3IoaT0zMjtpPHU7aSsrKWlmKGUuZHluX2x0cmVlW2kqMl0hPT0wKXJldHVybiByO3JldHVybiBufSx3ZT0hMSxUZT1lPT57d2V8fChmZSgpLHdlPSEwKSxlLmxfZGVzYz1uZXcgYWUoZS5keW5fbHRyZWUsbmUpLGUuZF9kZXNjPW5ldyBhZShlLmR5bl9kdHJlZSxyZSksZS5ibF9kZXNjPW5ldyBhZShlLmJsX3RyZWUsaWUpLGUuYmlfYnVmPTAsZS5iaV92YWxpZD0wLHBlKGUpfSxFZT0oZSx0LG4scik9PntNKGUsKG88PDEpKyArISFyLDMpLG1lKGUpLHNlKGUsbiksc2UoZSx+biksbiYmZS5wZW5kaW5nX2J1Zi5zZXQoZS53aW5kb3cuc3ViYXJyYXkodCx0K24pLGUucGVuZGluZyksZS5wZW5kaW5nKz1ufSxEZT1lPT57TShlLHM8PDEsMyksTihlLHYsRCksbGUoZSl9LE9lPShlLG4scixhKT0+e2xldCBvLGwsdT0wO2UubGV2ZWw+MD8oZS5zdHJtLmRhdGFfdHlwZT09PWkmJihlLnN0cm0uZGF0YV90eXBlPUNlKGUpKSx2ZShlLGUubF9kZXNjKSx2ZShlLGUuZF9kZXNjKSx1PXhlKGUpLG89ZS5vcHRfbGVuKzMrNz4+PjMsbD1lLnN0YXRpY19sZW4rMys3Pj4+MyxsPD1vJiYobz1sKSk6bz1sPXIrNSxyKzQ8PW8mJm4hPT0tMT9FZShlLG4scixhKTplLnN0cmF0ZWd5PT09dHx8bD09PW8/KE0oZSwoczw8MSkrICshIWEsMyksX2UoZSxELE8pKTooTShlLChjPDwxKSsgKyEhYSwzKSxTZShlLGUubF9kZXNjLm1heF9jb2RlKzEsZS5kX2Rlc2MubWF4X2NvZGUrMSx1KzEpLF9lKGUsZS5keW5fbHRyZWUsZS5keW5fZHRyZWUpKSxwZShlKSxhJiZtZShlKX0sUD0oZSx0LG4pPT4oZS5wZW5kaW5nX2J1ZltlLnN5bV9idWYrZS5zeW1fbmV4dCsrXT10LGUucGVuZGluZ19idWZbZS5zeW1fYnVmK2Uuc3ltX25leHQrK109dD4+OCxlLnBlbmRpbmdfYnVmW2Uuc3ltX2J1ZitlLnN5bV9uZXh0KytdPW4sdD09PTA/ZS5keW5fbHRyZWVbbioyXSsrOihlLm1hdGNoZXMrKyx0LS0sZS5keW5fbHRyZWVbKEFbbl0rdSsxKSoyXSsrLGUuZHluX2R0cmVlW29lKHQpKjJdKyspLGUuc3ltX25leHQ9PT1lLnN5bV9lbmQpLGtlPShlLHQsbixyKT0+e2xldCBpPWUmNjU1MzV8MCxhPWU+Pj4xNiY2NTUzNXwwLG89MDtmb3IoO24hPT0wOyl7bz1uPjJlMz8yZTM6bixuLT1vO2RvIGk9aSt0W3IrK118MCxhPWEraXwwO3doaWxlKC0tbyk7aSU9NjU1MjEsYSU9NjU1MjF9cmV0dXJuIGl8YTw8MTZ8MH0sQWU9bmV3IFVpbnQzMkFycmF5KCgoKT0+e2xldCBlLHQ9W107Zm9yKHZhciBuPTA7bjwyNTY7bisrKXtlPW47Zm9yKHZhciByPTA7cjw4O3IrKyllPWUmMT8zOTg4MjkyMzg0XmU+Pj4xOmU+Pj4xO3Rbbl09ZX1yZXR1cm4gdH0pKCkpLEY9KGUsdCxuLHIpPT57bGV0IGk9QWUsYT1yK247ZV49LTE7Zm9yKGxldCBuPXI7bjxhO24rKyllPWU+Pj44XmlbKGVedFtuXSkmMjU1XTtyZXR1cm4gZV4tMX0sST17MjpgbmVlZCBkaWN0aW9uYXJ5YCwxOmBzdHJlYW0gZW5kYCwwOmBgLCItMSI6YGZpbGUgZXJyb3JgLCItMiI6YHN0cmVhbSBlcnJvcmAsIi0zIjpgZGF0YSBlcnJvcmAsIi00IjpgaW5zdWZmaWNpZW50IG1lbW9yeWAsIi01IjpgYnVmZmVyIGVycm9yYCwiLTYiOmBpbmNvbXBhdGlibGUgdmVyc2lvbmB9LGplPTAsTWU9MSxOZT0yLFBlPTMsRmU9NCxJZT01LExlPTYsUmU9MCx6ZT0xLEJlPTIsVmU9LTEsSGU9LTIsVWU9LTMsV2U9LTQsR2U9LTUsS2U9OSxxZT0xNSxKZT04LFllPTU3MyxMPTMsUj0yNTgsej0yNjIsWGU9MzIsWmU9NDIsUWU9NTcsJGU9NjksZXQ9NzMsdHQ9OTEsbnQ9MTAzLEI9MTEzLHJ0PTY2NixWPTEsaXQ9MixIPTMsYXQ9NCxvdD0zLFU9KGUsdCk9PihlLm1zZz1JW3RdLHQpLHN0PWU9PmUqMi0oZT40Pzk6MCksVz1lPT57bGV0IHQ9ZS5sZW5ndGg7Zm9yKDstLXQ+PTA7KWVbdF09MH0sY3Q9ZT0+e2xldCB0LG4scixpPWUud19zaXplO3Q9ZS5oYXNoX3NpemUscj10O2RvIG49ZS5oZWFkWy0tcl0sZS5oZWFkW3JdPW4+PWk/bi1pOjA7d2hpbGUoLS10KTt0PWkscj10O2RvIG49ZS5wcmV2Wy0tcl0sZS5wcmV2W3JdPW4+PWk/bi1pOjA7d2hpbGUoLS10KX0sbHQ9KGUsdCxuKT0+KHQ8PGUuaGFzaF9zaGlmdF5uKSZlLmhhc2hfbWFzayxHPShlLHQpPT57bGV0IG47aWYoZS5sZWdhY3lfaGFzaCluPWUuaW5zX2g9bHQoZSxlLmluc19oLGUud2luZG93W3QrTC0xXSk7ZWxzZXtsZXQgcj1lLndpbmRvdyxpPXJbdF18clt0KzFdPDw4fHJbdCsyXTw8MTZ8clt0KzNdPDwyNDtuPWUuaW5zX2g9TWF0aC5pbXVsKGksNjY1MjEpKzY2NTIxPj4+MTYmZS5oYXNoX21hc2t9bGV0IHI9ZS5wcmV2W3QmZS53X21hc2tdPWUuaGVhZFtuXTtyZXR1cm4gZS5oZWFkW25dPXQscn0sSz1lPT57bGV0IHQ9ZS5zdGF0ZSxuPXQucGVuZGluZztuPmUuYXZhaWxfb3V0JiYobj1lLmF2YWlsX291dCksbiE9PTAmJihlLm91dHB1dC5zZXQodC5wZW5kaW5nX2J1Zi5zdWJhcnJheSh0LnBlbmRpbmdfb3V0LHQucGVuZGluZ19vdXQrbiksZS5uZXh0X291dCksZS5uZXh0X291dCs9bix0LnBlbmRpbmdfb3V0Kz1uLGUudG90YWxfb3V0Kz1uLGUuYXZhaWxfb3V0LT1uLHQucGVuZGluZy09bix0LnBlbmRpbmc9PT0wJiYodC5wZW5kaW5nX291dD0wKSl9LHE9KGUsdCk9PntPZShlLGUuYmxvY2tfc3RhcnQ+PTA/ZS5ibG9ja19zdGFydDotMSxlLnN0cnN0YXJ0LWUuYmxvY2tfc3RhcnQsdCksZS5ibG9ja19zdGFydD1lLnN0cnN0YXJ0LEsoZS5zdHJtKX0sSj0oZSx0KT0+e2UucGVuZGluZ19idWZbZS5wZW5kaW5nKytdPXR9LHV0PShlLHQpPT57ZS5wZW5kaW5nX2J1ZltlLnBlbmRpbmcrK109dD4+PjgmMjU1LGUucGVuZGluZ19idWZbZS5wZW5kaW5nKytdPXQmMjU1fSxkdD0oZSx0LG4scik9PntsZXQgaT1lLmF2YWlsX2luO3JldHVybiBpPnImJihpPXIpLGk9PT0wPzA6KGUuYXZhaWxfaW4tPWksdC5zZXQoZS5pbnB1dC5zdWJhcnJheShlLm5leHRfaW4sZS5uZXh0X2luK2kpLG4pLGUuc3RhdGUud3JhcD09PTE/ZS5hZGxlcj1rZShlLmFkbGVyLHQsaSxuKTplLnN0YXRlLndyYXA9PT0yJiYoZS5hZGxlcj1GKGUuYWRsZXIsdCxpLG4pKSxlLm5leHRfaW4rPWksZS50b3RhbF9pbis9aSxpKX0sZnQ9KGUsdCk9PntsZXQgbj1lLm1heF9jaGFpbl9sZW5ndGgscj1lLnN0cnN0YXJ0LGksYSxvPWUucHJldl9sZW5ndGgscz1lLm5pY2VfbWF0Y2gsYz1lLnN0cnN0YXJ0PmUud19zaXplLXo/ZS5zdHJzdGFydC0oZS53X3NpemUteik6MCxsPWUud2luZG93LHU9ZS53X21hc2ssZD1lLnByZXYsZj1lLnN0cnN0YXJ0K1IscD1sW3Irby0xXSxtPWxbcitvXTtlLnByZXZfbGVuZ3RoPj1lLmdvb2RfbWF0Y2gmJihuPj49Mikscz5lLmxvb2thaGVhZCYmKHM9ZS5sb29rYWhlYWQpO2Rve2lmKGk9dCxsW2krb10hPT1tfHxsW2krby0xXSE9PXB8fGxbaV0hPT1sW3JdfHxsWysraV0hPT1sW3IrMV0pY29udGludWU7cis9MixpKys7ZG87d2hpbGUobFsrK3JdPT09bFsrK2ldJiZsWysrcl09PT1sWysraV0mJmxbKytyXT09PWxbKytpXSYmbFsrK3JdPT09bFsrK2ldJiZsWysrcl09PT1sWysraV0mJmxbKytyXT09PWxbKytpXSYmbFsrK3JdPT09bFsrK2ldJiZsWysrcl09PT1sWysraV0mJnI8Zik7aWYoYT1SLShmLXIpLHI9Zi1SLGE+byl7aWYoZS5tYXRjaF9zdGFydD10LG89YSxhPj1zKWJyZWFrO3A9bFtyK28tMV0sbT1sW3Irb119fXdoaWxlKCh0PWRbdCZ1XSk+YyYmLS1uIT09MCk7cmV0dXJuIG88PWUubG9va2FoZWFkP286ZS5sb29rYWhlYWR9LHB0PWU9PntsZXQgdD1lLndfc2l6ZSxuLHIsaTtkb3tpZihyPWUud2luZG93X3NpemUtZS5sb29rYWhlYWQtZS5zdHJzdGFydCxlLnN0cnN0YXJ0Pj10Kyh0LXopJiYoZS53aW5kb3cuc2V0KGUud2luZG93LnN1YmFycmF5KHQsdCt0LXIpLDApLGUubWF0Y2hfc3RhcnQtPXQsZS5zdHJzdGFydC09dCxlLmJsb2NrX3N0YXJ0LT10LGUuaW5zZXJ0PmUuc3Ryc3RhcnQmJihlLmluc2VydD1lLnN0cnN0YXJ0KSxjdChlKSxyKz10KSxlLnN0cm0uYXZhaWxfaW49PT0wKWJyZWFrO2lmKG49ZHQoZS5zdHJtLGUud2luZG93LGUuc3Ryc3RhcnQrZS5sb29rYWhlYWQsciksZS5sb29rYWhlYWQrPW4sIWUubGVnYWN5X2hhc2gpe2lmKGUubG9va2FoZWFkK2UuaW5zZXJ0PkwpZm9yKGk9ZS5zdHJzdGFydC1lLmluc2VydDtlLmluc2VydCYmKEcoZSxpKSxpKyssZS5pbnNlcnQtLSwhKGUubG9va2FoZWFkK2UuaW5zZXJ0PD1MKSk7KTt9ZWxzZSBpZihlLmxvb2thaGVhZCtlLmluc2VydD49TClmb3IoaT1lLnN0cnN0YXJ0LWUuaW5zZXJ0LGUuaW5zX2g9ZS53aW5kb3dbaV0sZS5pbnNfaD1sdChlLGUuaW5zX2gsZS53aW5kb3dbaSsxXSk7ZS5pbnNlcnQmJihHKGUsaSksaSsrLGUuaW5zZXJ0LS0sIShlLmxvb2thaGVhZCtlLmluc2VydDxMKSk7KTt9d2hpbGUoZS5sb29rYWhlYWQ8eiYmZS5zdHJtLmF2YWlsX2luIT09MCl9LG10PShlLHQpPT57bGV0IG49ZS5wZW5kaW5nX2J1Zl9zaXplLTU+ZS53X3NpemU/ZS53X3NpemU6ZS5wZW5kaW5nX2J1Zl9zaXplLTUscixpLGEsbz0wLHM9ZS5zdHJtLmF2YWlsX2luO2Rve2lmKHI9NjU1MzUsYT1lLmJpX3ZhbGlkKzQyPj4zLGUuc3RybS5hdmFpbF9vdXQ8YXx8KGE9ZS5zdHJtLmF2YWlsX291dC1hLGk9ZS5zdHJzdGFydC1lLmJsb2NrX3N0YXJ0LHI+aStlLnN0cm0uYXZhaWxfaW4mJihyPWkrZS5zdHJtLmF2YWlsX2luKSxyPmEmJihyPWEpLHI8biYmKHI9PT0wJiZ0IT09NHx8dD09PTB8fHIhPT1pK2Uuc3RybS5hdmFpbF9pbikpKWJyZWFrO289Kyh0PT09NCYmcj09PWkrZS5zdHJtLmF2YWlsX2luKSxFZShlLDAsMCxvKSxlLnBlbmRpbmdfYnVmW2UucGVuZGluZy00XT1yLGUucGVuZGluZ19idWZbZS5wZW5kaW5nLTNdPXI+PjgsZS5wZW5kaW5nX2J1ZltlLnBlbmRpbmctMl09fnIsZS5wZW5kaW5nX2J1ZltlLnBlbmRpbmctMV09fnI+PjgsSyhlLnN0cm0pLGkmJihpPnImJihpPXIpLGUuc3RybS5vdXRwdXQuc2V0KGUud2luZG93LnN1YmFycmF5KGUuYmxvY2tfc3RhcnQsZS5ibG9ja19zdGFydCtpKSxlLnN0cm0ubmV4dF9vdXQpLGUuc3RybS5uZXh0X291dCs9aSxlLnN0cm0uYXZhaWxfb3V0LT1pLGUuc3RybS50b3RhbF9vdXQrPWksZS5ibG9ja19zdGFydCs9aSxyLT1pKSxyJiYoZHQoZS5zdHJtLGUuc3RybS5vdXRwdXQsZS5zdHJtLm5leHRfb3V0LHIpLGUuc3RybS5uZXh0X291dCs9cixlLnN0cm0uYXZhaWxfb3V0LT1yLGUuc3RybS50b3RhbF9vdXQrPXIpfXdoaWxlKG89PT0wKTtyZXR1cm4gcy09ZS5zdHJtLmF2YWlsX2luLHMmJihzPj1lLndfc2l6ZT8oZS5tYXRjaGVzPTIsZS53aW5kb3cuc2V0KGUuc3RybS5pbnB1dC5zdWJhcnJheShlLnN0cm0ubmV4dF9pbi1lLndfc2l6ZSxlLnN0cm0ubmV4dF9pbiksMCksZS5zdHJzdGFydD1lLndfc2l6ZSxlLmluc2VydD1lLnN0cnN0YXJ0KTooZS53aW5kb3dfc2l6ZS1lLnN0cnN0YXJ0PD1zJiYoZS5zdHJzdGFydC09ZS53X3NpemUsZS53aW5kb3cuc2V0KGUud2luZG93LnN1YmFycmF5KGUud19zaXplLGUud19zaXplK2Uuc3Ryc3RhcnQpLDApLGUubWF0Y2hlczwyJiZlLm1hdGNoZXMrKyxlLmluc2VydD5lLnN0cnN0YXJ0JiYoZS5pbnNlcnQ9ZS5zdHJzdGFydCkpLGUud2luZG93LnNldChlLnN0cm0uaW5wdXQuc3ViYXJyYXkoZS5zdHJtLm5leHRfaW4tcyxlLnN0cm0ubmV4dF9pbiksZS5zdHJzdGFydCksZS5zdHJzdGFydCs9cyxlLmluc2VydCs9cz5lLndfc2l6ZS1lLmluc2VydD9lLndfc2l6ZS1lLmluc2VydDpzKSxlLmJsb2NrX3N0YXJ0PWUuc3Ryc3RhcnQpLGUuaGlnaF93YXRlcjxlLnN0cnN0YXJ0JiYoZS5oaWdoX3dhdGVyPWUuc3Ryc3RhcnQpLG8/YXQ6dCE9PTAmJnQhPT00JiZlLnN0cm0uYXZhaWxfaW49PT0wJiZlLnN0cnN0YXJ0PT09ZS5ibG9ja19zdGFydD9pdDooYT1lLndpbmRvd19zaXplLWUuc3Ryc3RhcnQsZS5zdHJtLmF2YWlsX2luPmEmJmUuYmxvY2tfc3RhcnQ+PWUud19zaXplJiYoZS5ibG9ja19zdGFydC09ZS53X3NpemUsZS5zdHJzdGFydC09ZS53X3NpemUsZS53aW5kb3cuc2V0KGUud2luZG93LnN1YmFycmF5KGUud19zaXplLGUud19zaXplK2Uuc3Ryc3RhcnQpLDApLGUubWF0Y2hlczwyJiZlLm1hdGNoZXMrKyxhKz1lLndfc2l6ZSxlLmluc2VydD5lLnN0cnN0YXJ0JiYoZS5pbnNlcnQ9ZS5zdHJzdGFydCkpLGE+ZS5zdHJtLmF2YWlsX2luJiYoYT1lLnN0cm0uYXZhaWxfaW4pLGEmJihkdChlLnN0cm0sZS53aW5kb3csZS5zdHJzdGFydCxhKSxlLnN0cnN0YXJ0Kz1hLGUuaW5zZXJ0Kz1hPmUud19zaXplLWUuaW5zZXJ0P2Uud19zaXplLWUuaW5zZXJ0OmEpLGUuaGlnaF93YXRlcjxlLnN0cnN0YXJ0JiYoZS5oaWdoX3dhdGVyPWUuc3Ryc3RhcnQpLGE9ZS5iaV92YWxpZCs0Mj4+MyxhPWUucGVuZGluZ19idWZfc2l6ZS1hPjY1NTM1PzY1NTM1OmUucGVuZGluZ19idWZfc2l6ZS1hLG49YT5lLndfc2l6ZT9lLndfc2l6ZTphLGk9ZS5zdHJzdGFydC1lLmJsb2NrX3N0YXJ0LChpPj1ufHwoaXx8dD09PTQpJiZ0IT09MCYmZS5zdHJtLmF2YWlsX2luPT09MCYmaTw9YSkmJihyPWk+YT9hOmksbz0rKHQ9PT00JiZlLnN0cm0uYXZhaWxfaW49PT0wJiZyPT09aSksRWUoZSxlLmJsb2NrX3N0YXJ0LHIsbyksZS5ibG9ja19zdGFydCs9cixLKGUuc3RybSkpLG8/SDpWKX0saHQ9KGUsdCk9PntsZXQgbixyO2Zvcig7Oyl7aWYoZS5sb29rYWhlYWQ8eil7aWYocHQoZSksZS5sb29rYWhlYWQ8eiYmdD09PTApcmV0dXJuIFY7aWYoZS5sb29rYWhlYWQ9PT0wKWJyZWFrfWlmKG49MCxlLmxvb2thaGVhZD49TCYmKG49RyhlLGUuc3Ryc3RhcnQpKSxuIT09MCYmZS5zdHJzdGFydC1uPD1lLndfc2l6ZS16JiYoZS5tYXRjaF9sZW5ndGg9ZnQoZSxuKSksZS5tYXRjaF9sZW5ndGg+PUwpaWYocj1QKGUsZS5zdHJzdGFydC1lLm1hdGNoX3N0YXJ0LGUubWF0Y2hfbGVuZ3RoLUwpLGUubG9va2FoZWFkLT1lLm1hdGNoX2xlbmd0aCxlLm1hdGNoX2xlbmd0aDw9ZS5tYXhfbGF6eV9tYXRjaCYmZS5sb29rYWhlYWQ+PUwpe2UubWF0Y2hfbGVuZ3RoLS07ZG8gZS5zdHJzdGFydCsrLG49RyhlLGUuc3Ryc3RhcnQpO3doaWxlKC0tZS5tYXRjaF9sZW5ndGghPT0wKTtlLnN0cnN0YXJ0Kyt9ZWxzZSBlLnN0cnN0YXJ0Kz1lLm1hdGNoX2xlbmd0aCxlLm1hdGNoX2xlbmd0aD0wLGUubGVnYWN5X2hhc2gmJihlLmluc19oPWUud2luZG93W2Uuc3Ryc3RhcnRdLGUuaW5zX2g9bHQoZSxlLmluc19oLGUud2luZG93W2Uuc3Ryc3RhcnQrMV0pKTtlbHNlIHI9UChlLDAsZS53aW5kb3dbZS5zdHJzdGFydF0pLGUubG9va2FoZWFkLS0sZS5zdHJzdGFydCsrO2lmKHImJihxKGUsITEpLGUuc3RybS5hdmFpbF9vdXQ9PT0wKSlyZXR1cm4gVn1yZXR1cm4gZS5pbnNlcnQ9ZS5zdHJzdGFydDxMLTE/ZS5zdHJzdGFydDpMLTEsdD09PTQ/KHEoZSwhMCksZS5zdHJtLmF2YWlsX291dD09PTA/SDphdCk6ZS5zeW1fbmV4dCYmKHEoZSwhMSksZS5zdHJtLmF2YWlsX291dD09PTApP1Y6aXR9LGd0PShlLHQpPT57bGV0IG4scixpO2Zvcig7Oyl7aWYoZS5sb29rYWhlYWQ8eil7aWYocHQoZSksZS5sb29rYWhlYWQ8eiYmdD09PTApcmV0dXJuIFY7aWYoZS5sb29rYWhlYWQ9PT0wKWJyZWFrfWlmKG49MCxlLmxvb2thaGVhZD49TCYmKG49RyhlLGUuc3Ryc3RhcnQpKSxlLnByZXZfbGVuZ3RoPWUubWF0Y2hfbGVuZ3RoLGUucHJldl9tYXRjaD1lLm1hdGNoX3N0YXJ0LGUubWF0Y2hfbGVuZ3RoPUwtMSxuIT09MCYmZS5wcmV2X2xlbmd0aDxlLm1heF9sYXp5X21hdGNoJiZlLnN0cnN0YXJ0LW48PWUud19zaXplLXomJihlLm1hdGNoX2xlbmd0aD1mdChlLG4pLGUubWF0Y2hfbGVuZ3RoPD01JiYoZS5zdHJhdGVneT09PTF8fGUubWF0Y2hfbGVuZ3RoPT09TCYmZS5zdHJzdGFydC1lLm1hdGNoX3N0YXJ0PjQwOTYpJiYoZS5tYXRjaF9sZW5ndGg9TC0xKSksZS5wcmV2X2xlbmd0aD49TCYmZS5tYXRjaF9sZW5ndGg8PWUucHJldl9sZW5ndGgpe2k9ZS5zdHJzdGFydCtlLmxvb2thaGVhZC1MLHI9UChlLGUuc3Ryc3RhcnQtMS1lLnByZXZfbWF0Y2gsZS5wcmV2X2xlbmd0aC1MKSxlLmxvb2thaGVhZC09ZS5wcmV2X2xlbmd0aC0xLGUucHJldl9sZW5ndGgtPTI7ZG8rK2Uuc3Ryc3RhcnQ8PWkmJihuPUcoZSxlLnN0cnN0YXJ0KSk7d2hpbGUoLS1lLnByZXZfbGVuZ3RoIT09MCk7aWYoZS5tYXRjaF9hdmFpbGFibGU9MCxlLm1hdGNoX2xlbmd0aD1MLTEsZS5zdHJzdGFydCsrLHImJihxKGUsITEpLGUuc3RybS5hdmFpbF9vdXQ9PT0wKSlyZXR1cm4gVn1lbHNlIGlmKGUubWF0Y2hfYXZhaWxhYmxlKXtpZihyPVAoZSwwLGUud2luZG93W2Uuc3Ryc3RhcnQtMV0pLHImJnEoZSwhMSksZS5zdHJzdGFydCsrLGUubG9va2FoZWFkLS0sZS5zdHJtLmF2YWlsX291dD09PTApcmV0dXJuIFZ9ZWxzZSBlLm1hdGNoX2F2YWlsYWJsZT0xLGUuc3Ryc3RhcnQrKyxlLmxvb2thaGVhZC0tfXJldHVybiBlLm1hdGNoX2F2YWlsYWJsZSYmKHI9UChlLDAsZS53aW5kb3dbZS5zdHJzdGFydC0xXSksZS5tYXRjaF9hdmFpbGFibGU9MCksZS5pbnNlcnQ9ZS5zdHJzdGFydDxMLTE/ZS5zdHJzdGFydDpMLTEsdD09PTQ/KHEoZSwhMCksZS5zdHJtLmF2YWlsX291dD09PTA/SDphdCk6ZS5zeW1fbmV4dCYmKHEoZSwhMSksZS5zdHJtLmF2YWlsX291dD09PTApP1Y6aXR9LF90PShlLHQpPT57bGV0IG4scixpLGEsbz1lLndpbmRvdztmb3IoOzspe2lmKGUubG9va2FoZWFkPD1SKXtpZihwdChlKSxlLmxvb2thaGVhZDw9UiYmdD09PTApcmV0dXJuIFY7aWYoZS5sb29rYWhlYWQ9PT0wKWJyZWFrfWlmKGUubWF0Y2hfbGVuZ3RoPTAsZS5sb29rYWhlYWQ+PUwmJmUuc3Ryc3RhcnQ+MCYmKGk9ZS5zdHJzdGFydC0xLHI9b1tpXSxyPT09b1srK2ldJiZyPT09b1srK2ldJiZyPT09b1srK2ldKSl7YT1lLnN0cnN0YXJ0K1I7ZG87d2hpbGUocj09PW9bKytpXSYmcj09PW9bKytpXSYmcj09PW9bKytpXSYmcj09PW9bKytpXSYmcj09PW9bKytpXSYmcj09PW9bKytpXSYmcj09PW9bKytpXSYmcj09PW9bKytpXSYmaTxhKTtlLm1hdGNoX2xlbmd0aD1SLShhLWkpLGUubWF0Y2hfbGVuZ3RoPmUubG9va2FoZWFkJiYoZS5tYXRjaF9sZW5ndGg9ZS5sb29rYWhlYWQpfWlmKGUubWF0Y2hfbGVuZ3RoPj1MPyhuPVAoZSwxLGUubWF0Y2hfbGVuZ3RoLUwpLGUubG9va2FoZWFkLT1lLm1hdGNoX2xlbmd0aCxlLnN0cnN0YXJ0Kz1lLm1hdGNoX2xlbmd0aCxlLm1hdGNoX2xlbmd0aD0wKToobj1QKGUsMCxlLndpbmRvd1tlLnN0cnN0YXJ0XSksZS5sb29rYWhlYWQtLSxlLnN0cnN0YXJ0KyspLG4mJihxKGUsITEpLGUuc3RybS5hdmFpbF9vdXQ9PT0wKSlyZXR1cm4gVn1yZXR1cm4gZS5pbnNlcnQ9MCx0PT09ND8ocShlLCEwKSxlLnN0cm0uYXZhaWxfb3V0PT09MD9IOmF0KTplLnN5bV9uZXh0JiYocShlLCExKSxlLnN0cm0uYXZhaWxfb3V0PT09MCk/VjppdH0sdnQ9KGUsdCk9PntsZXQgbjtmb3IoOzspe2lmKGUubG9va2FoZWFkPT09MCYmKHB0KGUpLGUubG9va2FoZWFkPT09MCkpe2lmKHQ9PT0wKXJldHVybiBWO2JyZWFrfWlmKGUubWF0Y2hfbGVuZ3RoPTAsbj1QKGUsMCxlLndpbmRvd1tlLnN0cnN0YXJ0XSksZS5sb29rYWhlYWQtLSxlLnN0cnN0YXJ0KyssbiYmKHEoZSwhMSksZS5zdHJtLmF2YWlsX291dD09PTApKXJldHVybiBWfXJldHVybiBlLmluc2VydD0wLHQ9PT00PyhxKGUsITApLGUuc3RybS5hdmFpbF9vdXQ9PT0wP0g6YXQpOmUuc3ltX25leHQmJihxKGUsITEpLGUuc3RybS5hdmFpbF9vdXQ9PT0wKT9WOml0fSxZPWNsYXNze2NvbnN0cnVjdG9yKGUsdCxuLHIsaSl7dGhpcy5nb29kX2xlbmd0aD1lLHRoaXMubWF4X2xhenk9dCx0aGlzLm5pY2VfbGVuZ3RoPW4sdGhpcy5tYXhfY2hhaW49cix0aGlzLmZ1bmM9aX19LHl0PVtuZXcgWSgwLDAsMCwwLG10KSxuZXcgWSg0LDQsOCw0LGh0KSxuZXcgWSg0LDUsMTYsOCxodCksbmV3IFkoNCw2LDMyLDMyLGh0KSxuZXcgWSg0LDQsMTYsMTYsZ3QpLG5ldyBZKDgsMTYsMzIsMzIsZ3QpLG5ldyBZKDgsMTYsMTI4LDEyOCxndCksbmV3IFkoOCwzMiwxMjgsMjU2LGd0KSxuZXcgWSgzMiwxMjgsMjU4LDEwMjQsZ3QpLG5ldyBZKDMyLDI1OCwyNTgsNDA5NixndCldLGJ0PWU9PntlLndpbmRvd19zaXplPTIqZS53X3NpemUsVyhlLmhlYWQpLGUubWF4X2xhenlfbWF0Y2g9eXRbZS5sZXZlbF0ubWF4X2xhenksZS5nb29kX21hdGNoPXl0W2UubGV2ZWxdLmdvb2RfbGVuZ3RoLGUubmljZV9tYXRjaD15dFtlLmxldmVsXS5uaWNlX2xlbmd0aCxlLm1heF9jaGFpbl9sZW5ndGg9eXRbZS5sZXZlbF0ubWF4X2NoYWluLGUuc3Ryc3RhcnQ9MCxlLmJsb2NrX3N0YXJ0PTAsZS5sb29rYWhlYWQ9MCxlLmluc2VydD0wLGUubWF0Y2hfbGVuZ3RoPWUucHJldl9sZW5ndGg9TC0xLGUubWF0Y2hfYXZhaWxhYmxlPTAsZS5pbnNfaD0wfSx4dD1jbGFzc3tjb25zdHJ1Y3Rvcigpe3RoaXMuc3RybT1udWxsLHRoaXMuc3RhdHVzPTAsdGhpcy5wZW5kaW5nX2J1Zj1udWxsLHRoaXMucGVuZGluZ19idWZfc2l6ZT0wLHRoaXMucGVuZGluZ19vdXQ9MCx0aGlzLnBlbmRpbmc9MCx0aGlzLndyYXA9MCx0aGlzLmd6aGVhZD1udWxsLHRoaXMuZ3ppbmRleD0wLHRoaXMubWV0aG9kPTgsdGhpcy5sYXN0X2ZsdXNoPS0xLHRoaXMud19zaXplPTAsdGhpcy53X2JpdHM9MCx0aGlzLndfbWFzaz0wLHRoaXMud2luZG93PW51bGwsdGhpcy53aW5kb3dfc2l6ZT0wLHRoaXMucHJldj1udWxsLHRoaXMuaGVhZD1udWxsLHRoaXMuaW5zX2g9MCx0aGlzLmxlZ2FjeV9oYXNoPTAsdGhpcy5oYXNoX3NpemU9MCx0aGlzLmhhc2hfYml0cz0wLHRoaXMuaGFzaF9tYXNrPTAsdGhpcy5oYXNoX3NoaWZ0PTAsdGhpcy5ibG9ja19zdGFydD0wLHRoaXMubWF0Y2hfbGVuZ3RoPTAsdGhpcy5wcmV2X21hdGNoPTAsdGhpcy5tYXRjaF9hdmFpbGFibGU9MCx0aGlzLnN0cnN0YXJ0PTAsdGhpcy5tYXRjaF9zdGFydD0wLHRoaXMubG9va2FoZWFkPTAsdGhpcy5wcmV2X2xlbmd0aD0wLHRoaXMubWF4X2NoYWluX2xlbmd0aD0wLHRoaXMubWF4X2xhenlfbWF0Y2g9MCx0aGlzLmxldmVsPTAsdGhpcy5zdHJhdGVneT0wLHRoaXMuZ29vZF9tYXRjaD0wLHRoaXMubmljZV9tYXRjaD0wLHRoaXMuZHluX2x0cmVlPW5ldyBVaW50MTZBcnJheShZZSoyKSx0aGlzLmR5bl9kdHJlZT1uZXcgVWludDE2QXJyYXkoMTIyKSx0aGlzLmJsX3RyZWU9bmV3IFVpbnQxNkFycmF5KDc4KSxXKHRoaXMuZHluX2x0cmVlKSxXKHRoaXMuZHluX2R0cmVlKSxXKHRoaXMuYmxfdHJlZSksdGhpcy5sX2Rlc2M9bnVsbCx0aGlzLmRfZGVzYz1udWxsLHRoaXMuYmxfZGVzYz1udWxsLHRoaXMuYmxfY291bnQ9bmV3IFVpbnQxNkFycmF5KDE2KSx0aGlzLmhlYXA9bmV3IFVpbnQxNkFycmF5KDU3MyksVyh0aGlzLmhlYXApLHRoaXMuaGVhcF9sZW49MCx0aGlzLmhlYXBfbWF4PTAsdGhpcy5kZXB0aD1uZXcgVWludDE2QXJyYXkoNTczKSxXKHRoaXMuZGVwdGgpLHRoaXMuc3ltX2J1Zj0wLHRoaXMubGl0X2J1ZnNpemU9MCx0aGlzLnN5bV9uZXh0PTAsdGhpcy5zeW1fZW5kPTAsdGhpcy5vcHRfbGVuPTAsdGhpcy5zdGF0aWNfbGVuPTAsdGhpcy5tYXRjaGVzPTAsdGhpcy5pbnNlcnQ9MCx0aGlzLmJpX2J1Zj0wLHRoaXMuYmlfdmFsaWQ9MH19LFN0PWU9PntpZighZSlyZXR1cm4gMTtsZXQgdD1lLnN0YXRlO3JldHVybisoIXR8fHQuc3RybSE9PWV8fHQuc3RhdHVzIT09WmUmJnQuc3RhdHVzIT09UWUmJnQuc3RhdHVzIT09JGUmJnQuc3RhdHVzIT09ZXQmJnQuc3RhdHVzIT09dHQmJnQuc3RhdHVzIT09bnQmJnQuc3RhdHVzIT09QiYmdC5zdGF0dXMhPT1ydCl9LEN0PWU9PntpZihTdChlKSlyZXR1cm4gVShlLC0yKTtlLnRvdGFsX2luPWUudG90YWxfb3V0PTAsZS5kYXRhX3R5cGU9MjtsZXQgdD1lLnN0YXRlO3JldHVybiB0LnBlbmRpbmc9MCx0LnBlbmRpbmdfb3V0PTAsdC53cmFwPDAmJih0LndyYXA9LXQud3JhcCksdC5zdGF0dXM9dC53cmFwPT09Mj9RZTp0LndyYXA/WmU6QixlLmFkbGVyPXQud3JhcD09PTI/MDoxLHQubGFzdF9mbHVzaD0tMixUZSh0KSwwfSx3dD1lPT57bGV0IHQ9Q3QoZSk7cmV0dXJuIHQ9PT0wJiZidChlLnN0YXRlKSx0fSxUdD0oZSx0KT0+U3QoZSl8fGUuc3RhdGUud3JhcCE9PTI/LTI6KGUuc3RhdGUuZ3poZWFkPXQsMCksRXQ9KGUsdCxuLHIsaSxhLG8pPT57aWYoIWUpcmV0dXJuLTI7bGV0IHM9MTtpZih0PT09LTEmJih0PTYpLHI8MD8ocz0wLHI9LXIpOnI+MTUmJihzPTIsci09MTYpLGk8MXx8aT5LZXx8biE9PTh8fHI8OHx8cj4xNXx8dDwwfHx0Pjl8fGE8MHx8YT40fHxyPT09OCYmcyE9PTEpcmV0dXJuIFUoZSwtMik7cj09PTgmJihyPTkpO2xldCBjPW5ldyB4dDtyZXR1cm4gZS5zdGF0ZT1jLGMuc3RybT1lLGMuc3RhdHVzPVplLGMud3JhcD1zLGMuZ3poZWFkPW51bGwsYy53X2JpdHM9cixjLndfc2l6ZT0xPDxjLndfYml0cyxjLndfbWFzaz1jLndfc2l6ZS0xLGMubGVnYWN5X2hhc2g9KyEhbyxjLmhhc2hfYml0cz1pKzcsIWMubGVnYWN5X2hhc2gmJmMuaGFzaF9iaXRzPDE1JiYoYy5oYXNoX2JpdHM9MTUpLGMuaGFzaF9zaXplPTE8PGMuaGFzaF9iaXRzLGMuaGFzaF9tYXNrPWMuaGFzaF9zaXplLTEsYy5oYXNoX3NoaWZ0PX5+KChjLmhhc2hfYml0cytMLTEpL0wpLGMud2luZG93PW5ldyBVaW50OEFycmF5KGMud19zaXplKjIpLGMuaGVhZD1uZXcgVWludDE2QXJyYXkoYy5oYXNoX3NpemUpLGMucHJldj1uZXcgVWludDE2QXJyYXkoYy53X3NpemUpLGMubGl0X2J1ZnNpemU9MTw8aSs2LGMucGVuZGluZ19idWZfc2l6ZT1jLmxpdF9idWZzaXplKjQsYy5wZW5kaW5nX2J1Zj1uZXcgVWludDhBcnJheShjLnBlbmRpbmdfYnVmX3NpemUpLGMuc3ltX2J1Zj1jLmxpdF9idWZzaXplLGMuc3ltX2VuZD0oYy5saXRfYnVmc2l6ZS0xKSozLGMubGV2ZWw9dCxjLnN0cmF0ZWd5PWEsYy5tZXRob2Q9bix3dChlKX0sRHQ9KGUsdCk9PkV0KGUsdCw4LHFlLEplLDApLE90PShlLHQpPT57aWYoU3QoZSl8fHQ+NXx8dDwwKXJldHVybiBlP1UoZSwtMik6LTI7bGV0IG49ZS5zdGF0ZTtpZighZS5vdXRwdXR8fGUuYXZhaWxfaW4hPT0wJiYhZS5pbnB1dHx8bi5zdGF0dXM9PT1ydCYmdCE9PTQpcmV0dXJuIFUoZSxlLmF2YWlsX291dD09PTA/LTU6LTIpO2xldCByPW4ubGFzdF9mbHVzaDtpZihuLmxhc3RfZmx1c2g9dCxuLnBlbmRpbmchPT0wKXtpZihLKGUpLGUuYXZhaWxfb3V0PT09MClyZXR1cm4gbi5sYXN0X2ZsdXNoPS0xLDB9ZWxzZSBpZihlLmF2YWlsX2luPT09MCYmc3QodCk8PXN0KHIpJiZ0IT09NClyZXR1cm4gVShlLC01KTtpZihuLnN0YXR1cz09PXJ0JiZlLmF2YWlsX2luIT09MClyZXR1cm4gVShlLC01KTtpZihuLnN0YXR1cz09PVplJiZuLndyYXA9PT0wJiYobi5zdGF0dXM9Qiksbi5zdGF0dXM9PT1aZSl7bGV0IHQ9OCsobi53X2JpdHMtODw8NCk8PDgscj0tMTtpZihyPW4uc3RyYXRlZ3k+PTJ8fG4ubGV2ZWw8Mj8wOm4ubGV2ZWw8Nj8xOm4ubGV2ZWw9PT02PzI6Myx0fD1yPDw2LG4uc3Ryc3RhcnQhPT0wJiYodHw9WGUpLHQrPTMxLXQlMzEsdXQobix0KSxuLnN0cnN0YXJ0IT09MCYmKHV0KG4sZS5hZGxlcj4+PjE2KSx1dChuLGUuYWRsZXImNjU1MzUpKSxlLmFkbGVyPTEsbi5zdGF0dXM9QixLKGUpLG4ucGVuZGluZyE9PTApcmV0dXJuIG4ubGFzdF9mbHVzaD0tMSwwfWlmKG4uc3RhdHVzPT09UWUpe2lmKGUuYWRsZXI9MCxKKG4sMzEpLEoobiwxMzkpLEoobiw4KSxuLmd6aGVhZClKKG4sKyEhbi5nemhlYWQudGV4dCsobi5nemhlYWQuaGNyYz8yOjApKyhuLmd6aGVhZC5leHRyYT80OjApKyhuLmd6aGVhZC5uYW1lPzg6MCkrKG4uZ3poZWFkLmNvbW1lbnQ/MTY6MCkpLEoobixuLmd6aGVhZC50aW1lJjI1NSksSihuLG4uZ3poZWFkLnRpbWU+PjgmMjU1KSxKKG4sbi5nemhlYWQudGltZT4+MTYmMjU1KSxKKG4sbi5nemhlYWQudGltZT4+MjQmMjU1KSxKKG4sbi5sZXZlbD09PTk/MjpuLnN0cmF0ZWd5Pj0yfHxuLmxldmVsPDI/NDowKSxKKG4sbi5nemhlYWQub3MmMjU1KSxuLmd6aGVhZC5leHRyYSYmbi5nemhlYWQuZXh0cmEubGVuZ3RoJiYoSihuLG4uZ3poZWFkLmV4dHJhLmxlbmd0aCYyNTUpLEoobixuLmd6aGVhZC5leHRyYS5sZW5ndGg+PjgmMjU1KSksbi5nemhlYWQuaGNyYyYmKGUuYWRsZXI9RihlLmFkbGVyLG4ucGVuZGluZ19idWYsbi5wZW5kaW5nLDApKSxuLmd6aW5kZXg9MCxuLnN0YXR1cz0kZTtlbHNlIGlmKEoobiwwKSxKKG4sMCksSihuLDApLEoobiwwKSxKKG4sMCksSihuLG4ubGV2ZWw9PT05PzI6bi5zdHJhdGVneT49Mnx8bi5sZXZlbDwyPzQ6MCksSihuLG90KSxuLnN0YXR1cz1CLEsoZSksbi5wZW5kaW5nIT09MClyZXR1cm4gbi5sYXN0X2ZsdXNoPS0xLDB9aWYobi5zdGF0dXM9PT0kZSl7aWYobi5nemhlYWQuZXh0cmEpe2xldCB0PW4ucGVuZGluZyxyPShuLmd6aGVhZC5leHRyYS5sZW5ndGgmNjU1MzUpLW4uZ3ppbmRleDtmb3IoO24ucGVuZGluZytyPm4ucGVuZGluZ19idWZfc2l6ZTspe2xldCBpPW4ucGVuZGluZ19idWZfc2l6ZS1uLnBlbmRpbmc7aWYobi5wZW5kaW5nX2J1Zi5zZXQobi5nemhlYWQuZXh0cmEuc3ViYXJyYXkobi5nemluZGV4LG4uZ3ppbmRleCtpKSxuLnBlbmRpbmcpLG4ucGVuZGluZz1uLnBlbmRpbmdfYnVmX3NpemUsbi5nemhlYWQuaGNyYyYmbi5wZW5kaW5nPnQmJihlLmFkbGVyPUYoZS5hZGxlcixuLnBlbmRpbmdfYnVmLG4ucGVuZGluZy10LHQpKSxuLmd6aW5kZXgrPWksSyhlKSxuLnBlbmRpbmchPT0wKXJldHVybiBuLmxhc3RfZmx1c2g9LTEsMDt0PTAsci09aX1sZXQgaT1uZXcgVWludDhBcnJheShuLmd6aGVhZC5leHRyYSk7bi5wZW5kaW5nX2J1Zi5zZXQoaS5zdWJhcnJheShuLmd6aW5kZXgsbi5nemluZGV4K3IpLG4ucGVuZGluZyksbi5wZW5kaW5nKz1yLG4uZ3poZWFkLmhjcmMmJm4ucGVuZGluZz50JiYoZS5hZGxlcj1GKGUuYWRsZXIsbi5wZW5kaW5nX2J1ZixuLnBlbmRpbmctdCx0KSksbi5nemluZGV4PTB9bi5zdGF0dXM9ZXR9aWYobi5zdGF0dXM9PT1ldCl7aWYobi5nemhlYWQubmFtZSl7bGV0IHQ9bi5wZW5kaW5nLHI7ZG97aWYobi5wZW5kaW5nPT09bi5wZW5kaW5nX2J1Zl9zaXplKXtpZihuLmd6aGVhZC5oY3JjJiZuLnBlbmRpbmc+dCYmKGUuYWRsZXI9RihlLmFkbGVyLG4ucGVuZGluZ19idWYsbi5wZW5kaW5nLXQsdCkpLEsoZSksbi5wZW5kaW5nIT09MClyZXR1cm4gbi5sYXN0X2ZsdXNoPS0xLDA7dD0wfXI9bi5nemluZGV4PG4uZ3poZWFkLm5hbWUubGVuZ3RoP24uZ3poZWFkLm5hbWUuY2hhckNvZGVBdChuLmd6aW5kZXgrKykmMjU1OjAsSihuLHIpfXdoaWxlKHIhPT0wKTtuLmd6aGVhZC5oY3JjJiZuLnBlbmRpbmc+dCYmKGUuYWRsZXI9RihlLmFkbGVyLG4ucGVuZGluZ19idWYsbi5wZW5kaW5nLXQsdCkpLG4uZ3ppbmRleD0wfW4uc3RhdHVzPXR0fWlmKG4uc3RhdHVzPT09dHQpe2lmKG4uZ3poZWFkLmNvbW1lbnQpe2xldCB0PW4ucGVuZGluZyxyO2Rve2lmKG4ucGVuZGluZz09PW4ucGVuZGluZ19idWZfc2l6ZSl7aWYobi5nemhlYWQuaGNyYyYmbi5wZW5kaW5nPnQmJihlLmFkbGVyPUYoZS5hZGxlcixuLnBlbmRpbmdfYnVmLG4ucGVuZGluZy10LHQpKSxLKGUpLG4ucGVuZGluZyE9PTApcmV0dXJuIG4ubGFzdF9mbHVzaD0tMSwwO3Q9MH1yPW4uZ3ppbmRleDxuLmd6aGVhZC5jb21tZW50Lmxlbmd0aD9uLmd6aGVhZC5jb21tZW50LmNoYXJDb2RlQXQobi5nemluZGV4KyspJjI1NTowLEoobixyKX13aGlsZShyIT09MCk7bi5nemhlYWQuaGNyYyYmbi5wZW5kaW5nPnQmJihlLmFkbGVyPUYoZS5hZGxlcixuLnBlbmRpbmdfYnVmLG4ucGVuZGluZy10LHQpKX1uLnN0YXR1cz1udH1pZihuLnN0YXR1cz09PW50KXtpZihuLmd6aGVhZC5oY3JjKXtpZihuLnBlbmRpbmcrMj5uLnBlbmRpbmdfYnVmX3NpemUmJihLKGUpLG4ucGVuZGluZyE9PTApKXJldHVybiBuLmxhc3RfZmx1c2g9LTEsMDtKKG4sZS5hZGxlciYyNTUpLEoobixlLmFkbGVyPj44JjI1NSksZS5hZGxlcj0wfWlmKG4uc3RhdHVzPUIsSyhlKSxuLnBlbmRpbmchPT0wKXJldHVybiBuLmxhc3RfZmx1c2g9LTEsMH1pZihlLmF2YWlsX2luIT09MHx8bi5sb29rYWhlYWQhPT0wfHx0IT09MCYmbi5zdGF0dXMhPT1ydCl7bGV0IHI9bi5sZXZlbD09PTA/bXQobix0KTpuLnN0cmF0ZWd5PT09Mj92dChuLHQpOm4uc3RyYXRlZ3k9PT0zP190KG4sdCk6eXRbbi5sZXZlbF0uZnVuYyhuLHQpO2lmKChyPT09SHx8cj09PWF0KSYmKG4uc3RhdHVzPXJ0KSxyPT09Vnx8cj09PUgpcmV0dXJuIGUuYXZhaWxfb3V0PT09MCYmKG4ubGFzdF9mbHVzaD0tMSksMDtpZihyPT09aXQmJih0PT09MT9EZShuKTp0IT09NSYmKEVlKG4sMCwwLCExKSx0PT09MyYmKFcobi5oZWFkKSxuLmxvb2thaGVhZD09PTAmJihuLnN0cnN0YXJ0PTAsbi5ibG9ja19zdGFydD0wLG4uaW5zZXJ0PTApKSksSyhlKSxlLmF2YWlsX291dD09PTApKXJldHVybiBuLmxhc3RfZmx1c2g9LTEsMH1yZXR1cm4gdD09PTQ/bi53cmFwPD0wPzE6KG4ud3JhcD09PTI/KEoobixlLmFkbGVyJjI1NSksSihuLGUuYWRsZXI+PjgmMjU1KSxKKG4sZS5hZGxlcj4+MTYmMjU1KSxKKG4sZS5hZGxlcj4+MjQmMjU1KSxKKG4sZS50b3RhbF9pbiYyNTUpLEoobixlLnRvdGFsX2luPj44JjI1NSksSihuLGUudG90YWxfaW4+PjE2JjI1NSksSihuLGUudG90YWxfaW4+PjI0JjI1NSkpOih1dChuLGUuYWRsZXI+Pj4xNiksdXQobixlLmFkbGVyJjY1NTM1KSksSyhlKSxuLndyYXA+MCYmKG4ud3JhcD0tbi53cmFwKSwrKG4ucGVuZGluZz09PTApKTowfSxrdD1lPT57aWYoU3QoZSkpcmV0dXJuLTI7bGV0IHQ9ZS5zdGF0ZS5zdGF0dXM7cmV0dXJuIGUuc3RhdGU9bnVsbCx0PT09Qj9VKGUsLTMpOjB9LEF0PShlLHQpPT57bGV0IG49dC5sZW5ndGg7aWYoU3QoZSkpcmV0dXJuLTI7bGV0IHI9ZS5zdGF0ZSxpPXIud3JhcDtpZihpPT09Mnx8aT09PTEmJnIuc3RhdHVzIT09WmV8fHIubG9va2FoZWFkKXJldHVybi0yO2lmKGk9PT0xJiYoZS5hZGxlcj1rZShlLmFkbGVyLHQsbiwwKSksci53cmFwPTAsbj49ci53X3NpemUpe2k9PT0wJiYoVyhyLmhlYWQpLHIuc3Ryc3RhcnQ9MCxyLmJsb2NrX3N0YXJ0PTAsci5pbnNlcnQ9MCk7bGV0IGU9bmV3IFVpbnQ4QXJyYXkoci53X3NpemUpO2Uuc2V0KHQuc3ViYXJyYXkobi1yLndfc2l6ZSxuKSwwKSx0PWUsbj1yLndfc2l6ZX1sZXQgYT1lLmF2YWlsX2luLG89ZS5uZXh0X2luLHM9ZS5pbnB1dDtmb3IoZS5hdmFpbF9pbj1uLGUubmV4dF9pbj0wLGUuaW5wdXQ9dCxwdChyKTtyLmxvb2thaGVhZD49TDspe2xldCBlPXIuc3Ryc3RhcnQsdD1yLmxvb2thaGVhZC0oTC0xKTtkbyBHKHIsZSksZSsrO3doaWxlKC0tdCk7ci5zdHJzdGFydD1lLHIubG9va2FoZWFkPUwtMSxwdChyKX1yZXR1cm4gci5zdHJzdGFydCs9ci5sb29rYWhlYWQsci5ibG9ja19zdGFydD1yLnN0cnN0YXJ0LHIuaW5zZXJ0PXIubG9va2FoZWFkLHIubG9va2FoZWFkPTAsci5tYXRjaF9sZW5ndGg9ci5wcmV2X2xlbmd0aD1MLTEsci5tYXRjaF9hdmFpbGFibGU9MCxlLm5leHRfaW49byxlLmlucHV0PXMsZS5hdmFpbF9pbj1hLHIud3JhcD1pLDB9LGp0PTE2MjA5LE10PTE2MTkxO2Z1bmN0aW9uIE50KGUsdCl7bGV0IG4scixpLGEsbyxzLGMsbCx1LGQsZixwLG0saCxnLF8sdix5LGIseCxTLEMsdyxULEU9ZS5zdGF0ZTtuPWUubmV4dF9pbix3PWUuaW5wdXQscj1uKyhlLmF2YWlsX2luLTUpLGk9ZS5uZXh0X291dCxUPWUub3V0cHV0LGE9aS0odC1lLmF2YWlsX291dCksbz1pKyhlLmF2YWlsX291dC0yNTcpLHM9RS5kbWF4LGM9RS53c2l6ZSxsPUUud2hhdmUsdT1FLnduZXh0LGQ9RS53aW5kb3csZj1FLmhvbGQscD1FLmJpdHMsbT1FLmxlbmNvZGUsaD1FLmRpc3Rjb2RlLGc9KDE8PEUubGVuYml0cyktMSxfPSgxPDxFLmRpc3RiaXRzKS0xO3RvcDpkb3twPDE1JiYoZis9d1tuKytdPDxwLHArPTgsZis9d1tuKytdPDxwLHArPTgpLHY9bVtmJmddO2RvbGVuOmZvcig7Oyl7aWYoeT12Pj4+MjQsZj4+Pj15LHAtPXkseT12Pj4+MTYmMjU1LHk9PT0wKVRbaSsrXT12JjY1NTM1O2Vsc2UgaWYoeSYxNil7Yj12JjY1NTM1LHkmPTE1LHkmJihwPHkmJihmKz13W24rK108PHAscCs9OCksYis9ZiYoMTw8eSktMSxmPj4+PXkscC09eSkscDwxNSYmKGYrPXdbbisrXTw8cCxwKz04LGYrPXdbbisrXTw8cCxwKz04KSx2PWhbZiZfXTtkb2Rpc3Q6Zm9yKDs7KXtpZih5PXY+Pj4yNCxmPj4+PXkscC09eSx5PXY+Pj4xNiYyNTUseSYxNil7aWYoeD12JjY1NTM1LHkmPTE1LHA8eSYmKGYrPXdbbisrXTw8cCxwKz04LHA8eSYmKGYrPXdbbisrXTw8cCxwKz04KSkseCs9ZiYoMTw8eSktMSx4PnMpe2UubXNnPWBpbnZhbGlkIGRpc3RhbmNlIHRvbyBmYXIgYmFja2AsRS5tb2RlPWp0O2JyZWFrIHRvcH1pZihmPj4+PXkscC09eSx5PWktYSx4Pnkpe2lmKHk9eC15LHk+bCYmRS5zYW5lKXtlLm1zZz1gaW52YWxpZCBkaXN0YW5jZSB0b28gZmFyIGJhY2tgLEUubW9kZT1qdDticmVhayB0b3B9aWYoUz0wLEM9ZCx1PT09MCl7aWYoUys9Yy15LHk8Yil7Yi09eTtkbyBUW2krK109ZFtTKytdO3doaWxlKC0teSk7Uz1pLXgsQz1UfX1lbHNlIGlmKHU8eSl7aWYoUys9Yyt1LXkseS09dSx5PGIpe2ItPXk7ZG8gVFtpKytdPWRbUysrXTt3aGlsZSgtLXkpO2lmKFM9MCx1PGIpe3k9dSxiLT15O2RvIFRbaSsrXT1kW1MrK107d2hpbGUoLS15KTtTPWkteCxDPVR9fX1lbHNlIGlmKFMrPXUteSx5PGIpe2ItPXk7ZG8gVFtpKytdPWRbUysrXTt3aGlsZSgtLXkpO1M9aS14LEM9VH1mb3IoO2I+MjspVFtpKytdPUNbUysrXSxUW2krK109Q1tTKytdLFRbaSsrXT1DW1MrK10sYi09MztiJiYoVFtpKytdPUNbUysrXSxiPjEmJihUW2krK109Q1tTKytdKSl9ZWxzZXtTPWkteDtkbyBUW2krK109VFtTKytdLFRbaSsrXT1UW1MrK10sVFtpKytdPVRbUysrXSxiLT0zO3doaWxlKGI+Mik7YiYmKFRbaSsrXT1UW1MrK10sYj4xJiYoVFtpKytdPVRbUysrXSkpfX1lbHNlIGlmKHkmNjQpe2UubXNnPWBpbnZhbGlkIGRpc3RhbmNlIGNvZGVgLEUubW9kZT1qdDticmVhayB0b3B9ZWxzZXt2PWhbKHYmNjU1MzUpKyhmJigxPDx5KS0xKV07Y29udGludWUgZG9kaXN0fWJyZWFrfX1lbHNlIGlmKCEoeSY2NCkpe3Y9bVsodiY2NTUzNSkrKGYmKDE8PHkpLTEpXTtjb250aW51ZSBkb2xlbn1lbHNlIGlmKHkmMzIpe0UubW9kZT1NdDticmVhayB0b3B9ZWxzZXtlLm1zZz1gaW52YWxpZCBsaXRlcmFsL2xlbmd0aCBjb2RlYCxFLm1vZGU9anQ7YnJlYWsgdG9wfWJyZWFrfX13aGlsZShuPHImJmk8byk7Yj1wPj4zLG4tPWIscC09Yjw8MyxmJj0oMTw8cCktMSxlLm5leHRfaW49bixlLm5leHRfb3V0PWksZS5hdmFpbF9pbj1uPHI/NSsoci1uKTo1LShuLXIpLGUuYXZhaWxfb3V0PWk8bz8yNTcrKG8taSk6MjU3LShpLW8pLEUuaG9sZD1mLEUuYml0cz1wfXZhciBQdD0xNSxGdD04NTIsSXQ9NTkyLEx0PTAsUnQ9MSx6dD0yLEJ0PW5ldyBVaW50MTZBcnJheShbMyw0LDUsNiw3LDgsOSwxMCwxMSwxMywxNSwxNywxOSwyMywyNywzMSwzNSw0Myw1MSw1OSw2Nyw4Myw5OSwxMTUsMTMxLDE2MywxOTUsMjI3LDI1OCwwLDBdKSxWdD1uZXcgVWludDhBcnJheShbMTYsMTYsMTYsMTYsMTYsMTYsMTYsMTYsMTcsMTcsMTcsMTcsMTgsMTgsMTgsMTgsMTksMTksMTksMTksMjAsMjAsMjAsMjAsMjEsMjEsMjEsMjEsMTYsMTk5LDc1XSksSHQ9bmV3IFVpbnQxNkFycmF5KFsxLDIsMyw0LDUsNyw5LDEzLDE3LDI1LDMzLDQ5LDY1LDk3LDEyOSwxOTMsMjU3LDM4NSw1MTMsNzY5LDEwMjUsMTUzNywyMDQ5LDMwNzMsNDA5Nyw2MTQ1LDgxOTMsMTIyODksMTYzODUsMjQ1NzcsMCwwXSksVXQ9bmV3IFVpbnQ4QXJyYXkoWzE2LDE2LDE2LDE2LDE3LDE3LDE4LDE4LDE5LDE5LDIwLDIwLDIxLDIxLDIyLDIyLDIzLDIzLDI0LDI0LDI1LDI1LDI2LDI2LDI3LDI3LDI4LDI4LDI5LDI5LDY0LDY0XSksV3Q9KGUsdCxuLHIsaSxhLG8scyk9PntsZXQgYz1zLmJpdHMsbD0wLHU9MCxkPTAsZj0wLHA9MCxtPTAsaD0wLGc9MCxfPTAsdj0wLHksYix4LFMsQyx3PW51bGwsVCxFPW5ldyBVaW50MTZBcnJheSgxNiksRD1uZXcgVWludDE2QXJyYXkoMTYpLE89bnVsbCxrLEEsajtmb3IobD0wO2w8PVB0O2wrKylFW2xdPTA7Zm9yKHU9MDt1PHI7dSsrKUVbdFtuK3VdXSsrO2ZvcihwPWMsZj1QdDtmPj0xJiZFW2ZdPT09MDtmLS0pO2lmKHA+ZiYmKHA9ZiksZj09PTApcmV0dXJuIGlbYSsrXT0yMDk3MTUyMCxpW2ErK109MjA5NzE1MjAscy5iaXRzPTEsMDtmb3IoZD0xO2Q8ZiYmRVtkXT09PTA7ZCsrKTtmb3IocDxkJiYocD1kKSxnPTEsbD0xO2w8PVB0O2wrKylpZihnPDw9MSxnLT1FW2xdLGc8MClyZXR1cm4tMTtpZihnPjAmJihlPT09THR8fGYhPT0xKSlyZXR1cm4tMTtmb3IoRFsxXT0wLGw9MTtsPFB0O2wrKylEW2wrMV09RFtsXStFW2xdO2Zvcih1PTA7dTxyO3UrKyl0W24rdV0hPT0wJiYob1tEW3Rbbit1XV0rK109dSk7aWYoZT09PUx0Pyh3PU89byxUPTIwKTplPT09UnQ/KHc9QnQsTz1WdCxUPTI1Nyk6KHc9SHQsTz1VdCxUPTApLHY9MCx1PTAsbD1kLEM9YSxtPXAsaD0wLHg9LTEsXz0xPDxwLFM9Xy0xLGU9PT1SdCYmXz5GdHx8ZT09PXp0JiZfPkl0KXJldHVybiAxO2Zvcig7Oyl7az1sLWgsb1t1XSsxPFQ/KEE9MCxqPW9bdV0pOm9bdV0+PVQ/KEE9T1tvW3VdLVRdLGo9d1tvW3VdLVRdKTooQT05NixqPTApLHk9MTw8bC1oLGI9MTw8bSxkPWI7ZG8gYi09eSxpW0MrKHY+PmgpK2JdPWs8PDI0fEE8PDE2fGp8MDt3aGlsZShiIT09MCk7Zm9yKHk9MTw8bC0xO3YmeTspeT4+PTE7aWYoeT09PTA/dj0wOih2Jj15LTEsdis9eSksdSsrLC0tRVtsXT09PTApe2lmKGw9PT1mKWJyZWFrO2w9dFtuK29bdV1dfWlmKGw+cCYmKHYmUykhPT14KXtmb3IoaD09PTAmJihoPXApLEMrPWQsbT1sLWgsZz0xPDxtO20raDxmJiYoZy09RVttK2hdLCEoZzw9MCkpOyltKyssZzw8PTE7aWYoXys9MTw8bSxlPT09UnQmJl8+RnR8fGU9PT16dCYmXz5JdClyZXR1cm4gMTt4PXYmUyxpW3hdPXA8PDI0fG08PDE2fEMtYXwwfX1yZXR1cm4gdiE9PTAmJihpW0Mrdl09bC1oPDwyNHw0MTk0MzA0KSxzLmJpdHM9cCwwfSxHdD0wLEt0PTEscXQ9MixKdD0xNjE4MCxZdD0xNjE4MSxYdD0xNjE4MixadD0xNjE4MyxRdD0xNjE4NCwkdD0xNjE4NSxlbj0xNjE4Nix0bj0xNjE4Nyxubj0xNjE4OCxybj0xNjE4OSxhbj0xNjE5MCxYPTE2MTkxLG9uPTE2MTkyLHNuPTE2MTkzLGNuPTE2MTk0LGxuPTE2MTk1LHVuPTE2MTk2LGRuPTE2MTk3LGZuPTE2MTk4LHBuPTE2MTk5LG1uPTE2MjAwLGhuPTE2MjAxLGduPTE2MjAyLF9uPTE2MjAzLHZuPTE2MjA0LHluPTE2MjA1LGJuPTE2MjA2LHhuPTE2MjA3LFNuPTE2MjA4LFo9MTYyMDksQ249MTYyMTAsd249MTYyMTEsVG49ODUyLEVuPTU5MixEbj0xNSxPbj1lPT4oZT4+PjI0JjI1NSkrKGU+Pj44JjY1MjgwKSsoKGUmNjUyODApPDw4KSsoKGUmMjU1KTw8MjQpLGtuPWNsYXNze2NvbnN0cnVjdG9yKCl7dGhpcy5zdHJtPW51bGwsdGhpcy5tb2RlPTAsdGhpcy5sYXN0PSExLHRoaXMud3JhcD0wLHRoaXMuaGF2ZWRpY3Q9ITEsdGhpcy5mbGFncz0wLHRoaXMuZG1heD0wLHRoaXMuY2hlY2s9MCx0aGlzLnRvdGFsPTAsdGhpcy5oZWFkPW51bGwsdGhpcy53Yml0cz0wLHRoaXMud3NpemU9MCx0aGlzLndoYXZlPTAsdGhpcy53bmV4dD0wLHRoaXMud2luZG93PW51bGwsdGhpcy5ob2xkPTAsdGhpcy5iaXRzPTAsdGhpcy5sZW5ndGg9MCx0aGlzLm9mZnNldD0wLHRoaXMuZXh0cmE9MCx0aGlzLmxlbmNvZGU9bnVsbCx0aGlzLmRpc3Rjb2RlPW51bGwsdGhpcy5sZW5iaXRzPTAsdGhpcy5kaXN0Yml0cz0wLHRoaXMubmNvZGU9MCx0aGlzLm5sZW49MCx0aGlzLm5kaXN0PTAsdGhpcy5oYXZlPTAsdGhpcy5uZXh0PW51bGwsdGhpcy5sZW5zPW5ldyBVaW50MTZBcnJheSgzMjApLHRoaXMud29yaz1uZXcgVWludDE2QXJyYXkoMjg4KSx0aGlzLmxlbmR5bj1udWxsLHRoaXMuZGlzdGR5bj1udWxsLHRoaXMuc2FuZT0wLHRoaXMuYmFjaz0wLHRoaXMud2FzPTB9fSxRPWU9PntpZighZSlyZXR1cm4gMTtsZXQgdD1lLnN0YXRlO3JldHVybisoIXR8fHQuc3RybSE9PWV8fHQubW9kZTxKdHx8dC5tb2RlPnduKX0sQW49ZT0+e2lmKFEoZSkpcmV0dXJuLTI7bGV0IHQ9ZS5zdGF0ZTtyZXR1cm4gZS50b3RhbF9pbj1lLnRvdGFsX291dD10LnRvdGFsPTAsZS5tc2c9YGAsdC53cmFwJiYoZS5hZGxlcj10LndyYXAmMSksdC5tb2RlPUp0LHQubGFzdD0wLHQuaGF2ZWRpY3Q9MCx0LmZsYWdzPS0xLHQuZG1heD0zMjc2OCx0LmhlYWQ9bnVsbCx0LmhvbGQ9MCx0LmJpdHM9MCx0LmxlbmNvZGU9dC5sZW5keW49bmV3IEludDMyQXJyYXkoVG4pLHQuZGlzdGNvZGU9dC5kaXN0ZHluPW5ldyBJbnQzMkFycmF5KEVuKSx0LnNhbmU9MSx0LmJhY2s9LTEsMH0sam49ZT0+e2lmKFEoZSkpcmV0dXJuLTI7bGV0IHQ9ZS5zdGF0ZTtyZXR1cm4gdC53c2l6ZT0wLHQud2hhdmU9MCx0LnduZXh0PTAsQW4oZSl9LE1uPShlLHQpPT57bGV0IG47aWYoUShlKSlyZXR1cm4tMjtsZXQgcj1lLnN0YXRlO3JldHVybiB0PDA/KG49MCx0PS10KToobj0odD4+NCkrNSx0PDQ4JiYodCY9MTUpKSx0JiYodDw4fHx0PjE1KT8tMjooci53aW5kb3chPT1udWxsJiZyLndiaXRzIT09dCYmKHIud2luZG93PW51bGwpLHIud3JhcD1uLHIud2JpdHM9dCxqbihlKSl9LE5uPShlLHQpPT57aWYoIWUpcmV0dXJuLTI7bGV0IG49bmV3IGtuO2Uuc3RhdGU9bixuLnN0cm09ZSxuLndpbmRvdz1udWxsLG4ubW9kZT1KdDtsZXQgcj1NbihlLHQpO3JldHVybiByIT09MCYmKGUuc3RhdGU9bnVsbCkscn0sUG49ZT0+Tm4oZSxEbiksRm49ITAsSW4sTG4sUm49ZT0+e2lmKEZuKXtJbj1uZXcgSW50MzJBcnJheSg1MTIpLExuPW5ldyBJbnQzMkFycmF5KDMyKTtsZXQgdD0wO2Zvcig7dDwxNDQ7KWUubGVuc1t0KytdPTg7Zm9yKDt0PDI1NjspZS5sZW5zW3QrK109OTtmb3IoO3Q8MjgwOyllLmxlbnNbdCsrXT03O2Zvcig7dDwyODg7KWUubGVuc1t0KytdPTg7Zm9yKFd0KEt0LGUubGVucywwLDI4OCxJbiwwLGUud29yayx7Yml0czo5fSksdD0wO3Q8MzI7KWUubGVuc1t0KytdPTU7V3QocXQsZS5sZW5zLDAsMzIsTG4sMCxlLndvcmsse2JpdHM6NX0pLEZuPSExfWUubGVuY29kZT1JbixlLmxlbmJpdHM9OSxlLmRpc3Rjb2RlPUxuLGUuZGlzdGJpdHM9NX0sem49KGUsdCxuLHIpPT57bGV0IGksYT1lLnN0YXRlO3JldHVybiBhLndpbmRvdz09PW51bGwmJihhLndpbmRvdz1uZXcgVWludDhBcnJheSgxPDxhLndiaXRzKSksYS53c2l6ZT09PTAmJihhLndzaXplPTE8PGEud2JpdHMsYS53bmV4dD0wLGEud2hhdmU9MCkscj49YS53c2l6ZT8oYS53aW5kb3cuc2V0KHQuc3ViYXJyYXkobi1hLndzaXplLG4pLDApLGEud25leHQ9MCxhLndoYXZlPWEud3NpemUpOihpPWEud3NpemUtYS53bmV4dCxpPnImJihpPXIpLGEud2luZG93LnNldCh0LnN1YmFycmF5KG4tcixuLXIraSksYS53bmV4dCksci09aSxyPyhhLndpbmRvdy5zZXQodC5zdWJhcnJheShuLXIsbiksMCksYS53bmV4dD1yLGEud2hhdmU9YS53c2l6ZSk6KGEud25leHQrPWksYS53bmV4dD09PWEud3NpemUmJihhLnduZXh0PTApLGEud2hhdmU8YS53c2l6ZSYmKGEud2hhdmUrPWkpKSksMH0sQm49KGUsdCk9PntsZXQgbixyLGksYSxvLHMsYyxsLHUsZCxmLHAsbSxoLGc9MCxfLHYseSxiLHgsUyxDLHcsVD1uZXcgVWludDhBcnJheSg0KSxFLEQsTz1uZXcgVWludDhBcnJheShbMTYsMTcsMTgsMCw4LDcsOSw2LDEwLDUsMTEsNCwxMiwzLDEzLDIsMTQsMSwxNV0pO2lmKFEoZSl8fCFlLm91dHB1dHx8IWUuaW5wdXQmJmUuYXZhaWxfaW4hPT0wKXJldHVybi0yO249ZS5zdGF0ZSxuLm1vZGU9PT1YJiYobi5tb2RlPW9uKSxvPWUubmV4dF9vdXQsaT1lLm91dHB1dCxjPWUuYXZhaWxfb3V0LGE9ZS5uZXh0X2luLHI9ZS5pbnB1dCxzPWUuYXZhaWxfaW4sbD1uLmhvbGQsdT1uLmJpdHMsZD1zLGY9Yyx3PTA7aW5mX2xlYXZlOmZvcig7Oylzd2l0Y2gobi5tb2RlKXtjYXNlIEp0OmlmKG4ud3JhcD09PTApe24ubW9kZT1vbjticmVha31mb3IoO3U8MTY7KXtpZihzPT09MClicmVhayBpbmZfbGVhdmU7cy0tLGwrPXJbYSsrXTw8dSx1Kz04fWlmKG4ud3JhcCYyJiZsPT09MzU2MTUpe24ud2JpdHM9PT0wJiYobi53Yml0cz0xNSksbi5jaGVjaz0wLFRbMF09bCYyNTUsVFsxXT1sPj4+OCYyNTUsbi5jaGVjaz1GKG4uY2hlY2ssVCwyLDApLGw9MCx1PTAsbi5tb2RlPVl0O2JyZWFrfWlmKG4uaGVhZCYmKG4uaGVhZC5kb25lPSExKSwhKG4ud3JhcCYxKXx8KCgobCYyNTUpPDw4KSsobD4+OCkpJTMxKXtlLm1zZz1gaW5jb3JyZWN0IGhlYWRlciBjaGVja2Asbi5tb2RlPVo7YnJlYWt9aWYoKGwmMTUpIT04KXtlLm1zZz1gdW5rbm93biBjb21wcmVzc2lvbiBtZXRob2RgLG4ubW9kZT1aO2JyZWFrfWlmKGw+Pj49NCx1LT00LEM9KGwmMTUpKzgsbi53Yml0cz09PTAmJihuLndiaXRzPUMpLEM+MTV8fEM+bi53Yml0cyl7ZS5tc2c9YGludmFsaWQgd2luZG93IHNpemVgLG4ubW9kZT1aO2JyZWFrfW4uZG1heD0xPDxuLndiaXRzLG4uZmxhZ3M9MCxlLmFkbGVyPW4uY2hlY2s9MSxuLm1vZGU9bCY1MTI/cm46WCxsPTAsdT0wO2JyZWFrO2Nhc2UgWXQ6Zm9yKDt1PDE2Oyl7aWYocz09PTApYnJlYWsgaW5mX2xlYXZlO3MtLSxsKz1yW2ErK108PHUsdSs9OH1pZihuLmZsYWdzPWwsKG4uZmxhZ3MmMjU1KSE9OCl7ZS5tc2c9YHVua25vd24gY29tcHJlc3Npb24gbWV0aG9kYCxuLm1vZGU9WjticmVha31pZihuLmZsYWdzJjU3MzQ0KXtlLm1zZz1gdW5rbm93biBoZWFkZXIgZmxhZ3Mgc2V0YCxuLm1vZGU9WjticmVha31uLmhlYWQmJihuLmhlYWQudGV4dD1sPj44JjEpLG4uZmxhZ3MmNTEyJiZuLndyYXAmNCYmKFRbMF09bCYyNTUsVFsxXT1sPj4+OCYyNTUsbi5jaGVjaz1GKG4uY2hlY2ssVCwyLDApKSxsPTAsdT0wLG4ubW9kZT1YdDtjYXNlIFh0OmZvcig7dTwzMjspe2lmKHM9PT0wKWJyZWFrIGluZl9sZWF2ZTtzLS0sbCs9clthKytdPDx1LHUrPTh9bi5oZWFkJiYobi5oZWFkLnRpbWU9bCksbi5mbGFncyY1MTImJm4ud3JhcCY0JiYoVFswXT1sJjI1NSxUWzFdPWw+Pj44JjI1NSxUWzJdPWw+Pj4xNiYyNTUsVFszXT1sPj4+MjQmMjU1LG4uY2hlY2s9RihuLmNoZWNrLFQsNCwwKSksbD0wLHU9MCxuLm1vZGU9WnQ7Y2FzZSBadDpmb3IoO3U8MTY7KXtpZihzPT09MClicmVhayBpbmZfbGVhdmU7cy0tLGwrPXJbYSsrXTw8dSx1Kz04fW4uaGVhZCYmKG4uaGVhZC54ZmxhZ3M9bCYyNTUsbi5oZWFkLm9zPWw+PjgpLG4uZmxhZ3MmNTEyJiZuLndyYXAmNCYmKFRbMF09bCYyNTUsVFsxXT1sPj4+OCYyNTUsbi5jaGVjaz1GKG4uY2hlY2ssVCwyLDApKSxsPTAsdT0wLG4ubW9kZT1RdDtjYXNlIFF0OmlmKG4uZmxhZ3MmMTAyNCl7Zm9yKDt1PDE2Oyl7aWYocz09PTApYnJlYWsgaW5mX2xlYXZlO3MtLSxsKz1yW2ErK108PHUsdSs9OH1uLmxlbmd0aD1sLG4uaGVhZCYmKG4uaGVhZC5leHRyYV9sZW49bCksbi5mbGFncyY1MTImJm4ud3JhcCY0JiYoVFswXT1sJjI1NSxUWzFdPWw+Pj44JjI1NSxuLmNoZWNrPUYobi5jaGVjayxULDIsMCkpLGw9MCx1PTB9ZWxzZSBuLmhlYWQmJihuLmhlYWQuZXh0cmE9bnVsbCk7bi5tb2RlPSR0O2Nhc2UgJHQ6aWYobi5mbGFncyYxMDI0JiYocD1uLmxlbmd0aCxwPnMmJihwPXMpLHAmJihuLmhlYWQmJihDPW4uaGVhZC5leHRyYV9sZW4tbi5sZW5ndGgsbi5oZWFkLmV4dHJhfHwobi5oZWFkLmV4dHJhPW5ldyBVaW50OEFycmF5KG4uaGVhZC5leHRyYV9sZW4pKSxuLmhlYWQuZXh0cmEuc2V0KHIuc3ViYXJyYXkoYSxhK3ApLEMpKSxuLmZsYWdzJjUxMiYmbi53cmFwJjQmJihuLmNoZWNrPUYobi5jaGVjayxyLHAsYSkpLHMtPXAsYSs9cCxuLmxlbmd0aC09cCksbi5sZW5ndGgpKWJyZWFrIGluZl9sZWF2ZTtuLmxlbmd0aD0wLG4ubW9kZT1lbjtjYXNlIGVuOmlmKG4uZmxhZ3MmMjA0OCl7aWYocz09PTApYnJlYWsgaW5mX2xlYXZlO3A9MDtkbyBDPXJbYStwKytdLG4uaGVhZCYmQyYmbi5sZW5ndGg8NjU1MzYmJihuLmhlYWQubmFtZSs9U3RyaW5nLmZyb21DaGFyQ29kZShDKSk7d2hpbGUoQyYmcDxzKTtpZihuLmZsYWdzJjUxMiYmbi53cmFwJjQmJihuLmNoZWNrPUYobi5jaGVjayxyLHAsYSkpLHMtPXAsYSs9cCxDKWJyZWFrIGluZl9sZWF2ZX1lbHNlIG4uaGVhZCYmKG4uaGVhZC5uYW1lPW51bGwpO24ubGVuZ3RoPTAsbi5tb2RlPXRuO2Nhc2UgdG46aWYobi5mbGFncyY0MDk2KXtpZihzPT09MClicmVhayBpbmZfbGVhdmU7cD0wO2RvIEM9clthK3ArK10sbi5oZWFkJiZDJiZuLmxlbmd0aDw2NTUzNiYmKG4uaGVhZC5jb21tZW50Kz1TdHJpbmcuZnJvbUNoYXJDb2RlKEMpKTt3aGlsZShDJiZwPHMpO2lmKG4uZmxhZ3MmNTEyJiZuLndyYXAmNCYmKG4uY2hlY2s9RihuLmNoZWNrLHIscCxhKSkscy09cCxhKz1wLEMpYnJlYWsgaW5mX2xlYXZlfWVsc2Ugbi5oZWFkJiYobi5oZWFkLmNvbW1lbnQ9bnVsbCk7bi5tb2RlPW5uO2Nhc2Ugbm46aWYobi5mbGFncyY1MTIpe2Zvcig7dTwxNjspe2lmKHM9PT0wKWJyZWFrIGluZl9sZWF2ZTtzLS0sbCs9clthKytdPDx1LHUrPTh9aWYobi53cmFwJjQmJmwhPT0obi5jaGVjayY2NTUzNSkpe2UubXNnPWBoZWFkZXIgY3JjIG1pc21hdGNoYCxuLm1vZGU9WjticmVha31sPTAsdT0wfW4uaGVhZCYmKG4uaGVhZC5oY3JjPW4uZmxhZ3M+PjkmMSxuLmhlYWQuZG9uZT0hMCksZS5hZGxlcj1uLmNoZWNrPTAsbi5tb2RlPVg7YnJlYWs7Y2FzZSBybjpmb3IoO3U8MzI7KXtpZihzPT09MClicmVhayBpbmZfbGVhdmU7cy0tLGwrPXJbYSsrXTw8dSx1Kz04fWUuYWRsZXI9bi5jaGVjaz1PbihsKSxsPTAsdT0wLG4ubW9kZT1hbjtjYXNlIGFuOmlmKG4uaGF2ZWRpY3Q9PT0wKXJldHVybiBlLm5leHRfb3V0PW8sZS5hdmFpbF9vdXQ9YyxlLm5leHRfaW49YSxlLmF2YWlsX2luPXMsbi5ob2xkPWwsbi5iaXRzPXUsMjtlLmFkbGVyPW4uY2hlY2s9MSxuLm1vZGU9WDtjYXNlIFg6aWYodD09PTV8fHQ9PT02KWJyZWFrIGluZl9sZWF2ZTtjYXNlIG9uOmlmKG4ubGFzdCl7bD4+Pj11JjcsdS09dSY3LG4ubW9kZT1ibjticmVha31mb3IoO3U8Mzspe2lmKHM9PT0wKWJyZWFrIGluZl9sZWF2ZTtzLS0sbCs9clthKytdPDx1LHUrPTh9c3dpdGNoKG4ubGFzdD1sJjEsbD4+Pj0xLC0tdSxsJjMpe2Nhc2UgMDpuLm1vZGU9c247YnJlYWs7Y2FzZSAxOmlmKFJuKG4pLG4ubW9kZT1wbix0PT09Nil7bD4+Pj0yLHUtPTI7YnJlYWsgaW5mX2xlYXZlfWJyZWFrO2Nhc2UgMjpuLm1vZGU9dW47YnJlYWs7Y2FzZSAzOmUubXNnPWBpbnZhbGlkIGJsb2NrIHR5cGVgLG4ubW9kZT1afWw+Pj49Mix1LT0yO2JyZWFrO2Nhc2Ugc246Zm9yKGw+Pj49dSY3LHUtPXUmNzt1PDMyOyl7aWYocz09PTApYnJlYWsgaW5mX2xlYXZlO3MtLSxsKz1yW2ErK108PHUsdSs9OH1pZigobCY2NTUzNSkhPShsPj4+MTZeNjU1MzUpKXtlLm1zZz1gaW52YWxpZCBzdG9yZWQgYmxvY2sgbGVuZ3Roc2Asbi5tb2RlPVo7YnJlYWt9aWYobi5sZW5ndGg9bCY2NTUzNSxsPTAsdT0wLG4ubW9kZT1jbix0PT09NilicmVhayBpbmZfbGVhdmU7Y2FzZSBjbjpuLm1vZGU9bG47Y2FzZSBsbjppZihwPW4ubGVuZ3RoLHApe2lmKHA+cyYmKHA9cykscD5jJiYocD1jKSxwPT09MClicmVhayBpbmZfbGVhdmU7aS5zZXQoci5zdWJhcnJheShhLGErcCksbykscy09cCxhKz1wLGMtPXAsbys9cCxuLmxlbmd0aC09cDticmVha31uLm1vZGU9WDticmVhaztjYXNlIHVuOmZvcig7dTwxNDspe2lmKHM9PT0wKWJyZWFrIGluZl9sZWF2ZTtzLS0sbCs9clthKytdPDx1LHUrPTh9aWYobi5ubGVuPShsJjMxKSsyNTcsbD4+Pj01LHUtPTUsbi5uZGlzdD0obCYzMSkrMSxsPj4+PTUsdS09NSxuLm5jb2RlPShsJjE1KSs0LGw+Pj49NCx1LT00LG4ubmxlbj4yODZ8fG4ubmRpc3Q+MzApe2UubXNnPWB0b28gbWFueSBsZW5ndGggb3IgZGlzdGFuY2Ugc3ltYm9sc2Asbi5tb2RlPVo7YnJlYWt9bi5oYXZlPTAsbi5tb2RlPWRuO2Nhc2UgZG46Zm9yKDtuLmhhdmU8bi5uY29kZTspe2Zvcig7dTwzOyl7aWYocz09PTApYnJlYWsgaW5mX2xlYXZlO3MtLSxsKz1yW2ErK108PHUsdSs9OH1uLmxlbnNbT1tuLmhhdmUrK11dPWwmNyxsPj4+PTMsdS09M31mb3IoO24uaGF2ZTwxOTspbi5sZW5zW09bbi5oYXZlKytdXT0wO2lmKG4ubGVuY29kZT1uLmxlbmR5bixuLmxlbmJpdHM9NyxFPXtiaXRzOm4ubGVuYml0c30sdz1XdChHdCxuLmxlbnMsMCwxOSxuLmxlbmNvZGUsMCxuLndvcmssRSksbi5sZW5iaXRzPUUuYml0cyx3KXtlLm1zZz1gaW52YWxpZCBjb2RlIGxlbmd0aHMgc2V0YCxuLm1vZGU9WjticmVha31uLmhhdmU9MCxuLm1vZGU9Zm47Y2FzZSBmbjpmb3IoO24uaGF2ZTxuLm5sZW4rbi5uZGlzdDspe2Zvcig7Zz1uLmxlbmNvZGVbbCYoMTw8bi5sZW5iaXRzKS0xXSxfPWc+Pj4yNCx2PWc+Pj4xNiYyNTUseT1nJjY1NTM1LCEoXzw9dSk7KXtpZihzPT09MClicmVhayBpbmZfbGVhdmU7cy0tLGwrPXJbYSsrXTw8dSx1Kz04fWlmKHk8MTYpbD4+Pj1fLHUtPV8sbi5sZW5zW24uaGF2ZSsrXT15O2Vsc2V7aWYoeT09PTE2KXtmb3IoRD1fKzI7dTxEOyl7aWYocz09PTApYnJlYWsgaW5mX2xlYXZlO3MtLSxsKz1yW2ErK108PHUsdSs9OH1pZihsPj4+PV8sdS09XyxuLmhhdmU9PT0wKXtlLm1zZz1gaW52YWxpZCBiaXQgbGVuZ3RoIHJlcGVhdGAsbi5tb2RlPVo7YnJlYWt9Qz1uLmxlbnNbbi5oYXZlLTFdLHA9MysobCYzKSxsPj4+PTIsdS09Mn1lbHNlIGlmKHk9PT0xNyl7Zm9yKEQ9XyszO3U8RDspe2lmKHM9PT0wKWJyZWFrIGluZl9sZWF2ZTtzLS0sbCs9clthKytdPDx1LHUrPTh9bD4+Pj1fLHUtPV8sQz0wLHA9MysobCY3KSxsPj4+PTMsdS09M31lbHNle2ZvcihEPV8rNzt1PEQ7KXtpZihzPT09MClicmVhayBpbmZfbGVhdmU7cy0tLGwrPXJbYSsrXTw8dSx1Kz04fWw+Pj49Xyx1LT1fLEM9MCxwPTExKyhsJjEyNyksbD4+Pj03LHUtPTd9aWYobi5oYXZlK3A+bi5ubGVuK24ubmRpc3Qpe2UubXNnPWBpbnZhbGlkIGJpdCBsZW5ndGggcmVwZWF0YCxuLm1vZGU9WjticmVha31mb3IoO3AtLTspbi5sZW5zW24uaGF2ZSsrXT1DfX1pZihuLm1vZGU9PT1aKWJyZWFrO2lmKG4ubGVuc1syNTZdPT09MCl7ZS5tc2c9YGludmFsaWQgY29kZSAtLSBtaXNzaW5nIGVuZC1vZi1ibG9ja2Asbi5tb2RlPVo7YnJlYWt9aWYobi5sZW5iaXRzPTksRT17Yml0czpuLmxlbmJpdHN9LHc9V3QoS3Qsbi5sZW5zLDAsbi5ubGVuLG4ubGVuY29kZSwwLG4ud29yayxFKSxuLmxlbmJpdHM9RS5iaXRzLHcpe2UubXNnPWBpbnZhbGlkIGxpdGVyYWwvbGVuZ3RocyBzZXRgLG4ubW9kZT1aO2JyZWFrfWlmKG4uZGlzdGJpdHM9NixuLmRpc3Rjb2RlPW4uZGlzdGR5bixFPXtiaXRzOm4uZGlzdGJpdHN9LHc9V3QocXQsbi5sZW5zLG4ubmxlbixuLm5kaXN0LG4uZGlzdGNvZGUsMCxuLndvcmssRSksbi5kaXN0Yml0cz1FLmJpdHMsdyl7ZS5tc2c9YGludmFsaWQgZGlzdGFuY2VzIHNldGAsbi5tb2RlPVo7YnJlYWt9aWYobi5tb2RlPXBuLHQ9PT02KWJyZWFrIGluZl9sZWF2ZTtjYXNlIHBuOm4ubW9kZT1tbjtjYXNlIG1uOmlmKHM+PTYmJmM+PTI1OCl7ZS5uZXh0X291dD1vLGUuYXZhaWxfb3V0PWMsZS5uZXh0X2luPWEsZS5hdmFpbF9pbj1zLG4uaG9sZD1sLG4uYml0cz11LE50KGUsZiksbz1lLm5leHRfb3V0LGk9ZS5vdXRwdXQsYz1lLmF2YWlsX291dCxhPWUubmV4dF9pbixyPWUuaW5wdXQscz1lLmF2YWlsX2luLGw9bi5ob2xkLHU9bi5iaXRzLG4ubW9kZT09PVgmJihuLmJhY2s9LTEpO2JyZWFrfWZvcihuLmJhY2s9MDtnPW4ubGVuY29kZVtsJigxPDxuLmxlbmJpdHMpLTFdLF89Zz4+PjI0LHY9Zz4+PjE2JjI1NSx5PWcmNjU1MzUsIShfPD11KTspe2lmKHM9PT0wKWJyZWFrIGluZl9sZWF2ZTtzLS0sbCs9clthKytdPDx1LHUrPTh9aWYodiYmISh2JjI0MCkpe2ZvcihiPV8seD12LFM9eTtnPW4ubGVuY29kZVtTKygobCYoMTw8Yit4KS0xKT4+YildLF89Zz4+PjI0LHY9Zz4+PjE2JjI1NSx5PWcmNjU1MzUsIShiK188PXUpOyl7aWYocz09PTApYnJlYWsgaW5mX2xlYXZlO3MtLSxsKz1yW2ErK108PHUsdSs9OH1sPj4+PWIsdS09YixuLmJhY2srPWJ9aWYobD4+Pj1fLHUtPV8sbi5iYWNrKz1fLG4ubGVuZ3RoPXksdj09PTApe24ubW9kZT15bjticmVha31pZih2JjMyKXtuLmJhY2s9LTEsbi5tb2RlPVg7YnJlYWt9aWYodiY2NCl7ZS5tc2c9YGludmFsaWQgbGl0ZXJhbC9sZW5ndGggY29kZWAsbi5tb2RlPVo7YnJlYWt9bi5leHRyYT12JjE1LG4ubW9kZT1objtjYXNlIGhuOmlmKG4uZXh0cmEpe2ZvcihEPW4uZXh0cmE7dTxEOyl7aWYocz09PTApYnJlYWsgaW5mX2xlYXZlO3MtLSxsKz1yW2ErK108PHUsdSs9OH1uLmxlbmd0aCs9bCYoMTw8bi5leHRyYSktMSxsPj4+PW4uZXh0cmEsdS09bi5leHRyYSxuLmJhY2srPW4uZXh0cmF9bi53YXM9bi5sZW5ndGgsbi5tb2RlPWduO2Nhc2UgZ246Zm9yKDtnPW4uZGlzdGNvZGVbbCYoMTw8bi5kaXN0Yml0cyktMV0sXz1nPj4+MjQsdj1nPj4+MTYmMjU1LHk9ZyY2NTUzNSwhKF88PXUpOyl7aWYocz09PTApYnJlYWsgaW5mX2xlYXZlO3MtLSxsKz1yW2ErK108PHUsdSs9OH1pZighKHYmMjQwKSl7Zm9yKGI9Xyx4PXYsUz15O2c9bi5kaXN0Y29kZVtTKygobCYoMTw8Yit4KS0xKT4+YildLF89Zz4+PjI0LHY9Zz4+PjE2JjI1NSx5PWcmNjU1MzUsIShiK188PXUpOyl7aWYocz09PTApYnJlYWsgaW5mX2xlYXZlO3MtLSxsKz1yW2ErK108PHUsdSs9OH1sPj4+PWIsdS09YixuLmJhY2srPWJ9aWYobD4+Pj1fLHUtPV8sbi5iYWNrKz1fLHYmNjQpe2UubXNnPWBpbnZhbGlkIGRpc3RhbmNlIGNvZGVgLG4ubW9kZT1aO2JyZWFrfW4ub2Zmc2V0PXksbi5leHRyYT12JjE1LG4ubW9kZT1fbjtjYXNlIF9uOmlmKG4uZXh0cmEpe2ZvcihEPW4uZXh0cmE7dTxEOyl7aWYocz09PTApYnJlYWsgaW5mX2xlYXZlO3MtLSxsKz1yW2ErK108PHUsdSs9OH1uLm9mZnNldCs9bCYoMTw8bi5leHRyYSktMSxsPj4+PW4uZXh0cmEsdS09bi5leHRyYSxuLmJhY2srPW4uZXh0cmF9aWYobi5vZmZzZXQ+bi5kbWF4KXtlLm1zZz1gaW52YWxpZCBkaXN0YW5jZSB0b28gZmFyIGJhY2tgLG4ubW9kZT1aO2JyZWFrfW4ubW9kZT12bjtjYXNlIHZuOmlmKGM9PT0wKWJyZWFrIGluZl9sZWF2ZTtpZihwPWYtYyxuLm9mZnNldD5wKXtpZihwPW4ub2Zmc2V0LXAscD5uLndoYXZlJiZuLnNhbmUpe2UubXNnPWBpbnZhbGlkIGRpc3RhbmNlIHRvbyBmYXIgYmFja2Asbi5tb2RlPVo7YnJlYWt9cD5uLnduZXh0PyhwLT1uLnduZXh0LG09bi53c2l6ZS1wKTptPW4ud25leHQtcCxwPm4ubGVuZ3RoJiYocD1uLmxlbmd0aCksaD1uLndpbmRvd31lbHNlIGg9aSxtPW8tbi5vZmZzZXQscD1uLmxlbmd0aDtwPmMmJihwPWMpLGMtPXAsbi5sZW5ndGgtPXA7ZG8gaVtvKytdPWhbbSsrXTt3aGlsZSgtLXApO24ubGVuZ3RoPT09MCYmKG4ubW9kZT1tbik7YnJlYWs7Y2FzZSB5bjppZihjPT09MClicmVhayBpbmZfbGVhdmU7aVtvKytdPW4ubGVuZ3RoLGMtLSxuLm1vZGU9bW47YnJlYWs7Y2FzZSBibjppZihuLndyYXApe2Zvcig7dTwzMjspe2lmKHM9PT0wKWJyZWFrIGluZl9sZWF2ZTtzLS0sbHw9clthKytdPDx1LHUrPTh9aWYoZi09YyxlLnRvdGFsX291dCs9ZixuLnRvdGFsKz1mLG4ud3JhcCY0JiZmJiYoZS5hZGxlcj1uLmNoZWNrPW4uZmxhZ3M/RihuLmNoZWNrLGksZixvLWYpOmtlKG4uY2hlY2ssaSxmLG8tZikpLGY9YyxuLndyYXAmNCYmKG4uZmxhZ3M/bDpPbihsKSkhPT1uLmNoZWNrKXtlLm1zZz1gaW5jb3JyZWN0IGRhdGEgY2hlY2tgLG4ubW9kZT1aO2JyZWFrfWw9MCx1PTB9bi5tb2RlPXhuO2Nhc2UgeG46aWYobi53cmFwJiZuLmZsYWdzKXtmb3IoO3U8MzI7KXtpZihzPT09MClicmVhayBpbmZfbGVhdmU7cy0tLGwrPXJbYSsrXTw8dSx1Kz04fWlmKG4ud3JhcCY0JiZsIT09KG4udG90YWwmNDI5NDk2NzI5NSkpe2UubXNnPWBpbmNvcnJlY3QgbGVuZ3RoIGNoZWNrYCxuLm1vZGU9WjticmVha31sPTAsdT0wfW4ubW9kZT1TbjtjYXNlIFNuOnc9MTticmVhayBpbmZfbGVhdmU7Y2FzZSBaOnc9LTM7YnJlYWsgaW5mX2xlYXZlO2Nhc2UgQ246cmV0dXJuLTQ7Y2FzZSB3bjpkZWZhdWx0OnJldHVybi0yfXJldHVybiBlLm5leHRfb3V0PW8sZS5hdmFpbF9vdXQ9YyxlLm5leHRfaW49YSxlLmF2YWlsX2luPXMsbi5ob2xkPWwsbi5iaXRzPXUsKG4ud3NpemV8fGYhPT1lLmF2YWlsX291dCYmbi5tb2RlPFomJihuLm1vZGU8Ym58fHQhPT00KSkmJnpuKGUsZS5vdXRwdXQsZS5uZXh0X291dCxmLWUuYXZhaWxfb3V0KT8obi5tb2RlPUNuLC00KTooZC09ZS5hdmFpbF9pbixmLT1lLmF2YWlsX291dCxlLnRvdGFsX2luKz1kLGUudG90YWxfb3V0Kz1mLG4udG90YWwrPWYsbi53cmFwJjQmJmYmJihlLmFkbGVyPW4uY2hlY2s9bi5mbGFncz9GKG4uY2hlY2ssaSxmLGUubmV4dF9vdXQtZik6a2Uobi5jaGVjayxpLGYsZS5uZXh0X291dC1mKSksZS5kYXRhX3R5cGU9bi5iaXRzKyhuLmxhc3Q/NjQ6MCkrKG4ubW9kZT09PVg/MTI4OjApKyhuLm1vZGU9PT1wbnx8bi5tb2RlPT09Y24/MjU2OjApLChkPT09MCYmZj09PTB8fHQ9PT00KSYmdz09PTAmJih3PS01KSx3KX0sVm49ZT0+e2lmKFEoZSkpcmV0dXJuLTI7bGV0IHQ9ZS5zdGF0ZTtyZXR1cm4gdC53aW5kb3cmJih0LndpbmRvdz1udWxsKSxlLnN0YXRlPW51bGwsMH0sSG49KGUsdCk9PntpZihRKGUpKXJldHVybi0yO2xldCBuPWUuc3RhdGU7cmV0dXJuIG4ud3JhcCYyPyhuLmhlYWQ9dCx0LmRvbmU9ITEsMCk6LTJ9LFVuPShlLHQpPT57bGV0IG49dC5sZW5ndGgscixpLGE7cmV0dXJuIFEoZSl8fChyPWUuc3RhdGUsci53cmFwIT09MCYmci5tb2RlIT09YW4pPy0yOnIubW9kZT09PWFuJiYoaT0xLGk9a2UoaSx0LG4sMCksaSE9PXIuY2hlY2spPy0zOihhPXpuKGUsdCxuLG4pLGE/KHIubW9kZT1DbiwtNCk6KHIuaGF2ZWRpY3Q9MSwwKSl9LFduPWNsYXNze2NvbnN0cnVjdG9yKCl7dGhpcy5pbnB1dD1udWxsLHRoaXMubmV4dF9pbj0wLHRoaXMuYXZhaWxfaW49MCx0aGlzLnRvdGFsX2luPTAsdGhpcy5vdXRwdXQ9bnVsbCx0aGlzLm5leHRfb3V0PTAsdGhpcy5hdmFpbF9vdXQ9MCx0aGlzLnRvdGFsX291dD0wLHRoaXMubXNnPWBgLHRoaXMuc3RhdGU9bnVsbCx0aGlzLmRhdGFfdHlwZT0yLHRoaXMuYWRsZXI9MH19LEduPWNsYXNze2NvbnN0cnVjdG9yKCl7dGhpcy50ZXh0PTAsdGhpcy50aW1lPTAsdGhpcy54ZmxhZ3M9MCx0aGlzLm9zPTAsdGhpcy5leHRyYT1udWxsLHRoaXMuZXh0cmFfbGVuPTAsdGhpcy5uYW1lPWBgLHRoaXMuY29tbWVudD1gYCx0aGlzLmhjcmM9MCx0aGlzLmRvbmU9ITF9fSxLbj1lPT57bGV0IHQ9bmV3IFVpbnQ4QXJyYXkoZS5yZWR1Y2UoKGUsdCk9PmUrdC5sZW5ndGgsMCkpLG49MDtmb3IobGV0IHIgb2YgZSl0LnNldChyLG4pLG4rPXIubGVuZ3RoO3JldHVybiB0fTtmdW5jdGlvbiBxbihlKXsiQGJhYmVsL2hlbHBlcnMgLSB0eXBlb2YiO3JldHVybiBxbj10eXBlb2YgU3ltYm9sPT1gZnVuY3Rpb25gJiZ0eXBlb2YgU3ltYm9sLml0ZXJhdG9yPT1gc3ltYm9sYD9mdW5jdGlvbihlKXtyZXR1cm4gdHlwZW9mIGV9OmZ1bmN0aW9uKGUpe3JldHVybiBlJiZ0eXBlb2YgU3ltYm9sPT1gZnVuY3Rpb25gJiZlLmNvbnN0cnVjdG9yPT09U3ltYm9sJiZlIT09U3ltYm9sLnByb3RvdHlwZT9gc3ltYm9sYDp0eXBlb2YgZX0scW4oZSl9ZnVuY3Rpb24gSm4oZSx0KXtpZihxbihlKSE9YG9iamVjdGB8fCFlKXJldHVybiBlO3ZhciBuPWVbU3ltYm9sLnRvUHJpbWl0aXZlXTtpZihuIT09dm9pZCAwKXt2YXIgcj1uLmNhbGwoZSx0fHxgZGVmYXVsdGApO2lmKHFuKHIpIT1gb2JqZWN0YClyZXR1cm4gcjt0aHJvdyBUeXBlRXJyb3IoYEBAdG9QcmltaXRpdmUgbXVzdCByZXR1cm4gYSBwcmltaXRpdmUgdmFsdWUuYCl9cmV0dXJuKHQ9PT1gc3RyaW5nYD9TdHJpbmc6TnVtYmVyKShlKX1mdW5jdGlvbiBZbihlKXt2YXIgdD1KbihlLGBzdHJpbmdgKTtyZXR1cm4gcW4odCk9PWBzeW1ib2xgP3Q6dCtgYH1mdW5jdGlvbiAkKGUsdCxuKXtyZXR1cm4odD1Zbih0KSlpbiBlP09iamVjdC5kZWZpbmVQcm9wZXJ0eShlLHQse3ZhbHVlOm4sZW51bWVyYWJsZTohMCxjb25maWd1cmFibGU6ITAsd3JpdGFibGU6ITB9KTplW3RdPW4sZX12YXIgWG49T2JqZWN0LnByb3RvdHlwZS50b1N0cmluZyxabj17bGV2ZWw6LTEsY2h1bmtTaXplOjE2Mzg0LHdpbmRvd0JpdHM6MTUsbWVtTGV2ZWw6OCxzdHJhdGVneTowLHJhdzohMSxnemlwOiExLGxlZ2FjeUhhc2g6ITEsZGljdGlvbmFyeTpuZXcgVWludDhBcnJheX0sUW49Y2xhc3N7Y29uc3RydWN0b3IoZT17fSl7JCh0aGlzLGBvcHRpb25zYCx2b2lkIDApLCQodGhpcyxgZXJyYCx2b2lkIDApLCQodGhpcyxgbXNnYCx2b2lkIDApLCQodGhpcyxgZW5kZWRgLHZvaWQgMCksJCh0aGlzLGBzdGFydGVkYCx2b2lkIDApLCQodGhpcyxgY2h1bmtzYCx2b2lkIDApLCQodGhpcyxgc3RybWAsdm9pZCAwKSwkKHRoaXMsYHJlc3VsdGAsdm9pZCAwKSx0aGlzLm9wdGlvbnM9T2JqZWN0LmFzc2lnbih7fSxabixlKTtsZXQgdD10aGlzLm9wdGlvbnM7dC5yYXcmJnQud2luZG93Qml0cz4wP3Qud2luZG93Qml0cz0tdC53aW5kb3dCaXRzOnQuZ3ppcCYmdC53aW5kb3dCaXRzPjAmJnQud2luZG93Qml0czwxNiYmKHQud2luZG93Qml0cys9MTYpLHRoaXMuZXJyPTAsdGhpcy5tc2c9YGAsdGhpcy5lbmRlZD0hMSx0aGlzLnN0YXJ0ZWQ9ITEsdGhpcy5jaHVua3M9W10sdGhpcy5yZXN1bHQ9bmV3IFVpbnQ4QXJyYXksdGhpcy5zdHJtPW5ldyBXbix0aGlzLnN0cm0uYXZhaWxfb3V0PTA7bGV0IG49RXQodGhpcy5zdHJtLHQubGV2ZWwsOCx0LndpbmRvd0JpdHMsdC5tZW1MZXZlbCx0LnN0cmF0ZWd5LHQubGVnYWN5SGFzaCk7aWYobiE9PTApdGhyb3cgRXJyb3IoSVtuXSk7WG4uY2FsbCh0LmRpY3Rpb25hcnkpPT09YFtvYmplY3QgQXJyYXlCdWZmZXJdYCYmKHQuZGljdGlvbmFyeT1uZXcgVWludDhBcnJheSh0LmRpY3Rpb25hcnkpKTtsZXQgcj10LmRpY3Rpb25hcnk7aWYoci5sZW5ndGgpe2lmKHQuZ3ppcCl0aHJvdyBFcnJvcihgZGljdGlvbmFyeSBpcyBub3Qgc3VwcG9ydGVkIHdpdGggZ3ppcGApO2lmKG49QXQodGhpcy5zdHJtLHIpLG4hPT0wKXRocm93IEVycm9yKElbbl0pfX1wdXNoKGUsdD0hMSl7bGV0IG49dGhpcy5zdHJtLHI9dGhpcy5vcHRpb25zLmNodW5rU2l6ZSxpLGE7aWYodGhpcy5lbmRlZClyZXR1cm4hMTtmb3IoYT10eXBlb2YgdD09YG51bWJlcmA/dDp0PT09ITA/NDowLHR5cGVvZiBlPT1gc3RyaW5nYD9uLmlucHV0PW5ldyBUZXh0RW5jb2RlcigpLmVuY29kZShlKTpYbi5jYWxsKGUpPT09YFtvYmplY3QgQXJyYXlCdWZmZXJdYD9uLmlucHV0PW5ldyBVaW50OEFycmF5KGUpOm4uaW5wdXQ9ZSxuLm5leHRfaW49MCxuLmF2YWlsX2luPW4uaW5wdXQubGVuZ3RoLHRoaXMuc3RhcnRlZHx8KHRoaXMuc3RhcnRlZD0hMCx0aGlzLm9uU3RhcnQobikpOzspe2lmKG4uYXZhaWxfb3V0PT09MCYmKG4ub3V0cHV0PW5ldyBVaW50OEFycmF5KHIpLG4ubmV4dF9vdXQ9MCxuLmF2YWlsX291dD1yKSwoYT09PTJ8fGE9PT0zKSYmbi5hdmFpbF9vdXQ8PTYpe3RoaXMub25EYXRhKG4ub3V0cHV0LnN1YmFycmF5KDAsbi5uZXh0X291dCkpLG4uYXZhaWxfb3V0PTA7Y29udGludWV9aWYoaT1PdChuLGEpLGk9PT0tMilicmVhaztpZihpPT09MSl7bi5uZXh0X291dD4wJiZ0aGlzLm9uRGF0YShuLm91dHB1dC5zdWJhcnJheSgwLG4ubmV4dF9vdXQpKSxpPWt0KHRoaXMuc3RybSk7YnJlYWt9aWYobi5hdmFpbF9vdXQ9PT0wKXt0aGlzLm9uRGF0YShuLm91dHB1dCk7Y29udGludWV9aWYoYT4wJiZuLm5leHRfb3V0PjApe3RoaXMub25EYXRhKG4ub3V0cHV0LnN1YmFycmF5KDAsbi5uZXh0X291dCkpLG4uYXZhaWxfb3V0PTA7Y29udGludWV9aWYobi5hdmFpbF9pbj09PTApcmV0dXJuITB9cmV0dXJuIHRoaXMuZXJyPWksdGhpcy5tc2c9bi5tc2d8fElbaV0sdGhpcy5lbmRlZD0hMCx0aGlzLm9uRW5kKGkpLGk9PT0wfW9uU3RhcnQoZSl7fW9uRGF0YShlKXt0aGlzLmNodW5rcy5wdXNoKGUpfW9uRW5kKGUpe2U9PT0wJiYodGhpcy5yZXN1bHQ9S24odGhpcy5jaHVua3MpKSx0aGlzLmNodW5rcz1bXX19O2Z1bmN0aW9uICRuKGUsdD17fSl7bGV0IG49bmV3IFFuKHQpO2lmKG4ucHVzaChlLCEwKSxuLmVycil0aHJvdyBFcnJvcihuLm1zZyk7cmV0dXJuIG4ucmVzdWx0fWZ1bmN0aW9uIGVyKGUsdD17fSl7cmV0dXJuICRuKGUsT2JqZWN0LmFzc2lnbih7fSx0LHtyYXc6ITB9KSl9ZnVuY3Rpb24gdHIoZSx0PXt9KXtyZXR1cm4gJG4oZSxPYmplY3QuYXNzaWduKHt9LHQse2d6aXA6ITB9KSl9ZnVuY3Rpb24gbnIoZSx0KXt2YXIgbj1PYmplY3Qua2V5cyhlKTtpZihPYmplY3QuZ2V0T3duUHJvcGVydHlTeW1ib2xzKXt2YXIgcj1PYmplY3QuZ2V0T3duUHJvcGVydHlTeW1ib2xzKGUpO3QmJihyPXIuZmlsdGVyKGZ1bmN0aW9uKHQpe3JldHVybiBPYmplY3QuZ2V0T3duUHJvcGVydHlEZXNjcmlwdG9yKGUsdCkuZW51bWVyYWJsZX0pKSxuLnB1c2guYXBwbHkobixyKX1yZXR1cm4gbn1mdW5jdGlvbiBycihlKXtmb3IodmFyIHQ9MTt0PGFyZ3VtZW50cy5sZW5ndGg7dCsrKXt2YXIgbj1hcmd1bWVudHNbdF09PW51bGw/e306YXJndW1lbnRzW3RdO3QlMj9ucihPYmplY3QobiksITApLmZvckVhY2goZnVuY3Rpb24odCl7JChlLHQsblt0XSl9KTpPYmplY3QuZ2V0T3duUHJvcGVydHlEZXNjcmlwdG9ycz9PYmplY3QuZGVmaW5lUHJvcGVydGllcyhlLE9iamVjdC5nZXRPd25Qcm9wZXJ0eURlc2NyaXB0b3JzKG4pKTpucihPYmplY3QobikpLmZvckVhY2goZnVuY3Rpb24odCl7T2JqZWN0LmRlZmluZVByb3BlcnR5KGUsdCxPYmplY3QuZ2V0T3duUHJvcGVydHlEZXNjcmlwdG9yKG4sdCkpfSl9cmV0dXJuIGV9dmFyIGlyPU9iamVjdC5wcm90b3R5cGUudG9TdHJpbmcsYXI9e2NodW5rU2l6ZToxMDI0KjY0LHdpbmRvd0JpdHM6MTUscmF3OiExLGRpY3Rpb25hcnk6bmV3IFVpbnQ4QXJyYXl9LG9yPWNsYXNze2NvbnN0cnVjdG9yKGU9e30peyQodGhpcyxgb3B0aW9uc2Asdm9pZCAwKSwkKHRoaXMsYGVycmAsdm9pZCAwKSwkKHRoaXMsYG1zZ2Asdm9pZCAwKSwkKHRoaXMsYGVuZGVkYCx2b2lkIDApLCQodGhpcyxgc3RhcnRlZGAsdm9pZCAwKSwkKHRoaXMsYGNodW5rc2Asdm9pZCAwKSwkKHRoaXMsYHN0cm1gLHZvaWQgMCksJCh0aGlzLGByZXN1bHRgLHZvaWQgMCksdGhpcy5vcHRpb25zPU9iamVjdC5hc3NpZ24oe30sYXIsZSk7bGV0IHQ9dGhpcy5vcHRpb25zO3QucmF3JiZ0LndpbmRvd0JpdHM+PTAmJnQud2luZG93Qml0czwxNiYmKHQud2luZG93Qml0cz0tdC53aW5kb3dCaXRzLHQud2luZG93Qml0cz09PTAmJih0LndpbmRvd0JpdHM9LTE1KSksdC53aW5kb3dCaXRzPj0wJiZ0LndpbmRvd0JpdHM8MTYmJiFlLndpbmRvd0JpdHMmJih0LndpbmRvd0JpdHMrPTMyKSx0LndpbmRvd0JpdHM+MTUmJnQud2luZG93Qml0czw0OCYmKHQud2luZG93Qml0cyYxNXx8KHQud2luZG93Qml0c3w9MTUpKSx0aGlzLmVycj0wLHRoaXMubXNnPWBgLHRoaXMuZW5kZWQ9ITEsdGhpcy5zdGFydGVkPSExLHRoaXMuY2h1bmtzPVtdLHRoaXMucmVzdWx0PW5ldyBVaW50OEFycmF5LHRoaXMuc3RybT1uZXcgV24sdGhpcy5zdHJtLmF2YWlsX291dD0wO2xldCBuPU5uKHRoaXMuc3RybSx0LndpbmRvd0JpdHMpO2lmKG4hPT0wKXRocm93IEVycm9yKElbbl0pO2lyLmNhbGwodC5kaWN0aW9uYXJ5KT09PWBbb2JqZWN0IEFycmF5QnVmZmVyXWAmJih0LmRpY3Rpb25hcnk9bmV3IFVpbnQ4QXJyYXkodC5kaWN0aW9uYXJ5KSk7bGV0IHI9dC5kaWN0aW9uYXJ5O2lmKHQucmF3JiZyLmxlbmd0aCYmKG49VW4odGhpcy5zdHJtLHIpLG4hPT0wKSl0aHJvdyBFcnJvcihJW25dKX1wdXNoKGUsdD0hMSl7bGV0IG49dGhpcy5zdHJtLHI9dGhpcy5vcHRpb25zLmNodW5rU2l6ZSxpLGEsbztpZih0aGlzLmVuZGVkKXJldHVybiB0aGlzLmVycj09PTA7Zm9yKGE9dHlwZW9mIHQ9PWBudW1iZXJgP3Q6dD09PSEwPzQ6MCxpci5jYWxsKGUpPT09YFtvYmplY3QgQXJyYXlCdWZmZXJdYD9uLmlucHV0PW5ldyBVaW50OEFycmF5KGUpOm4uaW5wdXQ9ZSxuLm5leHRfaW49MCxuLmF2YWlsX2luPW4uaW5wdXQubGVuZ3RoLHRoaXMuc3RhcnRlZHx8KHRoaXMuc3RhcnRlZD0hMCx0aGlzLm9uU3RhcnQobikpOzspe2lmKG4uYXZhaWxfb3V0PT09MCYmKG4ub3V0cHV0PW5ldyBVaW50OEFycmF5KHIpLG4ubmV4dF9vdXQ9MCxuLmF2YWlsX291dD1yKSxpPUJuKG4sYSksaT09PTIpe2xldCBlPXRoaXMub3B0aW9ucy5kaWN0aW9uYXJ5O2UubGVuZ3RoJiYoaT1VbihuLGUpLGk9PT0wP2k9Qm4obixhKTppPT09LTMmJihpPTIpKX1mb3IoO24uYXZhaWxfaW4+MCYmaT09PTEmJm4uc3RhdGUud3JhcCYyJiZuLnN0YXRlLmZsYWdzIT09MCYmbi5pbnB1dFtuLm5leHRfaW5dIT09MDspam4obiksaT1CbihuLGEpO2lmKGk9PT0tMnx8aT09PS0zfHxpPT09Mnx8aT09PS00KWJyZWFrO2lmKG89bi5hdmFpbF9vdXQsbi5uZXh0X291dCYmKG4uYXZhaWxfb3V0PT09MHx8aT09PTF8fGE+MCkmJih0aGlzLm9uRGF0YShuLm91dHB1dC5sZW5ndGg9PT1uLm5leHRfb3V0P24ub3V0cHV0Om4ub3V0cHV0LnN1YmFycmF5KDAsbi5uZXh0X291dCkpLG4uYXZhaWxfb3V0PTAsbi5uZXh0X291dD0wKSwhKChpPT09MHx8aT09PS01KSYmbz09PTApKXtpZihpPT09MSl7aT1Wbih0aGlzLnN0cm0pO2JyZWFrfWlmKG4uYXZhaWxfaW49PT0wKXtpZihhPT09NCl7aT1Wbih0aGlzLnN0cm0pLGk9PT0wJiYoaT0tNSk7YnJlYWt9cmV0dXJuITB9fX1yZXR1cm4gdGhpcy5lcnI9aSx0aGlzLm1zZz1uLm1zZ3x8SVtpXSx0aGlzLmVuZGVkPSEwLHRoaXMub25FbmQoaSksaT09PTB9b25TdGFydChlKXt9b25EYXRhKGUpe3RoaXMuY2h1bmtzLnB1c2goZSl9b25FbmQoZSl7ZT09PTAmJih0aGlzLnJlc3VsdD1Lbih0aGlzLmNodW5rcykpLHRoaXMuY2h1bmtzPVtdfX07ZnVuY3Rpb24gc3IoZSx0PXt9KXtsZXQgbj1uZXcgb3IodCk7aWYobi5wdXNoKGUsITApLG4uZXJyKXRocm93IEVycm9yKG4ubXNnKTtsZXQgcj1uLnJlc3VsdDtyZXR1cm4gdC50b1RleHQ/bmV3IFRleHREZWNvZGVyKCkuZGVjb2RlKHIpOnJ9ZnVuY3Rpb24gY3IoZSx0PXt9KXtyZXR1cm4gc3IoZSxycihycih7fSx0KSx7fSx7cmF3OiEwfSkpfWUuRGVmbGF0ZT1RbixlLkdaaGVhZGVyPUduLGUuSW5mbGF0ZT1vcixlLlpTdHJlYW09V24sZS5aX0JMT0NLPUllLGUuWl9CVUZfRVJST1I9R2UsZS5aX0RBVEFfRVJST1I9VWUsZS5aX0VSUk5PPVZlLGUuWl9GSU5JU0g9RmUsZS5aX0ZVTExfRkxVU0g9UGUsZS5aX01FTV9FUlJPUj1XZSxlLlpfTkVFRF9ESUNUPUJlLGUuWl9OT19GTFVTSD1qZSxlLlpfT0s9UmUsZS5aX1BBUlRJQUxfRkxVU0g9TWUsZS5aX1NUUkVBTV9FTkQ9emUsZS5aX1NUUkVBTV9FUlJPUj1IZSxlLlpfU1lOQ19GTFVTSD1OZSxlLlpfVFJFRVM9TGUsZS5kZWZsYXRlPSRuLGUuZGVmbGF0ZVJhdz1lcixlLmd6aXA9dHIsZS5pbmZsYXRlPXNyLGUudW5nemlwPXNyLGUuaW5mbGF0ZVJhdz1jcixlLnpsaWJEZWZsYXRlPU90LGUuemxpYkRlZmxhdGVFbmQ9a3QsZS56bGliRGVmbGF0ZUluaXQ9RHQsZS56bGliRGVmbGF0ZUluaXQyPUV0LGUuemxpYkRlZmxhdGVSZXNldD13dCxlLnpsaWJEZWZsYXRlUmVzZXRLZWVwPUN0LGUuemxpYkRlZmxhdGVTZXREaWN0aW9uYXJ5PUF0LGUuemxpYkRlZmxhdGVTZXRIZWFkZXI9VHQsZS56bGliSW5mbGF0ZT1CbixlLnpsaWJJbmZsYXRlRW5kPVZuLGUuemxpYkluZmxhdGVHZXRIZWFkZXI9SG4sZS56bGliSW5mbGF0ZUluaXQ9UG4sZS56bGliSW5mbGF0ZUluaXQyPU5uLGUuemxpYkluZmxhdGVSZXNldD1qbixlLnpsaWJJbmZsYXRlUmVzZXQyPU1uLGUuemxpYkluZmxhdGVSZXNldEtlZXA9QW4sZS56bGliSW5mbGF0ZVNldERpY3Rpb25hcnk9VW59KTsKLy8jIHNvdXJjZU1hcHBpbmdVUkw9cGFrby51bWQubWluLmpzLm1hcAo7KGZ1bmN0aW9uKCl7CmNvbnN0IHtJbmZsYXRlLFpfT0t9PXNlbGYucGFrbzsKY29uc3Qge2V4dHJhY3RNb2Rlcm5Db250YWluZXJDaHVua3N9PSgoKT0+ewovKioKICogUmVhZHMgYSBtb2Rlcm4gKDIwMTUtb253YXJkKSBTb2xpZFdvcmtzIGZpbGUncyByZWFsIGNvbnRhaW5lciBzdHJ1Y3R1cmUg4oCUCiAqIFdBWUZJTkRFUi5tZCdzIEQxMi9EMTMvRDE0OiB0aGUgZm9ybWF0IGBTb2xpZFdvcmtzRGVjb2RlRW5naW5lLnRzYCB1c2VkIHRvCiAqIGZpbmQgb25seSBieSBicnV0ZSBmb3JjZSAodHJ5aW5nIGEgZGVjb21wcmVzc2lvbiBhdCBldmVyeSBieXRlIG9mZnNldCkgaXMKICogbm90IE9MRTIvQ0ZCRiBhbmQgaGFzIG5vIHB1Ymxpc2hlZCBzcGVjLCBidXQgaXQgZG9lcyBoYXZlIGEgZG9jdW1lbnRlZCwKICogd29ya2luZyBvcGVuLXNvdXJjZSByZWFkZXI6IGBvcGVuc3d4YCdzIGBQYXJzZU1vZGVybkZvcm1hdGAKICogKGBsaWJvcGVuc3d4L3NyYy9pbnRlcm5hbC9tb2Rlcm5fcGFyc2VyLmNjYCwgTUlULAogKiBnaXRodWIuY29tL3NjaHdpdHRlcnMvb3BlbnN3eCkuIFRoaXMgaXMgYSBmcm9tLXNjcmF0Y2ggVHlwZVNjcmlwdCBwb3J0IG9mCiAqIHRoYXQgZnVuY3Rpb24ncyBjaHVuayBsYXlvdXQgYW5kIHNjYW4gYWxnb3JpdGhtIOKAlCByZWFkIGRpcmVjdGx5IGZyb20gaXRzCiAqIHNvdXJjZSB2aWEgYGdoIGFwaWAsIG5vdCB0YWtlbiBzZWNvbmRoYW5kIGZyb20gaXRzIFJFQURNRSDigJQgdmFsaWRhdGVkCiAqIGFnYWluc3QgYWxsIDExIE5JU1QgU0xEUFJUIGZpeHR1cmVzIHRoaXMgcmVwbyBhbHJlYWR5IHNoaXBzIHBsdXMgc2V2ZXJhbAogKiByZWFsIGN1c3RvbWVyIFNMRFBSVC9TTEREUlcgZmlsZXMgKERFQ0lTSU9OUy5tZCdzIEQxNCBlbnRyeSwgZ2l0aWdub3JlZCk6CiAqIGV2ZXJ5IG9uZSBwYXJzZXMgaW4gMi05NSBtaWxsaXNlY29uZHMgYW5kIGxhbmRzIGl0cyB0ZXNzZWxsYXRpb24gY2FjaGUgaW4KICogZXhhY3RseSBvbmUgY2h1bmssIHZlcnN1cyA0NS02MCBzZWNvbmRzIChTTERQUlQpIHRvIHNldmVyYWwgbWludXRlcyBvciBhbgogKiBvdXRyaWdodCBoYW5nIChTTEREUlcpIGZvciB0aGUgYnl0ZS1ieS1ieXRlIHNjYW4gaXQgcmVwbGFjZXMuCiAqCiAqIFJlY29yZCBsYXlvdXQsIG9uZSBjaHVuayAoY2h1bmsgc3RhcnRzIDQgYnl0ZXMgYmVmb3JlIHRoZSBtYXJrZXIpOgogKgogKiAgIGJ5dGUgMHgwMCAgIDQgYnl0ZXMgICBmaWxlLXNwZWNpZmljLCBub3QgdXNlZCBoZXJlCiAqICAgYnl0ZSAweDA0ICAgNiBieXRlcyAgIHRoZSBtYXJrZXI6IDE0IDAwIDA2IDAwIDA4IDAwCiAqICAgYnl0ZSAweDBhICAgMSBieXRlICAgIHNlY3Rpb24gdHlwZSAodW51c2VkIGhlcmUg4oCUIGNvbnRlbnQsIG5vdCB0aGlzCiAqICAgICAgICAgICAgICAgICAgICAgICAgIGJ5dGUsIGlzIGhvdyB0aGlzIHByb2plY3QgYWxyZWFkeSB0ZWxscyBhCiAqICAgICAgICAgICAgICAgICAgICAgICAgIHRlc3NlbGxhdGlvbi1iZWFyaW5nIGNodW5rIGFwYXJ0IGZyb20gYW55IG90aGVyKQogKiAgIGJ5dGUgMHgwYiAgIDMgYnl0ZXMgICBmaWxlLXNwZWNpZmljLCBub3QgdXNlZCBoZXJlCiAqICAgYnl0ZSAweDBlICAgdTMyIExFICAgIGYxIOKAlCA+PSA2NTUzNiBtZWFucyB0aGlzIGNodW5rIGNhcnJpZXMgaW5saW5lIGRhdGEKICogICBieXRlIDB4MTIgICB1MzIgTEUgICAgY29tcHJlc3NlZCBzaXplCiAqICAgYnl0ZSAweDE2ICAgdTMyIExFICAgIHVuY29tcHJlc3NlZCBzaXplCiAqICAgYnl0ZSAweDFhICAgdTMyIExFICAgIHN0cmVhbSBuYW1lIGxlbmd0aCwgaW4gYnl0ZXMKICogICBieXRlIDB4MWUgICB2YXJpYWJsZSAgdGhlIG5hbWUsIGNpcGhlcmVkIOKAlCBzZWUge0BsaW5rIHJvbERlY29kZUJ5dGV9CiAqICAgLi4uICAgICAgICAgdmFyaWFibGUgIHJhdy1kZWZsYXRlIGNvbXByZXNzZWQgZGF0YSAoaW5saW5lIGNodW5rcyBvbmx5KQogKgogKiBBIGNodW5rIHdpdGggbm8gaW5saW5lIGRhdGEgKGBmMSA8IDY1NTM2YCkgaXMgYSByZWZlcmVuY2Ugd2l0aCBub3RoaW5nIHRvCiAqIGV4dHJhY3QgaGVyZSwgc28gaXQncyBza2lwcGVkIHJhdGhlciB0aGFuIHJldHVybmVkLgogKi8KY29uc3QgQ0hVTktfTUFSS0VSID0gWzB4MTQsIDB4MDAsIDB4MDYsIDB4MDAsIDB4MDgsIDB4MDBdOwpjb25zdCBNQVJLRVJfT0ZGU0VUX0lOX0NIVU5LID0gNDsKY29uc3QgQ0hVTktfSEVBREVSX1NJWkUgPSAweDFlOwpjb25zdCBGMV9PRkZTRVQgPSAweDBlOwpjb25zdCBDT01QUkVTU0VEX1NJWkVfT0ZGU0VUID0gMHgxMjsKY29uc3QgVU5DT01QUkVTU0VEX1NJWkVfT0ZGU0VUID0gMHgxNjsKY29uc3QgTkFNRV9MRU5HVEhfT0ZGU0VUID0gMHgxYTsKY29uc3QgSU5MSU5FX0RBVEFfVEhSRVNIT0xEID0gNjVfNTM2Owpjb25zdCBST0xfS0VZX0JZVEVfT0ZGU0VUID0gNzsKY29uc3QgTUFYX05BTUVfQllURVMgPSA1MTI7Ci8vIEdlbmVyb3VzLCBub3QgdGlnaHQg4oCUIHRoaXMgb25seSBib3VuZHMgb25lIGFscmVhZHktbG9jYXRlZCByZWFsIGNodW5rJ3MKLy8gZGVjbGFyZWQgdW5jb21wcmVzc2VkIHNpemUgYWdhaW5zdCBjb3JydXB0aW9uL2NvaW5jaWRlbmNlLCBub3QgYSBibGluZAovLyBwZXItb2Zmc2V0IGF0dGVtcHQgdGhlIHdheSBTb2xpZFdvcmtzRGVjb2RlRW5naW5lLnRzJ3Mgb2xkIHNjYW4gbmVlZGVkIHRvLgovLyBBIHJlYWwgU0xERFJXIHNhbXBsZSdzIHRlc3NlbGxhdGlvbiBjaHVuayBhbG9uZSBkZWNvbXByZXNzZXMgdG8gNDYuNiBNaUIKLy8gKERFQ0lTSU9OUy5tZCdzIEQxNCBlbnRyeSksIHNvIHRoaXMgc3RheXMgd2VsbCBhYm92ZSB0aGF0IHdpdGggaGVhZHJvb20uCmNvbnN0IE1BWF9VTkNPTVBSRVNTRURfQllURVMgPSA1MTIgPDwgMjA7Ci8vIEEgcGVyLWNodW5rIGNhcCBhbG9uZSBkb2Vzbid0IGJvdW5kIHRvdGFsIG1lbW9yeSBhY3Jvc3Mgb25lIGNhbGw6IGEKLy8gY3JhZnRlZCBmaWxlIGNvdWxkIGVtYmVkIG1hbnkgc21hbGwsIGNoZWFwbHktY29tcHJlc3NlZCBjaHVua3MgdGhhdCBlYWNoCi8vIGluZGl2aWR1YWxseSBzdGF5IHVuZGVyIE1BWF9VTkNPTVBSRVNTRURfQllURVMgYnV0IHN0aWxsIGFkZCB1cC4gTWlycm9ycwovLyB0aGUgb2xkIGBjb2xsZWN0YC9gaW5mbGF0ZUFsbGAgbWFjaGluZXJ5J3Mgb3duIGBNQVhfVE9UQUxfSU5GTEFURURfQllURVNgCi8vIGFnZ3JlZ2F0ZSBndWFyZCwgd2hpY2ggdGhpcyBmaWxlJ3MgYWxnb3JpdGhtIG90aGVyd2lzZSBoYXMgbm8gZXF1aXZhbGVudAovLyBvZiDigJQgYSByZWFsIGZpbGUncyB0b3RhbCBkZWNvbXByZXNzZWQgY29udGVudCBhY3Jvc3MgZXZlcnkgY2h1bmsgKFRlc3NEYXRhCi8vIGluY2x1ZGVkKSBoYXMgc3RheWVkIHVuZGVyIDUwIE1pQiBpbiBldmVyeXRoaW5nIG1lYXN1cmVkIHNvIGZhciwgc28gdGhpcwovLyBsZWF2ZXMgZ2VuZXJvdXMgaGVhZHJvb20gd2hpbGUgc3RpbGwgYm91bmRpbmcgYSBwYXRob2xvZ2ljYWwgZmlsZS4KY29uc3QgTUFYX1RPVEFMX1VOQ09NUFJFU1NFRF9CWVRFUyA9IDEwMjQgPDwgMjA7CmNvbnN0IFBSSU5UQUJMRV9BU0NJSV9NSU4gPSAweDIwOwpjb25zdCBQUklOVEFCTEVfQVNDSUlfTUFYX0VYQ0xVU0lWRSA9IDB4ODA7Ci8qKgogKiBGaW5kcyBldmVyeSBpbmxpbmUtZGF0YSBjaHVuayBpbiBhIG1vZGVybiBTb2xpZFdvcmtzIGNvbnRhaW5lciBhbmQKICogZGVjb21wcmVzc2VzIGVhY2ggb25lLiBSZXR1cm5zIGFuIGVtcHR5IGFycmF5IGZvciBieXRlcyB0aGF0IGRvbid0CiAqIGNvbnRhaW4gdGhlIG1hcmtlciBhdCBhbGwgKGFuIG9sZGVyLCBPTEUyLWVyYSBmaWxlLCBvciBub3QgYSBTb2xpZFdvcmtzCiAqIGZpbGUpLCBuZXZlciB0aHJvd3MuCiAqLwpmdW5jdGlvbiBleHRyYWN0TW9kZXJuQ29udGFpbmVyQ2h1bmtzKGZpbGVCeXRlcykgewogICAgY29uc3Qga2V5ID0gZmlsZUJ5dGVzW1JPTF9LRVlfQllURV9PRkZTRVRdOwogICAgaWYgKGtleSA9PT0gdW5kZWZpbmVkKSB7CiAgICAgICAgcmV0dXJuIFtdOwogICAgfQogICAgY29uc3QgY2h1bmtzID0gW107CiAgICBsZXQgc2VhcmNoUG9zID0gMDsKICAgIGxldCB0b3RhbFVuY29tcHJlc3NlZEJ5dGVzID0gMDsKICAgIHdoaWxlICh0cnVlKSB7CiAgICAgICAgY29uc3QgbWFya2VyUG9zID0gaW5kZXhPZk1hcmtlcihmaWxlQnl0ZXMsIHNlYXJjaFBvcyk7CiAgICAgICAgaWYgKG1hcmtlclBvcyA9PT0gLTEpIHsKICAgICAgICAgICAgYnJlYWs7CiAgICAgICAgfQogICAgICAgIGlmIChtYXJrZXJQb3MgPCBNQVJLRVJfT0ZGU0VUX0lOX0NIVU5LKSB7CiAgICAgICAgICAgIHNlYXJjaFBvcyA9IG1hcmtlclBvcyArIDE7CiAgICAgICAgICAgIGNvbnRpbnVlOwogICAgICAgIH0KICAgICAgICBjb25zdCBjaHVua1N0YXJ0ID0gbWFya2VyUG9zIC0gTUFSS0VSX09GRlNFVF9JTl9DSFVOSzsKICAgICAgICBpZiAoY2h1bmtTdGFydCArIENIVU5LX0hFQURFUl9TSVpFID4gZmlsZUJ5dGVzLmxlbmd0aCkgewogICAgICAgICAgICBzZWFyY2hQb3MgPSBtYXJrZXJQb3MgKyAxOwogICAgICAgICAgICBjb250aW51ZTsKICAgICAgICB9CiAgICAgICAgY29uc3QgZjEgPSByZWFkVTMyKGZpbGVCeXRlcywgY2h1bmtTdGFydCArIEYxX09GRlNFVCk7CiAgICAgICAgY29uc3QgY29tcHJlc3NlZFNpemUgPSByZWFkVTMyKGZpbGVCeXRlcywgY2h1bmtTdGFydCArIENPTVBSRVNTRURfU0laRV9PRkZTRVQpOwogICAgICAgIGNvbnN0IHVuY29tcHJlc3NlZFNpemUgPSByZWFkVTMyKGZpbGVCeXRlcywgY2h1bmtTdGFydCArIFVOQ09NUFJFU1NFRF9TSVpFX09GRlNFVCk7CiAgICAgICAgY29uc3QgbmFtZUxlbmd0aCA9IHJlYWRVMzIoZmlsZUJ5dGVzLCBjaHVua1N0YXJ0ICsgTkFNRV9MRU5HVEhfT0ZGU0VUKTsKICAgICAgICBpZiAobmFtZUxlbmd0aCA+IE1BWF9OQU1FX0JZVEVTIHx8CiAgICAgICAgICAgIHVuY29tcHJlc3NlZFNpemUgPiBNQVhfVU5DT01QUkVTU0VEX0JZVEVTKSB7CiAgICAgICAgICAgIHNlYXJjaFBvcyA9IG1hcmtlclBvcyArIDE7CiAgICAgICAgICAgIGNvbnRpbnVlOwogICAgICAgIH0KICAgICAgICBjb25zdCBuYW1lU3RhcnQgPSBjaHVua1N0YXJ0ICsgQ0hVTktfSEVBREVSX1NJWkU7CiAgICAgICAgY29uc3QgbmFtZUVuZCA9IG5hbWVTdGFydCArIG5hbWVMZW5ndGg7CiAgICAgICAgaWYgKG5hbWVFbmQgPiBmaWxlQnl0ZXMubGVuZ3RoKSB7CiAgICAgICAgICAgIHNlYXJjaFBvcyA9IG1hcmtlclBvcyArIDE7CiAgICAgICAgICAgIGNvbnRpbnVlOwogICAgICAgIH0KICAgICAgICBjb25zdCBuYW1lID0gcm9sRGVjb2RlTmFtZShmaWxlQnl0ZXMsIG5hbWVTdGFydCwgbmFtZUxlbmd0aCwga2V5KTsKICAgICAgICBpZiAobmFtZSA9PT0gdW5kZWZpbmVkKSB7CiAgICAgICAgICAgIHNlYXJjaFBvcyA9IG1hcmtlclBvcyArIDE7CiAgICAgICAgICAgIGNvbnRpbnVlOwogICAgICAgIH0KICAgICAgICBjb25zdCBpc0lubGluZSA9IGYxID49IElOTElORV9EQVRBX1RIUkVTSE9MRDsKICAgICAgICBpZiAoIWlzSW5saW5lIHx8IGNvbXByZXNzZWRTaXplID09PSAwKSB7CiAgICAgICAgICAgIHNlYXJjaFBvcyA9IG1hcmtlclBvcyArIENIVU5LX01BUktFUi5sZW5ndGg7CiAgICAgICAgICAgIGNvbnRpbnVlOwogICAgICAgIH0KICAgICAgICBjb25zdCBkYXRhU3RhcnQgPSBuYW1lRW5kOwogICAgICAgIGNvbnN0IGRhdGFFbmQgPSBkYXRhU3RhcnQgKyBjb21wcmVzc2VkU2l6ZTsKICAgICAgICBpZiAoZGF0YUVuZCA+IGZpbGVCeXRlcy5sZW5ndGgpIHsKICAgICAgICAgICAgc2VhcmNoUG9zID0gbWFya2VyUG9zICsgMTsKICAgICAgICAgICAgY29udGludWU7CiAgICAgICAgfQogICAgICAgIGlmICh0b3RhbFVuY29tcHJlc3NlZEJ5dGVzICsgdW5jb21wcmVzc2VkU2l6ZSA+CiAgICAgICAgICAgIE1BWF9UT1RBTF9VTkNPTVBSRVNTRURfQllURVMpIHsKICAgICAgICAgICAgLy8gQnVkZ2V0IGV4aGF1c3RlZCDigJQgc3RvcCByYXRoZXIgdGhhbiBrZWVwIHNwZW5kaW5nIG9uIHdoYXRldmVyIHJlYWwKICAgICAgICAgICAgLy8gb3IgZm9yZ2VkIGNodW5rcyByZW1haW4sIG1hdGNoaW5nIHRoZSBvbGQgc2NhbidzIG93biBhZ2dyZWdhdGUtY2FwCiAgICAgICAgICAgIC8vIGJlaGF2aW9yIChyZXR1cm4gd2hhdCdzIGFscmVhZHkgZm91bmQgcmF0aGVyIHRoYW4gdGhyb3cpLgogICAgICAgICAgICBicmVhazsKICAgICAgICB9CiAgICAgICAgLy8gVGhlIGRlY2xhcmVkIHVuY29tcHJlc3NlZCBzaXplIGNhcHMgdGhpcyBkZWNvbXByZXNzaW9uIHByZWNpc2VseSwKICAgICAgICAvLyByYXRoZXIgdGhhbiBhIGdlbmVyaWMgZ3Vlc3Mg4oCUIGFuZCBkb3VibGVzIGFzIGEgdmFsaWRpdHkgY2hlY2s6IGEKICAgICAgICAvLyBjb2luY2lkZW50YWwgbWFya2VyIG1hdGNoIGluIHVucmVsYXRlZCBieXRlcyBlc3NlbnRpYWxseSBuZXZlcgogICAgICAgIC8vIGRlY29tcHJlc3NlcyB0byBleGFjdGx5IGl0cyBvd24gZGVjbGFyZWQgbGVuZ3RoLgogICAgICAgIGNvbnN0IGRhdGEgPSBpbmZsYXRlUmF3VXBUbyhmaWxlQnl0ZXMuc3ViYXJyYXkoZGF0YVN0YXJ0LCBkYXRhRW5kKSwgdW5jb21wcmVzc2VkU2l6ZSk7CiAgICAgICAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhLmxlbmd0aCAhPT0gdW5jb21wcmVzc2VkU2l6ZSkgewogICAgICAgICAgICAvLyBBIHJlYWwgY2h1bmsncyBvd24gYnl0ZXMgYXJlIGNvcnJ1cHQgKHJhcmUpLCBvciB0aGlzIHdhcyBhCiAgICAgICAgICAgIC8vIGNvaW5jaWRlbnRhbCBtYXJrZXIgbWF0Y2ggdGhhdCBwYXNzZWQgZXZlcnkgZWFybGllciBndWFyZCBidXQgc3RpbGwKICAgICAgICAgICAgLy8gaXNuJ3QgYSByZWFsIGNodW5rIChyYXJlciBzdGlsbCwgZ2l2ZW4gdGhlIG1hcmtlciBwbHVzIGEgdmFsaWQKICAgICAgICAgICAgLy8gcHJpbnRhYmxlLUFTQ0lJIG5hbWUgcGx1cyBtYXRjaGluZyBkZWNsYXJlZC9hY3R1YWwgbGVuZ3RoIGFscmVhZHkKICAgICAgICAgICAgLy8gcnVsZWQgYWxtb3N0IGV2ZXJ5dGhpbmcgZWxzZSBvdXQpLiBFaXRoZXIgd2F5LCByZXRyZWF0IGJ5IG9uZSBieXRlCiAgICAgICAgICAgIC8vIHJhdGhlciB0aGFuIGp1bXBpbmcgdG8gYGRhdGFFbmRgIOKAlCBgY29tcHJlc3NlZFNpemVgIGNhbWUgZnJvbSB0aGUKICAgICAgICAgICAgLy8gc2FtZSB1bnZlcmlmaWVkIGhlYWRlciwgc28gdHJ1c3RpbmcgaXQgdG8gc2tpcCBmb3J3YXJkIGhlcmUgY291bGQKICAgICAgICAgICAgLy8gc2tpcCBwYXN0IGEgcmVhbCBjaHVuayB0aGF0IGZvbGxvd3MuCiAgICAgICAgICAgIHNlYXJjaFBvcyA9IG1hcmtlclBvcyArIDE7CiAgICAgICAgICAgIGNvbnRpbnVlOwogICAgICAgIH0KICAgICAgICB0b3RhbFVuY29tcHJlc3NlZEJ5dGVzICs9IGRhdGEubGVuZ3RoOwogICAgICAgIGNodW5rcy5wdXNoKHsgbmFtZSwgZGF0YSB9KTsKICAgICAgICBzZWFyY2hQb3MgPSBkYXRhRW5kOwogICAgfQogICAgcmV0dXJuIGNodW5rczsKfQpmdW5jdGlvbiBpbmRleE9mTWFya2VyKGJ5dGVzLCBmcm9tSW5kZXgpIHsKICAgIGNvbnN0IGxpbWl0ID0gYnl0ZXMubGVuZ3RoIC0gQ0hVTktfTUFSS0VSLmxlbmd0aDsKICAgIGZvciAobGV0IGkgPSBNYXRoLm1heChmcm9tSW5kZXgsIDApOyBpIDw9IGxpbWl0OyBpKyspIHsKICAgICAgICBpZiAobWF0Y2hlc01hcmtlckF0KGJ5dGVzLCBpKSkgewogICAgICAgICAgICByZXR1cm4gaTsKICAgICAgICB9CiAgICB9CiAgICByZXR1cm4gLTE7Cn0KZnVuY3Rpb24gbWF0Y2hlc01hcmtlckF0KGJ5dGVzLCBvZmZzZXQpIHsKICAgIHJldHVybiBDSFVOS19NQVJLRVIuZXZlcnkoKGV4cGVjdGVkLCBpKSA9PiBieXRlc1tvZmZzZXQgKyBpXSA9PT0gZXhwZWN0ZWQpOwp9CmZ1bmN0aW9uIHJlYWRVMzIoYnl0ZXMsIG9mZnNldCkgewogICAgLy8gTGl0dGxlLWVuZGlhbiwgbWF0Y2hpbmcgdGhlIHJlc3Qgb2YgdGhpcyBjb2RlYmFzZSdzIG93biB1MzIgcmVhZGVycwogICAgLy8gKFNvbGlkV29ya3NEZWNvZGVFbmdpbmUudHMncyByZWFkVTMyKSDigJQgcGxhaW4gYXJpdGhtZXRpYyByYXRoZXIgdGhhbiBhCiAgICAvLyBEYXRhVmlldyBoZXJlIHNpbmNlIGV2ZXJ5IHJlYWQgaW4gdGhpcyBmaWxlIGlzIDQtYnl0ZS1hbGlnbmVkIHJlbGF0aXZlCiAgICAvLyB0byBpdHMgb3duIGNodW5rIHN0YXJ0LCB3aXRoIG5vIGNyb3NzLWFsaWdubWVudCBzY2FubmluZyBuZWVkZWQgKHVubGlrZQogICAgLy8gdGhhdCBmaWxlJ3Mgb3duIHRlc3NlbGxhdGlvbi1ibG9jayByZWFkZXIpLgogICAgY29uc3QgYjAgPSBieXRlc1tvZmZzZXRdOwogICAgY29uc3QgYjEgPSBieXRlc1tvZmZzZXQgKyAxXTsKICAgIGNvbnN0IGIyID0gYnl0ZXNbb2Zmc2V0ICsgMl07CiAgICBjb25zdCBiMyA9IGJ5dGVzW29mZnNldCArIDNdOwogICAgaWYgKGIwID09PSB1bmRlZmluZWQgfHwKICAgICAgICBiMSA9PT0gdW5kZWZpbmVkIHx8CiAgICAgICAgYjIgPT09IHVuZGVmaW5lZCB8fAogICAgICAgIGIzID09PSB1bmRlZmluZWQpIHsKICAgICAgICByZXR1cm4gMDsKICAgIH0KICAgIHJldHVybiAoYjAgfCAoYjEgPDwgOCkgfCAoYjIgPDwgMTYpIHwgKGIzIDw8IDI0KSkgPj4+IDA7Cn0KLyoqCiAqIERlY29kZXMgYSBjaHVuaydzIFJPTC1jaXBoZXJlZCAocm90YXRlLWxlZnQpIG5hbWUsIG9yIHJldHVybnMgYHVuZGVmaW5lZGAKICogaWYgdGhlIHJlc3VsdCBpc24ndCBhIHBsYXVzaWJsZSBzdHJlYW0gbmFtZSDigJQgdGhlIHNhbWUgZmFsc2UtcG9zaXRpdmUKICogZ3VhcmQgYG9wZW5zd3hgJ3MgYElzVmFsaWRTdHJlYW1OYW1lYCB1c2VzLCBsb2FkLWJlYXJpbmcgaGVyZSB0b286IHdpdGhvdXQKICogaXQsIGEgY29pbmNpZGVudGFsIDYtYnl0ZSBtYXJrZXIgbWF0Y2ggaW4gdW5yZWxhdGVkIGJpbmFyeSBkYXRhIHdvdWxkCiAqIHN0aWxsICJzdWNjZWVkIiB3aXRoIGEgZ2FyYmFnZSBuYW1lIGluc3RlYWQgb2YgYmVpbmcgcmVqZWN0ZWQuCiAqLwpmdW5jdGlvbiByb2xEZWNvZGVOYW1lKGJ5dGVzLCBzdGFydCwgbGVuZ3RoLCBrZXkpIHsKICAgIGlmIChsZW5ndGggPT09IDApIHsKICAgICAgICByZXR1cm4gdW5kZWZpbmVkOwogICAgfQogICAgY29uc3QgZGVjb2RlZCA9IG5ldyBVaW50OEFycmF5KGxlbmd0aCk7CiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGxlbmd0aDsgaSsrKSB7CiAgICAgICAgY29uc3QgYnl0ZSA9IGJ5dGVzW3N0YXJ0ICsgaV07CiAgICAgICAgaWYgKGJ5dGUgPT09IHVuZGVmaW5lZCkgewogICAgICAgICAgICByZXR1cm4gdW5kZWZpbmVkOwogICAgICAgIH0KICAgICAgICBjb25zdCByb2xsZWQgPSByb2xEZWNvZGVCeXRlKGJ5dGUsIGtleSk7CiAgICAgICAgaWYgKHJvbGxlZCA8IFBSSU5UQUJMRV9BU0NJSV9NSU4gfHwKICAgICAgICAgICAgcm9sbGVkID49IFBSSU5UQUJMRV9BU0NJSV9NQVhfRVhDTFVTSVZFKSB7CiAgICAgICAgICAgIHJldHVybiB1bmRlZmluZWQ7CiAgICAgICAgfQogICAgICAgIGRlY29kZWRbaV0gPSByb2xsZWQ7CiAgICB9CiAgICAvLyBFdmVyeSBieXRlIGhlcmUgYWxyZWFkeSBwYXNzZWQgdGhlIHByaW50YWJsZS1BU0NJSSBjaGVjayBhYm92ZSwgc28gYQogICAgLy8gcGxhaW4gVVRGLTggZGVjb2RlICh0aGlzIGNvZGViYXNlJ3MgZXhpc3RpbmcgY29udmVudGlvbiDigJQgc2VlCiAgICAvLyBEeGZEZWNvZGVFbmdpbmUudHMpIHJlcHJvZHVjZXMgaXQgZXhhY3RseTogQVNDSUkgaXMgVVRGLTgncyBvd24gNy1iaXQKICAgIC8vIHN1YnNldCwgYnl0ZSBmb3IgYnl0ZS4KICAgIHJldHVybiBuZXcgVGV4dERlY29kZXIoKS5kZWNvZGUoZGVjb2RlZCk7Cn0KLyoqCiAqIFJvdGF0ZXMgb25lIGJ5dGUgbGVmdCBieSBga2V5YCBiaXRzIChtYXNrZWQgdG8gMC03KSDigJQgU29saWRXb3JrcydzIG93bgogKiBwZXItZmlsZSBjaXBoZXIgZm9yIGNodW5rIG5hbWVzLCBrZXllZCBieSBieXRlIDcgb2YgdGhlIGZpbGUuIFNlbGYtaW52ZXJzZQogKiBmb3IgYSBmdWxsLWJ5dGUgcm90YXRpb24sIHNvIGVuY29kZSBhbmQgZGVjb2RlIGFyZSB0aGUgc2FtZSBvcGVyYXRpb247CiAqIGBvcGVuc3d4YCdzIGByb2xfY29kZWMuaGAgbm90ZXMgdGhpcyBleHBsaWNpdGx5LgogKi8KZnVuY3Rpb24gcm9sRGVjb2RlQnl0ZShieXRlLCBrZXkpIHsKICAgIGNvbnN0IHNoaWZ0ID0ga2V5ICYgNzsKICAgIGlmIChzaGlmdCA9PT0gMCkgewogICAgICAgIHJldHVybiBieXRlOwogICAgfQogICAgcmV0dXJuICgoYnl0ZSA8PCBzaGlmdCkgfCAoYnl0ZSA+Pj4gKDggLSBzaGlmdCkpKSAmIDB4ZmY7Cn0KLyoqCiAqIFNpZ25hbHMgdGhhdCB7QGxpbmsgSW5mbGF0ZS5vbkRhdGF9IHNhdyBtb3JlIG91dHB1dCB0aGFuIGBtYXhPdXRwdXRCeXRlc2AKICogYWxsb3dzIOKAlCBhYm9ydHMgZGVjb21wcmVzc2lvbiBtaWQtc3RyZWFtLCBtYXRjaGluZyBgSW5mbGF0ZVV0aWwudHNgJ3Mgb3duCiAqIGBPdXRwdXRUb29MYXJnZUVycm9yYC4gTm90IGltcG9ydGVkIGZyb20gdGhlcmU6IGAuZGVwZW5kZW5jeS1jcnVpc2VyLmpzYCdzCiAqIGBuby11dGlsaXR5LW91dGJvdW5kYCBydWxlIGZvcmJpZHMgYSBVdGlsaXR5IGNhbGxpbmcgYW5vdGhlciBVdGlsaXR5IChvcgogKiBhbnl0aGluZyBlbHNlKSDigJQgVXRpbGl0eSBpcyBhIGNyb3NzLWN1dHRpbmcgbGVhZiBldmVyeSBsYXllciBtYXkgY2FsbCwgc28KICogaXQgbWF5IG5vdCBjYWxsIHNpZGV3YXlzIGVpdGhlci4gVGhpcyBzbWFsbCBzdHJlYW1pbmctd2l0aC1hLWNhcCBoZWxwZXIKICogaXMgZHVwbGljYXRlZCByYXRoZXIgdGhhbiBzaGFyZWQgZm9yIHRoYXQgcmVhc29uLCBub3QgYW4gb3ZlcnNpZ2h0LgogKi8KY2xhc3MgT3V0cHV0VG9vTGFyZ2VFcnJvciBleHRlbmRzIEVycm9yIHsKfQovKioKICogUmF3LWRlZmxhdGUtZGVjb21wcmVzc2VzIGBjb21wcmVzc2VkYCBpbiBmdWxsLCBhYm9ydGluZyAocmV0dXJuaW5nCiAqIGB1bmRlZmluZWRgKSBpZiB0aGUgb3V0cHV0IHdvdWxkIGV4Y2VlZCBgbWF4T3V0cHV0Qnl0ZXNgIOKAlCBhIHppcC1ib21iCiAqIGd1YXJkIGV2ZW4gdGhvdWdoIHRoZSBjYWxsZXIgYWxyZWFkeSBrbm93cyB0aGUgZGVjbGFyZWQgdW5jb21wcmVzc2VkCiAqIHNpemUsIHNpbmNlIHRoYXQgZGVjbGFyYXRpb24gaXMgaXRzZWxmIHVudmVyaWZpZWQgdW50aWwgZGVjb21wcmVzc2lvbgogKiBhY3R1YWxseSBjb25maXJtcyBpdC4KICovCmZ1bmN0aW9uIGluZmxhdGVSYXdVcFRvKGNvbXByZXNzZWQsIG1heE91dHB1dEJ5dGVzKSB7CiAgICBjb25zdCBpbmZsYXRlID0gbmV3IEluZmxhdGUoeyByYXc6IHRydWUgfSk7CiAgICBjb25zdCBjaHVua3MgPSBbXTsKICAgIGxldCB0b3RhbEJ5dGVzID0gMDsKICAgIGluZmxhdGUub25EYXRhID0gKGNodW5rKSA9PiB7CiAgICAgICAgdG90YWxCeXRlcyArPSBjaHVuay5sZW5ndGg7CiAgICAgICAgaWYgKHRvdGFsQnl0ZXMgPiBtYXhPdXRwdXRCeXRlcykgewogICAgICAgICAgICB0aHJvdyBuZXcgT3V0cHV0VG9vTGFyZ2VFcnJvcigpOwogICAgICAgIH0KICAgICAgICBjaHVua3MucHVzaChjaHVuayk7CiAgICB9OwogICAgdHJ5IHsKICAgICAgICBpbmZsYXRlLnB1c2goY29tcHJlc3NlZCwgdHJ1ZSk7CiAgICB9CiAgICBjYXRjaCAoZXJyb3IpIHsKICAgICAgICBpZiAoZXJyb3IgaW5zdGFuY2VvZiBPdXRwdXRUb29MYXJnZUVycm9yKSB7CiAgICAgICAgICAgIHJldHVybiB1bmRlZmluZWQ7CiAgICAgICAgfQogICAgICAgIHRocm93IGVycm9yOwogICAgfQogICAgaWYgKGluZmxhdGUuZXJyICE9PSBaX09LIHx8IHRvdGFsQnl0ZXMgPT09IDApIHsKICAgICAgICByZXR1cm4gdW5kZWZpbmVkOwogICAgfQogICAgcmV0dXJuIGNvbmNhdENodW5rcyhjaHVua3MsIHRvdGFsQnl0ZXMpOwp9CmZ1bmN0aW9uIGNvbmNhdENodW5rcyhjaHVua3MsIHRvdGFsQnl0ZXMpIHsKICAgIGNvbnN0IGZpcnN0ID0gY2h1bmtzWzBdOwogICAgaWYgKGNodW5rcy5sZW5ndGggPT09IDEgJiYgZmlyc3QgIT09IHVuZGVmaW5lZCkgewogICAgICAgIHJldHVybiBmaXJzdDsKICAgIH0KICAgIGNvbnN0IG91dCA9IG5ldyBVaW50OEFycmF5KHRvdGFsQnl0ZXMpOwogICAgbGV0IG9mZnNldCA9IDA7CiAgICBmb3IgKGNvbnN0IGNodW5rIG9mIGNodW5rcykgewogICAgICAgIG91dC5zZXQoY2h1bmssIG9mZnNldCk7CiAgICAgICAgb2Zmc2V0ICs9IGNodW5rLmxlbmd0aDsKICAgIH0KICAgIHJldHVybiBvdXQ7Cn0KCnJldHVybiB7ZXh0cmFjdE1vZGVybkNvbnRhaW5lckNodW5rc307Cn0pKCk7Ci8qKgogKiBBIHZhbGlkIGBEZWNvZGVkTW9kZWxgIHJlcG9ydGluZyB0aGF0IG5vdGhpbmcgY291bGQgYmUgZGVjb2RlZCwgY2FycnlpbmcKICogZXhhY3RseSB3aHkg4oCUIHRoZSBzYW1lICJuZXZlciBmYWlsIHNpbGVudGx5IiBzaGFwZSBgTWVzaERlY29kZUVuZ2luZWAKICogYWxyZWFkeSBuZWVkZWQsIGFuZCBldmVyeSBmdXR1cmUgZGVjb2RlciB3aWxsIHRvbywgc28gaXQgbGl2ZXMgaGVyZQogKiByYXRoZXIgdGhhbiBiZWluZyByZXdyaXR0ZW4gaW4gZWFjaCBvbmUuIFRoZSBvbmUgZXhjZXB0aW9uIHRvICJDb21tb246CiAqIHR5cGVzIG9ubHksIG5vIHJ1bnRpbWUiIChjb21taXQgNSkgaXMgdGhpcyBmYWN0b3J5OiBpdCBob2xkcyBubyBsb2dpYyBvZgogKiBpdHMgb3duIGJleW9uZCBjb25zdHJ1Y3RpbmcgYSB2YWx1ZSBvZiB0aGUgdHlwZSByaWdodCBhYm92ZSBpdCwgdGhlIHNhbWUKICogcmVhc29uaW5nIHRoYXQgY29sb2NhdGVzIGBmcm9tQnVmZmVyYCB3aXRoIGBCdWZmZXJTb3VyY2VBY2Nlc3NvcmAuIFNlZQogKiBERUNJU0lPTlMubWQuCiAqLwpmdW5jdGlvbiBjcmVhdGVFbXB0eURlY29kZWRNb2RlbChkaWFnbm9zdGljKSB7CiAgICByZXR1cm4gewogICAgICAgIHVuaXRzOiAibW0iLAogICAgICAgIG1lc2hlczogW10sCiAgICAgICAgdHJlZTogW10sCiAgICAgICAgbWV0YWRhdGE6IHt9LAogICAgICAgIGRpYWdub3N0aWNzOiBbZGlhZ25vc3RpY10sCiAgICB9Owp9Cgpjb25zdCBURVNTX0RBVEFfTUFHSUMgPSAiVGVzc0RhdGEiOwovLyBBbiBhc3NlbWJseSdzIG93biBgQ29udGVudHMvRGlzcGxheUxpc3RzYCBjaHVuayBkb2VzIGNhcnJ5IHRoZSBgVGVzc0RhdGFgCi8vIHN1YnN0cmluZyAoRDE0J3MgY29udGVudC1zbmlmZiBmaW5kcyBpdCksIGJ1dCBvbmx5IGFzIHBhcnQgb2YgdW5yZWxhdGVkCi8vIGRpc3BsYXktc3RhdGUgYm9va2tlZXBpbmcgdGFncyAoYHVvVGVtcEFzc2VtYmx5U0hERGF0YV9jYCwgLi4uKSAtLSBpdCBoYXMKLy8gbm8gcmVhbCAiNCwgOCwgMiwgTiIgdGVzc2VsbGF0aW9uIGhlYWRlcnMgYXQgYWxsLiBBIHJlYWwgYXNzZW1ibHkncwovLyBwZXItY29tcG9uZW50IHRyaWFuZ2xlIGRhdGEgaW5zdGVhZCBsaXZlcyBpbiBvbmUgYEZhY2VUZXNzZWxsYXRpb25zLzxpZD5gCi8vIGNodW5rIHBlciBjb21wb25lbnQgKERFQ0lTSU9OUy5tZCBEMjApLCB3aGljaCBjYXJyaWVzIG5vIGBUZXNzRGF0YWAKLy8gc3Vic3RyaW5nIG9mIGl0cyBvd24sIHNvIGNvbnRlbnQtc25pZmZpbmcgYWxvbmUgbWlzc2VzIGl0IGVudGlyZWx5Lgpjb25zdCBGQUNFX1RFU1NFTExBVElPTlNfUFJFRklYID0gIkZhY2VUZXNzZWxsYXRpb25zLyI7Ci8qKgogKiBSZWNvdmVycyBldmVyeSBzdHJlYW0gaG9sZGluZyBTb2xpZFdvcmtzJ3MgY2FjaGVkIHRlc3NlbGxhdGlvbiwgZnJvbSBhCiAqIFNMRFBSVC9TTERBU00gZmlsZSdzIHJhdyBieXRlcy4gV0FZRklOREVSLm1kJ3MgRDEyL0QxMy9EMTQ6IHRoaXMgdXNlZCB0bwogKiBiZSBhIGJsaW5kIGJydXRlLWZvcmNlIHNjYW4gKHRyeWluZyBhIGRlY29tcHJlc3Npb24gYXQgZXZlcnkgYnl0ZSBvZmZzZXQsCiAqIHJlY3Vyc2l2ZWx5KSDigJQgcmVwbGFjZWQgb25jZSBEMTQgZm91bmQgYW5kIHZhbGlkYXRlZCB0aGUgcmVhbCBjb250YWluZXIKICogc3RydWN0dXJlIGBTb2xpZFdvcmtzQ29udGFpbmVyVXRpbC50c2Agbm93IHJlYWRzIGRpcmVjdGx5LiBSZWFsCiAqIG1lYXN1cmVtZW50LCBub3QgYSBndWVzczogdGhlIGJydXRlLWZvcmNlIHZlcnNpb24gdG9vayA0NS02MCBzZWNvbmRzIHBlcgogKiBOSVNUIHBhcnQgYW5kIGNvdWxkIHJ1biBmb3Igc2V2ZXJhbCBtaW51dGVzIG9yIGhhbmcgb3V0cmlnaHQgb24gYQogKiBTb2xpZFdvcmtzIGRyYXdpbmcgKERFQ0lTSU9OUy5tZCk7IHRoaXMgdmVyc2lvbiBmaW5kcyB0aGUgc2FtZSBzdHJlYW0gaW4KICogMi05NSBtaWxsaXNlY29uZHMsIGFjcm9zcyBldmVyeSByZWFsIGZpbGUgY2hlY2tlZCBzbyBmYXIg4oCUIFNMRFBSVCwgU0xEQVNNLAogKiBhbmQgU0xERFJXIGFsaWtlLCB1bm1vZGlmaWVkLgogKgogKiBGaWx0ZXJpbmcgYnkgdGhlIGxpdGVyYWwgYFRlc3NEYXRhYCBzdWJzdHJpbmcgKHJhdGhlciB0aGFuIHRydXN0aW5nIGEKICogc3BlY2lmaWMgY2h1bmsgbmFtZSBsaWtlIGBDb250ZW50cy9EaXNwbGF5TGlzdHNgIG9yIGBDb250ZW50cy9WQkxpc3RzYCkKICogaXMgZGVsaWJlcmF0ZSwgbm90IGEgbGVmdG92ZXIgZnJvbSB0aGUgb2xkIHNjYW46IGRpZmZlcmVudCBTb2xpZFdvcmtzCiAqIGRvY3VtZW50IHR5cGVzIHdlcmUgZm91bmQgdG8gdXNlIGRpZmZlcmVudCBjaHVuayBuYW1lcyBmb3IgdGhlIHNhbWUKICogY2FjaGVkLW1lc2ggY29udGVudCAoRDE0KSwgc28gY29udGVudC1zbmlmZmluZyBpcyB3aGF0IGFjdHVhbGx5CiAqIGdlbmVyYWxpemVzIGFjcm9zcyB0aGVtLCBub3QgYSBuYW1lIGFsbG93bGlzdC4gVGhhdCBzdGlsbCBpc24ndCB0aGUgd2hvbGUKICogc3RvcnkgZm9yIGFzc2VtYmxpZXMsIHRob3VnaCAoRDIwKTogYSByZWFsIGNvbXBvbmVudCdzIHRlc3NlbGxhdGlvbiBsaXZlcwogKiB1bmRlciBhIGBGYWNlVGVzc2VsbGF0aW9ucy88aWQ+YCBjaHVuayBuYW1lIHRoYXQgY2FycmllcyBubyBgVGVzc0RhdGFgCiAqIHN1YnN0cmluZyBvZiBpdHMgb3duLCBzbyB0aG9zZSBhcmUgbWF0Y2hlZCBieSBuYW1lIHByZWZpeCBpbnN0ZWFkIOKAlAogKiBhIGNodW5rIHdpdGggbm8gdmFsaWQgdGVzc2VsbGF0aW9uIGJsb2NrIGluc2lkZSBpdCAobGlrZSB0aGUgc2libGluZwogKiBgRmFjZVRlc3NlbGxhdGlvbnMvRGlyZWN0b3J5YCBpbmRleCkgc2ltcGx5IGRlY29kZXMgdG8gemVybyB0cmlhbmdsZXMKICogZG93bnN0cmVhbSwgZXhhY3RseSBsaWtlIGFueSBvdGhlciBjYW5kaWRhdGUgc3RyZWFtIHRoYXQgdHVybnMgb3V0IGVtcHR5LgogKi8KZnVuY3Rpb24gZXh0cmFjdFRlc3NEYXRhU3RyZWFtcyhmaWxlQnl0ZXMpIHsKICAgIGNvbnN0IG1hdGNoaW5nID0gZXh0cmFjdE1vZGVybkNvbnRhaW5lckNodW5rcyhmaWxlQnl0ZXMpLmZpbHRlcigoY2h1bmspID0+IGNvbnRhaW5zQXNjaWkoY2h1bmsuZGF0YSwgVEVTU19EQVRBX01BR0lDKSB8fAogICAgICAgIGNodW5rLm5hbWUuc3RhcnRzV2l0aChGQUNFX1RFU1NFTExBVElPTlNfUFJFRklYKSk7CiAgICByZXR1cm4gZGVkdXBlQnlCeXRlcyhtYXRjaGluZy5tYXAoKGNodW5rKSA9PiBjaHVuay5kYXRhKSk7Cn0KZnVuY3Rpb24gY29udGFpbnNBc2NpaShieXRlcywgdGV4dCkgewogICAgZm9yIChsZXQgc3RhcnQgPSAwOyBzdGFydCA8PSBieXRlcy5sZW5ndGggLSB0ZXh0Lmxlbmd0aDsgc3RhcnQrKykgewogICAgICAgIGlmIChtYXRjaGVzQXNjaWlBdChieXRlcywgc3RhcnQsIHRleHQpKSB7CiAgICAgICAgICAgIHJldHVybiB0cnVlOwogICAgICAgIH0KICAgIH0KICAgIHJldHVybiBmYWxzZTsKfQpmdW5jdGlvbiBtYXRjaGVzQXNjaWlBdChieXRlcywgc3RhcnQsIHRleHQpIHsKICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGV4dC5sZW5ndGg7IGkrKykgewogICAgICAgIGlmIChieXRlc1tzdGFydCArIGldICE9PSB0ZXh0LmNoYXJDb2RlQXQoaSkpIHsKICAgICAgICAgICAgcmV0dXJuIGZhbHNlOwogICAgICAgIH0KICAgIH0KICAgIHJldHVybiB0cnVlOwp9CmZ1bmN0aW9uIGRlZHVwZUJ5Qnl0ZXMoc3RyZWFtcykgewogICAgY29uc3QgdW5pcXVlID0gW107CiAgICBmb3IgKGNvbnN0IHN0cmVhbSBvZiBzdHJlYW1zKSB7CiAgICAgICAgaWYgKCF1bmlxdWUuc29tZSgoc2VlbikgPT4gYnl0ZXNFcXVhbChzZWVuLCBzdHJlYW0pKSkgewogICAgICAgICAgICB1bmlxdWUucHVzaChzdHJlYW0pOwogICAgICAgIH0KICAgIH0KICAgIHJldHVybiB1bmlxdWU7Cn0KZnVuY3Rpb24gYnl0ZXNFcXVhbChhLCBiKSB7CiAgICBpZiAoYS5sZW5ndGggIT09IGIubGVuZ3RoKSB7CiAgICAgICAgcmV0dXJuIGZhbHNlOwogICAgfQogICAgZm9yIChsZXQgaSA9IDA7IGkgPCBhLmxlbmd0aDsgaSsrKSB7CiAgICAgICAgaWYgKGFbaV0gIT09IGJbaV0pIHsKICAgICAgICAgICAgcmV0dXJuIGZhbHNlOwogICAgICAgIH0KICAgIH0KICAgIHJldHVybiB0cnVlOwp9Ci8vIC0tLSBUZXNzZWxsYXRpb24gYmxvY2sgZGVjb2RlIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0KLy8KLy8gUG9ydHMgYGRlY29kZV9zdHJlYW1gL2Bfc2NhbmAgZnJvbSByZXNlYXJjaC9kOS1kZWNvZGUucHk6IGdpdmVuIG9uZSBzdHJlYW0KLy8gYWxyZWFkeSByZWNvdmVyZWQgYnkgZXh0cmFjdFRlc3NEYXRhU3RyZWFtcyBhYm92ZSwgZmluZHMgZXZlcnkKLy8gdGVzc2VsbGF0aW9uIGJsb2NrIGluc2lkZSBpdCBhbmQgYXNzZW1ibGVzIHRoZW0gaW50byBvbmUgbWVzaC4KLy8KLy8gUmVjb3JkIGxheW91dCAoQVJDSElURUNUVVJFLm1kIHNlY3Rpb24gNik6Ci8vICAgdTMyICA0LCA4LCAyLCBOICAgICAgICAgIG1hcmtlciwgTiA9IG51bWJlciBvZiB0cmlhbmdsZSBzdHJpcHMKLy8gICB1MzIgIHNpemVbMC4uTi0xXSAgICAgICAgdmVydGljZXMgcGVyIHN0cmlwLCBzdW1taW5nIHRvIFRPVEFMCi8vICAgdTMyICBhLCBiLCAyLCBUT1RBTCAgICAgIHRhaWwsIGVuZGluZyB3aXRoIHRoZSB2ZXJ0ZXggdG90YWwKLy8gICBmMzIgIFRPVEFMICogMyAgICAgICAgICAgdmVydGV4IHBvc2l0aW9ucywgbWV0cmVzCi8vICAgZjMyICBUT1RBTCAqIDMgICAgICAgICAgIHBlci12ZXJ0ZXggbm9ybWFscwpjb25zdCBURVNTRUxMQVRJT05fSEVBREVSX01BUktFUiA9IFs0LCA4LCAyXTsKY29uc3QgTUFYX0xPT1BTID0gMjBfMDAwOwpjb25zdCBNSU5fU1RSSVBfU0laRSA9IDM7CmNvbnN0IE1BWF9TVFJJUF9TSVpFID0gMTAwXzAwMDsKY29uc3QgVEFJTF9TRUFSQ0hfV0lORE9XX1dPUkRTID0gODsKY29uc3QgQllURV9BTElHTk1FTlRTX1RPX1NDQU4gPSA0Owpjb25zdCBCWVRFU19QRVJfV09SRCA9IDQ7CmNvbnN0IEZMT0FUU19QRVJfVkVSVEVYID0gMzsKY29uc3QgTUFYX0FCU19QT1NJVElPTl9NRVRSRVMgPSAxMDAuMDsKY29uc3QgTUlOX05PUk1BTF9MRU5HVEggPSAxZS05Owpjb25zdCBVTklUX05PUk1BTF9UT0xFUkFOQ0UgPSAwLjU7CmNvbnN0IE1JTl9VTklUX05PUk1BTF9SQVRJTyA9IDAuODsKLy8gc2luKGFuZ2xlKSBiZXR3ZWVuIGEgdHJpYW5nbGUncyB0d28gZWRnZSB2ZWN0b3JzLCBiZWxvdyB3aGljaCBpdCBjb3VudHMKLy8gYXMgZGVnZW5lcmF0ZS4gU2NhbGUtcmVsYXRpdmUgKHVubGlrZSBhIHJhdyBjcm9zcy1wcm9kdWN0LW1hZ25pdHVkZQovLyBjaGVjaykgc28gaXQgY2xhc3NpZmllcyBjb25zaXN0ZW50bHkgd2hldGhlciBwb3NpdGlvbnMgYXJlIG1ldHJlcyBvcgovLyBtaWxsaW1ldHJlcywgYW5kIHNvIGZsb2F0MzIgcm91bmRpbmcgbm9pc2Ugb24gYW4gb3RoZXJ3aXNlLWNvbGxpbmVhcgovLyB0cmlwbGUgb2YgcG9pbnRzIGNhbid0IG1hbnVmYWN0dXJlIGEgc3B1cmlvdXMgInJlYWwiIGRpcmVjdGlvbiBvdXQgb2YKLy8gcHVyZSBub2lzZS4KY29uc3QgREVHRU5FUkFURV9UUklBTkdMRV9TSU5fVEhSRVNIT0xEID0gMWUtNDsKLy8gVmVydGljZXMgY2xvc2VyIHRoYW4gdGhpcyAobWV0cmVzKSBhcmUgdHJlYXRlZCBhcyB0aGUgc2FtZSByZWFsIHBvaW50LAovLyBzbyBhIHNoYXJlZCBlZGdlIGJldHdlZW4gdHdvIHN0cmlwcyByZWFkcyBhcyBvbmUgZWRnZSwgbm90IHR3bwovLyBjb2luY2lkZW50YWxseS1uZWFyYnkgb25lcyAtLSByb3VnaGx5IGEgbWljcm9uLCBjb21mb3J0YWJseSBhYm92ZQovLyBmbG9hdDMyIHJvdW5kaW5nIG5vaXNlIGFuZCBjb21mb3J0YWJseSBiZWxvdyBhbnkgcmVhbCwgZGlzdGluY3QgZmVhdHVyZS4KY29uc3QgV0VMRF9ERUNJTUFMX1BMQUNFUyA9IDY7Ci8vIFRoZSBzdGFuZGFyZCAic21vb3RoaW5nIGFuZ2xlIiBldmVyeSAzRC9DQUQgdG9vbCBleHBvc2VzIGZvciBleGFjdGx5Ci8vIHRoaXMgZGVjaXNpb24gKEJsZW5kZXIncyBTaGFkZSBBdXRvIFNtb290aCwgM2RzIE1heCBzbW9vdGhpbmcgZ3JvdXBzLAovLyBNZXNoTGFiJ3Mgbm9ybWFsIGVzdGltYXRpb24sIC4uLik6IGJsZW5kIGFjcm9zcyBhbiBlZGdlIHdob3NlIHR3byBmYWNlcwovLyBkaWZmZXIgYnkgbGVzcyB0aGFuIHRoaXMgKGEgZmluZSB0ZXNzZWxsYXRpb24gb2YgYSByZWFsIGN1cnZlKSwga2VlcCBhCi8vIGhhcmQgZWRnZSBvdGhlcndpc2UgKGEgZ2VudWluZSBwYXJ0IGVkZ2UsIGxpa2UgYSBzaGVldC1tZXRhbCBiZW5kKS4KLy8gQ2hvc2VuIGZyb20gbWVhc3VyZW1lbnQsIG5vdCBhIHJvdW5kLW51bWJlciBndWVzczogYSByZWFsIGN1c3RvbWVyCi8vIHBhcnQncyBhY3R1YWwgc2hhcmVkLWVkZ2UgZGloZWRyYWwgYW5nbGVzIGNsdXN0ZXIgdGlnaHRseSB1bmRlciAzMAovLyBkZWdyZWVzIChmaWxsZXRzLCBob2xlIHdhbGxzKSBvciBvdmVyIDkwIChyZWFsIGJlbmRzKSwgd2l0aCB6ZXJvIGVkZ2VzCi8vIG1lYXN1cmVkIGFueXdoZXJlIGluIGJldHdlZW4gKERFQ0lTSU9OUy5tZCkgLS0gNDUgc2l0cyBpbiB0aGUgbWlkZGxlIG9mCi8vIHRoYXQgZW1wdHkgZ2FwLCBzbyB0aGUgZXhhY3QgdmFsdWUgY2FycmllcyBhIHdpZGUgc2FmZXR5IG1hcmdpbi4KY29uc3QgQ1JFQVNFX0FOR0xFX0RFR1JFRVMgPSA0NTsKY29uc3QgQ1JFQVNFX0FOR0xFX01JTl9DT1MgPSBNYXRoLmNvcygoQ1JFQVNFX0FOR0xFX0RFR1JFRVMgKiBNYXRoLlBJKSAvIDE4MCk7Ci8qKgogKiBEZWNvZGVzIGV2ZXJ5IHRlc3NlbGxhdGlvbiBibG9jayBmb3VuZCBpbiBvbmUgYWxyZWFkeS1leHRyYWN0ZWQgVGVzc0RhdGEKICogc3RyZWFtIGludG8gYSBzaW5nbGUgbWVzaC4gSGVhZGVycyBhcmUgbm90IGFsd2F5cyB3b3JkLWFsaWduZWQgd2l0aGluIHRoZQogKiBzdHJlYW0gKEFSQ0hJVEVDVFVSRS5tZCBzZWN0aW9uIDYsIHBvaW50IDIpLCBzbyBldmVyeSBvbmUgb2YgdGhlIDQgYnl0ZQogKiBhbGlnbm1lbnRzIGlzIHNjYW5uZWQgaW5kZXBlbmRlbnRseTsgdGhlIHNhbWUgYmxvY2sgY2FuIHRoZW4gYmUgZm91bmQgbW9yZQogKiB0aGFuIG9uY2UsIGF0IG1vcmUgdGhhbiBvbmUgYWxpZ25tZW50LCBzbyBvdmVybGFwcGluZyBjYW5kaWRhdGVzIGFyZQogKiByZXNvbHZlZCBiZWZvcmUgYXNzZW1ibHkg4oCUIHByZWZlcnJpbmcgdGhlIGxhcmdlciBibG9jaywgbWF0Y2hpbmcKICogYHJlc2VhcmNoL2Q5LWRlY29kZS5weWAncyBvd24gcmVhc29uaW5nIHRoYXQgYSBjb2luY2lkZW50YWwgbWF0Y2ggaXMKICogdXN1YWxseSBzbWFsbC4KICovCmZ1bmN0aW9uIGRlY29kZVRlc3NEYXRhU3RyZWFtKHN0cmVhbSkgewogICAgY29uc3QgY2FuZGlkYXRlcyA9IFtdOwogICAgZm9yIChsZXQgYWxpZ24gPSAwOyBhbGlnbiA8IEJZVEVfQUxJR05NRU5UU19UT19TQ0FOOyBhbGlnbisrKSB7CiAgICAgICAgY2FuZGlkYXRlcy5wdXNoKC4uLnNjYW5BbGlnbm1lbnQoc3RyZWFtLCBhbGlnbikpOwogICAgfQogICAgY29uc3Qga2VwdCA9IGtlZXBOb25PdmVybGFwcGluZyhjYW5kaWRhdGVzKTsKICAgIGtlcHQuc29ydCgoYSwgYikgPT4gYS5zdGFydCAtIGIuc3RhcnQpOwogICAgcmV0dXJuIGFzc2VtYmxlTWVzaChrZXB0KTsKfQpmdW5jdGlvbiBibG9ja0J5dGVTaXplKGJsb2NrKSB7CiAgICByZXR1cm4gYmxvY2suZW5kIC0gYmxvY2suc3RhcnQ7Cn0KZnVuY3Rpb24ga2VlcE5vbk92ZXJsYXBwaW5nKGNhbmRpZGF0ZXMpIHsKICAgIGNvbnN0IGJ5U2l6ZURlc2NlbmRpbmcgPSBbLi4uY2FuZGlkYXRlc10uc29ydCgoYSwgYikgPT4gYmxvY2tCeXRlU2l6ZShiKSAtIGJsb2NrQnl0ZVNpemUoYSkpOwogICAgY29uc3Qga2VwdCA9IFtdOwogICAgZm9yIChjb25zdCBjYW5kaWRhdGUgb2YgYnlTaXplRGVzY2VuZGluZykgewogICAgICAgIGNvbnN0IG92ZXJsYXBzS2VwdCA9IGtlcHQuc29tZSgoaykgPT4gY2FuZGlkYXRlLnN0YXJ0IDwgay5lbmQgJiYgay5zdGFydCA8IGNhbmRpZGF0ZS5lbmQpOwogICAgICAgIGlmICghb3ZlcmxhcHNLZXB0KSB7CiAgICAgICAgICAgIGtlcHQucHVzaChjYW5kaWRhdGUpOwogICAgICAgIH0KICAgIH0KICAgIHJldHVybiBrZXB0Owp9Ci8qKgogKiBCdWlsZHMgdHJpYW5nbGUgKipzdHJpcHMqKiwgbm90IGZhbnMg4oCUIEFSQ0hJVEVDVFVSRS5tZCBzZWN0aW9uIDYncyBmaXJzdAogKiB3YXJuaW5nLiBGYW5uaW5nIGEgcnVuIGZyb20gaXRzIGZpcnN0IHZlcnRleCBjb2xsYXBzZXMgYSBjeWxpbmRyaWNhbCBob2xlCiAqIHdhbGwgb250byBhIHBvaW50OyBhIHN0cmlwIGFsdGVybmF0ZXMgd2luZGluZyBkaXJlY3Rpb24gZXZlcnkgb3RoZXIKICogdHJpYW5nbGUgaW5zdGVhZC4KICovCmZ1bmN0aW9uIGFzc2VtYmxlTWVzaChrZXB0KSB7CiAgICBjb25zdCBwb3NpdGlvblBhcnRzID0gW107CiAgICBjb25zdCBub3JtYWxQYXJ0cyA9IFtdOwogICAgY29uc3QgaW5kaWNlcyA9IFtdOwogICAgbGV0IHZlcnRleEJhc2UgPSAwOwogICAgZm9yIChjb25zdCBibG9jayBvZiBrZXB0KSB7CiAgICAgICAgcG9zaXRpb25QYXJ0cy5wdXNoKGJsb2NrLnBvc2l0aW9ucyk7CiAgICAgICAgbm9ybWFsUGFydHMucHVzaChzeW50aGVzaXplU21vb3RoZWROb3JtYWxzKGJsb2NrLnBvc2l0aW9ucywgYmxvY2suc3RyaXBTaXplcykpOwogICAgICAgIGZvciAoY29uc3QgW2EsIGIsIGNdIG9mIGJ1aWxkU3RyaXBUcmlhbmdsZXMoYmxvY2suc3RyaXBTaXplcykpIHsKICAgICAgICAgICAgaW5kaWNlcy5wdXNoKHZlcnRleEJhc2UgKyBhLCB2ZXJ0ZXhCYXNlICsgYiwgdmVydGV4QmFzZSArIGMpOwogICAgICAgIH0KICAgICAgICB2ZXJ0ZXhCYXNlICs9IGJsb2NrLnBvc2l0aW9ucy5sZW5ndGggLyBGTE9BVFNfUEVSX1ZFUlRFWDsKICAgIH0KICAgIHJldHVybiB7CiAgICAgICAgcG9zaXRpb25zOiBjb25jYXRGbG9hdDMyKHBvc2l0aW9uUGFydHMpLAogICAgICAgIG5vcm1hbHM6IGNvbmNhdEZsb2F0MzIobm9ybWFsUGFydHMpLAogICAgICAgIGluZGljZXM6IFVpbnQzMkFycmF5LmZyb20oaW5kaWNlcyksCiAgICB9Owp9Ci8qKiBPbmUgdHJpYW5nbGUgc3RyaXAncyB0cmlhbmdsZXMsIGFzIGxvY2FsIChibG9jay1yZWxhdGl2ZSkgdmVydGV4LWluZGV4CiAqIHRyaXBsZXMg4oCUIHRoZSBzaGFyZWQgd2luZGluZyBydWxlIGV2ZXJ5IGNvbnN1bWVyIG9mIGEgc3RyaXAgbmVlZHMKICogKEFSQ0hJVEVDVFVSRS5tZCBzZWN0aW9uIDYncyBmaXJzdCB3YXJuaW5nOiBzdHJpcHMsIG5vdCBmYW5zKS4gKi8KZnVuY3Rpb24gYnVpbGRTdHJpcFRyaWFuZ2xlcyhzdHJpcFNpemVzKSB7CiAgICBjb25zdCB0cmlhbmdsZXMgPSBbXTsKICAgIGxldCBiYXNlID0gMDsKICAgIGZvciAoY29uc3Qgc3RyaXBTaXplIG9mIHN0cmlwU2l6ZXMpIHsKICAgICAgICBmb3IgKGxldCBrID0gMDsgayA8IHN0cmlwU2l6ZSAtIDI7IGsrKykgewogICAgICAgICAgICB0cmlhbmdsZXMucHVzaChrICUgMiA9PT0gMAogICAgICAgICAgICAgICAgPyBbYmFzZSArIGssIGJhc2UgKyBrICsgMSwgYmFzZSArIGsgKyAyXQogICAgICAgICAgICAgICAgOiBbYmFzZSArIGsgKyAxLCBiYXNlICsgaywgYmFzZSArIGsgKyAyXSk7CiAgICAgICAgfQogICAgICAgIGJhc2UgKz0gc3RyaXBTaXplOwogICAgfQogICAgcmV0dXJuIHRyaWFuZ2xlczsKfQovKioKICogUmVjb21wdXRlcyBldmVyeSB2ZXJ0ZXggbm9ybWFsIGZvciBvbmUgdGVzc2VsbGF0aW9uIGJsb2NrIGRpcmVjdGx5IGZyb20KICogaXRzIG93biBkZWNvZGVkIHRyaWFuZ2xlIGdlb21ldHJ5IOKAlCBTb2xpZFdvcmtzJ3Mgb3duIHN0b3JlZCBwZXItdmVydGV4CiAqIG5vcm1hbHMgYXJlIG5ldmVyIHJlYWQgaGVyZS4gTWVhc3VyZWQgYWNyb3NzIGEgcmVhbCBjdXN0b21lciBwYXJ0CiAqIChERUNJU0lPTlMubWQpOiB0aG9zZSBzdG9yZWQgdmFsdWVzIGNhcnJ5IGF0IGxlYXN0IHR3byBkaXN0aW5jdCwKICogdW5yZWxhdGVkIGRlZmVjdHMgKGEgc3RyaXAncyBsZWFkaW5nIHZlcnRleCBzdG9yZWQgYXMgZXhhY3RseSB6ZXJvLQogKiBsZW5ndGg7IG90aGVyIHZlcnRpY2VzIGNhcnJ5aW5nIGEgcmVhbCBidXQgKndyb25nKiB1bml0LWxlbmd0aCBub3JtYWwsCiAqIGJvcnJvd2VkIGZyb20gYSBkaWZmZXJlbnQsIGNvbm5lY3RlZCBmYWNlKSDigJQgdHJ5aW5nIHRvIGRldGVjdCBhbmQgcGF0Y2gKICogZWFjaCBkZWZlY3QgaW4gcGxhY2Uga2VwdCBmaW5kaW5nIGEgbmV4dCBvbmUsIGFuZCBhIG5hcnJvdyBwZXItdmVydGV4CiAqICJpcyBteSBvd24gaW1tZWRpYXRlIG5laWdoYm91cmhvb2QgZmxhdCIgY2hlY2sgZXZlbiAqaW50cm9kdWNlZCogYSB0aGlyZAogKiBkZWZlY3QgKGZsYXR0ZW5pbmcgZ2VudWluZWx5IGN1cnZlZCBzdXJmYWNlcyBpdCBoYWQgbm8gd2F5IHRvIHRlbGwgYXBhcnQKICogZnJvbSBhIHRydWx5IGZsYXQgb25lLCBvbmUgdmVydGV4IGF0IGEgdGltZSkuIERpc2NhcmRpbmcgdGhlIHN0b3JlZAogKiB2YWx1ZXMgZW50aXJlbHkgYW5kIHJlZ2VuZXJhdGluZyB0aGVtIHRoZSB3YXkgZXZlcnkgbWVzaCB0b29sIGRvZXMg4oCUCiAqIHJlYWwgcGVyLWZhY2UgZ2VvbWV0cnksIGJsZW5kZWQgYWNyb3NzIGFuIGVkZ2Ugb25seSB3aGVuIHRoZSB0d28gZmFjZXMKICogbWVldGluZyB0aGVyZSBhcmUgY2xvc2UgdG8gY29udGludW91cywga2VwdCBjcmlzcCBvdGhlcndpc2Ug4oCUIHNpZGVzdGVwcwogKiB0aGUgd2hvbGUgY2xhc3Mgb2YgImlzIHRoaXMgc3BlY2lmaWMgc3RvcmVkIHZhbHVlIHRydXN0d29ydGh5IiBxdWVzdGlvbiwKICogYmVjYXVzZSBpdCBuZXZlciBkZXBlbmRzIG9uIHRoZSBhbnN3ZXIuCiAqCiAqIFdlbGRzIHZlcnRpY2VzIGJ5IHBvc2l0aW9uICoqd2l0aGluIHRoaXMgYmxvY2sgb25seSoqLCBuZXZlciBhY3Jvc3MKICogdHdvIGRpZmZlcmVudCBibG9ja3MgZXZlbiB3aGVyZSB0aGV5IG1lZXQgYXQgYSByZWFsLCBjb250aW51b3VzIGVkZ2U6CiAqIG1lYXN1cmVkIG9uIHRoZSBtb3JlIGNvbXBsZXggTklTVCBjYWxpYnJhdGlvbiBwYXJ0cyAoREVDSVNJT05TLm1kKSwKICogd2VsZGluZyBnbG9iYWxseSBsZXQgYW4gdW5yZWxhdGVkLCBub24tYWRqYWNlbnQgYmxvY2sncyB2ZXJ0ZXgg4oCUCiAqIGNvaW5jaWRlbnRhbGx5IHNoYXJpbmcgYSB3ZWxkZWQgcG9zaXRpb24sIG9yIGNoYWluZWQgaW4gdHJhbnNpdGl2ZWx5CiAqIHRocm91Z2ggc29tZSBvdGhlciBnZW50bGUgZWRnZSDigJQgZHJhZyBhIGdlbnVpbmVseSBmbGF0IGJsb2NrJ3Mgb3duCiAqIHZlcnRleCBub3JtYWwgdG93YXJkcyBhIGNvbXBsZXRlbHkgZGlmZmVyZW50IGZhY2UuIFNjb3Bpbmcgd2VsZGluZyB0bwogKiBvbmUgYmxvY2sgdHJhZGVzIGF3YXkgc21vb3RoaW5nIGFjcm9zcyBhIGN1cnZlIFNvbGlkV29ya3MgaGFwcGVuZWQgdG8KICogc3BsaXQgaW50byB0d28gYmxvY2tzLCBpbiBleGNoYW5nZSBmb3IgbmV2ZXIgbWl4aW5nIHVucmVsYXRlZAogKiBnZW9tZXRyeSDigJQgdmFsaWRhdGVkIGFnYWluc3QgdGhlIHJlYWwgY3VzdG9tZXIgcGFydCBhbmQgdGhlIHdob2xlIE5JU1QKICogY29ycHVzICgxMiByZWFsIGZpbGVzLCAzOTIgdG8gMzAsNjMyIHZlcnRpY2VzKTogZXZlcnkgYmxvY2sgU29saWRXb3JrcydzCiAqIG93biB0ZXNzZWxsYXRpb24gaXMgaW50ZXJuYWxseSBmbGF0IGNvbWVzIGJhY2sgcGVyZmVjdGx5IGNvbnNpc3RlbnQsCiAqIHplcm8gZXhjZXB0aW9ucy4KICovCmZ1bmN0aW9uIHN5bnRoZXNpemVTbW9vdGhlZE5vcm1hbHMocG9zaXRpb25zLCBzdHJpcFNpemVzKSB7CiAgICBjb25zdCB2ZXJ0ZXhDb3VudCA9IHBvc2l0aW9ucy5sZW5ndGggLyBGTE9BVFNfUEVSX1ZFUlRFWDsKICAgIGNvbnN0IHRyaWFuZ2xlcyA9IGJ1aWxkU3RyaXBUcmlhbmdsZXMoc3RyaXBTaXplcyk7CiAgICBjb25zdCB3ZWxkR3JvdXBPZiA9IHdlbGRQb3NpdGlvbnNXaXRoaW5CbG9jayhwb3NpdGlvbnMpOwogICAgY29uc3QgZmFjZU5vcm1hbHMgPSB0cmlhbmdsZXMubWFwKChbYSwgYiwgY10pID0+IHRyaWFuZ2xlTm9ybWFsKHBvc2l0aW9ucywgYSwgYiwgYykpOwogICAgY29uc3Qgc21vb3RoaW5nR3JvdXBPZlRyaWFuZ2xlID0gZ3JvdXBUcmlhbmdsZXNCeUNyZWFzZUFuZ2xlKHRyaWFuZ2xlcywgZmFjZU5vcm1hbHMsIHdlbGRHcm91cE9mKTsKICAgIHJldHVybiBhdmVyYWdlTm9ybWFsc1BlcldlbGRlZFNtb290aGluZ0dyb3VwKHZlcnRleENvdW50LCB0cmlhbmdsZXMsIGZhY2VOb3JtYWxzLCB3ZWxkR3JvdXBPZiwgc21vb3RoaW5nR3JvdXBPZlRyaWFuZ2xlKTsKfQovKiogQXNzaWducyBldmVyeSB2ZXJ0ZXggYSBncm91cCBpZCBzaGFyZWQgd2l0aCBldmVyeSBvdGhlciB2ZXJ0ZXggaW4gdGhpcwogKiBzYW1lIGJsb2NrIHNpdHRpbmcgYXQgKG5lYXJseSkgdGhlIHNhbWUgcmVhbC13b3JsZCBwb3NpdGlvbi4gKi8KZnVuY3Rpb24gd2VsZFBvc2l0aW9uc1dpdGhpbkJsb2NrKHBvc2l0aW9ucykgewogICAgY29uc3QgdmVydGV4Q291bnQgPSBwb3NpdGlvbnMubGVuZ3RoIC8gRkxPQVRTX1BFUl9WRVJURVg7CiAgICBjb25zdCBncm91cElkQnlLZXkgPSBuZXcgTWFwKCk7CiAgICBjb25zdCBncm91cE9mID0gbmV3IFVpbnQzMkFycmF5KHZlcnRleENvdW50KTsKICAgIGZvciAobGV0IHYgPSAwOyB2IDwgdmVydGV4Q291bnQ7IHYrKykgewogICAgICAgIGNvbnN0IHggPSAocG9zaXRpb25zW3YgKiAzXSA/PyAwKS50b0ZpeGVkKFdFTERfREVDSU1BTF9QTEFDRVMpOwogICAgICAgIGNvbnN0IHkgPSAocG9zaXRpb25zW3YgKiAzICsgMV0gPz8gMCkudG9GaXhlZChXRUxEX0RFQ0lNQUxfUExBQ0VTKTsKICAgICAgICBjb25zdCB6ID0gKHBvc2l0aW9uc1t2ICogMyArIDJdID8/IDApLnRvRml4ZWQoV0VMRF9ERUNJTUFMX1BMQUNFUyk7CiAgICAgICAgY29uc3Qga2V5ID0gYCR7eH0sJHt5fSwke3p9YDsKICAgICAgICBsZXQgZ3JvdXAgPSBncm91cElkQnlLZXkuZ2V0KGtleSk7CiAgICAgICAgaWYgKGdyb3VwID09PSB1bmRlZmluZWQpIHsKICAgICAgICAgICAgZ3JvdXAgPSBncm91cElkQnlLZXkuc2l6ZTsKICAgICAgICAgICAgZ3JvdXBJZEJ5S2V5LnNldChrZXksIGdyb3VwKTsKICAgICAgICB9CiAgICAgICAgZ3JvdXBPZlt2XSA9IGdyb3VwOwogICAgfQogICAgcmV0dXJuIGdyb3VwT2Y7Cn0KLyoqCiAqIFVuaW9uLWZpbmQgb3ZlciB0cmlhbmdsZXM6IHR3byB0cmlhbmdsZXMgc2hhcmluZyBhIHdlbGRlZCBlZGdlIGpvaW4gdGhlCiAqIHNhbWUgc21vb3RoaW5nIGdyb3VwIHdoZW5ldmVyIHRoZSBhbmdsZSBiZXR3ZWVuIHRoZWlyIG93biByZWFsIGdlb21ldHJpYwogKiBub3JtYWxzIGlzIGdlbnRsZSAoYENSRUFTRV9BTkdMRV9ERUdSRUVTYCkg4oCUIGEgZmluZSB0ZXNzZWxsYXRpb24gb2YgYQogKiByZWFsIGN1cnZlIOKAlCBhbmQgc3RheSBzZXBhcmF0ZSB3aGVuIGl0J3Mgc2hhcnAg4oCUIGEgZ2VudWluZSBwYXJ0IGVkZ2UuCiAqIFJldHVybnMgZWFjaCB0cmlhbmdsZSdzIGdyb3VwIGFzIGl0cyB1bmlvbi1maW5kIHJvb3QuCiAqLwpmdW5jdGlvbiBncm91cFRyaWFuZ2xlc0J5Q3JlYXNlQW5nbGUodHJpYW5nbGVzLCBmYWNlTm9ybWFscywgd2VsZEdyb3VwT2YpIHsKICAgIGNvbnN0IHBhcmVudCA9IFVpbnQzMkFycmF5LmZyb20oeyBsZW5ndGg6IHRyaWFuZ2xlcy5sZW5ndGggfSwgKF8sIGkpID0+IGkpOwogICAgY29uc3QgZmluZCA9IChzdGFydCkgPT4gewogICAgICAgIGxldCByb290ID0gc3RhcnQ7CiAgICAgICAgd2hpbGUgKHBhcmVudFtyb290XSAhPT0gcm9vdCkgewogICAgICAgICAgICByb290ID0gcGFyZW50W3Jvb3RdID8/IHJvb3Q7CiAgICAgICAgfQogICAgICAgIGxldCBjdXJyZW50ID0gc3RhcnQ7CiAgICAgICAgd2hpbGUgKGN1cnJlbnQgIT09IHJvb3QpIHsKICAgICAgICAgICAgY29uc3QgbmV4dCA9IHBhcmVudFtjdXJyZW50XSA/PyByb290OwogICAgICAgICAgICBwYXJlbnRbY3VycmVudF0gPSByb290OwogICAgICAgICAgICBjdXJyZW50ID0gbmV4dDsKICAgICAgICB9CiAgICAgICAgcmV0dXJuIHJvb3Q7CiAgICB9OwogICAgY29uc3QgdW5pb24gPSAoYSwgYikgPT4gewogICAgICAgIGNvbnN0IHJvb3RBID0gZmluZChhKTsKICAgICAgICBjb25zdCByb290QiA9IGZpbmQoYik7CiAgICAgICAgaWYgKHJvb3RBICE9PSByb290QikgewogICAgICAgICAgICBwYXJlbnRbcm9vdEFdID0gcm9vdEI7CiAgICAgICAgfQogICAgfTsKICAgIGNvbnN0IHRyaWFuZ2xlc0J5V2VsZGVkRWRnZSA9IG5ldyBNYXAoKTsKICAgIHRyaWFuZ2xlcy5mb3JFYWNoKChbYSwgYiwgY10sIHRyaWFuZ2xlSW5kZXgpID0+IHsKICAgICAgICBpZiAoZmFjZU5vcm1hbHNbdHJpYW5nbGVJbmRleF0gPT09IHVuZGVmaW5lZCkgewogICAgICAgICAgICByZXR1cm47CiAgICAgICAgfQogICAgICAgIGZvciAoY29uc3QgW3gsIHldIG9mIFsKICAgICAgICAgICAgW2EsIGJdLAogICAgICAgICAgICBbYiwgY10sCiAgICAgICAgICAgIFtjLCBhXSwKICAgICAgICBdKSB7CiAgICAgICAgICAgIGNvbnN0IGtleSA9IHdlbGRlZEVkZ2VLZXkod2VsZEdyb3VwT2ZbeF0gPz8gMCwgd2VsZEdyb3VwT2ZbeV0gPz8gMCk7CiAgICAgICAgICAgIGNvbnN0IHNoYXJpbmcgPSB0cmlhbmdsZXNCeVdlbGRlZEVkZ2UuZ2V0KGtleSk7CiAgICAgICAgICAgIGlmIChzaGFyaW5nKSB7CiAgICAgICAgICAgICAgICBzaGFyaW5nLnB1c2godHJpYW5nbGVJbmRleCk7CiAgICAgICAgICAgIH0KICAgICAgICAgICAgZWxzZSB7CiAgICAgICAgICAgICAgICB0cmlhbmdsZXNCeVdlbGRlZEVkZ2Uuc2V0KGtleSwgW3RyaWFuZ2xlSW5kZXhdKTsKICAgICAgICAgICAgfQogICAgICAgIH0KICAgIH0pOwogICAgZm9yIChjb25zdCBzaGFyaW5nVGhpc0VkZ2Ugb2YgdHJpYW5nbGVzQnlXZWxkZWRFZGdlLnZhbHVlcygpKSB7CiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzaGFyaW5nVGhpc0VkZ2UubGVuZ3RoOyBpKyspIHsKICAgICAgICAgICAgZm9yIChsZXQgaiA9IGkgKyAxOyBqIDwgc2hhcmluZ1RoaXNFZGdlLmxlbmd0aDsgaisrKSB7CiAgICAgICAgICAgICAgICBjb25zdCBmaXJzdCA9IGZhY2VOb3JtYWxzW3NoYXJpbmdUaGlzRWRnZVtpXSA/PyAwXTsKICAgICAgICAgICAgICAgIGNvbnN0IHNlY29uZCA9IGZhY2VOb3JtYWxzW3NoYXJpbmdUaGlzRWRnZVtqXSA/PyAwXTsKICAgICAgICAgICAgICAgIGlmIChmaXJzdCAhPT0gdW5kZWZpbmVkICYmCiAgICAgICAgICAgICAgICAgICAgc2Vjb25kICE9PSB1bmRlZmluZWQgJiYKICAgICAgICAgICAgICAgICAgICBkb3RQcm9kdWN0KG5vcm1hbGl6ZShmaXJzdCksIG5vcm1hbGl6ZShzZWNvbmQpKSA+PQogICAgICAgICAgICAgICAgICAgICAgICBDUkVBU0VfQU5HTEVfTUlOX0NPUykgewogICAgICAgICAgICAgICAgICAgIHVuaW9uKHNoYXJpbmdUaGlzRWRnZVtpXSA/PyAwLCBzaGFyaW5nVGhpc0VkZ2Vbal0gPz8gMCk7CiAgICAgICAgICAgICAgICB9CiAgICAgICAgICAgIH0KICAgICAgICB9CiAgICB9CiAgICByZXR1cm4gVWludDMyQXJyYXkuZnJvbSh0cmlhbmdsZXMsIChfLCB0KSA9PiBmaW5kKHQpKTsKfQpmdW5jdGlvbiB3ZWxkZWRFZGdlS2V5KGdyb3VwQSwgZ3JvdXBCKSB7CiAgICByZXR1cm4gZ3JvdXBBIDwgZ3JvdXBCID8gYCR7Z3JvdXBBfToke2dyb3VwQn1gIDogYCR7Z3JvdXBCfToke2dyb3VwQX1gOwp9Ci8qKgogKiBFYWNoIHZlcnRleCdzIGZpbmFsIG5vcm1hbCBpcyB0aGUgYXJlYS13ZWlnaHRlZCBhdmVyYWdlIG9mIHRoZSBmYWNlCiAqIG5vcm1hbHMgb2YgZXZlcnkgdHJpYW5nbGUgaW4gaXRzIG93biBzbW9vdGhpbmcgZ3JvdXAgdGhhdCB0b3VjaGVzIGl0cwogKiBleGFjdCAod2VsZGVkKSBwb3NpdGlvbiDigJQgc28gdHdvIGRpZmZlcmVudCBsaXRlcmFsIHZlcnRpY2VzIGF0IGEgcmVhbAogKiBzaGFyZWQgZWRnZSwgYmxlbmRlZCB0b2dldGhlciwgY29tZSBvdXQgd2l0aCBleGFjdGx5IHRoZSBzYW1lIHZhbHVlLAogKiB3aGlsZSBhIHZlcnRleCB0b3VjaGVkIGJ5IG5vIG5vbi1kZWdlbmVyYXRlIHRyaWFuZ2xlIGF0IGFsbCBpcyBsZWZ0IGF0CiAqICgwLDAsMCkgcmF0aGVyIHRoYW4gZ3Vlc3NpbmcuCiAqLwpmdW5jdGlvbiBhdmVyYWdlTm9ybWFsc1BlcldlbGRlZFNtb290aGluZ0dyb3VwKHZlcnRleENvdW50LCB0cmlhbmdsZXMsIGZhY2VOb3JtYWxzLCB3ZWxkR3JvdXBPZiwgc21vb3RoaW5nR3JvdXBPZlRyaWFuZ2xlKSB7CiAgICBjb25zdCBzdW1CeUtleSA9IG5ldyBNYXAoKTsKICAgIGNvbnN0IHRvdWNoaW5nVHJpYW5nbGVzID0gQXJyYXkuZnJvbSh7IGxlbmd0aDogdmVydGV4Q291bnQgfSwgKCkgPT4gW10pOwogICAgdHJpYW5nbGVzLmZvckVhY2goKFthLCBiLCBjXSwgdHJpYW5nbGVJbmRleCkgPT4gewogICAgICAgIGNvbnN0IGZhY2UgPSBmYWNlTm9ybWFsc1t0cmlhbmdsZUluZGV4XTsKICAgICAgICBpZiAoZmFjZSA9PT0gdW5kZWZpbmVkKSB7CiAgICAgICAgICAgIHJldHVybjsKICAgICAgICB9CiAgICAgICAgY29uc3Qgc21vb3RoaW5nR3JvdXAgPSBzbW9vdGhpbmdHcm91cE9mVHJpYW5nbGVbdHJpYW5nbGVJbmRleF0gPz8gMDsKICAgICAgICBmb3IgKGNvbnN0IHZlcnRleCBvZiBbYSwgYiwgY10pIHsKICAgICAgICAgICAgdG91Y2hpbmdUcmlhbmdsZXNbdmVydGV4XT8ucHVzaCh0cmlhbmdsZUluZGV4KTsKICAgICAgICAgICAgY29uc3Qga2V5ID0gYCR7d2VsZEdyb3VwT2ZbdmVydGV4XSA/PyAwfToke3Ntb290aGluZ0dyb3VwfWA7CiAgICAgICAgICAgIGNvbnN0IHN1bSA9IHN1bUJ5S2V5LmdldChrZXkpID8/IFswLCAwLCAwXTsKICAgICAgICAgICAgc3VtWzBdICs9IGZhY2VbMF07CiAgICAgICAgICAgIHN1bVsxXSArPSBmYWNlWzFdOwogICAgICAgICAgICBzdW1bMl0gKz0gZmFjZVsyXTsKICAgICAgICAgICAgc3VtQnlLZXkuc2V0KGtleSwgc3VtKTsKICAgICAgICB9CiAgICB9KTsKICAgIGNvbnN0IG5vcm1hbHMgPSBuZXcgRmxvYXQzMkFycmF5KHZlcnRleENvdW50ICogRkxPQVRTX1BFUl9WRVJURVgpOwogICAgZm9yIChsZXQgdmVydGV4ID0gMDsgdmVydGV4IDwgdmVydGV4Q291bnQ7IHZlcnRleCsrKSB7CiAgICAgICAgY29uc3QgdG91Y2hpbmcgPSB0b3VjaGluZ1RyaWFuZ2xlc1t2ZXJ0ZXhdOwogICAgICAgIGlmICh0b3VjaGluZyA9PT0gdW5kZWZpbmVkIHx8IHRvdWNoaW5nLmxlbmd0aCA9PT0gMCkgewogICAgICAgICAgICBjb250aW51ZTsgLy8gTm8gbm9uLWRlZ2VuZXJhdGUgdHJpYW5nbGUgdG91Y2hlcyB0aGlzIHZlcnRleDsgbGVhdmUgaXQuCiAgICAgICAgfQogICAgICAgIGNvbnN0IHNtb290aGluZ0dyb3VwID0gbW9zdENvbW1vblNtb290aGluZ0dyb3VwKHRvdWNoaW5nLCBzbW9vdGhpbmdHcm91cE9mVHJpYW5nbGUpOwogICAgICAgIGNvbnN0IHN1bSA9IHN1bUJ5S2V5LmdldChgJHt3ZWxkR3JvdXBPZlt2ZXJ0ZXhdID8/IDB9OiR7c21vb3RoaW5nR3JvdXB9YCk7CiAgICAgICAgaWYgKHN1bSA9PT0gdW5kZWZpbmVkKSB7CiAgICAgICAgICAgIGNvbnRpbnVlOwogICAgICAgIH0KICAgICAgICBjb25zdCBsZW5ndGggPSBNYXRoLnNxcnQoc3VtWzBdICoqIDIgKyBzdW1bMV0gKiogMiArIHN1bVsyXSAqKiAyKTsKICAgICAgICBpZiAobGVuZ3RoIDwgTUlOX05PUk1BTF9MRU5HVEgpIHsKICAgICAgICAgICAgY29udGludWU7CiAgICAgICAgfQogICAgICAgIG5vcm1hbHNbdmVydGV4ICogM10gPSBzdW1bMF0gLyBsZW5ndGg7CiAgICAgICAgbm9ybWFsc1t2ZXJ0ZXggKiAzICsgMV0gPSBzdW1bMV0gLyBsZW5ndGg7CiAgICAgICAgbm9ybWFsc1t2ZXJ0ZXggKiAzICsgMl0gPSBzdW1bMl0gLyBsZW5ndGg7CiAgICB9CiAgICByZXR1cm4gbm9ybWFsczsKfQovKiogV2hpY2ggc21vb3RoaW5nIGdyb3VwIGEgdmVydGV4J3Mgb3duIHRvdWNoaW5nIHRyaWFuZ2xlcyBiZWxvbmcgdG8g4oCUCiAqIGFsbW9zdCBhbHdheXMgdW5hbmltb3VzOyB0aGUgcmFyZSBkaXNhZ3JlZW1lbnQgKGEgZ2VudWluZSBjb3JuZXIpIGJyZWFrcwogKiBieSBtYWpvcml0eSByYXRoZXIgdGhhbiBjcmFzaGluZyBvciBwaWNraW5nIGFyYml0cmFyaWx5LiAqLwpmdW5jdGlvbiBtb3N0Q29tbW9uU21vb3RoaW5nR3JvdXAodHJpYW5nbGVJbmRpY2VzLCBzbW9vdGhpbmdHcm91cE9mVHJpYW5nbGUpIHsKICAgIGNvbnN0IGNvdW50cyA9IG5ldyBNYXAoKTsKICAgIGxldCBiZXN0ID0gc21vb3RoaW5nR3JvdXBPZlRyaWFuZ2xlW3RyaWFuZ2xlSW5kaWNlc1swXSA/PyAwXSA/PyAwOwogICAgbGV0IGJlc3RDb3VudCA9IDA7CiAgICBmb3IgKGNvbnN0IHRyaWFuZ2xlSW5kZXggb2YgdHJpYW5nbGVJbmRpY2VzKSB7CiAgICAgICAgY29uc3QgZ3JvdXAgPSBzbW9vdGhpbmdHcm91cE9mVHJpYW5nbGVbdHJpYW5nbGVJbmRleF0gPz8gMDsKICAgICAgICBjb25zdCBjb3VudCA9IChjb3VudHMuZ2V0KGdyb3VwKSA/PyAwKSArIDE7CiAgICAgICAgY291bnRzLnNldChncm91cCwgY291bnQpOwogICAgICAgIGlmIChjb3VudCA+IGJlc3RDb3VudCkgewogICAgICAgICAgICBiZXN0Q291bnQgPSBjb3VudDsKICAgICAgICAgICAgYmVzdCA9IGdyb3VwOwogICAgICAgIH0KICAgIH0KICAgIHJldHVybiBiZXN0Owp9CmZ1bmN0aW9uIG5vcm1hbGl6ZSh2KSB7CiAgICBjb25zdCBsZW5ndGggPSBNYXRoLnNxcnQodlswXSAqIHZbMF0gKyB2WzFdICogdlsxXSArIHZbMl0gKiB2WzJdKTsKICAgIHJldHVybiBsZW5ndGggPCBNSU5fTk9STUFMX0xFTkdUSAogICAgICAgID8gdgogICAgICAgIDogW3ZbMF0gLyBsZW5ndGgsIHZbMV0gLyBsZW5ndGgsIHZbMl0gLyBsZW5ndGhdOwp9CmZ1bmN0aW9uIGRvdFByb2R1Y3QoYSwgYikgewogICAgcmV0dXJuIGFbMF0gKiBiWzBdICsgYVsxXSAqIGJbMV0gKyBhWzJdICogYlsyXTsKfQovKioKICogVGhlIHJlYWwsIG91dHdhcmQtY29uc2lzdGVudCBmYWNlIG5vcm1hbCBmb3Igb25lIHRyaWFuZ2xlICh1bm5vcm1hbGl6ZWQg4oCUCiAqIGl0cyBvd24gbWFnbml0dWRlIGlzIHByb3BvcnRpb25hbCB0byB0d2ljZSB0aGUgdHJpYW5nbGUncyBhcmVhLCB1c2VkIGFzCiAqIGFuIGFyZWEgd2VpZ2h0IHdoZW4gYXZlcmFnaW5nIHNldmVyYWwgdHJpYW5nbGVzIHRvZ2V0aGVyKSwgdXNpbmcgaXRzCiAqIHZlcnRpY2VzIGluIGV4YWN0bHkgdGhlIG9yZGVyIGNhbGxlcnMgYWxyZWFkeSBzdG9yZSB0aGVtIOKAlCB0aGF0IG9yZGVyCiAqIGFscmVhZHkgZW5jb2RlcyB0aGUgY29ycmVjdCB3aW5kaW5nICh2YWxpZGF0ZWQgdGhyb3VnaG91dCB0aGlzIGZpbGUncwogKiBvd24gdGVzdHMpLCBzbyBubyBzZXBhcmF0ZSBzaWduIGNvcnJlY3Rpb24gaXMgbmVlZGVkIGhlcmUsIHVubGlrZSBhCiAqIGJvdW5kYXJ5IGZhbiBidWlsdCBmcm9tIHNjcmF0Y2guCiAqLwpmdW5jdGlvbiB0cmlhbmdsZU5vcm1hbChwb3NpdGlvbnMsIGEsIGIsIGMpIHsKICAgIGNvbnN0IGF4ID0gcG9zaXRpb25zW2EgKiAzXSA/PyAwOwogICAgY29uc3QgYXkgPSBwb3NpdGlvbnNbYSAqIDMgKyAxXSA/PyAwOwogICAgY29uc3QgYXogPSBwb3NpdGlvbnNbYSAqIDMgKyAyXSA/PyAwOwogICAgY29uc3QgYnggPSBwb3NpdGlvbnNbYiAqIDNdID8/IDA7CiAgICBjb25zdCBieSA9IHBvc2l0aW9uc1tiICogMyArIDFdID8/IDA7CiAgICBjb25zdCBieiA9IHBvc2l0aW9uc1tiICogMyArIDJdID8/IDA7CiAgICBjb25zdCBjeCA9IHBvc2l0aW9uc1tjICogM10gPz8gMDsKICAgIGNvbnN0IGN5ID0gcG9zaXRpb25zW2MgKiAzICsgMV0gPz8gMDsKICAgIGNvbnN0IGN6ID0gcG9zaXRpb25zW2MgKiAzICsgMl0gPz8gMDsKICAgIGNvbnN0IHV4ID0gYnggLSBheDsKICAgIGNvbnN0IHV5ID0gYnkgLSBheTsKICAgIGNvbnN0IHV6ID0gYnogLSBhejsKICAgIGNvbnN0IHZ4ID0gY3ggLSBheDsKICAgIGNvbnN0IHZ5ID0gY3kgLSBheTsKICAgIGNvbnN0IHZ6ID0gY3ogLSBhejsKICAgIGNvbnN0IHVMZW5ndGggPSBNYXRoLnNxcnQodXggKiB1eCArIHV5ICogdXkgKyB1eiAqIHV6KTsKICAgIGNvbnN0IHZMZW5ndGggPSBNYXRoLnNxcnQodnggKiB2eCArIHZ5ICogdnkgKyB2eiAqIHZ6KTsKICAgIGlmICh1TGVuZ3RoIDwgTUlOX05PUk1BTF9MRU5HVEggfHwgdkxlbmd0aCA8IE1JTl9OT1JNQUxfTEVOR1RIKSB7CiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDsgLy8gRHVwbGljYXRlIHBvaW50cyAtLSBubyBlZGdlIHRvIHRha2UgYSBub3JtYWwgZnJvbS4KICAgIH0KICAgIGNvbnN0IG54ID0gdXkgKiB2eiAtIHV6ICogdnk7CiAgICBjb25zdCBueSA9IHV6ICogdnggLSB1eCAqIHZ6OwogICAgY29uc3QgbnogPSB1eCAqIHZ5IC0gdXkgKiB2eDsKICAgIGNvbnN0IGNyb3NzTGVuZ3RoID0gTWF0aC5zcXJ0KG54ICogbnggKyBueSAqIG55ICsgbnogKiBueik7CiAgICBpZiAoY3Jvc3NMZW5ndGggLyAodUxlbmd0aCAqIHZMZW5ndGgpIDwgREVHRU5FUkFURV9UUklBTkdMRV9TSU5fVEhSRVNIT0xEKSB7CiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDsgLy8gRGVnZW5lcmF0ZTogdGhlIHR3byBlZGdlcyBhcmUgY29sbGluZWFyLgogICAgfQogICAgcmV0dXJuIFtueCwgbnksIG56XTsKfQpmdW5jdGlvbiBjb25jYXRGbG9hdDMyKHBhcnRzKSB7CiAgICBjb25zdCB0b3RhbExlbmd0aCA9IHBhcnRzLnJlZHVjZSgoc3VtLCBwYXJ0KSA9PiBzdW0gKyBwYXJ0Lmxlbmd0aCwgMCk7CiAgICBjb25zdCByZXN1bHQgPSBuZXcgRmxvYXQzMkFycmF5KHRvdGFsTGVuZ3RoKTsKICAgIGxldCBvZmZzZXQgPSAwOwogICAgZm9yIChjb25zdCBwYXJ0IG9mIHBhcnRzKSB7CiAgICAgICAgcmVzdWx0LnNldChwYXJ0LCBvZmZzZXQpOwogICAgICAgIG9mZnNldCArPSBwYXJ0Lmxlbmd0aDsKICAgIH0KICAgIHJldHVybiByZXN1bHQ7Cn0KZnVuY3Rpb24gc2NhbkFsaWdubWVudChzdHJlYW0sIGFsaWduKSB7CiAgICAvLyBPbmUgdmlldyBvdmVyIHRoZSB3aG9sZSBzdHJlYW07IGV2ZXJ5IHJlYWQgYmVsb3cgYWRkcyBgYWxpZ25gIHRvIGl0cwogICAgLy8gd29yZCBvZmZzZXQsIHNvIHdvcmQgMCBoZXJlIG1lYW5zIGJ5dGUgYGFsaWduYCwgbm90IGJ5dGUgMCDigJQgdGhpcyBpcwogICAgLy8gd2hhdCBtYWtlcyAic2NhbiBhdCA0IGFsaWdubWVudHMiIG1lYW4gYW55dGhpbmc6IHRoZSBzYW1lIGJ5dGVzIGdldAogICAgLy8gcmVpbnRlcnByZXRlZCBhcyB1MzIvZjMyIHN0YXJ0aW5nIDAsIDEsIDIsIG9yIDMgYnl0ZXMgbGF0ZXIuCiAgICBjb25zdCB2aWV3ID0gbmV3IERhdGFWaWV3KHN0cmVhbS5idWZmZXIsIHN0cmVhbS5ieXRlT2Zmc2V0LCBzdHJlYW0uYnl0ZUxlbmd0aCk7CiAgICBjb25zdCB3b3JkQ291bnQgPSBNYXRoLmZsb29yKChzdHJlYW0uYnl0ZUxlbmd0aCAtIGFsaWduKSAvIEJZVEVTX1BFUl9XT1JEKTsKICAgIGlmICh3b3JkQ291bnQgPCBUQUlMX1NFQVJDSF9XSU5ET1dfV09SRFMgKiAyKSB7CiAgICAgICAgLy8gVG9vIHNob3J0IHRvIGhvbGQgZXZlbiBhbiBlbXB0eSBoZWFkZXIgcGx1cyBhIHRhaWwgc2VhcmNoIHdpbmRvdyDigJQKICAgICAgICAvLyBub3RoaW5nIHRvIGZpbmQgYXQgdGhpcyBhbGlnbm1lbnQuCiAgICAgICAgcmV0dXJuIFtdOwogICAgfQogICAgY29uc3QgYmxvY2tzID0gW107CiAgICBsZXQgd29yZCA9IDA7CiAgICB3aGlsZSAod29yZCA8IHdvcmRDb3VudCAtIFRBSUxfU0VBUkNIX1dJTkRPV19XT1JEUykgewogICAgICAgIC8vIFN0ZXAgMTogZG9lcyBhIGhlYWRlciBzdGFydCBoZXJlPyBUaGUgbGl0ZXJhbCAiNCwgOCwgMiIgbWFya2VyIGlzCiAgICAgICAgLy8gbG9hZC1iZWFyaW5nIChBUkNISVRFQ1RVUkUubWQgc2VjdGlvbiA2KSDigJQgbWF0Y2hpbmcgb24gc2hhcGUgYWxvbmUKICAgICAgICAvLyAoYSBjb3VudCwgdGhlbiBzaXplcywgdGhlbiB0aGVpciBzdW0pIGZpcmVzIG9uIGZhciBtb3JlIGNvaW5jaWRlbnRhbAogICAgICAgIC8vIGRhdGEgdGhhbiByZWFsIGhlYWRlcnMuCiAgICAgICAgY29uc3QgaGVhZGVyQnl0ZSA9IGFsaWduICsgd29yZCAqIEJZVEVTX1BFUl9XT1JEOwogICAgICAgIGlmICghbWF0Y2hlc0hlYWRlck1hcmtlcih2aWV3LCBoZWFkZXJCeXRlKSkgewogICAgICAgICAgICB3b3JkICs9IDE7CiAgICAgICAgICAgIGNvbnRpbnVlOwogICAgICAgIH0KICAgICAgICAvLyBTdGVwIDI6IHJlYWQgTiAodGhlIHN0cmlwIGNvdW50KSBhbmQgc2FuaXR5LWNoZWNrIGl0IGJlZm9yZSB0cnVzdGluZwogICAgICAgIC8vIGl0IGFzIGEgbGVuZ3RoIOKAlCBhIGJvZ3VzIE4gaGVyZSB3b3VsZCBtYWtlIGV2ZXJ5IGxhdGVyIHJlYWQgcnVuIG9mZgogICAgICAgIC8vIHRoZSBlbmQgb2YgdGhlIGJ1ZmZlciBvciByZWFkIGdhcmJhZ2UgYXMgaWYgaXQgd2VyZSByZWFsIHN0cmlwIHNpemVzLgogICAgICAgIGNvbnN0IGxvb3BDb3VudCA9IHJlYWRVMzIodmlldywgaGVhZGVyQnl0ZSArIDMgKiBCWVRFU19QRVJfV09SRCk7CiAgICAgICAgY29uc3Qgc2l6ZXNTdGFydFdvcmQgPSB3b3JkICsgNDsKICAgICAgICBpZiAobG9vcENvdW50IDwgMSB8fAogICAgICAgICAgICBsb29wQ291bnQgPiBNQVhfTE9PUFMgfHwKICAgICAgICAgICAgc2l6ZXNTdGFydFdvcmQgKyBsb29wQ291bnQgKyA0ID4gd29yZENvdW50KSB7CiAgICAgICAgICAgIHdvcmQgKz0gMTsKICAgICAgICAgICAgY29udGludWU7CiAgICAgICAgfQogICAgICAgIC8vIFN0ZXAgMzogcmVhZCB0aGUgTiBzdHJpcCBzaXplcyB0aGVtc2VsdmVzLCBlYWNoIGJvdW5kcy1jaGVja2VkCiAgICAgICAgLy8gKDMuLjEwMDAwMCB2ZXJ0aWNlcyDigJQgYSByZWFsIHRyaWFuZ2xlIHN0cmlwIGNhbid0IGJlIHNob3J0ZXIgdGhhbiBhCiAgICAgICAgLy8gc2luZ2xlIHRyaWFuZ2xlLCBhbmQgMTAwMDAwIGlzIGFscmVhZHkgYW4gaW1wbGF1c2libHkgbG9uZyBvbmUpLgogICAgICAgIGNvbnN0IHN0cmlwU2l6ZXMgPSByZWFkU3RyaXBTaXplcyh2aWV3LCBhbGlnbiwgc2l6ZXNTdGFydFdvcmQsIGxvb3BDb3VudCk7CiAgICAgICAgaWYgKHN0cmlwU2l6ZXMgPT09IHVuZGVmaW5lZCkgewogICAgICAgICAgICB3b3JkICs9IDE7CiAgICAgICAgICAgIGNvbnRpbnVlOwogICAgICAgIH0KICAgICAgICBjb25zdCB0b3RhbCA9IHN0cmlwU2l6ZXMucmVkdWNlKChzdW0sIHNpemUpID0+IHN1bSArIHNpemUsIDApOwogICAgICAgIC8vIFN0ZXAgNDogY29uZmlybSB0aGlzIGlzIGEgcmVhbCBoZWFkZXIsIG5vdCBhIGNvaW5jaWRlbmNlLCBieSBmaW5kaW5nCiAgICAgICAgLy8gdGhlIHZlcnRleCB0b3RhbCAodGhlIHN1bSBqdXN0IGNvbXB1dGVkKSByZXN0YXRlZCBhIGZldyB3b3JkcyBsYXRlcgogICAgICAgIC8vIGluIHRoZSB0YWlsLiBgZGF0YVN0YXJ0V29yZGAgaXMgd2hlcmUgdGhlIGFjdHVhbCBmbG9hdCBkYXRhIGJlZ2lucywKICAgICAgICAvLyByaWdodCBhZnRlciB0aGF0IGNvbmZpcm1pbmcgd29yZC4KICAgICAgICBjb25zdCB0YWlsU3RhcnRXb3JkID0gc2l6ZXNTdGFydFdvcmQgKyBsb29wQ291bnQ7CiAgICAgICAgY29uc3QgZGF0YVN0YXJ0V29yZCA9IGZpbmRXb3JkQWZ0ZXJUb3RhbE1hcmtlcih2aWV3LCBhbGlnbiwgdGFpbFN0YXJ0V29yZCwgd29yZENvdW50LCB0b3RhbCk7CiAgICAgICAgaWYgKGRhdGFTdGFydFdvcmQgPT09IHVuZGVmaW5lZCkgewogICAgICAgICAgICB3b3JkICs9IDE7CiAgICAgICAgICAgIGNvbnRpbnVlOwogICAgICAgIH0KICAgICAgICAvLyBTdGVwIDU6IHRoZXJlIG11c3QgYmUgcm9vbSBsZWZ0IGluIHRoZSBidWZmZXIgZm9yIFRPVEFMIHZlcnRpY2VzJwogICAgICAgIC8vIHdvcnRoIG9mIHBvc2l0aW9ucyAqYW5kKiB0aGUgc2FtZSBudW1iZXIgb2Ygbm9ybWFscyByaWdodCBhZnRlci4KICAgICAgICBjb25zdCBmbG9hdHNOZWVkZWQgPSB0b3RhbCAqIEZMT0FUU19QRVJfVkVSVEVYOwogICAgICAgIGlmIChkYXRhU3RhcnRXb3JkICsgZmxvYXRzTmVlZGVkICogMiA+IHdvcmRDb3VudCkgewogICAgICAgICAgICB3b3JkICs9IDE7CiAgICAgICAgICAgIGNvbnRpbnVlOwogICAgICAgIH0KICAgICAgICAvLyBTdGVwIDY6IHJlYWQgdGhlIHBvc2l0aW9ucyBhbmQgcmVqZWN0IHRoZSBibG9jayBpZiB0aGV5IGRvbid0IGxvb2sKICAgICAgICAvLyBsaWtlIHJlYWwgY29vcmRpbmF0ZXMgKE5hTiwgb3IgYWJzdXJkbHkgZmFyIGZyb20gdGhlIG9yaWdpbikg4oCUIGEKICAgICAgICAvLyBmYWxzZS1wb3NpdGl2ZSBoZWFkZXIgb2Z0ZW4gZGVjb2RlcyBpbnRvIGV4YWN0bHkgdGhpcyBraW5kIG9mIG5vaXNlLgogICAgICAgIGNvbnN0IHBvc2l0aW9ucyA9IHJlYWRGbG9hdHModmlldywgYWxpZ24sIGRhdGFTdGFydFdvcmQsIGZsb2F0c05lZWRlZCk7CiAgICAgICAgaWYgKCFwb3NpdGlvbnNMb29rVmFsaWQocG9zaXRpb25zKSkgewogICAgICAgICAgICB3b3JkICs9IDE7CiAgICAgICAgICAgIGNvbnRpbnVlOwogICAgICAgIH0KICAgICAgICAvLyBTdGVwIDc6IHNhbWUgaWRlYSBmb3IgdGhlIG5vcm1hbHMsIHdoaWNoIHNpdCByaWdodCBhZnRlciB0aGUKICAgICAgICAvLyBwb3NpdGlvbnMg4oCUIGJ1dCB0aGUgdGVsbCBoZXJlIGlzIGxlbmd0aCwgbm90IHJhbmdlOiBhIHNtYWxsIGludGVnZXIKICAgICAgICAvLyBtaXNyZWFkIGFzIGZsb2F0MzIgY2FuIGxvb2sgbGlrZSBhIHBsYXVzaWJsZSBwb3NpdGlvbiB5ZXQgd2lsbAogICAgICAgIC8vIGVzc2VudGlhbGx5IG5ldmVyIGhhdmUgdW5pdCBsZW5ndGggYXMgYSBub3JtYWwuCiAgICAgICAgY29uc3Qgbm9ybWFscyA9IHJlYWRGbG9hdHModmlldywgYWxpZ24sIGRhdGFTdGFydFdvcmQgKyBmbG9hdHNOZWVkZWQsIGZsb2F0c05lZWRlZCk7CiAgICAgICAgaWYgKCFub3JtYWxzTG9va1ZhbGlkKG5vcm1hbHMpKSB7CiAgICAgICAgICAgIHdvcmQgKz0gMTsKICAgICAgICAgICAgY29udGludWU7CiAgICAgICAgfQogICAgICAgIC8vIFN0ZXAgODogZXZlcnl0aGluZyBjaGVja2VkIG91dCDigJQgcmVjb3JkIHRoaXMgYmxvY2sncyBhYnNvbHV0ZSBieXRlCiAgICAgICAgLy8gc3BhbiAobmVlZGVkIGxhdGVyIHRvIGRpc2NhcmQgb3ZlcmxhcHBpbmcgY2FuZGlkYXRlcyBmb3VuZCBhdCBvdGhlcgogICAgICAgIC8vIGFsaWdubWVudHMpIGFuZCByZXN1bWUgc2Nhbm5pbmcgcmlnaHQgYWZ0ZXIgaXQsIHJhdGhlciB0aGFuIGF0IHRoZQogICAgICAgIC8vIHZlcnkgbmV4dCB3b3JkLgogICAgICAgIGNvbnN0IGVuZFdvcmQgPSBkYXRhU3RhcnRXb3JkICsgZmxvYXRzTmVlZGVkICogMjsKICAgICAgICBibG9ja3MucHVzaCh7CiAgICAgICAgICAgIHN0YXJ0OiBoZWFkZXJCeXRlLAogICAgICAgICAgICBlbmQ6IGFsaWduICsgZW5kV29yZCAqIEJZVEVTX1BFUl9XT1JELAogICAgICAgICAgICBwb3NpdGlvbnMsCiAgICAgICAgICAgIG5vcm1hbHMsCiAgICAgICAgICAgIHN0cmlwU2l6ZXMsCiAgICAgICAgfSk7CiAgICAgICAgd29yZCA9IGVuZFdvcmQ7CiAgICB9CiAgICByZXR1cm4gYmxvY2tzOwp9CmZ1bmN0aW9uIG1hdGNoZXNIZWFkZXJNYXJrZXIodmlldywgaGVhZGVyQnl0ZSkgewogICAgcmV0dXJuIFRFU1NFTExBVElPTl9IRUFERVJfTUFSS0VSLmV2ZXJ5KChleHBlY3RlZCwgaSkgPT4gcmVhZFUzMih2aWV3LCBoZWFkZXJCeXRlICsgaSAqIEJZVEVTX1BFUl9XT1JEKSA9PT0gZXhwZWN0ZWQpOwp9CmZ1bmN0aW9uIHJlYWRTdHJpcFNpemVzKHZpZXcsIGFsaWduLCBzdGFydFdvcmQsIGNvdW50KSB7CiAgICBjb25zdCBzaXplcyA9IFtdOwogICAgZm9yIChsZXQgayA9IDA7IGsgPCBjb3VudDsgaysrKSB7CiAgICAgICAgY29uc3Qgc2l6ZSA9IHJlYWRVMzIodmlldywgYWxpZ24gKyAoc3RhcnRXb3JkICsgaykgKiBCWVRFU19QRVJfV09SRCk7CiAgICAgICAgaWYgKHNpemUgPCBNSU5fU1RSSVBfU0laRSB8fCBzaXplID4gTUFYX1NUUklQX1NJWkUpIHsKICAgICAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDsKICAgICAgICB9CiAgICAgICAgc2l6ZXMucHVzaChzaXplKTsKICAgIH0KICAgIHJldHVybiBzaXplczsKfQovKioKICogVGhlIHRhaWwgZW5kcyB3aXRoIHRoZSB2ZXJ0ZXggdG90YWwsIGZvdW5kIHdpdGhpbiBhIGZldyB3b3JkcyBvZiB0aGUKICogc3RyaXAtc2l6ZSBsaXN0IHJhdGhlciB0aGFuIGltbWVkaWF0ZWx5IGFmdGVyIGl0LiBSZXR1cm5zIHRoZSB3b3JkIGluZGV4CiAqIHJpZ2h0IGFmdGVyIHRoZSBtYXRjaGluZyBvbmUg4oCUIHdoZXJlIHRoZSBwb3NpdGlvbiBmbG9hdHMgYmVnaW4uCiAqCiAqIFRoZSBsaXRlcmFsIGAyYCBpbW1lZGlhdGVseSBiZWZvcmUgYHRvdGFsYCBpcyBsb2FkLWJlYXJpbmcsIG5vdCBvcHRpb25hbAogKiAodGhlIHRhaWwgbGF5b3V0IGlzIGBhLCBiLCAyLCBUT1RBTGApIOKAlCBtYXRjaGluZyBvbiBgdG90YWxgIGFsb25lIGZpbmRzCiAqIHRoZSB3cm9uZyB3b3JkIHdoZW5ldmVyIGEgYmxvY2sncyBvd24gdmVydGV4IGNvdW50IGhhcHBlbnMgdG8gZXF1YWwgYGFgLAogKiB0aGUgdGFpbCdzIGxlYWRpbmcgY29uc3RhbnQgd29yZCAob2JzZXJ2ZWQgdmFsdWUgYDEyYCwgb24gYSByZWFsCiAqIGN1c3RvbWVyIHBhcnQgd2hlcmUgdGhyZWUgc21hbGwgYmxvY2tzIGVhY2ggdGVzc2VsbGF0ZWQgdG8gZXhhY3RseSAxMgogKiB2ZXJ0aWNlcykuIFRoYXQgc2lsZW50bHkgc2hpZnRlZCBgZGF0YVN0YXJ0V29yZGAgdGhyZWUgd29yZHMgZWFybHksIHNvCiAqIGV2ZXJ5IHBvc2l0aW9uL25vcm1hbCBmbG9hdCByZWFkIGZvciB0aGF0IGJsb2NrIGNhbWUgZnJvbSB0aGUgd3JvbmcKICogYnl0ZXMg4oCUIHN0aWxsIHZhbGlkLWxvb2tpbmcgb24gdGhlaXIgb3duIChyZWFsIGNvb3JkaW5hdGVzLCBuZWFyLXVuaXQKICogbm9ybWFscykgYnV0IG51bWVyaWNhbGx5IHdyb25nLCBjb3JydXB0aW5nIHRoYXQgYmxvY2sncyB3aW5kaW5nIGFuZAogKiBnZW9tZXRyeSB3aXRob3V0IHRyaXBwaW5nIGFueSBvdGhlciBjaGVjayAoREVDSVNJT05TLm1kKS4KICovCmZ1bmN0aW9uIGZpbmRXb3JkQWZ0ZXJUb3RhbE1hcmtlcih2aWV3LCBhbGlnbiwgdGFpbFN0YXJ0V29yZCwgd29yZENvdW50LCB0b3RhbCkgewogICAgY29uc3Qgc2VhcmNoRW5kID0gTWF0aC5taW4odGFpbFN0YXJ0V29yZCArIFRBSUxfU0VBUkNIX1dJTkRPV19XT1JEUywgd29yZENvdW50KTsKICAgIGZvciAobGV0IHdvcmQgPSB0YWlsU3RhcnRXb3JkICsgMTsgd29yZCA8IHNlYXJjaEVuZDsgd29yZCsrKSB7CiAgICAgICAgY29uc3QgcHJlY2VkZWRCeUxpdGVyYWxUd28gPSByZWFkVTMyKHZpZXcsIGFsaWduICsgKHdvcmQgLSAxKSAqIEJZVEVTX1BFUl9XT1JEKSA9PT0gMjsKICAgICAgICBpZiAocHJlY2VkZWRCeUxpdGVyYWxUd28gJiYKICAgICAgICAgICAgcmVhZFUzMih2aWV3LCBhbGlnbiArIHdvcmQgKiBCWVRFU19QRVJfV09SRCkgPT09IHRvdGFsKSB7CiAgICAgICAgICAgIHJldHVybiB3b3JkICsgMTsKICAgICAgICB9CiAgICB9CiAgICByZXR1cm4gdW5kZWZpbmVkOwp9CmZ1bmN0aW9uIHJlYWRGbG9hdHModmlldywgYWxpZ24sIHN0YXJ0V29yZCwgY291bnQpIHsKICAgIGNvbnN0IGZsb2F0cyA9IG5ldyBGbG9hdDMyQXJyYXkoY291bnQpOwogICAgZm9yIChsZXQgayA9IDA7IGsgPCBjb3VudDsgaysrKSB7CiAgICAgICAgZmxvYXRzW2tdID0gcmVhZEYzMih2aWV3LCBhbGlnbiArIChzdGFydFdvcmQgKyBrKSAqIEJZVEVTX1BFUl9XT1JEKTsKICAgIH0KICAgIHJldHVybiBmbG9hdHM7Cn0KLyoqIE5vIGBOYU5gLCBhbmQgbm8gY29vcmRpbmF0ZSBpbXBsYXVzaWJseSBmYXIgZnJvbSB0aGUgb3JpZ2luLiAqLwpmdW5jdGlvbiBwb3NpdGlvbnNMb29rVmFsaWQocG9zaXRpb25zKSB7CiAgICBmb3IgKGNvbnN0IHZhbHVlIG9mIHBvc2l0aW9ucykgewogICAgICAgIGlmIChOdW1iZXIuaXNOYU4odmFsdWUpIHx8IE1hdGguYWJzKHZhbHVlKSA+IE1BWF9BQlNfUE9TSVRJT05fTUVUUkVTKSB7CiAgICAgICAgICAgIHJldHVybiBmYWxzZTsKICAgICAgICB9CiAgICB9CiAgICByZXR1cm4gdHJ1ZTsKfQovKioKICogQSBzbWFsbCBpbnRlZ2VyIHJlYWQgYXMgYGZsb2F0MzJgIGxvb2tzIGxpa2UgYSBwbGF1c2libGUgcG9zaXRpb24gKDcgaXMgYQogKiBkZW5vcm1hbCBuZWFyIDFlLTQ0LCB3aGljaCB0aGUgY2hlY2sgYWJvdmUgbGV0cyB0aHJvdWdoKSBidXQgbmV2ZXIgaGFzCiAqIHVuaXQgbGVuZ3RoIGFzIGEgbm9ybWFsIOKAlCBBUkNISVRFQ1RVUkUubWQgc2VjdGlvbiA2J3MgdGhpcmQgd2FybmluZy4gTW9zdCwKICogbm90IGFsbCwgbm9uLXplcm8gbm9ybWFscyBtdXN0IGJlIHdpdGhpbiBgVU5JVF9OT1JNQUxfVE9MRVJBTkNFYCBvZiBsZW5ndGgKICogMSwgbWF0Y2hpbmcgYHJlc2VhcmNoL2Q5LWRlY29kZS5weWAncyBvd24gdG9sZXJhbmNlLgogKgogKiBgVU5JVF9OT1JNQUxfVE9MRVJBTkNFYCB3YXMgb3JpZ2luYWxseSAwLjA1LCBvbiB0aGUgYXNzdW1wdGlvbiB0aGF0IGEKICogZ2VudWluZWx5LW5vbi11bml0IG5vcm1hbCBpcyByYXJlLiBNZWFzdXJlZCB3cm9uZywgbm90IGp1c3QgdGlnaHQ6IGEgcmVhbAogKiBjdXN0b21lciBwYXJ0J3Mgc21hbGwgdGVzc2VsbGF0aW9uIHN0cmlwIGFsb25nIGEgZmlsbGV0ZWQgYmVuZCAocmFkaXVzZWQKICogcGVyIGl0cyBkcmF3aW5nKSBoYWQgb25seSAxNCBvZiAyNiBub3JtYWxzIHdpdGhpbiAwLjA1IG9mIHVuaXQgbGVuZ3RoIOKAlAogKiByb3VnaGx5IGhhbGYsIG5vdCAib2NjYXNpb25hbCIg4oCUIHNvIHRoZSB3aG9sZSBzdHJpcCB3YXMgc2lsZW50bHkgZHJvcHBlZCwKICogbGVhdmluZyBhIHJlYWwgZ2FwIGluIHRoZSBkZWNvZGVkIHN1cmZhY2UgKERFQ0lTSU9OUy5tZCkuIFRoZSBiYWQtbGVuZ3RoCiAqIHZhbHVlcyB0aGVtc2VsdmVzIGNsdXN0ZXJlZCB0aWdodGx5IGFyb3VuZCAxICgwLjY2LTEuMjEsIGZyb20gc21vb3RobHkKICogYmxlbmRlZC9pbnRlcnBvbGF0ZWQgbm9ybWFscyBhbG9uZyB0aGUgY3VydmUpLCBub3RoaW5nIGxpa2UgdGhlIHdpbGRseQogKiBkaXZlcmdlbnQgb3IgTmFOIGxlbmd0aHMgYSBjb2luY2lkZW50YWwgYnl0ZS1wYXR0ZXJuIG1hdGNoIHByb2R1Y2VzIOKAlCBzbwogKiAwLjUgd2FzIGNob3NlbiBhcyBjb21mb3J0YWJsZSBtYXJnaW4gYXJvdW5kIHJlYWwgbWVhc3VyZWQgZGF0YSwgbm90IGEKICogcm91bmQgbnVtYmVyLiBWZXJpZmllZCBhZ2FpbnN0IHRoZSB3aG9sZSBOSVNUIGNvcnB1cywgbm90IGp1c3QgdGhpcyBvbmUKICogZmlsZTogYE1JTl9VTklUX05PUk1BTF9SQVRJT2AncyA4MCUgYmFyIHN0aWxsIGRvZXMgdGhlIHJlYWwgYW50aS1nYXJiYWdlCiAqIHdvcmsgKHVuY2hhbmdlZCksIGFuZCBldmVyeSBmaWxlIHRoYXQgcGFzc2VkIHRoZSBTVEVQLWJvdW5kaW5nLWJveCBjaGVjawogKiBiZWZvcmUgdGhpcyBjaGFuZ2Ugc3RpbGwgZG9lcyDigJQgb25lIG1vcmUgKGBuaXN0X2Z0Y18xMWApIG5vdyBkb2VzIHRvby4KICovCmZ1bmN0aW9uIG5vcm1hbHNMb29rVmFsaWQobm9ybWFscykgewogICAgbGV0IG5vblplcm9Db3VudCA9IDA7CiAgICBsZXQgdW5pdExlbmd0aENvdW50ID0gMDsKICAgIC8vIFN0cmVhbXMgdGhyZWUgY29tcG9uZW50cyBhdCBhIHRpbWUgd2l0aG91dCBpbmRleGluZyBpbnRvIGBub3JtYWxzYAogICAgLy8gKGBmb3IuLi5vZmAgb3ZlciBhIHR5cGVkIGFycmF5IHlpZWxkcyBwbGFpbiBgbnVtYmVyYHMsIHNpZGVzdGVwcGluZwogICAgLy8gYG5vVW5jaGVja2VkSW5kZXhlZEFjY2Vzc2AgZW50aXJlbHkgZm9yIGEgbGVuZ3RoIHRoYXQncyBhbHdheXMgYQogICAgLy8gbXVsdGlwbGUgb2YgRkxPQVRTX1BFUl9WRVJURVggYnkgY29uc3RydWN0aW9uIOKAlCBzZWUgcmVhZEZsb2F0cykuCiAgICBsZXQgY29tcG9uZW50ID0gMDsKICAgIGxldCB4ID0gMDsKICAgIGxldCB5ID0gMDsKICAgIGZvciAoY29uc3QgdmFsdWUgb2Ygbm9ybWFscykgewogICAgICAgIGlmIChjb21wb25lbnQgPT09IDApIHsKICAgICAgICAgICAgeCA9IHZhbHVlOwogICAgICAgIH0KICAgICAgICBlbHNlIGlmIChjb21wb25lbnQgPT09IDEpIHsKICAgICAgICAgICAgeSA9IHZhbHVlOwogICAgICAgIH0KICAgICAgICBlbHNlIHsKICAgICAgICAgICAgY29uc3QgeiA9IHZhbHVlOwogICAgICAgICAgICBjb25zdCBsZW5ndGggPSBNYXRoLnNxcnQoeCAqIHggKyB5ICogeSArIHogKiB6KTsKICAgICAgICAgICAgaWYgKGxlbmd0aCA+IE1JTl9OT1JNQUxfTEVOR1RIKSB7CiAgICAgICAgICAgICAgICBub25aZXJvQ291bnQgKz0gMTsKICAgICAgICAgICAgICAgIGlmIChNYXRoLmFicyhsZW5ndGggLSAxLjApIDwgVU5JVF9OT1JNQUxfVE9MRVJBTkNFKSB7CiAgICAgICAgICAgICAgICAgICAgdW5pdExlbmd0aENvdW50ICs9IDE7CiAgICAgICAgICAgICAgICB9CiAgICAgICAgICAgIH0KICAgICAgICB9CiAgICAgICAgY29tcG9uZW50ID0gKGNvbXBvbmVudCArIDEpICUgRkxPQVRTX1BFUl9WRVJURVg7CiAgICB9CiAgICByZXR1cm4gKG5vblplcm9Db3VudCA+IDAgJiYgdW5pdExlbmd0aENvdW50IC8gbm9uWmVyb0NvdW50ID49IE1JTl9VTklUX05PUk1BTF9SQVRJTyk7Cn0KZnVuY3Rpb24gcmVhZFUzMih2aWV3LCBieXRlT2Zmc2V0KSB7CiAgICByZXR1cm4gdmlldy5nZXRVaW50MzIoYnl0ZU9mZnNldCwgdHJ1ZSk7Cn0KZnVuY3Rpb24gcmVhZEYzMih2aWV3LCBieXRlT2Zmc2V0KSB7CiAgICByZXR1cm4gdmlldy5nZXRGbG9hdDMyKGJ5dGVPZmZzZXQsIHRydWUpOwp9Ci8vIC0tLSBBc3NlbWJseTogdHJhbnNmb3JtKCkgLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLQovLwovLyBXaXJlcyBleHRyYWN0VGVzc0RhdGFTdHJlYW1zIGFuZCBkZWNvZGVUZXNzRGF0YVN0cmVhbSB0b2dldGhlciBpbnRvIHRoZQovLyBwdWJsaWMgRW5naW5lIHN1cmZhY2UsIEFSQ0hJVEVDVFVSRS5tZCBzZWN0aW9uIDYuIFNvbGlkV29ya3MgaXRzZWxmIHdvcmtzCi8vIGluIG1ldHJlcyAoRklORElOR1MubWQgc2VjdGlvbiA1KTsgRGVjb2RlZE1vZGVsLnVuaXRzIGlzIGFsd2F5cyAnbW0nLCBzbwovLyBwb3NpdGlvbnMgYXJlIHNjYWxlZCBvbiB0aGUgd2F5IG91dCDigJQgbm9ybWFscyBhcmUgZGlyZWN0aW9ucywgbm90Ci8vIGRpc3RhbmNlcywgYW5kIHN0YXkgYXMtaXMuCmNvbnN0IE1FVFJFU19UT19NSUxMSU1FVFJFUyA9IDEwMDA7Ci8qKgogKiBCeXRlcyB0byBhIHtAbGluayBEZWNvZGVkTW9kZWx9IGZvciBhIFNvbGlkV29ya3MgcGFydCAoU0xEUFJUKS4gTm8gd2FzbSwKICogbm8gQWNjZXNzb3IsIG5vdGhpbmcgdG8gYXdhaXQg4oCUIHVubGlrZSBgT2NjdERlY29kZUVuZ2luZWAsIGB0cmFuc2Zvcm1gIGlzCiAqIHN5bmNocm9ub3VzLCB0aGUgc2FtZSBzaGFwZSBgTWVzaERlY29kZUVuZ2luZWAgYWxyZWFkeSB1c2VzIGZvciB0aGUgc2FtZQogKiByZWFzb24uCiAqCiAqIGBleHRyYWN0VGVzc0RhdGFTdHJlYW1zYCBhbmQgYGRlY29kZVRlc3NEYXRhU3RyZWFtYCBhYm92ZSBzdGF5IGV4cG9ydGVkIGluCiAqIHRoZWlyIG93biByaWdodCByYXRoZXIgdGhhbiBiZWNvbWluZyBwcml2YXRlIGhlbHBlcnMgb25jZSB0aGlzIGNsYXNzCiAqIHdyYXBzIHRoZW0g4oCUIHVubGlrZSwgc2F5LCBgT2NjdERlY29kZUVuZ2luZWAncyBzbWFsbCBtYXBwaW5nIGZ1bmN0aW9ucywKICogZWFjaCBpcyBhIHN1YnN0YW50aWFsLCBpbmRlcGVuZGVudGx5LXZlcmlmaWVkIHBvcnQgb2Ygb25lIHdob2xlIGZ1bmN0aW9uCiAqIGZyb20gYHJlc2VhcmNoL2Q5LWRlY29kZS5weWAsIHdpdGggaXRzIG93biBkZWRpY2F0ZWQgdGVzdHMgdGhhdCB3b3VsZAogKiBvdGhlcndpc2UgbG9zZSBwcmVjaXNpb24gKGEgZmFpbHVyZSB3b3VsZCBvbmx5IHNheSAidHJhbnNmb3JtKCkgaXMgd3JvbmcKICogc29tZXdoZXJlLCIgbm90IHdoaWNoIHN0YWdlKS4gU2VlIERFQ0lTSU9OUy5tZC4KICoKICogU0xEQVNNIChhc3NlbWJsaWVzKSBub3cgZGVjb2RlIHRvbyAoV0FZRklOREVSLm1kJ3MgRDIwKSwgYnV0IGZhciBtb3JlCiAqIG5hcnJvd2x5IHRoYW4gcGFydHM6IHZlcmlmaWVkIGFnYWluc3QgZXhhY3RseSBvbmUgcmVhbCwgc2luZ2xlLWNvbXBvbmVudAogKiBhc3NlbWJseS4gTXVsdGktY29tcG9uZW50IGFzc2VtYmxpZXMsIG5lc3RlZCBzdWItYXNzZW1ibGllcywgYW5kCiAqIHN1cHByZXNzZWQgY29tcG9uZW50cyBhcmUgYWxsIHVudmVyaWZpZWQg4oCUIGluIHBhcnRpY3VsYXIsIGEgcmVhbAogKiBhc3NlbWJseSB3aXRoIHR3byBpZGVudGljYWwgY29tcG9uZW50IGluc3RhbmNlcyAodGhlIHNhbWUgc2NyZXcgdXNlZAogKiB0d2ljZSkgY291bGQgcGxhdXNpYmx5IHByb2R1Y2UgdHdvIGJ5dGUtaWRlbnRpY2FsIGBGYWNlVGVzc2VsbGF0aW9ucy8qYAogKiBjaHVua3MgdGhhdCBgZGVkdXBlQnlCeXRlc2AgYWJvdmUgd291bGQgdGhlbiBjb2xsYXBzZSBpbnRvIG9uZSwgc2lsZW50bHkKICogZHJvcHBpbmcgb25lIGluc3RhbmNlJ3MgZ2VvbWV0cnkuIE5vdGhpbmcgY3VycmVudGx5IGRpc3Rpbmd1aXNoZXMgdGhhdAogKiBjYXNlIGZyb20gdGhlIGxlZ2l0aW1hdGUgdHdvLWRpZmZlcmVudC1uYW1lcy1vbmUtcmVhbC1zdHJlYW0gY2FzZQogKiBjb250ZW50LWJhc2VkIGRlZHVwIGV4aXN0cyBmb3IgKHNlZSBgZXh0cmFjdFRlc3NEYXRhU3RyZWFtc2AncyBvd24KICogY29tbWVudCkg4oCUIHJlc29sdmluZyBpdCBuZWVkcyBhIHJlYWwgbXVsdGktY29tcG9uZW50IGZpbGUgdG8gY2hlY2sKICogYWdhaW5zdCwgbm90IGEgZ3Vlc3MuCiAqLwpjbGFzcyBTb2xpZFdvcmtzRGVjb2RlRW5naW5lIHsKICAgIHRyYW5zZm9ybShieXRlcykgewogICAgICAgIGNvbnN0IHN0cmVhbXMgPSBleHRyYWN0VGVzc0RhdGFTdHJlYW1zKGJ5dGVzKTsKICAgICAgICBpZiAoc3RyZWFtcy5sZW5ndGggPT09IDApIHsKICAgICAgICAgICAgcmV0dXJuIGNyZWF0ZUVtcHR5RGVjb2RlZE1vZGVsKHsKICAgICAgICAgICAgICAgIHNldmVyaXR5OiAiZXJyb3IiLAogICAgICAgICAgICAgICAgY29kZTogIm5vLXRlc3NkYXRhLWZvdW5kIiwKICAgICAgICAgICAgICAgIG1lc3NhZ2U6ICJObyBTb2xpZFdvcmtzIHRlc3NlbGxhdGlvbiBjYWNoZSBmb3VuZCBpbiB0aGlzIGZpbGUg4oCUIHRoaXMgbWF5IGJlIGFuIG9sZGVyIChwcmUtMjAxNCkgY29udGFpbmVyIGdlbmVyYXRpb24sIHdoaWNoIHRoaXMgdmVyc2lvbiBkb2Vzbid0IHN1cHBvcnQuIFNlZSBBUkNISVRFQ1RVUkUubWQgc2VjdGlvbiA2LiIsCiAgICAgICAgICAgIH0pOwogICAgICAgIH0KICAgICAgICBjb25zdCBjb21iaW5lZCA9IGNvbWJpbmVUZXNzRGF0YVN0cmVhbXMoc3RyZWFtcyk7CiAgICAgICAgaWYgKGNvbWJpbmVkLmluZGljZXMubGVuZ3RoID09PSAwKSB7CiAgICAgICAgICAgIC8vIE1lYXN1cmVkIHRvIG1hdHRlcjogUkVWSUVXLUJBQ0tMT0cubWQncyBEOSBmb2xsb3ctdXBzIG5vdGUgcmVhbAogICAgICAgICAgICAvLyBOSVNUIHBhcnRzIGV4aXN0IHdoZXJlIHRoZSBjYWNoZSBob2xkcyBvbmx5IFBNSSBhbm5vdGF0aW9uIGdlb21ldHJ5CiAgICAgICAgICAgIC8vIG9yIG90aGVyd2lzZSBmYWlscyB0byBkZWNvZGUgYSB1c2FibGUgYmxvY2sg4oCUIHRoaXMgbXVzdCBzYXkgc28sCiAgICAgICAgICAgIC8vIG5vdCByZXR1cm4gYW4gZW1wdHkgbW9kZWwgY2xhaW1pbmcgc3VjY2VzcyAoQVJDSElURUNUVVJFLm1kCiAgICAgICAgICAgIC8vIHNlY3Rpb24gNydzIG93biByZWFzb25pbmcgZm9yIE9jY3REZWNvZGVFbmdpbmUncyBkaWFnbm9zdGljcykuCiAgICAgICAgICAgIHJldHVybiBjcmVhdGVFbXB0eURlY29kZWRNb2RlbCh7CiAgICAgICAgICAgICAgICBzZXZlcml0eTogImVycm9yIiwKICAgICAgICAgICAgICAgIGNvZGU6ICJ0ZXNzZGF0YS1kZWNvZGUtZmFpbGVkIiwKICAgICAgICAgICAgICAgIG1lc3NhZ2U6ICJGb3VuZCBhIFNvbGlkV29ya3MgdGVzc2VsbGF0aW9uIHN0cmVhbSwgYnV0IG5vIHZhbGlkIHRlc3NlbGxhdGlvbiBibG9jayBkZWNvZGVkIGZyb20gaXQuIiwKICAgICAgICAgICAgfSk7CiAgICAgICAgfQogICAgICAgIGNvbnN0IG1lc2ggPSB7CiAgICAgICAgICAgIHBvc2l0aW9uczogY29tYmluZWQucG9zaXRpb25zLm1hcCgodikgPT4gdiAqIE1FVFJFU19UT19NSUxMSU1FVFJFUyksCiAgICAgICAgICAgIG5vcm1hbHM6IGNvbWJpbmVkLm5vcm1hbHMsCiAgICAgICAgICAgIGluZGljZXM6IGNvbWJpbmVkLmluZGljZXMsCiAgICAgICAgICAgIC8vIE5vIENBRCBmYWNlIGlkZW50aXR5OiB0aGUgdGVzc2VsbGF0aW9uIGNhY2hlIGlzIGEgZmxhdCBsaXN0IG9mCiAgICAgICAgICAgIC8vIHRyaWFuZ2xlIHN0cmlwcyB3aXRoIG5vIHBlci1mYWNlIHN0cnVjdHVyZSByZWNvdmVyZWQsIHVubGlrZQogICAgICAgICAgICAvLyBPQ0NUJ3MgYnJlcF9mYWNlcyDigJQgU1BFQy5tZCBzZWN0aW9uIDYuCiAgICAgICAgICAgIGZhY2VzOiBbXSwKICAgICAgICB9OwogICAgICAgIHJldHVybiB7CiAgICAgICAgICAgIHVuaXRzOiAibW0iLAogICAgICAgICAgICBtZXNoZXM6IFttZXNoXSwKICAgICAgICAgICAgdHJlZTogW3sgbWVzaEluZGljZXM6IFswXSwgY2hpbGRyZW46IFtdIH1dLAogICAgICAgICAgICBtZXRhZGF0YToge30sCiAgICAgICAgICAgIGRpYWdub3N0aWNzOiBbXSwKICAgICAgICB9OwogICAgfQp9Ci8qKgogKiBEZWNvZGVzIGV2ZXJ5IHN0cmVhbSBhbmQgY29uY2F0ZW5hdGVzIHRoZSByZXN1bHRzIGludG8gb25lIG1lc2gsIG1hdGNoaW5nCiAqIGByZXNlYXJjaC9kOS1kZWNvZGUucHlgJ3Mgb3duIGRyaXZlciAoYFYsIE4sIFQgPSBbXSwgW10sIFtdOyBmb3IgYmxvYiBpbgogKiB1bmlxOiAuLi5gKSDigJQgcmVhbCBOSVNUIHBhcnRzIGhhdmUgZXhhY3RseSBvbmUgVGVzc0RhdGEgc3RyZWFtIGVhY2gKICogKHZlcmlmaWVkIGluIHRoaXMgcG9ydCdzIG93biB0ZXN0cyksIGJ1dCB0aGUgYWxnb3JpdGhtIGRvZXNuJ3QgYXNzdW1lCiAqIHRoYXQuCiAqLwpmdW5jdGlvbiBjb21iaW5lVGVzc0RhdGFTdHJlYW1zKHN0cmVhbXMpIHsKICAgIGNvbnN0IG1lc2hlcyA9IHN0cmVhbXMubWFwKGRlY29kZVRlc3NEYXRhU3RyZWFtKTsKICAgIGNvbnN0IGluZGljZXMgPSBbXTsKICAgIGxldCB2ZXJ0ZXhCYXNlID0gMDsKICAgIGZvciAoY29uc3QgbWVzaCBvZiBtZXNoZXMpIHsKICAgICAgICBmb3IgKGNvbnN0IGluZGV4IG9mIG1lc2guaW5kaWNlcykgewogICAgICAgICAgICBpbmRpY2VzLnB1c2godmVydGV4QmFzZSArIGluZGV4KTsKICAgICAgICB9CiAgICAgICAgdmVydGV4QmFzZSArPSBtZXNoLnBvc2l0aW9ucy5sZW5ndGggLyBGTE9BVFNfUEVSX1ZFUlRFWDsKICAgIH0KICAgIHJldHVybiB7CiAgICAgICAgcG9zaXRpb25zOiBjb25jYXRGbG9hdDMyKG1lc2hlcy5tYXAoKG1lc2gpID0+IG1lc2gucG9zaXRpb25zKSksCiAgICAgICAgbm9ybWFsczogY29uY2F0RmxvYXQzMihtZXNoZXMubWFwKChtZXNoKSA9PiBtZXNoLm5vcm1hbHMpKSwKICAgICAgICBpbmRpY2VzOiBVaW50MzJBcnJheS5mcm9tKGluZGljZXMpLAogICAgfTsKfQoKc2VsZi5vbm1lc3NhZ2UgPSBlID0+IHsKIHRyeSB7CiBjb25zdCByZXN1bHQgPSBuZXcgU29saWRXb3Jrc0RlY29kZUVuZ2luZSgpLnRyYW5zZm9ybShuZXcgVWludDhBcnJheShlLmRhdGEpKTsKIGlmICghcmVzdWx0Lm1lc2hlcy5sZW5ndGgpIHsgc2VsZi5wb3N0TWVzc2FnZSh7ZXJyb3I6cmVzdWx0LmRpYWdub3N0aWNzLm1hcChkPT5kLm1lc3NhZ2UpLmpvaW4oJyAnKX0pOyByZXR1cm47IH0KIGNvbnN0IG1lc2hlcz1yZXN1bHQubWVzaGVzLm1hcChtPT4oe3Bvc2l0aW9uczptLnBvc2l0aW9ucyxub3JtYWxzOm0ubm9ybWFscyxpbmRpY2VzOm0uaW5kaWNlc30pKTsKIHNlbGYucG9zdE1lc3NhZ2Uoe21lc2hlc30sbWVzaGVzLmZsYXRNYXAobT0+W20ucG9zaXRpb25zLmJ1ZmZlcixtLm5vcm1hbHMuYnVmZmVyLG0uaW5kaWNlcy5idWZmZXJdKSk7CiB9IGNhdGNoKGVycikge3NlbGYucG9zdE1lc3NhZ2Uoe2Vycm9yOmVyci5tZXNzYWdlfHxTdHJpbmcoZXJyKX0pO30KfTsKfSkoKTsK";

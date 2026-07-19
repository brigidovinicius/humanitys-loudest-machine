/* ============================================================
   OFFICIAL NASA SATURN V — live WebGL viewer
   Three.js renders the official NASA GLB (science.nasa.gov/3d-resources,
   model by NASA / Michael D. Carbajal). anime.js drives the stage
   separation, GSAP ScrollTrigger adds a gentle crane tilt on scroll.
   ============================================================ */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

(function () {
  "use strict";

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const viewport = document.getElementById("modelViewport");
  const loadingEl = document.getElementById("modelLoading");
  const pctEl = document.getElementById("modelPct");
  const toggle = document.getElementById("modelToggle");
  const toggleLabel = toggle && toggle.querySelector(".teardown__toggle-label");
  const hintEl = document.getElementById("modelHint");
  if (!viewport) return;

  /* ---- renderer / scene ---- */
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) {
    if (loadingEl) loadingEl.textContent = "WEBGL UNAVAILABLE — SEE EXPLODED VIEW ABOVE";
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  viewport.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pivot = new THREE.Group();   // scroll-driven tilt
  const rig = new THREE.Group();     // orientation + centering of the GLB
  pivot.add(rig);
  scene.add(pivot);

  /* ---- lights: key, cool fill, signature-red rim ---- */
  scene.add(new THREE.HemisphereLight(0x9db4ce, 0x0a0a0c, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(4, 6, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x8fb7ff, 0.45);
  fill.position.set(-4, 1, 4);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xff4438, 1.1);
  rim.position.set(-6, 2, -6);
  scene.add(rim);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.autoRotate = !prefersReduced;
  controls.autoRotateSpeed = 0.7;

  /* ---- sizing ---- */
  function resize() {
    const w = viewport.clientWidth, h = viewport.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(viewport);
  resize();

  /* ---- render loop, paused offscreen ---- */
  let visible = false;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { rootMargin: "80px" })
    .observe(viewport);
  (function tick() {
    requestAnimationFrame(tick);
    if (!visible) return;
    controls.update();
    renderer.render(scene, camera);
  })();

  /* ---- load the official GLB ---- */
  const H = 10; // normalized model height in world units
  let parts = [];      // { mesh, base:Vector3, target:Vector3, order }
  let baseRadius = 1;

  new GLTFLoader().load(
    "assets/models/saturn-v.glb",
    (gltf) => {
      const model = gltf.scene;
      rig.add(model);

      // stand the rocket up along +Y whatever the export axis, then center + normalize
      let box = new THREE.Box3().setFromObject(model);
      let size = box.getSize(new THREE.Vector3());
      if (size.z >= size.y && size.z >= size.x) rig.rotation.x = -Math.PI / 2;
      else if (size.x >= size.y && size.x >= size.z) rig.rotation.z = Math.PI / 2;
      rig.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(rig);
      size = box.getSize(new THREE.Vector3());
      const scale = H / Math.max(size.x, size.y, size.z);
      rig.scale.setScalar(scale);
      rig.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(rig);
      const center = box.getCenter(new THREE.Vector3());
      rig.position.sub(center);
      rig.updateMatrixWorld(true);

      // camera fit
      baseRadius = (H / Math.tan((camera.fov * Math.PI) / 360)) * 0.62;
      camera.position.set(baseRadius * 0.72, H * 0.14, baseRadius * 0.72);
      controls.target.set(0, 0, 0);
      controls.update();

      // collect the 22 meshes and precompute their vertical explode targets
      const tmp = new THREE.Box3();
      const q = new THREE.Quaternion();
      const s = new THREE.Vector3();
      const meshes = [];
      model.traverse((o) => { if (o.isMesh) meshes.push(o); });
      const mid = 0; // rig is centered on the origin
      parts = meshes.map((mesh) => {
        tmp.setFromObject(mesh);
        const cy = tmp.getCenter(new THREE.Vector3()).y; // world-space
        mesh.parent.getWorldQuaternion(q);
        mesh.parent.getWorldScale(s);
        // world +Y expressed in the mesh's parent space
        const upLocal = new THREE.Vector3(0, 1, 0).applyQuaternion(q.invert());
        const worldOffset = (cy - mid) * 0.78; // stages drift apart vertically
        const offset = upLocal.multiplyScalar(worldOffset / (s.y || 1));
        return {
          mesh,
          base: mesh.position.clone(),
          target: mesh.position.clone().add(offset),
          order: Math.abs(cy - mid)
        };
      }).sort((a, b) => a.order - b.order);

      if (loadingEl) loadingEl.classList.add("is-done");
      tryAuto(); // the scroll trigger may have fired while the GLB was still loading

      // gentle crane tilt as the section scrolls through the viewport
      if (window.gsap && window.ScrollTrigger && !prefersReduced) {
        gsap.fromTo(pivot.rotation, { x: 0.14 }, {
          x: -0.08, ease: "none",
          scrollTrigger: { trigger: "#modelStage", start: "top 85%", end: "bottom 15%", scrub: true }
        });
      }
    },
    (e) => {
      if (pctEl && e.total) pctEl.textContent = Math.round((e.loaded / e.total) * 100);
    },
    () => {
      if (loadingEl) loadingEl.textContent = "MODEL FAILED TO LOAD — SEE EXPLODED VIEW ABOVE";
    }
  );

  /* ---- stage separation (anime.js, same spring as the SVG teardown) ---- */
  let isOpen = false, busy = false;

  function setState(open) {
    if (busy || !parts.length) return;
    busy = true;
    isOpen = open;
    if (toggle) toggle.setAttribute("aria-pressed", String(open));
    if (toggleLabel) toggleLabel.textContent = open ? "Reassemble" : "Separate stages";
    if (hintEl) hintEl.textContent = open ? "22 meshes in free flight" : "drag to rotate";

    parts.forEach((p, i) => {
      anime.remove(p.mesh.position);
      const to = open ? p.target : p.base;
      anime({
        targets: p.mesh.position,
        x: to.x, y: to.y, z: to.z,
        easing: prefersReduced ? "linear" : (open ? "spring(1, 72, 12, 0)" : "easeInOutQuint"),
        duration: prefersReduced ? 1 : (open ? undefined : 800),
        delay: prefersReduced ? 0 : i * 26,
        complete: i === parts.length - 1 ? () => { busy = false; } : undefined
      });
    });

    // pull the camera back to keep the taller, separated stack in frame
    const targetR = baseRadius * (open ? 1.55 : 1);
    if (window.gsap) {
      const proxy = { r: camera.position.length() };
      gsap.to(proxy, {
        r: targetR, duration: prefersReduced ? 0 : 1.1, ease: "power2.inOut",
        onUpdate: () => camera.position.setLength(proxy.r)
      });
    } else {
      camera.position.setLength(targetR);
    }
  }

  if (toggle) toggle.addEventListener("click", () => setState(!isOpen));

  // auto-separate the first time the model scrolls into view; if the GLB is
  // still loading when the trigger fires, onload calls tryAuto() again
  let wantAuto = false;
  function tryAuto() {
    if (prefersReduced || !wantAuto || !parts.length || isOpen) return;
    wantAuto = false;
    setTimeout(() => setState(true), 500);
  }
  if (window.ScrollTrigger) {
    ScrollTrigger.create({
      trigger: "#modelStage", start: "top 55%", once: true,
      onEnter: () => { wantAuto = true; tryAuto(); }
    });
  }
})();

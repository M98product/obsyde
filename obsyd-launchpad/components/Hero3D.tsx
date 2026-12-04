"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";

/** Scène 3D de l'accueil : une pièce Obsyd (cœur gravé) en rotation, entourée de pièces et de particules. */
export default function Hero3D() {
  const mount = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = mount.current;
    if (!el) return;
    const w = () => el.clientWidth;
    const h = () => el.clientHeight;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w(), h());
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, w() / h(), 0.1, 100);
    camera.position.set(0, 0, 9);

    // lumières
    scene.add(new THREE.AmbientLight(0xffffff, 0.35));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(4, 5, 6);
    scene.add(key);
    const lime = new THREE.PointLight(0xd4ff3a, 40, 20);
    lime.position.set(-3, -2, 4);
    scene.add(lime);
    const rim = new THREE.PointLight(0x9dffd0, 18, 20);
    rim.position.set(3, 2, -4);
    scene.add(rim);

    // pièce principale
    const coin = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x141414, metalness: 0.9, roughness: 0.28 });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0xd4ff3a, metalness: 0.7, roughness: 0.25, emissive: 0x4a6000, emissiveIntensity: 0.6 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.32, 96, 1), [edgeMat, bodyMat, bodyMat]);
    body.rotation.x = Math.PI / 2;
    coin.add(body);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.05, 16, 120), edgeMat);
    ring.position.z = 0.17;
    coin.add(ring);
    const ring2 = ring.clone();
    ring2.position.z = -0.17;
    coin.add(ring2);

    // cœur extrudé sur les deux faces
    const heart = new THREE.Shape();
    heart.moveTo(0, -0.62);
    heart.bezierCurveTo(-0.15, -0.45, -0.95, 0.0, -0.75, 0.42);
    heart.bezierCurveTo(-0.58, 0.78, -0.12, 0.72, 0, 0.38);
    heart.bezierCurveTo(0.12, 0.72, 0.58, 0.78, 0.75, 0.42);
    heart.bezierCurveTo(0.95, 0.0, 0.15, -0.45, 0, -0.62);
    const heartGeo = new THREE.ExtrudeGeometry(heart, { depth: 0.12, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 4 });
    heartGeo.center();
    const heartMat = new THREE.MeshStandardMaterial({ color: 0xd4ff3a, metalness: 0.5, roughness: 0.2, emissive: 0x6a8a00, emissiveIntensity: 0.8 });
    const hf = new THREE.Mesh(heartGeo, heartMat);
    hf.position.z = 0.2;
    coin.add(hf);
    const hb = hf.clone();
    hb.position.z = -0.2;
    hb.rotation.y = Math.PI;
    coin.add(hb);
    scene.add(coin);

    // petites pièces en orbite
    const smallGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.07, 48);
    const smalls: { m: THREE.Mesh; r: number; s: number; o: number; y: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(smallGeo, [edgeMat, bodyMat, bodyMat]);
      scene.add(m);
      smalls.push({ m, r: 2.7 + Math.random() * 0.9, s: 0.15 + Math.random() * 0.25, o: (i / 7) * Math.PI * 2, y: (Math.random() - 0.5) * 2.4 });
    }

    // particules
    const N = 700;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const r = 3 + Math.random() * 5;
      const a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 6;
      pos[i * 3 + 2] = Math.sin(a) * r - 3;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xd4ff3a, size: 0.035, transparent: true, opacity: 0.7 }));
    scene.add(points);

    // halo
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(1.9, 2.9, 96),
      new THREE.MeshBasicMaterial({ color: 0xd4ff3a, transparent: true, opacity: 0.06, side: THREE.DoubleSide })
    );
    halo.position.z = -1;
    scene.add(halo);

    let mx = 0, my = 0;
    const onMove = (e: PointerEvent) => {
      mx = (e.clientX / window.innerWidth - 0.5) * 2;
      my = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onMove);
    const onResize = () => {
      renderer.setSize(w(), h());
      camera.aspect = w() / h();
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(el);

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clock = new THREE.Clock();
    let raf = 0;
    const tick = () => {
      const t = clock.getElapsedTime();
      coin.rotation.y = t * (reduce ? 0.1 : 0.55);
      coin.rotation.x = Math.sin(t * 0.6) * 0.15 + my * 0.25;
      coin.position.y = Math.sin(t * 1.1) * 0.12;
      camera.position.x += (mx * 0.9 - camera.position.x) * 0.04;
      camera.position.y += (-my * 0.6 - camera.position.y) * 0.04;
      camera.lookAt(0, 0, 0);
      smalls.forEach((s, i) => {
        const a = s.o + t * s.s;
        s.m.position.set(Math.cos(a) * s.r, s.y + Math.sin(t + i) * 0.15, Math.sin(a) * s.r * 0.6 - 0.5);
        s.m.rotation.set(t * 0.8 + i, t * 1.2, 0);
      });
      points.rotation.y = t * 0.03;
      halo.material.opacity = 0.05 + Math.sin(t * 2) * 0.02;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      ro.disconnect();
      renderer.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
      });
      el.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={mount} style={{ position: "absolute", inset: 0 }} />;
}

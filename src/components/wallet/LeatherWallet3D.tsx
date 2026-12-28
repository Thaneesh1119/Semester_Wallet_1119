"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface LeatherWallet3DProps {
  isOpen?: boolean;
  onToggle?: () => void;
  interactive?: boolean;
  className?: string;
  semesterCount?: number;
  currentSemester?: number;
}

function createLeatherTextures() {
  const size = 512;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;

  // Rich crimson burgundy base gradient
  const grad = cCtx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, "#6E0A12");
  grad.addColorStop(0.5, "#790B13");
  grad.addColorStop(1, "#45060D");
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  // Full-grain pebble leather noise
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 2.4 + 0.6;
    const light = Math.random() > 0.5;
    cCtx.fillStyle = light ? "rgba(166,16,32,0.14)" : "rgba(25,2,5,0.18)";
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = light ? "rgba(220,220,220,0.22)" : "rgba(40,40,40,0.25)";
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Saddle-stitch ivory perimeter border
  cCtx.save();
  cCtx.strokeStyle = "rgba(232,213,183,0.72)";
  cCtx.lineWidth = 3;
  cCtx.setLineDash([10, 7]);
  cCtx.strokeRect(20, 20, size - 40, size - 40);
  cCtx.restore();

  // Embossed brand monogram
  cCtx.save();
  cCtx.fillStyle = "rgba(255,240,220,0.78)";
  cCtx.font = "bold 28px Georgia, serif";
  cCtx.textAlign = "center";
  cCtx.shadowColor = "rgba(18,2,4,0.85)";
  cCtx.shadowOffsetY = 2;
  cCtx.shadowBlur = 3;
  cCtx.fillText("SEMESTER WALLET", size / 2, size * 0.52);

  cCtx.fillStyle = "rgba(232,213,183,0.62)";
  cCtx.font = "500 13px sans-serif";
  cCtx.fillText("ACADEMIC INTELLIGENCE", size / 2, size * 0.59);
  cCtx.restore();

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  const bumpTex = new THREE.CanvasTexture(bumpCanvas);

  return { colorTex, bumpTex };
}

function createCardTexture(semNum: number, active: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 512, 320);
  if (active) {
    grad.addColorStop(0, "#FFF0DC");
    grad.addColorStop(1, "#E8D5B7");
  } else {
    grad.addColorStop(0, "#5B0810");
    grad.addColorStop(1, "#2D0409");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 320);

  ctx.strokeStyle = active ? "rgba(121,11,19,0.35)" : "rgba(232,213,183,0.38)";
  ctx.lineWidth = 4;
  ctx.strokeRect(16, 16, 480, 288);

  ctx.fillStyle = active ? "#790B13" : "#FFF0DC";
  ctx.font = "bold 46px Georgia, serif";
  ctx.fillText(`SEMESTER 0${semNum}`.slice(-11), 38, 92);

  ctx.fillStyle = active ? "#45060D" : "#E8D5B7";
  ctx.font = "500 18px sans-serif";
  ctx.fillText(active ? "ACTIVE SEMESTER" : "DEGREE ARCHIVE", 38, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function LeatherWallet3D({
  isOpen = false,
  onToggle,
  interactive = true,
  className,
  semesterCount = 8,
  currentSemester = 1,
}: LeatherWallet3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const openTargetRef = useRef(isOpen ? 1 : 0);
  const mouseRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    openTargetRef.current = isOpen ? 1 : 0;
  }, [isOpen]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 520;
    const height = container.clientHeight || 380;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 0.65, 7.6);

    // Warm museum lighting
    const ambient = new THREE.AmbientLight(0xfff0dc, 0.65);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff0dc, 2.1);
    keyLight.position.set(4.5, 5.5, 5);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa61020, 1.4);
    rimLight.position.set(-5, 2.5, -2);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0xe8d5b7, 1.2, 16);
    fillLight.position.set(-2, -1.5, 4);
    scene.add(fillLight);

    const { colorTex, bumpTex } = createLeatherTextures();

    const leatherMat = new THREE.MeshStandardMaterial({
      map: colorTex,
      bumpMap: bumpTex,
      bumpScale: 0.045,
      roughness: 0.68,
      metalness: 0.08,
    });

    const innerMat = new THREE.MeshStandardMaterial({
      color: 0x2d0409,
      roughness: 0.85,
      metalness: 0.05,
    });

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe8d5b7,
      roughness: 0.28,
      metalness: 0.86,
    });

    const root = new THREE.Group();
    scene.add(root);

    // Wallet back cover
    const backBody = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.65, 0.26), leatherMat);
    backBody.position.z = -0.14;
    backBody.castShadow = true;
    root.add(backBody);

    // Inner velvet pocket lining
    const innerPocket = new THREE.Mesh(new THREE.BoxGeometry(3.96, 2.38, 0.08), innerMat);
    innerPocket.position.set(0, -0.04, 0.02);
    root.add(innerPocket);

    // Hinged top leather flap / front cover
    const flapPivot = new THREE.Group();
    flapPivot.position.set(0, -1.32, 0.14);
    root.add(flapPivot);

    const frontFlap = new THREE.Mesh(new THREE.BoxGeometry(4.22, 2.65, 0.2), leatherMat);
    frontFlap.position.set(0, 1.32, 0);
    frontFlap.castShadow = true;
    flapPivot.add(frontFlap);

    // Brushed champagne-gold metallic clasp on the right edge
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.26), goldMat);
    clasp.position.set(1.94, 1.32, 0.04);
    flapPivot.add(clasp);

    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 24), innerMat);
    stud.rotation.x = Math.PI / 2;
    stud.position.set(1.88, 1.32, 0.04);
    flapPivot.add(stud);

    // Emerging semester membership cards
    const cardsGroup = new THREE.Group();
    cardsGroup.position.set(0, 0.15, 0.06);
    root.add(cardsGroup);

    const count = Math.min(Math.max(semesterCount, 4), 8);
    const cardMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < count; i++) {
      const tex = createCardTexture(i + 1, i + 1 === currentSemester);
      const cardMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.34,
        metalness: i + 1 === currentSemester ? 0.3 : 0.18,
      });
      const card = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.48, 0.03), cardMat);
      card.position.set(0, -0.1, -i * 0.025);
      cardsGroup.add(card);
      cardMeshes.push(card);
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!interactive) return;
      const rect = container.getBoundingClientRect();
      mouseRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };
    container.addEventListener("pointermove", onPointerMove);

    const onResize = () => {
      if (!renderer || !container) return;
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    let frameId = 0;
    let progress = openTargetRef.current;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      progress += (openTargetRef.current - progress) * 0.09;

      // Subtle cinematic floating + pointer tilt
      const targetRotY = mouseRef.current.x * 0.34 + Math.sin(t * 0.65) * 0.08;
      const targetRotX = -mouseRef.current.y * 0.22 + 0.08 + Math.cos(t * 0.5) * 0.04;
      root.rotation.y += (targetRotY - root.rotation.y) * 0.07;
      root.rotation.x += (targetRotX - root.rotation.x) * 0.07;
      root.position.y = Math.sin(t * 1.1) * 0.09 - progress * 0.25;

      // Open the hinged front flap realistically
      flapPivot.rotation.x = progress * 1.9;

      // Fan the 8 luxury cards gracefully outward
      cardMeshes.forEach((card, idx) => {
        const spread = idx - (count - 1) / 2;
        const targetY = progress * (1.28 + Math.abs(spread) * -0.11 + (idx === currentSemester - 1 ? 0.28 : 0)) - 0.1;
        const targetX = progress * spread * 0.52;
        const targetZ = progress * (0.28 + idx * 0.06);
        const targetRz = progress * (-spread * 0.085);

        card.position.y += (targetY - card.position.y) * 0.12;
        card.position.x += (targetX - card.position.x) * 0.12;
        card.position.z += (targetZ - card.position.z) * 0.12;
        card.rotation.z += (targetRz - card.rotation.z) * 0.12;
      });

      renderer!.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      container.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      colorTex.dispose();
      bumpTex.dispose();
      leatherMat.dispose();
      innerMat.dispose();
      goldMat.dispose();
      renderer?.dispose();
    };
  }, [interactive, semesterCount, currentSemester]);

  // Graceful CSS 3D fallback if WebGL context cannot initialize
  if (webglFailed) {
    return (
      <div
        onClick={onToggle}
        className={cn(
          "relative mx-auto flex h-[320px] w-full max-w-[460px] cursor-pointer items-center justify-center perspective-[1000px]",
          className
        )}
      >
        <motion.div
          animate={{ rotateY: isOpen ? 10 : -6, rotateX: isOpen ? 12 : 4 }}
          className="wallet-card leather-surface relative h-[220px] w-[350px] rounded-3xl p-6 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="font-display tracking-[0.18em] text-ivory-200 text-lg">
              SEMESTER WALLET
            </span>
            <span className="h-8 w-12 rounded-full metallic-badge border border-ivory-100/40" />
          </div>
          <div className="text-xs uppercase tracking-[0.22em] text-champagne/80">
            {isOpen ? "Wallet Open — View Semesters Below" : "Click to Open Your Wallet"}
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onClick={onToggle}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle?.();
        }
      }}
      aria-label={isOpen ? "Close 3D burgundy leather semester wallet" : "Open 3D burgundy leather semester wallet"}
      className={cn(
        "relative w-full h-[340px] md:h-[400px] cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ivory-200/60 rounded-3xl",
        className
      )}
    />
  );
}

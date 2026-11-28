// Scene: one room at a time, camera navigation, touch → node actions, engine events → animations.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Game } from '../app/game';
import { back as navBack, enterRoom, onTap } from '../app/navigation';
import type { GameEvent, Id } from '../engine/types';
import { t } from '../i18n';
import type { NavState, PrefabInstance, SceneController, ScreenRect } from './api';
import { CameraRig, nodePose, roomPose, type Pose } from './cameraRig';
import { onArtLoaded } from './art';
import { createPalette } from './palette';
import { pick, type PickCandidate } from './picking';
import { createRenderer } from './renderer';
import { buildRoom, doorPassable, hostOf, type BuiltRoom, type PartRef } from './roomBuilder';

export type { SceneController } from './api';

const TAP_MAX_MOVE = 10; // px
const TAP_MAX_MS = 400;
const LOOK_PER_PX = 0.005; // radians per px of horizontal drag
const FADE_MS = 180;
const DONE_TIMEOUT_MS = 3000;

type Target = { host: Id; part?: PartRef };

export function createScene(canvas: HTMLCanvasElement, game: Game): SceneController {
  const level = game.level;
  // Fail before touching the GPU: the caller falls back to a fresh game.
  if (!level.rooms.some((r) => r.id === game.getState().room)) throw new Error(`unknown room ${game.getState().room}`);
  const renderer = createRenderer(canvas);
  const palette = createPalette();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x120c08);
  // A generated environment for metals only: brass would otherwise reflect nothing and turn
  // near-black. Wood, walls and fabric keep the warm evening lighting untouched.
  let envMap: THREE.Texture | null = null;
  function buildEnvironment(): void {
    envMap?.dispose();
    const pmrem = new THREE.PMREMGenerator(renderer.three);
    envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }
  function applyEnvironment(root: THREE.Object3D): void {
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (m instanceof THREE.MeshStandardMaterial && m.metalness > 0 && m.envMap !== envMap) {
          m.envMap = envMap;
          m.envMapIntensity = 0.5; // enough to keep brass golden, not enough to wash out iron
          m.needsUpdate = true;
        }
      }
    });
  }
  buildEnvironment();

  let nav: NavState = enterRoom(game.getState().room);
  let room: BuiltRoom | null = null;
  const rig = new CameraRig(poseFor(nav));
  const actionListeners: ((node: Id, part?: Id) => void)[] = [];
  const navListeners: ((nav: NavState) => void)[] = [];
  const lookListeners: (() => void)[] = [];
  const emitLook = (): void => {
    for (const fn of [...lookListeners]) fn();
  };

  let frames = 0;
  let rafId = 0;
  let lastFrame = 0;
  let pendingDone = 0;
  let fading = false;
  let lost = false;
  let disposed = false;

  // ── room ──
  function rebuild(): void {
    room?.dispose();
    const st = game.getState();
    room = buildRoom(level, st.room, palette, st.solved, st.sequence);
    applyEnvironment(room.group);
    scene.add(room.group);
  }

  function poseFor(n: NavState): Pose {
    const top = n.focus[n.focus.length - 1];
    const node = top === undefined ? undefined : level.nodes.find((x) => x.id === top);
    if (node?.view) return nodePose(node);
    const r = level.rooms.find((x) => x.id === n.room);
    if (!r) throw new Error(`unknown room ${n.room}`);
    return roomPose(r);
  }

  function setNav(next: NavState, animate: boolean): void {
    nav = next;
    if (animate) rig.goTo(poseFor(nav));
    else rig.snap(poseFor(nav));
    for (const fn of [...navListeners]) fn(nav);
    emitLook();
    requestRender();
  }

  // ── render loop: frames only while something moves ──
  function requestRender(): void {
    if (rafId || lost || disposed) return;
    rafId = requestAnimationFrame(frame);
  }

  function frame(now: number): void {
    rafId = 0;
    if (lost || disposed) return;
    const dt = lastFrame ? Math.min(100, now - lastFrame) : 16;
    lastFrame = now;
    if (renderer.fit()) rig.setAspect(renderer.width() / renderer.height());
    let animating = rig.update(dt);
    if (room) for (const inst of room.instances.values()) if (inst.update?.(dt)) animating = true;
    if (pendingDone > 0) animating = true;
    renderer.three.render(scene, rig.camera);
    frames++;
    fps?.tick(now);
    if (animating) requestRender();
    else lastFrame = 0;
  }

  // ── picking ──
  const box = new THREE.Box3();
  const corner = new THREE.Vector3();

  function rectOf(obj: THREE.Object3D): { rect: ScreenRect; depth: number } | null {
    box.setFromObject(obj);
    if (box.isEmpty()) return null;
    const cam = rig.camera;
    cam.updateMatrixWorld();
    const w = renderer.width();
    const h = renderer.height();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    let inFront = 0;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
      corner.applyMatrix4(cam.matrixWorldInverse);
      if (corner.z < -cam.near) inFront++;
      else corner.z = -cam.near; // clamp corners behind the camera onto the near plane
      corner.applyMatrix4(cam.projectionMatrix);
      const sx = ((corner.x + 1) / 2) * w;
      const sy = ((1 - corner.y) / 2) * h;
      minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
      minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
    }
    if (inFront === 0) return null;
    const center = box.getCenter(corner);
    return { rect: { x: minX, y: minY, w: maxX - minX, h: maxY - minY }, depth: center.distanceTo(cam.position) };
  }

  function pickable(id: Id): boolean {
    const node = level.nodes.find((n) => n.id === id);
    if (!node) return false;
    if (node.parent !== undefined && !nav.focus.includes(node.parent)) return false;
    return !(node.mechanism.kind === 'clue' && !node.view); // decorations do nothing when tapped
  }

  function candidates(): { list: PickCandidate[]; targets: Map<string, Target> } {
    const list: PickCandidate[] = [];
    const targets = new Map<string, Target>();
    if (!room) return { list, targets };
    for (const [id, inst] of room.instances) {
      if (!pickable(id)) continue;
      const r = rectOf(inst.object);
      if (!r) continue;
      list.push({ id, ...r });
      targets.set(id, { host: id });
      room.parts
        .filter((p) => p.host === id)
        .forEach((p, i) => {
          const pr = rectOf(p.object);
          if (!pr) return;
          const key = `part:${i}:${id}`;
          // Parts sit on their host's body: they win over it.
          list.push({ id: key, rect: pr.rect, depth: Math.min(pr.depth, r.depth) - 0.001 });
          targets.set(key, { host: id, part: p });
        });
    }
    return { list, targets };
  }

  function tapAt(x: number, y: number): void {
    if (rig.transitioning || rig.lookAnimating || fading || lost) return;
    const { list, targets } = candidates();
    const picked = pick(x, y, list);
    if (picked === null) return;
    const target = targets.get(picked);
    if (!target) return;
    const outcome = onTap(level, nav, target.host, game.getState().solved);
    if (outcome.kind === 'focus') setNav(outcome.nav, true);
    else if (outcome.kind === 'act') {
      const part = target.part && target.part.node === outcome.node ? target.part.part : undefined;
      for (const fn of [...actionListeners]) fn(outcome.node, part);
    }
  }

  // ── pointer input ──
  let down: { id: number; x: number; y: number; t: number; look: number; dragging: boolean } | null = null;

  const onPointerDown = (e: PointerEvent): void => {
    if (!e.isPrimary) return;
    down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), look: rig.lookAngle, dragging: false };
  };
  const onPointerMove = (e: PointerEvent): void => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x;
    if (!down.dragging && Math.hypot(dx, e.clientY - down.y) >= TAP_MAX_MOVE) down.dragging = true;
    if (down.dragging && !rig.transitioning && !fading) {
      rig.setLook(down.look + dx * LOOK_PER_PX);
      emitLook();
      requestRender();
    }
  };
  const onPointerUp = (e: PointerEvent): void => {
    if (!down || e.pointerId !== down.id) return;
    const d = down;
    down = null;
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (d.dragging || moved >= TAP_MAX_MOVE || performance.now() - d.t >= TAP_MAX_MS) return;
    const r = canvas.getBoundingClientRect();
    tapAt(e.clientX - r.left, e.clientY - r.top);
  };
  const onPointerCancel = (): void => {
    down = null;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);

  // ── engine events ──
  function instanceFor(nodeId: Id): PrefabInstance | undefined {
    return room?.instances.get(hostOf(level, nodeId));
  }

  function deliver(e: GameEvent & { node: Id }): void {
    const inst = instanceFor(e.node);
    if (!inst?.onEvent) return;
    pendingDone++;
    let finished = false;
    const done = (): void => {
      if (finished) return;
      finished = true;
      pendingDone--;
      requestRender();
    };
    setTimeout(done, DONE_TIMEOUT_MS);
    inst.onEvent(e, done);
  }

  function changeRoom(): void {
    fading = true;
    canvas.style.transition = `opacity ${FADE_MS}ms ease-in-out`;
    canvas.style.opacity = '0';
    setTimeout(() => {
      if (disposed) return;
      rebuild();
      setNav(enterRoom(game.getState().room), false);
      canvas.style.opacity = '1';
      setTimeout(() => {
        fading = false;
      }, FADE_MS);
    }, FADE_MS);
  }

  // Doors without a key of their own open when their condition is solved (e.g. the code lock):
  // they get a synthetic `solved` so they swing ajar.
  function openUnlockedDoors(solvedNode: Id): void {
    const solved = game.getState().solved;
    for (const n of level.nodes) {
      if (n.room !== game.getState().room || n.mechanism.kind !== 'door' || n.mechanism.key !== undefined) continue;
      if ((n.enabledWhen ?? []).includes(solvedNode) && doorPassable(n, solved)) deliver({ type: 'solved', node: n.id });
    }
  }

  const unsubscribe = game.subscribe((events) => {
    for (const e of events) {
      if ('node' in e) deliver(e);
      if (e.type === 'solved') openUnlockedDoors(e.node);
      if (e.type === 'moved') changeRoom();
    }
    requestRender();
  });

  // ── lost / restored GL context ──
  const overlay = document.createElement('div');
  overlay.textContent = t('ui.contextLost');
  overlay.dataset.ui = 'context-lost';
  overlay.setAttribute('role', 'alert');
  Object.assign(overlay.style, {
    position: 'fixed', inset: '0', display: 'none', alignItems: 'center', justifyContent: 'center',
    padding: '24px', background: '#120c08', color: '#f3ead2', font: '18px/1.4 system-ui, sans-serif',
    textAlign: 'center', zIndex: '10',
  });
  document.body.appendChild(overlay);

  const onLost = (e: Event): void => {
    e.preventDefault();
    lost = true;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    overlay.style.display = 'flex';
  };
  const onRestored = (): void => {
    lost = false;
    overlay.style.display = 'none';
    buildEnvironment();
    rebuild();
    setNav(enterRoom(game.getState().room), false);
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  // ── resize ──
  const onResize = (): void => requestRender();
  window.addEventListener('resize', onResize);
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onResize);
  observer?.observe(canvas);

  // ── generated artwork: a texture that finishes loading needs one more frame ──
  const offArt = onArtLoaded(() => requestRender());

  // ── ?fps counter ──
  const fps = new URLSearchParams(location.search).has('fps') ? fpsCounter() : null;

  renderer.fit();
  rig.setAspect(renderer.width() / renderer.height());
  rebuild();
  requestRender();

  return {
    screenRect(id) {
      if (!room) return null;
      const r = canvas.getBoundingClientRect();
      const host = hostOf(level, id);
      const inst = room.instances.get(host);
      const obj = inst?.object ?? room.parts.find((p) => p.part === id)?.object;
      const res = obj ? rectOf(obj) : null;
      if (!res) return null;
      // Only the part inside the canvas can be tapped: clip to it.
      const x0 = Math.max(0, res.rect.x);
      const y0 = Math.max(0, res.rect.y);
      const x1 = Math.min(renderer.width(), res.rect.x + res.rect.w);
      const y1 = Math.min(renderer.height(), res.rect.y + res.rect.h);
      if (x1 <= x0 || y1 <= y0) return null;
      return { x: x0 + r.left, y: y0 + r.top, w: x1 - x0, h: y1 - y0 };
    },
    getNav: () => nav,
    back() {
      if (nav.focus.length === 0 || fading) return;
      setNav(navBack(nav), true);
    },
    onNodeAction(fn) {
      actionListeners.push(fn);
    },
    onNavChange(fn) {
      navListeners.push(fn);
    },
    previewDial(node, minutes) {
      instanceFor(node)?.setDial?.(minutes);
      requestRender();
    },
    look(deltaYawDeg) {
      if (rig.transitioning || fading || lost) return;
      rig.lookTo(rig.lookGoal + (deltaYawDeg * Math.PI) / 180);
      emitLook();
      requestRender();
    },
    canLook(dir) {
      const goal = rig.lookGoal;
      const eps = 1e-6;
      return dir === 'left' ? goal < rig.maxLook - eps : goal > -rig.maxLook + eps;
    },
    onLookChange(fn) {
      lookListeners.push(fn);
    },
    frameCount: () => frames,
    dispose() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      unsubscribe();
      offArt();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
      overlay.remove();
      fps?.remove();
      room?.dispose();
      envMap?.dispose();
      renderer.dispose();
    },
  };
}

function fpsCounter(): { tick(now: number): void; remove(): void } {
  const el = document.createElement('div');
  Object.assign(el.style, {
    position: 'fixed', top: '4px', left: '4px', padding: '2px 6px', background: 'rgba(0,0,0,0.6)',
    color: '#0f0', font: '12px monospace', zIndex: '20', pointerEvents: 'none',
  });
  el.textContent = '— fps';
  document.body.appendChild(el);
  let start = 0;
  let count = 0;
  return {
    tick(now) {
      if (!start || now - start > 1000) {
        if (start && now - start < 1100) el.textContent = `${count} fps`;
        start = now;
        count = 0;
      }
      count++;
    },
    remove: () => el.remove(),
  };
}

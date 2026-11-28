// Camera viewpoints (room view, close-ups), smooth transitions and look-around.
import * as THREE from 'three';
import type { NodeDef, RoomDef } from '../engine/types';

export interface Pose { position: THREE.Vector3; target: THREE.Vector3; maxLook: number }

const DEG = Math.PI / 180;
const ROOM_LOOK = 70 * DEG; // side walls (doors, the code lock, pictures) need a wide turn in portrait
const CLOSE_LOOK = 10 * DEG;
const TRANSITION_MS = 400;
// Close-ups of things lying low (the rug on the floor, the blueprint on the desk) look down at
// them from `view.height`; `lift` raises the aim above the anchor (the blueprint's tilted stand).
const LOOK_DOWN: Record<string, { pitch: number; lift: number }> = {
  rug: { pitch: 60 * DEG, lift: 0 },
  blueprint: { pitch: 42 * DEG, lift: 0.08 },
};

// Room view: camera at (0, height, distance) looking towards −z, tilted ROOM_PITCH down; yaw turns
// the gaze. A portrait screen is very tall for its width: the tilt spends that height on the floor
// (largely under the inventory tray) instead of the ceiling, and centres the furniture band between
// the top bar and the tray. (Replaces the plan's "look at height − 0.2" rule, which left the top half
// of a phone screen to the ceiling.)
const ROOM_PITCH = 18 * DEG;
export function roomPose(room: RoomDef): Pose {
  const { distance, height, yaw = 0 } = room.view;
  const position = new THREE.Vector3(0, height, distance);
  const dir = new THREE.Vector3(0, -Math.tan(ROOM_PITCH) * distance, -distance)
    .applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
  return { position, target: position.clone().add(dir), maxLook: ROOM_LOOK };
}

// Close-up: `distance` in front of the node's front, at absolute height `height`, looking at the node
// at that height; low-lying nodes (LOOK_DOWN) are looked at from above. `yaw` swings the camera around the node.
export function nodePose(node: NodeDef): Pose {
  const view = node.view ?? { distance: 1, height: 1.2 };
  const rot = node.rotationY ?? 0;
  const yaw = view.yaw ?? 0;
  const [x, y, z] = node.position;
  const front = new THREE.Vector3(Math.sin(rot + yaw), 0, Math.cos(rot + yaw));
  const down = LOOK_DOWN[node.prefab];
  if (down) {
    const target = new THREE.Vector3(x, y + down.lift, z);
    const back = (view.height - target.y) / Math.tan(down.pitch);
    const position = target.clone().addScaledVector(front, back).setY(view.height);
    return { position, target, maxLook: CLOSE_LOOK };
  }
  const target = new THREE.Vector3(x, view.height, z);
  const position = target.clone().addScaledVector(front, view.distance);
  return { position, target, maxLook: CLOSE_LOOK };
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  private from: Pose | null = null;
  private to: Pose;
  private elapsed = 0;
  private look = 0; // radians, positive turns left
  private lookAnim: { from: number; to: number; elapsed: number } | null = null;

  constructor(pose: Pose) {
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.05, 50);
    this.to = pose;
    this.apply(pose.position, pose.target);
  }

  get transitioning(): boolean {
    return this.from !== null;
  }

  get lookAngle(): number {
    return this.look;
  }

  /** True while an eased look-around turn (lookTo) is running. */
  get lookAnimating(): boolean {
    return this.lookAnim !== null;
  }

  get maxLook(): number {
    return this.to.maxLook;
  }

  /** Where the gaze ends up once a running turn finishes. */
  get lookGoal(): number {
    return this.lookAnim ? this.lookAnim.to : this.look;
  }

  // Portrait phones are narrow: widen the vertical field of view so a room still fits sideways
  // (about 66° across on a 390×844 phone, enough for furniture standing by the side walls).
  setAspect(aspect: number): void {
    const minHFov = 66 * DEG;
    const vfov = 2 * Math.atan(Math.tan(minHFov / 2) / aspect);
    this.camera.aspect = aspect;
    this.camera.fov = Math.min(Math.max(vfov / DEG, 50), 112);
    this.camera.updateProjectionMatrix();
  }

  snap(pose: Pose): void {
    this.from = null;
    this.lookAnim = null;
    this.to = pose;
    this.look = 0;
    this.apply(pose.position, pose.target);
  }

  goTo(pose: Pose): void {
    const current = this.currentTarget();
    this.from = { position: this.camera.position.clone(), target: current, maxLook: 0 };
    this.to = pose;
    this.look = 0;
    this.lookAnim = null;
    this.elapsed = 0;
  }

  setLook(angle: number): void {
    if (this.transitioning) return;
    this.lookAnim = null;
    this.look = this.clampLook(angle);
    this.apply(this.to.position, this.to.target);
  }

  /** Eased turn to `angle` (clamped to the current pose's range), same easing and duration as a transition. */
  lookTo(angle: number): void {
    if (this.transitioning) return;
    const to = this.clampLook(angle);
    if (to === this.look) {
      this.lookAnim = null;
      return;
    }
    this.lookAnim = { from: this.look, to, elapsed: 0 };
  }

  // Advances the transition; returns true while it is still running.
  update(dtMs: number): boolean {
    if (this.lookAnim) {
      const a = this.lookAnim;
      a.elapsed += dtMs;
      const t = Math.min(1, a.elapsed / TRANSITION_MS);
      this.look = a.from + (a.to - a.from) * smooth(t);
      this.apply(this.to.position, this.to.target);
      if (t >= 1) this.lookAnim = null;
      return this.lookAnim !== null;
    }
    if (!this.from) return false;
    this.elapsed += dtMs;
    const t = Math.min(1, this.elapsed / TRANSITION_MS);
    const k = smooth(t);
    const pos = this.from.position.clone().lerp(this.to.position, k);
    const target = this.from.target.clone().lerp(this.to.target, k);
    this.camera.position.copy(pos);
    this.camera.lookAt(target);
    if (t >= 1) {
      this.from = null;
      this.apply(this.to.position, this.to.target);
      return false;
    }
    return true;
  }

  private clampLook(angle: number): number {
    return Math.max(-this.to.maxLook, Math.min(this.to.maxLook, angle));
  }

  private currentTarget(): THREE.Vector3 {
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const dist = this.to.position.distanceTo(this.to.target);
    return this.camera.position.clone().addScaledVector(dir, dist);
  }

  private apply(position: THREE.Vector3, target: THREE.Vector3): void {
    const dir = target.clone().sub(position).applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.look);
    this.camera.position.copy(position);
    this.camera.lookAt(position.clone().add(dir));
    this.camera.updateMatrixWorld();
  }
}

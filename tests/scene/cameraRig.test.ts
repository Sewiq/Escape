import { expect, test } from 'vitest';
import { CameraRig, nodePose, roomPose } from '../../src/scene/cameraRig';
import { watchmaker } from '../../src/levels/watchmaker';

const DEG = Math.PI / 180;
const hall = watchmaker.rooms.find((r) => r.id === 'hall')!;
const coat = watchmaker.nodes.find((n) => n.id === 'coat')!;

test('room views look around ±70°, close-ups ±10°', () => {
  const rig = new CameraRig(roomPose(hall));
  rig.setLook(90 * DEG);
  expect(rig.lookAngle).toBeCloseTo(70 * DEG);
  rig.setLook(-90 * DEG);
  expect(rig.lookAngle).toBeCloseTo(-70 * DEG);
  rig.snap(nodePose(coat));
  rig.setLook(30 * DEG);
  expect(rig.lookAngle).toBeCloseTo(10 * DEG);
});

test('lookTo eases to the clamped angle over the transition time', () => {
  const rig = new CameraRig(roomPose(hall));
  rig.lookTo(35 * DEG);
  expect(rig.lookAnimating).toBe(true);
  expect(rig.lookGoal).toBeCloseTo(35 * DEG);
  expect(rig.update(200)).toBe(true);
  expect(rig.lookAngle).toBeCloseTo(17.5 * DEG); // smoothstep midpoint
  expect(rig.update(250)).toBe(false);
  expect(rig.lookAngle).toBeCloseTo(35 * DEG);
  expect(rig.lookAnimating).toBe(false);

  rig.lookTo(200 * DEG);
  rig.update(500);
  expect(rig.lookAngle).toBeCloseTo(70 * DEG);
});

test('a drag or a view change cancels a running turn', () => {
  const rig = new CameraRig(roomPose(hall));
  rig.lookTo(35 * DEG);
  rig.update(100);
  rig.setLook(5 * DEG);
  expect(rig.lookAnimating).toBe(false);
  expect(rig.lookAngle).toBeCloseTo(5 * DEG);
  rig.lookTo(-35 * DEG);
  rig.goTo(nodePose(coat));
  expect(rig.lookAnimating).toBe(false);
  expect(rig.lookAngle).toBe(0);
});

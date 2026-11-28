import * as THREE from 'three';
import type { Prefab } from '../api';
import { placeholder } from './placeholder';

export type { Prefab, PrefabInstance, Palette } from '../api';

const registry = new Map<string, Prefab>();

export function registerPrefab(name: string, p: Prefab): void {
  registry.set(name, p);
}

export function getPrefab(name: string): Prefab {
  return registry.get(name) ?? placeholder;
}

export function hasPrefab(name: string): boolean {
  return registry.has(name);
}

registerPrefab('none', () => ({ object: new THREE.Group() }));

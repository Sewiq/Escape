import { describe, expect, it } from 'vitest';
import { createPalette } from '../../src/scene/palette';
import { getPrefab, hasPrefab, registerPrefab, type Prefab } from '../../src/scene/prefabs';
import { placeholder } from '../../src/scene/prefabs/placeholder';
import { watchmaker } from '../../src/levels/watchmaker';

describe('prefab registry', () => {
  it('returns the placeholder for unknown names', () => {
    expect(hasPrefab('no-such-prefab')).toBe(false);
    expect(getPrefab('no-such-prefab')).toBe(placeholder);
  });

  it('returns a registered prefab', () => {
    const p: Prefab = (n, pal) => placeholder(n, pal);
    registerPrefab('test-prefab', p);
    expect(hasPrefab('test-prefab')).toBe(true);
    expect(getPrefab('test-prefab')).toBe(p);
  });

  it('placeholder for the bookshelf has the four colour parts', () => {
    const node = watchmaker.nodes.find((n) => n.id === 'bookshelf')!;
    const inst = placeholder(node, createPalette());
    expect(Object.keys(inst.parts ?? {}).sort()).toEqual(['blue', 'green', 'red', 'yellow']);
  });

  it("'none' gives an empty group", () => {
    const node = watchmaker.nodes[0]!;
    const inst = getPrefab('none')(node, createPalette());
    expect(inst.object.children).toHaveLength(0);
    expect(inst.parts).toBeUndefined();
  });
});

describe('palette', () => {
  it('mat() caches by arguments', () => {
    const p = createPalette();
    expect(p.mat(0x123456)).toBe(p.mat(0x123456));
    expect(p.mat(0x123456, { metallic: true })).toBe(p.mat(0x123456, { metallic: true }));
    expect(p.mat(0x123456)).not.toBe(p.mat(0x123456, { metallic: true }));
  });
});

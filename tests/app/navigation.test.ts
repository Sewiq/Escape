import { describe, expect, it } from 'vitest';
import { back, enterRoom, onTap } from '../../src/app/navigation';
import { watchmaker } from '../../src/levels/watchmaker';

const hall = enterRoom('hall');
const study = enterRoom('study');

describe('navigation', () => {
  it('enterRoom starts with an empty focus stack', () => {
    expect(enterRoom('hall')).toEqual({ room: 'hall', focus: [] });
  });

  it('first tap on a node with a view focuses it', () => {
    expect(onTap(watchmaker, hall, 'dresser', [])).toEqual({
      kind: 'focus',
      nav: { room: 'hall', focus: ['dresser'] },
    });
  });

  it('second tap on the focused node acts', () => {
    const nav = { room: 'hall', focus: ['dresser'] };
    expect(onTap(watchmaker, nav, 'dresser', [])).toEqual({ kind: 'act', node: 'dresser' });
  });

  it('a node without a view acts immediately', () => {
    expect(onTap(watchmaker, hall, 'study-lock', [])).toEqual({ kind: 'act', node: 'study-lock' });
  });

  it('a solved focused node with an unsolved none-child acts on the child', () => {
    const nav = { room: 'study', focus: ['wall-clock-mount'] };
    expect(onTap(watchmaker, nav, 'wall-clock-mount', ['wall-clock-mount'])).toEqual({
      kind: 'act',
      node: 'wall-clock-dial',
    });
  });

  it('an unsolved focused node acts on itself', () => {
    const nav = { room: 'study', focus: ['wall-clock-mount'] };
    expect(onTap(watchmaker, nav, 'wall-clock-mount', [])).toEqual({ kind: 'act', node: 'wall-clock-mount' });
  });

  it('a solved node is focused first when it is not on top of the stack', () => {
    expect(onTap(watchmaker, study, 'wall-clock-mount', ['wall-clock-mount'])).toEqual({
      kind: 'focus',
      nav: { room: 'study', focus: ['wall-clock-mount'] },
    });
  });

  it('acts on the node itself once its none-child is solved', () => {
    const nav = { room: 'study', focus: ['wall-clock-mount'] };
    expect(
      onTap(watchmaker, nav, 'wall-clock-mount', ['wall-clock-mount', 'wall-clock-dial']),
    ).toEqual({ kind: 'act', node: 'wall-clock-mount' });
  });

  it('doors act', () => {
    expect(onTap(watchmaker, hall, 'door-study', [])).toEqual({ kind: 'act', node: 'door-study' });
  });

  it("taps on 'none' nodes are ignored", () => {
    const nav = { room: 'study', focus: ['wall-clock-mount'] };
    expect(onTap(watchmaker, nav, 'wall-clock-dial', ['wall-clock-mount'])).toEqual({ kind: 'ignore' });
  });

  it('unknown nodes and nodes from other rooms are ignored', () => {
    expect(onTap(watchmaker, hall, 'nope', [])).toEqual({ kind: 'ignore' });
    expect(onTap(watchmaker, hall, 'bookshelf', [])).toEqual({ kind: 'ignore' });
  });

  it('focusing another top-level node replaces the stack instead of nesting it', () => {
    const nav = { room: 'hall', focus: ['dresser'] };
    expect(onTap(watchmaker, nav, 'coat', [])).toEqual({ kind: 'focus', nav: { room: 'hall', focus: ['coat'] } });
  });

  it('back pops one focus', () => {
    expect(back({ room: 'hall', focus: ['a', 'b'] })).toEqual({ room: 'hall', focus: ['a'] });
  });

  it('back on an empty stack changes nothing', () => {
    expect(back(hall)).toEqual(hall);
  });

  it('does not mutate its input', () => {
    const nav = { room: 'hall', focus: ['dresser'] };
    onTap(watchmaker, nav, 'coat', []);
    back(nav);
    expect(nav).toEqual({ room: 'hall', focus: ['dresser'] });
  });
});

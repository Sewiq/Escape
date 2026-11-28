export interface AudioLike {
  play(name: string): void;
  isMuted(): boolean;
  setMuted(m: boolean): void;
  unlock(): void;
}

export interface Mounted {
  destroy(): void;
}

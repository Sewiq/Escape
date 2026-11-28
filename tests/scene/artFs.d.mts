export const repo: string;
export function artFiles(root?: string): { name: string; size: number }[];
export function artBytes(root: string, name: string): string;
export function manifestText(root?: string): string;
export function runArt(out: string): string;
export function tempDir(prefix: string): string;
export function removeDir(dir: string): void;
export const hasChromium: boolean;

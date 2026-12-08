import type { Plugin } from "vite";
export function planCache(html: string, files: string[]): { shell: string[]; rest: string[] };
export function workerSource(build: { version: string; shell: string[]; rest: string[] }): string;
export function offlineWorker(): Plugin;

import type { Plugin } from 'vite';

export function cspPlugin(options?: { connectSrc?: string[]; imgSrc?: string[] }): Plugin;

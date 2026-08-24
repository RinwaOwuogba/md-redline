import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { HmrContext, Plugin, ViteDevServer } from 'vite';

import { resolveApiPort, resolveVitePort } from './server/env';

// Shared with the server and the CLI on purpose. While each side computed the port
// from its own inline copy, a documented `PORT=7100` bound the server and aimed
// this proxy at 7100 while the CLI scanned from 6373. server/env.test.ts asserts
// this proxy target against the port the server resolves.
const serverPort = resolveVitePort();
const apiPort = resolveApiPort();

export function ignoreMarkdownHotUpdatePlugin(): Plugin {
  return {
    name: 'ignore-markdown-hot-updates',
    handleHotUpdate(ctx: HmrContext) {
      if (ctx.file.toLowerCase().endsWith('.md')) {
        return [];
      }
      return undefined;
    },
  };
}

export function mdrIdentityPlugin(): Plugin {
  return {
    name: 'mdr-identity',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(
        (req: { url?: string }, res: { end: (body: string) => void }, next: () => void) => {
          if (req.url === '/__mdr__') {
            res.end('mdr');
            return;
          }
          next();
        },
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), ignoreMarkdownHotUpdatePlugin(), mdrIdentityPlugin()],
  test: {
    // Exclude nested checkouts so vitest doesn't pick up their e2e specs
    // (e.g. <worktree>/e2e/foo.spec.ts) and try to run them as unit tests.
    // Two locations in practice: .worktrees/ for hand-made worktrees, and
    // .claude/worktrees/ for the ones Claude Code creates. Without the second,
    // a worktree left behind by another session adds ~70 failing "test files"
    // to every local run. demo/ contains a Playwright spec too.
    exclude: ['e2e/**', 'demo/**', 'node_modules/**', '.worktrees/**', '.claude/**'],
  },
  server: {
    // Bind IPv4 loopback explicitly so the CLI's 127.0.0.1 probe of
    // /__mdr__ always reaches us regardless of how localhost resolves.
    host: '127.0.0.1',
    port: serverPort,
    // Vite refuses requests whose Host header it does not recognise, which blocks reaching the dev
    // server through any reverse proxy — `tailscale serve`, an nginx front, an SSH tunnel with a
    // hostname. Rather than hardcode one deployment's name into the repo, honour the SAME
    // MD_REDLINE_ALLOWED_HOSTS the API server already uses for its own Host check, so one setting
    // covers both halves of a dev session instead of two that can disagree.
    allowedHosts: (process.env.MD_REDLINE_ALLOWED_HOSTS ?? '')
      .split(',')
      .map((h) => h.trim())
      .filter(Boolean),
    proxy: {
      '/api': `http://127.0.0.1:${apiPort}`,
    },
    watch: {
      ignored: ['**/*.md'],
    },
  },
});

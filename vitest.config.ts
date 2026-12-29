import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
const p = (s: string) => fileURLToPath(new URL(s, import.meta.url));
export default defineConfig({
  resolve: { alias: { '@engine': p('./packages/engine'), '@gameplay': p('./packages/gameplay'), '@world': p('./packages/world'), '@web': p('./apps/web') } },
  test: { maxWorkers: 2, include: ['tests/unit/**/*.test.ts'], environment: 'node', testTimeout: 30000 },
});

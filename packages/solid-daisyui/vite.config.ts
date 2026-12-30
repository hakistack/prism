import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vitest/config';

/** `import` export condition (compiled, client-only DOM output) and the test setup. */
export default defineConfig({
  plugins: [solid()],
  build: {
    outDir: '../../dist/hakistack/solid-daisyui',
    emptyOutDir: true,
    minify: false,
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: 'index' },
    rolldownOptions: {
      external: [/^solid-js(\/|$)/, /^@solidjs\/web(\/|$)/, /^@lucide\/solid(\/|$)/, /^fuse\.js$/, /^libphonenumber-js(\/|$)/],
    },
  },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./test/setup.ts'],
  },
});

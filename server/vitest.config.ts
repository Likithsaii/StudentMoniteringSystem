import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    // One shared throwaway database, so files must not run at the same time
    fileParallelism: false,
    testTimeout: 90_000,
    hookTimeout: 60_000,
  },
})

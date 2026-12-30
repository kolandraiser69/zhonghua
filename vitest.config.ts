import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['{shared,server,client}/src/**/*.test.ts'],
    // Die Zufallspartien rechnen einige Sekunden, unter Last auch länger.
    testTimeout: 15_000,
  },
});

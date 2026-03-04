#!/usr/bin/env node

import('../dist/cli/main.js').catch((err) => {
  console.error('Failed to start co-strategist:', err.message);
  process.exit(1);
});

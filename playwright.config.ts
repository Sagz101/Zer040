import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
 testDir:'./tests/browser',
 // The 3D application and generated hero assets are resource-intensive in CI.
 // Run browser smoke tests sequentially to avoid startup contention and flaky timeouts.
 fullyParallel:false,
 workers:1,
 reporter:'list',
 timeout:90000,
 use:{baseURL:'http://127.0.0.1:3000',trace:'retain-on-failure'},
 projects:[{name:'chromium',use:{...devices['Desktop Chrome']}}],
 webServer:{command:'bun run dev',url:'http://127.0.0.1:3000/api/health',reuseExistingServer:!process.env.CI,timeout:120000},
});

import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
 testDir:'./tests/browser',fullyParallel:true,reporter:'list',timeout:45000,
 use:{baseURL:'http://127.0.0.1:3000',trace:'retain-on-failure'},
 projects:[{name:'chromium',use:{...devices['Desktop Chrome']}}],
 webServer:{command:'bun run dev',url:'http://127.0.0.1:3000/api/health',reuseExistingServer:!process.env.CI,timeout:120000},
});

import {test,expect} from '@playwright/test';
test('ZERO40 boots and mounts its application shell',async({page},testInfo)=>{
 const errors:string[]=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/');
 await expect(page).toHaveTitle(/ZERO40: Malawi Pursuit/);
 await expect(page.locator('#root').locator('> *').first()).toBeVisible({timeout:30000});
 await page.screenshot({path:testInfo.outputPath('zero40-title-screen.png'),fullPage:true});
 expect(errors).toEqual([]);
});
test('multiplayer service health endpoint responds',async({request})=>{
 const response=await request.get('/api/health');
 expect(response.ok()).toBeTruthy();
 const body=await response.json();
 expect(body.ok).toBe(true);
 expect(typeof body.rooms).toBe('number');
});

test('career deployment starts the 3D world without runtime errors',async({page},testInfo)=>{
 const errors:string[]=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/');
 await expect(page.locator('[data-ui-screen="title-home"]')).toBeVisible({timeout:30000});
 await page.getByTestId('career-start-button').click();
 const canvases=page.locator('canvas');
 await expect(canvases.first()).toBeVisible({timeout:30000});
 await expect.poll(()=>canvases.evaluateAll(elements=>Math.max(0,...elements.map(el=>el.width)))).toBeGreaterThan(0);
 await expect.poll(()=>canvases.evaluateAll(elements=>Math.max(0,...elements.map(el=>el.height)))).toBeGreaterThan(0);
 await page.waitForTimeout(5000);
 await page.screenshot({path:testInfo.outputPath('zero40-in-game.png'),fullPage:false,timeout:15000});
 expect(errors).toEqual([]);
});

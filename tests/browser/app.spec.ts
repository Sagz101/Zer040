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

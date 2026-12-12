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
 await page.locator('[data-ui-screen="title-home"] button').first().click();
 const canvas=page.locator('canvas').first();
 await expect(canvas).toBeVisible({timeout:30000});
 await expect.poll(async()=>canvas.evaluate(el=>({width:el.width,height:el.height,rect:el.getBoundingClientRect().toJSON()}))).toMatchObject({
  width:expect.any(Number),
  height:expect.any(Number),
 });
 await page.waitForTimeout(5000);
 await page.screenshot({path:testInfo.outputPath('zero40-in-game.png'),fullPage:true});
 expect(errors).toEqual([]);
});

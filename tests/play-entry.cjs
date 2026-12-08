'use strict';
const {assert,browser,startObservation}=require('./harness.cjs');
const {online}=require('../scripts/product-page.cjs');
async function run() {
  const br=await browser();
  try {
    const context=await br.newContext();
    await context.addInitScript(startObservation);
    const page=await context.newPage();
    const resp=await page.goto(online,{waitUntil:'domcontentloaded'});
    assert.equal(resp.status(),200);
    assert.equal(new URL(page.url()).origin,new URL(online).origin);
    await page.locator('#start').click();
    await page.locator('[data-act="go"]').click();
    for (const key of ['Digit3','KeyK','Digit1','KeyJ']) await page.keyboard.press(key);
    await page.waitForFunction(()=>window.__qaReadGame?.gates?.bridge===true);
    console.log('First relay completed from the official game URL.');
  }finally{await br.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});

'use strict';
const {assert,browser,startObservation,url}=require('./harness.cjs');
async function run() {
  const file=new URL(url());
  assert.equal(file.protocol,'file:','Expected a local game file');
  const br=await browser();
  try {
    const context=await br.newContext();
    await context.setOffline(true);
    await context.addInitScript(startObservation);
    const page=await context.newPage();
    await page.goto(file.href,{waitUntil:'domcontentloaded'});
    await page.locator('#start').click();
    await page.locator('[data-act="go"]').click();
    for (const key of ['Digit3','KeyK','Digit1','KeyJ']) await page.keyboard.press(key);
    await page.waitForFunction(()=>window.__qaReadGame?.gates?.bridge===true);
    console.log('First relay completed from the offline HTML file.');
  }finally{await br.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});

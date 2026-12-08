"use strict";
const {assert,fs,path,output,report,browser,url,startObservation} = require("./harness.cjs");
const cases=[];
async function check(name, run) { await run(); cases.push(name); console.log("PASS",name); }
async function run() {
 fs.mkdirSync(output,{recursive:true});
 const b=await browser();const errors=[],requests=[];
 try{
  const desktop=await b.newContext({viewport:{width:1280,height:800},reducedMotion:"reduce"});
  await desktop.addInitScript(startObservation);
  const p=await desktop.newPage();p.setDefaultTimeout(6500);
  p.on("pageerror",e=>errors.push(e.message));p.on("request",r=>requests.push(r.url()));
  await p.goto(url());
  await check("desktop title is legible and the inline offline bundle opens",async()=>{
   assert(await p.locator("#start").isVisible());assert.match(await p.locator("h1").innerText(),/雨线三猫/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await p.screenshot({path:path.join(output,"title.png"),timeout:15000});
  });
  await check("manual, ticket box, and settings are reachable from the title, with active keyboard focus",async()=>{
   for (const id of ["manual","tickets","prefs"]) {
    await p.locator("#"+id).click();assert(await p.locator("#modal").isVisible());assert((await p.locator("#modal-content").innerText()).length>4);
    assert(await p.evaluate(()=>document.querySelector('#modal').contains(document.activeElement)));
    await p.keyboard.press("Escape");
    await p.waitForFunction(()=>!document.querySelector("#modal").open);
   }
  });
  await check("keyboard switches all three actors; pause freezes the simulation",async()=>{
   await p.locator("#start").click();await p.locator('[data-act="go"]').click();
   await p.waitForFunction(()=>window.__qaReadGame && !document.querySelector("#modal").open && !document.querySelector("#play").hidden);
   for(const i of [1,2,0]){
    await p.keyboard.press("Digit"+(i+1));assert.equal(await p.evaluate(()=>window.__qaReadGame.active),i);
   }
   await p.keyboard.press("Escape");assert(await p.locator("#modal").isVisible());
   const before=await p.evaluate(()=>window.__qaReadGame.cats.map(a=>[a.x,a.y,a.hp]));
   await p.keyboard.down("ArrowRight");await p.waitForTimeout(200);await p.keyboard.up("ArrowRight");
   const after=await p.evaluate(()=>window.__qaReadGame.cats.map(a=>[a.x,a.y,a.hp]));
   assert.deepEqual(after,before);await p.keyboard.press("Escape");await p.waitForFunction(()=>!document.querySelector("#modal").open);
   await p.locator("#hint").click();assert(await p.locator("#modal").isVisible() || (await p.locator("#toast").innerText()).trim()!=="");
   if(await p.locator("#modal").isVisible())await p.keyboard.press("Escape");
   await p.screenshot({path:path.join(output,"play-desktop.png"),timeout:15000});
  });
  await check("airplane-mode reload and fresh start via the same portable entry",async()=>{
   await desktop.setOffline(true);await p.reload();assert(await p.locator("#start").isVisible());
   await p.locator("#start").click();await p.locator('[data-act="go"]').click();await p.waitForFunction(()=>window.__qaReadGame && !document.querySelector("#play").hidden);
  });
  await desktop.close();
  const mobile=await b.newContext({viewport:{width:844,height:390},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await mobile.addInitScript(startObservation);
  const m=await mobile.newPage();m.on("pageerror",e=>errors.push(e.message));await m.goto(url());
  await check("landscape touch controls switch roles, move, and open pause",async()=>{
   await m.locator("#start").tap();await m.locator('[data-act="go"]').tap();await m.waitForFunction(()=>window.__qaReadGame && !document.querySelector("#modal").open);
   const cards=m.locator("#crew button");await cards.nth(1).tap();assert.equal(await m.evaluate(()=>window.__qaReadGame.active),1);
   const btn=m.locator('#touch [data-key=right]');assert(await btn.isVisible());const box=await btn.boundingBox();
   assert(box.x>=0&&box.y>=0&&box.x+box.width<=845&&box.y+box.height<=391);
   const oldX=await m.evaluate(()=>window.__qaReadGame.cats[1].x);const cdp=await mobile.newCDPSession(m);
   await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
   await m.waitForFunction(x=>window.__qaReadGame.cats[1].x>x+9,oldX);
   await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
   assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await m.screenshot({path:path.join(output,"play-mobile.png"),timeout:15000});
   await m.locator("#pause").tap();assert(await m.locator("#modal").isVisible());
  });
  await mobile.close();
  assert.deepEqual(errors,[]);assert.equal(requests.filter(u=>/^https?:/i.test(u)&&!u.startsWith(new URL(url()).origin)).length,0);
  report("interface.json",{cases,errors,networkRequests:requests.filter(u=>/^https?:/.test(u)),entry:url()});
 }finally{await b.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});


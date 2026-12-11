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
  await check("desktop title is legible, interactive FX dock responds, and the inline offline bundle opens",async()=>{
   assert(await p.locator("#start").isVisible());assert.match(await p.locator("h1").innerText(),/雨线三猫/);
   assert(await p.locator("#hero-fx").isVisible());
   assert(await p.locator("#tutorial-btn").isVisible());
   const dock=p.locator("#crew-dock");assert(await dock.isVisible());
   await dock.locator('[data-hero-cat="2"]').click();
   assert.equal(await dock.locator('[data-hero-cat="2"]').getAttribute("aria-pressed"),"true");
   assert.match(await p.locator("#crew-tagline").innerText(),/Boss/);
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
  await check("warm-up tutorial opens first, skip enters station one, keyboard switches actors, pause freezes simulation",async()=>{
   await p.locator("#start").click();assert.equal(await p.locator("#room-name").textContent(),"启程教学站");
   await p.locator('[data-act="go"]').click();
   await p.waitForFunction(()=>window.__qaReadGame?.isTutorial && !document.querySelector("#modal").open && !document.querySelector("#play").hidden);
   assert(await p.locator("#tutorial-bar").isVisible());
   await p.locator("#skip-tutorial").click();
   await p.locator('[data-act="go"]').waitFor({timeout:5000});
   assert.equal(await p.locator("#room-name").textContent(),"雨棚候车台");
   await p.locator('[data-act="go"]').click();
   await p.waitForFunction(()=>window.__qaReadGame && !window.__qaReadGame.isTutorial && !document.querySelector("#modal").open && !document.querySelector("#play").hidden);
   for(const i of [1,2,0]){
    await p.keyboard.press("Digit"+(i+1));assert.equal(await p.evaluate(()=>window.__qaReadGame.active),i);
   }
   await p.locator("#cat1").click();
   assert.equal(await p.evaluate(()=>document.activeElement===document.getElementById("game")),true);
   await p.keyboard.press("Digit1");assert.equal(await p.evaluate(()=>window.__qaReadGame.active),0);
   await p.keyboard.press("Escape");assert(await p.locator("#modal").isVisible());
   const before=await p.evaluate(()=>window.__qaReadGame.cats.map(a=>[a.x,a.y,a.hp]));
   await p.keyboard.down("ArrowRight");await p.waitForTimeout(200);await p.keyboard.up("ArrowRight");
   const after=await p.evaluate(()=>window.__qaReadGame.cats.map(a=>[a.x,a.y,a.hp]));
   assert.deepEqual(after,before);await p.keyboard.press("Escape");await p.waitForFunction(()=>!document.querySelector("#modal").open);
   await p.locator("#hint-top").click();assert(await p.locator("#modal").isVisible());
   assert.match(await p.locator("#modal-title").innerText(),/通关提示/);
   await p.keyboard.press("Escape");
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
  await check("landscape touch controls switch roles, move via floating joystick, suppress contextmenu, and open pause",async()=>{
   await m.locator("#start").tap();await m.locator('[data-act="go"]').tap();await m.waitForFunction(()=>window.__qaReadGame && !document.querySelector("#modal").open);
   const cards=m.locator("#crew button");await cards.nth(1).tap();assert.equal(await m.evaluate(()=>window.__qaReadGame.active),1);
   const btn=m.locator('#touch [data-key=right]');assert(await btn.isVisible());const box=await btn.boundingBox();
   assert(box.x>=0&&box.y>=0&&box.x+box.width<=845&&box.y+box.height<=391);
   const oldX=await m.evaluate(()=>window.__qaReadGame.cats[1].x);const cdp=await mobile.newCDPSession(m);
   await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
   await m.waitForFunction(x=>window.__qaReadGame.cats[1].x>x+9,oldX);
   await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
   const joy=m.locator("#solo-joy");const jbox=await joy.boundingBox();
   assert(jbox.x>=0&&jbox.y>=0&&jbox.x+jbox.width<=845&&jbox.y+jbox.height<=391);
   const jx0=jbox.x+jbox.width*0.5,jy0=jbox.y+jbox.height*0.45;
   const preLeftX=await m.evaluate(()=>window.__qaReadGame.cats[1].x);
   await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:jx0,y:jy0}]});
   await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:jbox.x+10,y:jy0}]});
   await m.waitForFunction(x=>window.__qaReadGame.cats[1].x<x-8&&document.querySelector("#solo-joy").classList.contains("dir-left"),preLeftX);
   await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
   await m.waitForFunction(()=>!document.querySelector("#solo-joy").classList.contains("is-active"));
   const ctxBlocked=await m.evaluate(()=>["#game","#solo-joy","#touch .act-attack"].every(sel=>{
    const el=document.querySelector(sel);const ev=new MouseEvent("contextmenu",{bubbles:true,cancelable:true});
    return el.dispatchEvent(ev)===false&&ev.defaultPrevented===true;
   }));
   assert.equal(ctxBlocked,true);
   const actInfo=await m.evaluate(()=>({iw:innerWidth,ih:innerHeight,boxes:Array.from(document.querySelectorAll("#touch .act-btn")).map(b=>{const r=b.getBoundingClientRect();return{key:b.dataset.key,l:r.left,t:r.top,r:r.right,b:r.bottom};})}));
   assert.equal(actInfo.boxes.length,5);
   for(const b of actInfo.boxes)assert(b.l>=0&&b.t>=0&&b.r<=actInfo.iw+1&&b.b<=actInfo.ih+1,"action button out of bounds: "+b.key);
   for(let i=0;i<actInfo.boxes.length;i++)for(let j=i+1;j<actInfo.boxes.length;j++){
    const a=actInfo.boxes[i],c=actInfo.boxes[j];
    assert(a.r<=c.l+1||c.r<=a.l+1||a.b<=c.t+1||c.b<=a.t+1,`landscape buttons overlap: ${a.key} & ${c.key}`);
   }
   assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await m.screenshot({path:path.join(output,"play-mobile.png"),timeout:15000});
   await m.locator("#pause").tap();assert(await m.locator("#modal").isVisible());
   await cdp.detach();
  });
  await mobile.close();
  const portrait=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await portrait.addInitScript(startObservation);
  const pm=await portrait.newPage();pm.on("pageerror",e=>errors.push(e.message));await pm.goto(url());
  await check("portrait touch layout places joystick and circular buttons cleanly below canvas without overlap",async()=>{
   await pm.locator("#start").tap();await pm.locator('[data-act="go"]').tap();await pm.waitForFunction(()=>window.__qaReadGame && !document.querySelector("#modal").open);
   assert.equal(await pm.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   const layout=await pm.evaluate(()=>{
    const g=document.getElementById("game").getBoundingClientRect();
    const t=document.getElementById("touch").getBoundingClientRect();
    const joy=document.getElementById("solo-joy").getBoundingClientRect();
    const btns=Array.from(document.querySelectorAll("#touch .act-btn")).map(b=>{const r=b.getBoundingClientRect();return{key:b.dataset.key,l:r.left,t:r.top,r:r.right,b:r.bottom};});
    return{g:{b:g.bottom},t:{t:t.top,b:t.bottom},joy:{l:joy.left,t:joy.top,r:joy.right,b:joy.bottom},btns,w:innerWidth,h:innerHeight};
   });
   assert(layout.t.t>=layout.g.b-1,"touch area overlaps portrait canvas");
   assert(layout.joy.l>=0&&layout.joy.r<=layout.w&&layout.joy.t>=0&&layout.joy.b<=layout.h);
   for(const b of layout.btns)assert(b.l>=0&&b.r<=layout.w+1&&b.t>=0&&b.b<=layout.h+1,"portrait button out of bounds: "+b.key);
   for(let i=0;i<layout.btns.length;i++)for(let j=i+1;j<layout.btns.length;j++){
    const a=layout.btns[i],c=layout.btns[j];
    const sep=a.r<=c.l+1||c.r<=a.l+1||a.b<=c.t+1||c.b<=a.t+1;
    assert(sep,`portrait buttons overlap: ${a.key} & ${c.key}`);
   }
   await pm.screenshot({path:path.join(output,"play-mobile-portrait.png"),timeout:15000});
  });
  await portrait.close();
  assert.deepEqual(errors,[]);assert.equal(requests.filter(u=>/^https?:/i.test(u)&&!u.startsWith(new URL(url()).origin)).length,0);
  report("interface.json",{cases,errors,networkRequests:requests.filter(u=>/^https?:/.test(u)),entry:url()});
 }finally{await b.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});


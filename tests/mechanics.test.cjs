"use strict";
const {test}=require("node:test");
const {assert}=require("./harness.cjs");
const {simulation}=require("./simulate.cjs");
function select(r,id) { r.action("switch",id); }
function firstRelay(r){
 select(r,2);r.action("brace");select(r,0);r.action("attack");
 r.until(g=>g.gates.bridge,150);
}
function openService(r){
 select(r,1);r.walk(443);r.until(g=>g.current.grounded&&g.current.y===466,100);
 r.action("attack");r.until(g=>g.current.x>611,150,{right:true});r.walk(635);r.action("interact");
 assert.equal(r.game.route,"service");r.walk(684);r.action("interact");
 assert.equal(r.game.current.y,370);
}
function finishAtExit(r){
 const exit=r.game.level.exit;
 r.walk(exit.x+exit.w-30);
 r.until(g=>g.exitCount===3,650);
 assert(r.game.chip.carrier>=0);
 r.action("interact");assert(r.game.cleared);assert.equal(r.events.filter(e=>e.type==="clear").length,1);
 r.action("interact");r.advance(3);assert.equal(r.events.filter(e=>e.type==="clear").length,1);
}
test("friendly damage, invulnerability, wrong-facing guard, sticky commands and correct relay",()=>{
 const r=simulation(0);r.action("command",{cat:2,order:"braceRight"});
 assert.equal(r.game.active,0);assert.equal(r.game.cats[2].mode,"brace");assert(r.game.risk.includes(2));
 r.action("attack");r.advance(2);assert.equal(r.game.cats[2].hp,2);assert.equal(r.game.damage,1);
 r.action("attack");r.advance(6);assert.equal(r.game.damage,1);
 r.action("reset");r.action("command",{cat:2,order:"braceLeft"});assert(r.game.trajectory.some(x=>x.cat===2));
 select(r,1);select(r,0);assert.equal(r.game.cats[2].mode,"brace");
 r.action("attack");r.advance(3);assert(r.game.cats[2].flight>0);assert.equal(r.game.cats[2].hp,3);
 r.until(g=>g.gates.bridge,150);assert.equal(r.game.route,"signal");
 finishAtExit(r);
});
test("ordinary jump, safety net, safety ladder, role switch while airborne, chip handoff",()=>{
 const r=simulation(0);r.advance(8,{left:true});r.action("interact");assert.equal(r.game.chip.carrier,1);
 r.action("jump");r.advance(3);const air=r.game.cats[0].y;assert(air<400);
 select(r,1);r.advance(4);assert(r.game.cats[0].y<air);
 select(r,0);r.advance(65);r.walk(444);r.until(g=>g.current.grounded&&g.current.y===503,90);
 assert.equal(r.game.gates.bridge,false);assert.equal(r.game.current.hp,3);
 r.action("interact");assert.equal(r.game.current.y,412);assert.equal(r.game.current.x,395);
});
test("service tunnel refuses a non-sliding actor; Bailey's slide and the lever open a full exit",()=>{
 const r=simulation(1);select(r,1);r.walk(447);r.advance(90,{right:true});assert(r.game.current.x<481);
 assert.equal(r.game.gates.bridge,false);r.action("attack");r.until(g=>g.current.x>=616,140,{right:true});
 r.walk(634);r.action("interact");assert.equal(r.game.route,"service");
 r.walk(684);r.action("interact");assert.equal(r.game.current.y,370);finishAtExit(r);
});
test("alternate upper ledge route, automatic grab and raised-platform lever",()=>{
 const r=simulation(1);
 select(r,1);r.walk(325);r.action("command","braceLeft");select(r,0);r.walk(250);r.action("attack");
 r.until(g=>g.cats[1].grounded&&g.cats[1].y===278,150);
 assert(r.events.some(e=>e.type==="sound"&&e.payload==="grab"));
 select(r,1);r.walk(575);r.action("interact");assert.equal(r.game.route,"canopy");r.until(g=>g.current.x>726,180,{right:true,down:true});finishAtExit(r);
});
test("single radial beat sends allies to opposite platforms, exits with first train",()=>{
 const r=simulation(2);r.action("command",{cat:0,order:"braceRight"});r.action("command",{cat:1,order:"braceLeft"});
 assert(r.game.trajectory.some(pt=>pt.cat===0));assert(r.game.trajectory.some(pt=>pt.cat===1));
 r.action("attack");assert(r.game.cats[0].vx<0);assert(r.game.cats[1].vx>0);
 r.until(g=>g.gates.bridge,150);assert.equal(r.game.route,"duet");finishAtExit(r);
 assert.equal(r.events.find(e=>e.type==="clear").payload.firstTrain,true);
});
test("missed first train: two separate cargo weights unlock an exit on the following train",()=>{
 const r=simulation(2);r.advance(3960);assert.equal(r.game.firstTrain,false);
 r.walk(552);r.advance(40);assert.equal(r.game.current.y,504);
 r.walk(588);r.action("attack");r.advance(110);assert.equal(r.game.gates.bridge,false);
 r.walk(880);r.action("attack");r.advance(120);assert.equal(r.game.route,"weights");
 r.walk(1180);r.action("interact");assert.equal(r.game.current.y,392);
 finishAtExit(r);assert.equal(r.events.find(e=>e.type==="clear").payload.firstTrain,false);
});




function parkPartners(r) {
 for(let i=0;i<3;i++) r.action("command",{cat:i,order:"wait"});
}
function scannerDown(r,id) {
 select(r,id);
 for(let k=0;k<1600 && r.game.cats[id].hp>0;k++) {
  const x=r.game.current.x;r.advance(1,{left:x>874,right:x<865});
 }
 assert.equal(r.game.cats[id].hp,0);
}
test("a downed carrier drops the chip, another cat revives it and retrieves the recording",()=>{
 const r=simulation(1);openService(r);parkPartners(r);scannerDown(r,0);
 assert.equal(r.game.chip.carrier,-1);const at=r.game.cats[0].x;
 select(r,1);r.walk(at);r.advance(16,{interact:true});assert.equal(r.game.cats[0].hp,0);
 r.advance(9);assert.equal(r.game.cats[0].reviveProgress,0);
 r.advance(36,{interact:true});assert.equal(r.game.cats[0].hp,1);assert.equal(r.game.rescues,1);
 r.advance(5);r.action("interact");assert.equal(r.game.chip.carrier,1);
});
test("three environmental knockouts reset only the current room and restore the chip",()=>{
 const r=simulation(1);openService(r);parkPartners(r);
 for(let id=0;id<3;id++){scannerDown(r,id);}
 r.advance(75);assert(r.events.some(e=>e.type==="wipe"));assert.equal(r.game.roomIndex,1);
 assert(r.game.cats.every(c=>c.hp===3));assert.equal(r.game.chip.carrier,0);assert.equal(r.game.gates.bridge,false);
});

test("short pounce pushes a nearby crate without damaging a partner",()=>{
 const r=simulation(0),box=r.game.crates[0].x;r.walk(172);r.action("dash");r.advance(32);
 assert(r.game.crates[0].x<box);assert.equal(r.game.damage,0);assert(r.game.cats.every(c=>c.hp===3));
});
test("Bailey can pull a teammate up from the net beside the platform edge",()=>{
 const r=simulation(0);select(r,1);r.walk(382);r.action("command","wait");
 select(r,0);r.walk(427);r.until(g=>g.current.grounded&&g.current.y===503,150);
 select(r,1);assert.equal(r.game.current.y,412);r.action("interact");
 assert.equal(r.game.cats[0].y,412);assert(r.game.cats[0].grounded);assert(r.events.some(e=>e.type==="sound"&&e.payload==="grab"));
});
test("lower-deck pit returns the carrier and dropped chip to the same reachable safe edge",()=>{
 const r=simulation(2);select(r,0);r.walk(546);r.until(g=>g.current.grounded&&g.current.y===504,120);
 r.until(g=>g.current.hp<3,570,{right:true});assert.equal(r.game.current.hp,2);assert.equal(r.game.chip.carrier,-1);
 assert(r.game.current.grounded);assert(r.game.current.x<1244);assert(Math.abs(r.game.current.x-r.game.chip.x)<3);
 r.action("interact");assert.equal(r.game.chip.carrier,0);
});
test("warm-up tutorial tracks five guided steps, collects the finish cat treat, and allows immediate relay",()=>{
 const r=simulation(-1);
 assert.equal(r.game.isTutorial,true);
 assert.equal(r.game.tutorialStep,0);
 r.advance(10,{right:true});r.action("jump");r.advance(2);
 assert.equal(r.game.tutorialStep,1);
 select(r,2);assert.equal(r.game.tutorialStep,2);
 r.action("brace");assert.equal(r.game.tutorialStep,3);
 select(r,0);r.action("attack");r.until(g=>g.gates.bridge,150);
 assert.equal(r.game.tutorialStep,4);
 finishAtExit(r);
 assert.equal(r.game.tutorialStep,5);
 assert(r.events.some(e=>e.type==="sound"&&e.payload==="celebrate"));

 const fast=simulation(-1);
 select(fast,2);fast.action("brace");select(fast,0);fast.action("attack");
 fast.until(g=>g.gates.bridge,150);
 assert.equal(fast.game.tutorialStep,4);
 finishAtExit(fast);
});

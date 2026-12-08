"use strict";
const {engine,assert}=require("./harness.cjs");
const scope=engine();
function simulation(i) {
 const events=[],trace=[];
 const game=new scope.RainGame(i,(type,payload)=>events.push({type,payload}));
 let total=0;
 function advance(count,held={}) {
  for(let n=0;n<count;n++){game.step(1/60,held);total++;}
  trace.push({type:"advance",frames:count,held});
 }
 function action(name,arg){game.action(name,arg);trace.push({type:"action",name,arg});}
 function until(predicate,maximum=180,held={}) {
  let n=0;
  while(n<maximum&&!predicate(game)){game.step(1/60,held);total++;n++;}
  trace.push({type:"advance",frames:n,held});
  if(!predicate(game))throw new Error("Input goal timed out: "+JSON.stringify(snapshot(game)));
 }
 function walk(x,maximum=700){
  if(Math.abs(game.cats[game.active].x-x)<2)return;
  const right=game.cats[game.active].x<x;
  until(g=>right?g.cats[g.active].x>=x:g.cats[g.active].x<=x,maximum,right?{right:true}:{left:true});
  advance(10);
 }
 return {game,events,trace,advance,action,until,walk,get frames(){return total}};
}
function snapshot(g){
 return {active:g.active,cats:g.cats.map(c=>({x:Math.round(c.x),y:Math.round(c.y),hp:c.hp,face:c.face,mode:c.mode,state:c.state})),
  gates:g.gates, plates:g.plates?.map(p=>[p.id,p.pressed]), chip:g.chip, crates:g.crates?.map(c=>[Math.round(c.x),Math.round(c.y)])};
}
module.exports={simulation,snapshot};


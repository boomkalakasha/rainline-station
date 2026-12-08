"use strict";
const {test} = require("node:test");
const vm=require("node:vm");
const {assert,fs,path,project}=require("./harness.cjs");
const js=fs.readFileSync(path.join(project,"src/save.js"),"utf8");
function boot(data=new Map(),denied=false) {
 const scope={matchMedia:()=>({matches:false}),localStorage:{
  getItem:k=>{if(denied)throw Error("blocked");return data.has(k)?data.get(k):null;},
  setItem:(k,v)=>{if(denied)throw Error("quota");data.set(k,String(v));}
 }};
 scope.window=scope;vm.runInNewContext(js,scope);
 return scope.RainSave;
}
const result=(time,damage=0,rescues=0,firstTrain=false)=>({time,damage,rescues,firstTrain});
test("checkpoint replay, practice isolation, ending ticket, best times and import round trip",()=>{
 const data=new Map();let s=boot(data);
 s.begin();s.finish(0,result(34,2,1),false);
 s=boot(data);assert.equal(s.data.run.room,1);
 s.finish(0,result(20),true);assert.equal(s.data.run.room,1);assert.equal(s.data.records[0].wins,2);
 assert.equal(s.data.records[0].time,20);assert(s.data.records[0].clean);assert(s.data.records[0].saved);
 s.finish(1,result(40),false);s=boot(data);assert.equal(s.data.run.room,2);
 s.finish(2,result(48,0,0,true),false);s=boot(data);
 assert.equal(s.data.run,null);assert.equal(s.data.journeys,1);assert.equal(s.data.lastTicket.length,3);
 const raw=JSON.stringify(s.data);const dest=boot();assert(dest.import(raw));assert.equal(JSON.stringify(dest.data),raw);
 for(const malformed of ["null","garbage",JSON.stringify({...s.data,version:42}),JSON.stringify({...s.data,run:{room:2,results:[]}})]) {
  assert.throws(()=>dest.import(malformed));assert.equal(JSON.stringify(dest.data),raw);
 }
});
test("corrupted local record can be recovered after a new save",()=>{
 const s0=boot(), damaged="{incomplete";const data=new Map([[s0.KEY,damaged]]);
 const s=boot(data);assert(s.issue);assert.equal(s.recovery,damaged);assert(s.begin());
 assert.equal(boot(data).recovery,damaged);assert.equal(boot(data).data.run.room,0);
});
test("without localStorage the run stays usable in memory and can be exported",()=>{
 const s=boot(new Map(),true);assert(s.issue);assert.equal(s.begin(),false);
 assert.equal(s.finish(0,result(22),false),false);assert.equal(s.data.run.room,1);
 const safe=boot();safe.import(JSON.stringify(s.data));assert.equal(safe.data.run.room,1);
});


test("portable entries and an explicitly imported solo copy never overwrite the original slot",()=>{
 const data=new Map();
 let s=boot(data);
 s.begin();
 s.finish(0,{...result(19,1),extra:"local-only"},false);
 const mainKey=s.KEY, original=data.get(mainKey);
 const start=s.soloEntry();
 assert.equal(start.version,1);
 assert.equal(start.room,1);
 assert.deepEqual(Object.keys(start.results[0]).sort(),["damage","firstTrain","rescues","reservation","time"]);
 assert.equal(start.results[0].time,19);
 const prior=[result(38),{...result(42,1,2),reservation:true}];
 const coop=s.fromWorld({roomIndex:2,results:prior,completed:false});
 assert.equal(s.saveRoom(coop),true);
 s=boot(data);
 assert.equal(s.readRoom().entry.results[1].reservation,true);
 assert.equal(s.hasCopy,false);
 assert.equal(data.get(mainKey),original);
 s.importRoomCopy(s.readRoom());
 assert.equal(s.inCopy,true);
 assert.equal(s.data.run.room,2);
 assert.equal(s.data.records[1].rescues,2);
 s.finish(2,result(17,0,1,true),false);
 assert.equal(s.data.journeys,1);
 assert.equal(data.get(mainKey),original);
 const copy=data.get(s.COPY_KEY);
 s=boot(data);
 assert.equal(s.hasCopy,true);
 assert.equal(s.inCopy,false);
 assert.equal(s.data.run.room,1);
 s.switchSolo();
 assert.equal(s.data.lastTicket[2].firstTrain,true);
 assert.equal(data.get(s.COPY_KEY),copy);
 s.switchSolo();
 assert.equal(s.data.run.room,1);
 assert.equal(data.get(mainKey),original);
});

test("a completed cooperative ticket opens in its own slot and replays from the last station",()=>{
 const data=new Map(),s=boot(data);
 s.begin();
 const original=data.get(s.KEY);
 const coop=s.fromWorld({roomIndex:2,results:[result(11),result(12),result(13,1,0,true)],completed:true});
 assert.equal(s.saveRoom(coop),true);
 s.importRoomCopy(s.readRoom());
 assert.equal(s.data.run,null);
 assert.equal(s.data.lastTicket.length,3);
 assert.equal(s.data.journeys,1);
 assert.equal(s.soloEntry().room,2);
 assert.equal(s.soloEntry().results.length,2);
 s.switchSolo();
 assert.equal(data.get(s.KEY),original);
 assert.throws(()=>s.importRoomCopy({...coop,entry:{...coop.entry,room:0}}));
 assert.equal(s.inCopy,false);
 assert.equal(data.get(s.KEY),original);
});

test("failed copy import cannot switch slots or discard a previous copy",()=>{
 class Storage extends Map {
   set(k,v){if(this.refuse && k.endsWith('coop-solo.v1'))throw Error('capacity');return super.set(k,v);}
 }
 const data=new Storage(),s=boot(data);
 s.begin();
 const main=data.get(s.KEY);
 const cp=s.fromWorld({roomIndex:1,results:[result(8)],completed:false});
 s.importRoomCopy(cp);
 const before=data.get(s.KEY);
 s.switchSolo();data.refuse=true;
 assert.throws(()=>s.importRoomCopy(cp));
 assert.equal(s.inCopy,false);
 assert.equal(data.get(s.KEY),main);
 assert.equal(data.get(s.COPY_KEY),before);
});

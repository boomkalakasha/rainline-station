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


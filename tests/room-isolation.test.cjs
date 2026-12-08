'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {once, EventEmitter} = require('node:events');
const {WebSocket} = require('ws');
const {createRoomServer} = require('../server/start.cjs');

// Like distinct browser tabs, each guest has its own connection and knows only its own ticket.
class Guest {
  constructor(origin) {
    this.messages = new EventEmitter();
    this.ws = new WebSocket(origin + '/rooms', {origin});
    this.seq = 0;
    this.ws.on('message', frame => {
      const packet = JSON.parse(frame);
      if (packet.type === 'state') this.state = packet;
      if (packet.type === 'welcome') this.ticket = {code:packet.code, token:packet.token};
      this.messages.emit('packet', packet);
    });
  }
  send(packet) { this.ws.send(JSON.stringify(packet)); }
  command(type, fields={}) { this.send({type, seq:++this.seq, ...fields}); }
  wait(predicate) {
    if (this.state && predicate(this.state)) return Promise.resolve(this.state);
    return new Promise((resolve,reject)=>{
      const finish = packet=>{
        if (!predicate(packet)) return;
        clearTimeout(deadline);
        this.messages.off('packet',finish);
        resolve(packet);
      };
      const deadline=setTimeout(()=>{
        this.messages.off('packet',finish);
        reject(new Error('Guest did not receive the expected room update'));
      },3500);
      this.messages.on('packet',finish);
    });
  }
  inRoom(predicate) { return this.wait(p=>p.type==='state' && predicate(p)); }
  async open(request) {
    await once(this.ws,'open');
    const result=this.wait(p=>p.type==='welcome'||p.type==='error');
    this.send(request);
    return result;
  }
  async close() {
    if (this.ws.readyState === WebSocket.CLOSED) return;
    const closed=once(this.ws,'close'); this.ws.close(); await closed;
  }
}

test('simultaneous rooms isolate guest tickets, concealed hands, reconnection, rewards and recycled seats',async t=>{
  const app=createRoomServer();
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  t.after(()=>app.close());
  const origin='http://127.0.0.1:'+app.server.address().port;
  async function guest(request, error) {
    const g=new Guest(origin);
    const packet=await g.open(request);
    if(error){assert.equal(packet.code,error);await g.close();return;}
    assert.equal(packet.type,'welcome');
    await g.inRoom(s=>s.code===g.ticket.code);
    return g;
  }

  const [host,otherHost] = await Promise.all([guest({type:'create'}), guest({type:'create'})]);
  const first=host.ticket.code, second=otherHost.ticket.code;
  assert.notEqual(first,second);
  const one=await guest({type:'join',code:first});
  const two=await guest({type:'join',code:first});
  const bOne=await guest({type:'join',code:second});
  await host.inRoom(s=>s.seats.every(entry=>entry.ready));

  // An old invite pasted alongside a different room's own reconnect ticket can't transfer a seat.
  await guest({type:'resume',code:second,token:one.ticket.token},'bad-resume');
  await guest({type:'resume',...one.ticket},'seat-in-use');

  one.command('challenge',{target:2});
  let duel=(await two.inRoom(s=>s.duel?.phase==='invite')).duel;
  const match=duel.id;
  two.command('answer',{id:match,accept:true});
  await two.inRoom(s=>s.duel?.phase==='choose');
  two.command('choose',{id:match,round:1,game:'rps'});
  await one.inRoom(s=>s.duel?.phase==='play');
  one.command('move',{id:match,round:1,move:'scissors'});
  let seen=await host.inRoom(s=>s.duel?.submitted.length===1);
  assert.deepEqual(seen.duel.submitted,[1]);
  assert.ok(!JSON.stringify(seen.duel).includes('scissors'));
  for (const g of [one,two,host,otherHost,bOne]) assert.ok(!JSON.stringify(seen).includes(g.ticket.token));
  assert.equal(otherHost.state.duel,null);
  assert.deepEqual(bOne.state.world.frozenSeatIds,[]);

  const savedTicket=two.ticket;
  await two.close();
  await host.inRoom(s=>s.duel?.paused);
  await guest({type:'join',code:first},'full');
  const resumed=await guest({type:'resume',...savedTicket});
  await resumed.inRoom(s=>s.duel && !s.duel.paused && s.seat===2);
  assert.ok(!JSON.stringify(resumed.state.duel).includes('scissors'));
  resumed.command('move',{id:match,round:1,move:'paper'});
  await resumed.inRoom(s=>s.duel?.phase==='choose'&&s.duel.chooser===2);
  resumed.command('choose',{id:match,round:2,game:'rps'});
  await one.inRoom(s=>s.duel?.phase==='play'&&s.duel.round===2);
  one.command('move',{id:match,round:2,move:'scissors'});
  resumed.command('move',{id:match,round:2,move:'paper'});
  const finished=await host.inRoom(s=>s.duel?.phase==='finished');
  assert.deepEqual(finished.duel.score,[2,0]);
  assert.equal(finished.duel.winner,1);
  assert.equal(finished.world.rewards.length,1);
  assert.deepEqual(finished.world.frozenSeatIds,[]);
  assert.deepEqual(otherHost.state.world.rewards,[]);
  assert.deepEqual(bOne.state.world.results,[]);
  const original=finished.world.rewards[0];
  assert.equal(original.winner,1);
  assert.equal(original.loser,2);

  // Leaving is explicit. Even before the old reward's two minutes expire, a new guest has none.
  const left=one.wait(p=>p.type==='left');
  one.command('leave');
  await left;
  await host.inRoom(s=>!s.seats[1].occupied && s.world.rewards.length===0);
  const replacement=await guest({type:'join',code:first});
  assert.equal(replacement.state.seat,1);
  assert.notEqual(replacement.ticket.token,one.ticket.token);
  assert.deepEqual(replacement.state.world.rewards,[]);
  assert.equal(replacement.state.duel,null);
  await guest({type:'resume',...one.ticket},'bad-resume');
  assert.equal((await otherHost.inRoom(s=>s.seats[1].occupied)).host,0);

  const departed=host.wait(p=>p.type==='left');
  host.command('leave');
  await departed;
  assert.equal((await resumed.inRoom(s=>s.host===1)).code,first);
  // Returning to the lobby and joining another room creates a fresh local sequence and identity.
  host.state=null;
  host.seq=0;
  const joined=host.wait(p=>p.type==='welcome');
  host.send({type:'join',code:second});await joined;
  const newState=await host.inRoom(s=>s.code===second&&s.seat===2);
  assert.equal(newState.duel,null);assert.equal(newState.host,0);
  assert.deepEqual(newState.world.rewards,[]);
});

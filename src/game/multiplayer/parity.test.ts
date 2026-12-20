import { getBlockHitbox } from '../physics';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../config';
import { AuthoritativeVolleyballSim } from './authoritativeSim';
import { MultiplayerRoomManager } from './roomManager';
import { MultiplayerClient } from './client';
import { parseClientMessage, type NetMatchEvent, type ServerMessage } from './protocol';

const dt = CONFIG.canvas.fixedDt;
const neutral = { left:false, right:false, jump:false, action:false, skill:false,
  axisX:0, axisY:0, clientTime:0, separateJump:true };

function lobby() {
  const manager = new MultiplayerRoomManager({ countdownDurationSec: 0.1 });
  const inbox: ServerMessage[] = [];
  const host = manager.registerClient(msg => inbox.push(msg));
  manager.handleMessage(host, { type:'create_room', mode:'1v1', targetScore:3, playerName:'P1' });
  const created = inbox.find(m => m.type === 'room_state');
  assert.ok(created?.type === 'room_state');
  const code = created.room.roomCode;
  const guest = manager.registerClient(() => {});
  manager.handleMessage(guest, { type:'join_room', roomCode:code, playerName:'P2' });
  const room = () => manager.getRoomSnapshot(code)!;
  return { manager, host, guest, room, inbox };
}

test('only the host may toggle switching in lobby, both request and setting are validated', () => {
  const {manager,host,guest,room,inbox} = lobby();
  assert.equal(room().allowCharacterSwitch,true);
  assert.equal(parseClientMessage('{"type":"switch_setting","enabled":"false"}'),null);
  assert.equal(parseClientMessage('{"type":"switch_player","role":"other","epoch":0}'),null);
  manager.handleMessage(guest,{type:'switch_setting',enabled:false});
  assert.equal(room().allowCharacterSwitch,true);
  manager.handleMessage(host,{type:'switch_setting',enabled:false});
  manager.handleMessage(guest,{type:'set_ready',ready:true});
  manager.handleMessage(host,{type:'start_match'});
  manager.handleMessage(host,{type:'switch_setting',enabled:true});
  assert.equal(room().allowCharacterSwitch,false);
  for(let i=0;i<60;i++) manager.stepTick(dt);
  manager.handleMessage(host,{type:'switch_player',epoch:0});
  for(let i=0;i<4;i++) manager.stepTick(dt);
  const final = inbox.filter(m=>m.type==='match_snapshot').at(-1);
  assert.ok(final?.type==='match_snapshot');
  assert.equal(final.snapshot.players.find(p=>p.clientId===host)?.controlEpoch,0);
});

test('controller transfer preserves airborne state, ignores stale input, survives reconnect', () => {
  const {room,host,guest} = lobby();
  const seats = room().seats;
  const sim = new AuthoritativeVolleyballSim('ABC123',seats);
  const target = seats.find(s=>s.team==='left' && s.isAi)!;
  const p = sim.players[target.seatIndex];
  Object.assign(p,{ y:220, vy:-97, grounded:false, skillCooldown:4.25 });
  assert.ok(sim.switchPlayer(host,0,target.role));
  assert.equal(sim.switchPlayer(host,0),false);
  assert.deepEqual([p.y,p.vy,p.grounded,p.skillCooldown],[220,-97,false,4.25]);
  assert.equal(sim.submitInput(host,{...neutral,seq:1}),false);
  const frame = {...neutral,seq:2,controlEpoch:1};
  assert.ok(sim.submitInput(host,frame));
  assert.equal(sim.submitInput(host,frame),false);
  assert.equal(sim.getSnapshot().lastProcessedSeqByClient[host],undefined);
  sim.step(dt);
  assert.equal(sim.getSnapshot().lastProcessedSeqByClient[host],2);
  sim.syncSeats(seats.map(s=>s.clientId===host ? {...s,connected:false}:s));
  assert.equal(p.data.isHuman,false);
  sim.syncSeats(seats);
  assert.equal(p.data.isHuman,true);
  assert.equal(sim.getSnapshot().players.filter(n=>n.clientId===host).length,1);
  assert.equal(sim.getSnapshot().players.find(n=>n.clientId===guest)?.team,'right');
});

test('local contact uses authoritative launch without mutating live physics, points or skills', () => {
  const {room,host} = lobby();
  const seats = room().seats;
  const sim = new AuthoritativeVolleyballSim('ABC123',seats,3,'normal',()=>0.5);
  sim.rallyPhase='rally';
  const i=seats.findIndex(s=>s.clientId===host);
  const p=sim.players[i];
  Object.assign(p,{ x:360,y:300,grounded:false,vy:0,skillActiveTimer:0.17 });
  Object.assign(sim.ball,{ x:380,y:200,inPlay:true,active:true });
  const before=sim.getSnapshot(1);
  assert.equal(before.players[i].skillActiveTimer,0.17);
  const preview=AuthoritativeVolleyballSim.previewContact(seats,before,i,sim.ball,p,0,0,'spike',false,null,false);
  assert.ok(preview);
  assert.deepEqual(sim.getSnapshot(1),before);
  assert.equal(sim.drainEvents().length,0);
  assert.ok(sim['triggerPlayerAction'](p,i,0,0,'spike'));
  assert.deepEqual([preview.ball.vx,preview.ball.vy,preview.ball.spin],[sim.ball.vx,sim.ball.vy,sim.ball.spin]);
});

for(const pair of [[0,0],[50,50],[100,100],[150,150],[20,150],[150,20]]) {
  test('two delayed clients converge through match end, RTT '+pair.join('/'), () => {
    const {room,host,guest}=lobby();
    const state=room();
    const sim=new AuthoritativeVolleyballSim(state.roomCode,state.seats,3,'normal',()=>0.5);
    const clients=pair.map(()=>new MultiplayerClient('ws://localhost'));
    const ids=[host,guest];
    const events:NetMatchEvent[][]=[[],[]];
    const pending: Array<()=>void>[]=[];
    const enqueue=(at:number,fn:()=>void)=>(pending[at]??=[]).push(fn);
    const deliver=(t:number)=>{for(const fn of pending[t]??[]) fn(); delete pending[t];};
    clients.forEach((c,i)=>{
      c['handleServerMessage']({type:'room_state',room:{...state,status:'playing'}});
      c.onEvents(es=>events[i].push(...es));
    });
    let t=0;
    for(;t<18000 && !sim.isFinished();t++){
      const tick=t;
      clients.forEach((c,i)=>{
        const delay=Math.round(pair[i]/(2000*dt));
        if(tick%2===0) enqueue(tick+delay,()=>sim.submitInput(ids[i],{...neutral,seq:tick+1,
          spike:tick%46===0,rcv:tick%74===0,jump:tick%98===0,skill:tick%180===0}));
      });
      deliver(t);
      sim.step(dt);
      const batch=sim.drainEvents();
      const snap=t%2===0 || sim.isFinished()?sim.getSnapshot(t*dt*1000):null;
      clients.forEach((c,i)=>{
        if(!batch.length && !snap) return;
        enqueue(t+Math.round(pair[i]/(2000*dt)),()=>{
          const send=(m:ServerMessage)=>c['handleServerMessage'](structuredClone(m));
          if(batch.length){
            const m:ServerMessage={type:'match_events',roomCode:state.roomCode,events:batch};
            send(m); send(m);
          }
          if(snap) send({type:'match_snapshot',snapshot:snap});
        });
      });
      deliver(t);
    }
    for(let i=t;i<=t+10;i++) deliver(i);
    assert.ok(sim.isFinished());
    assert.deepEqual(events[0],events[1]);
    assert.equal(events[0].filter(e=>e.kind==='score').length,sim.rules.leftScore+sim.rules.rightScore);
    assert.equal(events[0].filter(e=>e.kind==='match_end').length,1);
    for(const c of clients){
      const end=c.getState().latestSnapshot!;
      assert.deepEqual(end,sim.getSnapshot(end.serverTime));
      c['handleServerMessage']({type:'match_snapshot',snapshot:{...end,tick:0,leftScore:123}});
      assert.equal(c.getState().latestSnapshot!.leftScore,sim.rules.leftScore);
      c['handleServerMessage']({type:'room_state',room:{...state,status:'lobby'}});
      assert.equal(c.getState().latestSnapshot,null);
      assert.equal(c.interpolator.sample(Date.now()),null);
    }
  });
}

test('missed serve at 2–1 follows offline deuce and rotates the new server once', () => {
  const { room } = lobby();
  const sim = new AuthoritativeVolleyballSim('ABC123', room().seats, 3);
  sim.rules.leftScore = 2;
  sim.rules.rightScore = 1;
  sim.rallyPhase = 'serve_tossed';
  sim.ball.y = CONFIG.court.floorY - 2;
  sim.ball.vy = 200;
  sim.step(dt);
  const score = sim.drainEvents().filter(e => e.kind === 'score');
  assert.equal(score.length, 1);
  assert.equal(sim.rules.targetScore, 4);
  assert.equal(sim.rules.rightServerIndex, 1);
  assert.equal(sim.rules.winner, null);
  sim.step(dt);
  assert.equal(sim.drainEvents().length, 0);
});

test('same-tick receive press/release starts a standing toss and cannot repeat', () => {
  const { room, host } = lobby();
  const sim = new AuthoritativeVolleyballSim('ABC123', room().seats, 3);
  sim.submitInput(host, {...neutral,seq:1,rcv:true});
  sim.submitInput(host, {...neutral,seq:2,rcv:false});
  sim.step(dt);
  assert.equal(sim.rallyPhase, 'serve_tossed');
  assert.equal(sim.getSnapshot().serveType, 'standing');
  assert.equal(sim.getSnapshot().lastProcessedSeqByClient[host], 2);
});

test('receive hits the forearms once but cannot touch behind the player', async () => {
  const {getPlayerHitboxes} = await import('../physics');
  for (const behind of [false,true]) {
    const { room, host } = lobby();
    const sim = new AuthoritativeVolleyballSim('ABC123',room().seats,3,'normal',()=>0.5);
    sim.rallyPhase = 'rally';
    const p = sim.players[0];
    p.x = 250;
    const platform = getPlayerHitboxes(p).receivePlatform;
    Object.assign(sim.ball,{active:true,inPlay:true,x:behind ? p.x-80 : platform.x,y:platform.y,
      lastTouchTeam:'right',vx:0,vy:10,contactLockTimer:0});
    sim.submitInput(host,{...neutral,seq:1,rcv:true});
    for(let i=0;i<5;i++) sim.step(dt);
    const contacts = sim.drainEvents().filter(e=>e.kind==='hit' && e.seatIndex===0);
    assert.equal(contacts.length, behind ? 0 : 1);
  }
});

test('jump charge follows offline timing for 100 different hold lengths', async () => {
  const { stepUniversalJumpCharge } = await import('../jumpController');
  const { room, host } = lobby();
  const seats = room().seats;
  const player = seats.find(s => s.clientId === host)!;
  player.characterId = 'mio';
  for (let frames = 1; frames <= 100; frames++) {
    const sim = new AuthoritativeVolleyballSim('ABC123',seats,3,'normal',()=>0.5);
    sim.rallyPhase = 'rally';
    const local = sim.players[player.seatIndex];
    const reference = { ...local };
    for (let i = 0; i <= frames; i++) {
      // Isolate the charge from AI rallies and floor faults.
      Object.assign(sim.ball, { x: CONFIG.court.netX + 260, y: 120, vx: 0, vy: 0 });
      const held = i < frames;
      const expected = stepUniversalJumpCharge(reference,{
        chargeHeld:held, chargeJustPressed:i===0, chargeJustReleased:!held, dt,
      });
      sim.submitInput(host,{...neutral,seq:i+1,jump:held});
      sim.step(dt);
      assert.equal(local.grounded, !expected.shouldLaunch, 'hold ticks '+frames+' step '+i);
      assert.equal(local.jumpChargeRatio, expected.ratio);
      assert.equal(!!local.jumpChargePeakBoom, expected.launchedBoomJump);
    }
  }
});

test('online AI must meet the ball with its hands and cannot rearm mid-jump', () => {
  for (const hitHands of [false, true]) {
    const { room } = lobby();
    const sim = new AuthoritativeVolleyballSim('ABC123', room().seats, 3, 'normal', () => 0.5);
    const blocker = sim.players.find(p => p.data.team === 'right' && !p.data.isHuman)!;
    sim.rallyPhase = 'rally';
    Object.assign(blocker, { x: 690, y: 410, vy: -390, grounded: false, facing: -1 });
    sim['ai'].updatePlayerAI = player => ({
      moveDir: 0, wantsJump: false, wantsDive: false, wantsSkill: false,
      actionType: player === blocker ? 'BLOCK' : null, attackType: 'open',
      setStyle: 'open', aimXBias: 0, aimYBias: 0, grade: 'GOOD',
    });
    const box = getBlockHitbox(blocker);
    Object.assign(sim.ball, { inPlay: true, lastTouchTeam: 'left', vx: 500, vy: 0,
      x: hitHands ? box.x + box.width / 2 : blocker.x + 75,
      y: hitHands ? box.y + box.height / 2 : blocker.y - 68 });
    sim.step(dt);
    assert.equal(sim.drainEvents().filter(e => e.kind === 'block').length, hitHands ? 1 : 0);
    for (let i = 0; i < Math.ceil(CONFIG.block.activeDuration / dt) + 2; i++) {
      Object.assign(sim.ball, { x: 360, y: 230, vx: 10, vy: 0 });
      sim.step(dt);
    }
    assert.equal(blocker.grounded, false);
    assert.equal(getBlockHitbox(blocker).active, false);
  }
});

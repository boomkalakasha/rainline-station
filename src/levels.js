/* All positions are in world pixels. Entity y anchors are at the pads/feet. */
(() => {
  'use strict';
  const deck = (x, y, w, kind = 'stone', gate) => ({ x, y, w, h: kind === 'net' ? 10 : 20, kind, gate });
  const plate = (id, x, y, w, label, auxiliary = false) => ({ id, x, y, w, label, auxiliary });
  const ladder = (x, y, topX, topY, gate) => ({ x, y, topX, topY, gate });
  window.RainLevels = [
    {
      id: 'raindock', title: '雨棚候车台', stationName: '候车台', width: 1260, height: 540,
      objective: '送一只猫跃上黄铜踏板，放下断桥，全员到达检票门。',
      hint: '按 3 选 Boss，面向左按 K 接招；按 1 切回 Goldie，按 J 把它送过沟。',
      spawns: [[270, 412, 1], [201, 412, 1], [346, 412, -1]],
      platforms: [deck(0, 412, 418), deck(623, 412, 637), deck(417, 412, 207, 'bridge', 'bridge'), deck(404, 503, 234, 'net')],
      plates: [plate('signal', 626, 412, 191, '放桥踏板')],
      crates: [{ x: 118, y: 412, w: 32, h: 27 }],
      ladders: [ladder(429, 503, 395, 412), ladder(604, 503, 395, 412)],
      switches: [], hazards: [], exit: { x: 1020, y: 412, w: 220 },
      signs: [{x:263,y:337,text:'接力起跳线'},{x:710,y:330,text:'放桥踏板'},{x:1135,y:327,text:'检票口'}]
    },
    {
      id: 'ticketbay', title: '检票夹层', stationName: '检票槽', width: 1280, height: 540,
      objective: '由 Bailey 穿过低槽拉闸，或借力抓上雨棚打开捷径。',
      hint: '按 2 选 Bailey。从左台向右走下夹层，在低槽口朝右按 J 滑铲；到绿手闸旁按 E。',
      spawns: [[205,370,1],[259,370,1],[139,370,1]],
      platforms: [deck(0,370,375),deck(745,370,535),deck(293,466,511,'tunnel'),deck(375,370,370,'bridge','bridge'),deck(489,278,205,'ledge')],
      wall: {x:480,y:280,w:99,h:161,kind:'grille'},
      switches: [{id:'service',x:639,y:466,label:'维修手闸'},{id:'canopy',x:582,y:278,label:'雨棚手闸'}],
      ladders: [ladder(322,466,329,370),ladder(685,466,687,370,'bridge'),ladder(663,370,660,278,'bridge')],
      crates: [], plates: [], hazards: [{type:'scanner',x:823,y:370,w:86,travel:74,period:4.5}],
      reservation:{x:970,y:370},exit:{x:1040,y:370,w:225},
      signs: [{x:304,y:298,text:'夹层入口 ↓'},{x:525,y:222,text:'雨棚捷径'},{x:633,y:422,text:'检修闸'},{x:970,y:295,text:'加时检票线'}]
    },
    {
      id:'lastcar',title:'双月台 · 末班车',stationName:'双月台',width:1520,height:540,
      objective:'两只猫分别落上左右踏板，锁定登车桥。三猫带芯片登车。',
      hint:'Boss 居中：Goldie 朝右接招，Bailey 朝左接招，然后切 Boss 按 J 发声浪。',
      spawns:[[635,392,1],[765,392,-1],[700,392,1]],
      platforms:[deck(0,392,408),deck(570,392,260),deck(992,392,528),deck(0,504,1244,'tunnel'),deck(1332,504,188,'tunnel'),deck(408,392,162,'bridge','bridge'),deck(830,392,162,'bridge','bridge')],
      plates:[plate('left',250,392,155,'左踏板'),plate('right',995,392,155,'右踏板'),plate('auxL',354,504,130,'左配重轨',true),plate('auxR',982,504,134,'右配重轨',true)],
      ladders:[ladder(340,504,350,392),ladder(623,504,640,392),ladder(790,504,790,392),ladder(1180,504,1190,392)],
      crates:[{x:534,y:504,w:38,h:33},{x:921,y:504,w:38,h:33}],switches:[],
      hazards:[{type:'scanner',x:1182,y:392,w:72,travel:46,period:4.2}],
      exit:{x:1283,y:392,w:222},firstTrainSeconds:65,
      signs:[{x:327,y:322,text:'左侧锁扣'},{x:705,y:308,text:'声浪接力位'},{x:1057,y:323,text:'右侧锁扣'},{x:1370,y:309,text:'末班维修车'},{x:1220,y:474,text:'↓ 检修缺口'}]
    }
  ];
})();

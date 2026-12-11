'use strict';
const {randomUUID} = require('node:crypto');

const BOARD_SIZE = 9;
const INVITE_MS = 20_000;
const TURN_MS = 45_000;
const RECONNECT_MS = 15_000;
const RESULT_MS = 6_000;
const hands = ['rock', 'paper', 'scissors'];
const terminal = duel => duel.phase === 'finished' || duel.phase === 'cancelled';

class GameError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}
function requirePlay(condition, code, message) {
  if (!condition) throw new GameError(code, message);
}

function lineOfFive(board, x, y, seat) {
  for (const [dx, dy] of [[1,0],[0,1],[1,1],[1,-1]]) {
    let length = 1;
    for (const sign of [-1,1]) {
      let col = x + sign * dx, row = y + sign * dy;
      while (col >= 0 && row >= 0 && col < BOARD_SIZE && row < BOARD_SIZE &&
             board[row * BOARD_SIZE + col] === seat) {
        length++;
        col += sign * dx;
        row += sign * dy;
      }
    }
    if (length >= 5) return true;
  }
  return false;
}

class Duel {
  constructor(challenger, challenged, now) {
    this.id = randomUUID();
    this.players = [challenger, challenged];
    this.phase = 'invite';
    this.chooser = challenged;
    this.score = [0, 0];
    this.round = 1;
    this.game = null;
    this.board = null;
    this.turn = null;
    this.hands = new Map();
    this.last = null;
    this.winner = null;
    this.reason = '';
    this.deadline = now + INVITE_MS;
    this.paused = false;
    this.remaining = 0;
    this.awayDeadline = 0;
    this.reconnectBudget = RECONNECT_MS;
    this.cancelVotes = new Set();
  }
  get active() { return this.phase === 'choose' || this.phase === 'play'; }
  view() {
    return {id:this.id, phase:this.phase, players:this.players, score:this.score,
      chooser:this.chooser, round:this.round, game:this.game, turn:this.turn,
      board:this.board, submitted:[...this.hands.keys()], cancelVotes:[...this.cancelVotes],
      deadline:this.deadline, paused:this.paused, last:this.last, winner:this.winner, reason:this.reason};
  }
  cancel(reason, now) {
    if (terminal(this)) return;
    this.phase = 'cancelled';
    this.reason = reason;
    this.deadline = now + RESULT_MS;
    this.paused = false;
    this.hands.clear();
    this.cancelVotes.clear();
  }
  requestCancel(seat, now) {
    if (this.phase === 'invite') {
      requirePlay(seat === this.players[0], 'bad-cancel', '只有发起挑战的队友可以撤回邀请。');
      this.cancel('发起方撤回了挑战', now);
      return;
    }
    requirePlay(this.active && this.players.includes(seat), 'stale-duel', '该挑战已结束或不属于你。');
    this.cancelVotes.add(seat);
    if (this.cancelVotes.size === 2) this.cancel('双方同意取消本场对决', now);
  }
  maintain(now, connected) {
    if (terminal(this)) return;
    if (this.paused) {
      if (now >= this.awayDeadline) { this.cancel('重连超时', now); return; }
      if (this.players.every(seat => connected(seat))) {
        this.paused = false;
        this.reconnectBudget = this.awayDeadline - now;
        this.deadline = now + this.remaining;
      }
      return;
    }
    if (now >= this.deadline) { this.cancel(this.phase === 'invite' ? '邀请已过期' : '回合超时', now); return; }
    if (!this.players.every(seat => connected(seat))) {
      if (this.phase === 'invite') { this.cancel('队友离线', now); return; }
      this.remaining = this.deadline - now;
      this.paused = true;
      this.awayDeadline = now + this.reconnectBudget;
      this.deadline = this.awayDeadline;
    }
  }
  answer(seat, accept, now) {
    requirePlay(this.phase === 'invite' && seat === this.players[1] && typeof accept === 'boolean',
      'bad-invite', '邀请已失效或不属于你。');
    if (!accept) { this.cancel('对方婉拒了挑战', now); return; }
    this.phase = 'choose';
    this.deadline = now + TURN_MS;
  }
  choose(seat, round, game, now) {
    requirePlay(!this.paused && this.phase === 'choose' && seat === this.chooser && round === this.round &&
      (game === 'rps' || game === 'gomoku'), 'bad-choice', '请等待轮到你选择项目。');
    this.game = game;
    this.beginRound(now);
  }
  beginRound(now) {
    this.phase = 'play';
    this.deadline = now + TURN_MS;
    this.hands.clear();
    this.board = this.game === 'gomoku' ? Array(BOARD_SIZE ** 2).fill(-1) : null;
    this.turn = this.game === 'gomoku' ? this.chooser : null;
  }
  endRound(winner, now) {
    const moves = this.game === 'rps' ? this.players.map(seat => this.hands.get(seat)) : undefined;
    this.last = {round:this.round, game:this.game, winner, ...(moves ? {moves} : {})};
    this.hands.clear();
    this.cancelVotes.clear();
    this.turn = null;
    if (winner === null) {
      this.round++;
      this.beginRound(now);
      return;
    }
    const index = this.players.indexOf(winner);
    this.score[index]++;
    if (this.score[index] === 2) {
      this.winner = winner;
      this.phase = 'finished';
      this.deadline = now + RESULT_MS;
      return;
    }
    this.chooser = this.players[1 - index];
    this.round++;
    this.phase = 'choose';
    this.game = null;
    this.board = null;
    this.deadline = now + TURN_MS;
  }
  move(seat, round, move, now) {
    requirePlay(this.players.includes(seat) && !this.paused && this.phase === 'play' && round === this.round,
      'bad-round', '这手操作对应的回合已经结束。');
    if (this.game === 'rps') {
      requirePlay(hands.includes(move) && !this.hands.has(seat), 'bad-hand', '本轮每人只能锁定一次出拳。');
      this.hands.set(seat, move);
      if (this.hands.size === 2) {
        const [a,b] = this.players.map(id => hands.indexOf(this.hands.get(id)));
        this.endRound(a === b ? null : this.players[(a - b + 3) % 3 === 1 ? 0 : 1], now);
      }
      return;
    }
    requirePlay(this.turn === seat && Number.isInteger(move?.x) && Number.isInteger(move?.y) &&
      move.x >= 0 && move.x < BOARD_SIZE && move.y >= 0 && move.y < BOARD_SIZE,
      'bad-stone', '请在自己的回合选择棋盘中的空格。');
    const pos = move.y * BOARD_SIZE + move.x;
    requirePlay(this.board[pos] === -1, 'occupied', '此处已有棋子。');
    this.board[pos] = seat;
    if (lineOfFive(this.board, move.x, move.y, seat)) this.endRound(seat, now);
    else if (!this.board.includes(-1)) this.endRound(null, now);
    else {
      this.turn = this.players.find(id => id !== seat);
      this.deadline = now + TURN_MS;
    }
  }
}

module.exports = {Duel, GameError, requirePlay, terminal, BOARD_SIZE, RECONNECT_MS, RESULT_MS, TURN_MS, INVITE_MS};

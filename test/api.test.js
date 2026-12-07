const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createClient } = require('../services/api');
const { createApp } = require('../../inglisc-be/server');

test('frontend API sends a message and reports validation errors', async () => {
  const app = createApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const api = createClient(`http://127.0.0.1:${server.address().port}`);
  try {
    assert.deepEqual(await api.sendMessage('Ciao!\nUna proposta'), { ok: true });
    assert.equal(app.locals.store.messages()[0].message, 'Ciao!\nUna proposta');
    await assert.rejects(api.sendMessage(' '), { code: 'INVALID_INPUT' });
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('frontend API client plays three rounds, rematches and leaves', async () => {
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const api = createClient(`http://127.0.0.1:${server.address().port}`);
  try {
    const host = await api.create('Ada', 6);
    assert.equal((await api.activeUsers()).activeUsers >= 1, true);
    assert.equal((await api.coffeeCount()).coffeeCount, 0);
    assert.equal((await api.offerCoffee()).coffeeCount, 1);
    assert.equal((await api.coffeeCount()).coffeeCount, 1);
    assert.equal((await api.openLobbies()).lobbies[0].creatorNickname, 'Ada');
    assert.equal((await api.openLobbies()).lobbies[0].roundCount, 6);
    assert.equal((await api.openLobbies()).lobbies[0].participantCount, 1);
    assert.equal((await api.openLobbies()).lobbies[0].joinable, true);
    const code = host.snapshot.code;
    const bob = await api.join(code.toLowerCase(), 'Bob');
    assert.equal((await api.openLobbies()).lobbies[0].participantCount, 2);
    const cat = await api.join(code, 'Cat');
    assert.equal((await api.openLobbies()).lobbies[0].participantCount, 3);
    assert.equal((await api.openLobbies()).lobbies[0].joinable, false);
    const players = [host, bob, cat].map(p => ({ token: p.token, code, id: p.playerId }));
    await assert.rejects(api.join(code, 'Dan'), { code: 'ROOM_FULL' });
    assert.equal(host.snapshot.roundCount, 6);
    await api.action(players[0], 'start');
    const playingLobby = (await api.openLobbies()).lobbies[0];
    assert.equal(playingLobby.isInProgress, true);
    assert.equal(playingLobby.joinable, false);
    assert.deepEqual(playingLobby.participantNames, ['Ada', 'Bob', 'Cat']);
    for (let round = 0; round < 6; round++) {
      const master = players[round % 3];
      const guessers = players.filter(p => p !== master);
      let state = (await api.snapshot(master)).snapshot;
      assert.equal(state.phase, 'setup');
      assert.equal(state.round.wordmasterId, master.id);
      await api.action(master, 'setup', { prompt: `gatto ${round}`, options: ['cat', 'dog', 'bird', 'fish', 'horse'], correctIndex: 0 });
      state = (await api.snapshot(guessers[0])).snapshot;
      assert.equal(state.round.result, null);
      assert.equal(JSON.stringify(state.round).includes('correctOptionId'), false);
      const catId = state.round.options.find(o => o.text === 'cat').id;
      const dogId = state.round.options.find(o => o.text === 'dog').id;
      const chosenOption = player => player.id === players[0].id ? catId : dogId;
      await api.action(guessers[0], 'initial-choice', { optionId: chosenOption(guessers[0]) });
      assert.deepEqual((await api.snapshot(guessers[1])).snapshot.round.initialChoices, []);
      await api.action(guessers[1], 'initial-choice', { optionId: chosenOption(guessers[1]) });
      assert.equal((await api.snapshot(master)).snapshot.round.initialChoices.length, 2);
      await assert.rejects(api.action(master, 'discard', { optionId: catId }), { code: 'INVALID_DISCARD' });
      const horseId = state.round.options.find(o => o.text === 'horse').id;
      await api.action(master, 'discard', { optionId: horseId });
      await assert.rejects(api.action(guessers[0], 'confirm', { optionId: horseId }), { code: 'INVALID_OPTION' });
      await api.action(guessers[0], 'confirm', { optionId: chosenOption(guessers[0]) });
      await api.action(guessers[1], 'confirm', { optionId: chosenOption(guessers[1]) });
      state = (await api.snapshot(players[0])).snapshot;
      assert.equal(state.phase, 'round-result');
      assert.equal(state.round.result.correctOptionId, catId);
      assert.deepEqual(state.round.result.guesses.map(g => g.points).sort(), master.id === players[0].id ? [0, 0] : [0, 3]);
      await api.action(players[0], 'advance');
    }
    assert.equal((await api.snapshot(players[0])).snapshot.phase, 'game-result');
    await api.action(players[0], 'rematch');
    assert.equal((await api.snapshot(players[0])).snapshot.phase, 'setup');
    await api.action(players[1], 'leave');
    const waiting = (await api.snapshot(players[0])).snapshot;
    assert.equal(waiting.phase, 'waiting');
    assert.equal(waiting.lastEvent.type, 'game_aborted');
    assert.ok(waiting.players.every(p => p.score === 0));
    await assert.rejects(api.snapshot(players[1]), { code: 'UNAUTHORIZED' });
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('frontend API host can add and remove lobby bots', async () => {
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const api = createClient(`http://127.0.0.1:${server.address().port}`);
  try {
    const host = await api.create('Ada');
    const session = { ...host, code: host.snapshot.code };
    let response = await api.action(session, 'add-bot');
    const bot = response.snapshot.players.find(player => player.isBot);
    assert.ok(bot);
    assert.equal(bot.token, undefined);
    assert.deepEqual((await api.openLobbies()).lobbies[0].participantNames, ['Ada', `${bot.nickname} (bot)`]);
    response = await api.action(session, 'set-bot-difficulty', { playerId: bot.id, difficulty: 'difficile' });
    assert.equal(response.snapshot.players.find(player => player.id === bot.id).botDifficulty, 'difficile');
    response = await api.action(session, 'remove-bot', { playerId: bot.id });
    assert.equal(response.snapshot.players.some(player => player.isBot), false);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('configuration and network errors do not expose credentials', async () => {
  await assert.rejects(createClient('').create('a'), { code: 'CONFIG' });
  await assert.rejects(createClient('http://127.0.0.1:1', { healthRetryMs: 0, healthTimeoutMs: 1, healthMaxWaitMs: 1 }).snapshot({ code: 'ABC234', token: 'secret' }), error => error.code === 'SERVER_UNAVAILABLE' && !error.message.includes('secret'));
});

test('API requests wait for a shared health check and expose the waking state', async () => {
  const paths = [];
  const healthHeaders = [];
  const wakeStates = [];
  let healthChecks = 0;
  const client = createClient('https://backend.example', {
    fetchImpl: async (url, options) => {
      const path = new URL(url).pathname;
      paths.push(path);
      if (path === '/health') {
        healthHeaders.push(options.headers);
        healthChecks++;
        return healthChecks === 1
          ? { ok: false, status: 503, json: async () => ({}) }
          : { ok: true, status: 200, json: async () => ({ status: 'ok' }) };
      }
      return { ok: true, status: 200, json: async () => ({ lobbies: [] }) };
    },
    healthRetryMs: 0,
    healthTimeoutMs: 100,
    healthMaxWaitMs: 1000,
    healthCacheMs: 60000,
  });
  const unsubscribe = client.subscribeWake(waking => wakeStates.push(waking));

  const [lobbies, users] = await Promise.all([client.openLobbies(), client.activeUsers()]);

  assert.deepEqual(lobbies.lobbies, []);
  assert.deepEqual(users.lobbies, []);
  assert.equal(healthChecks, 2);
  assert.deepEqual(healthHeaders, [undefined, undefined]);
  assert.equal(paths.filter(path => path === '/lobbies').length, 1);
  assert.equal(paths.filter(path => path === '/active').length, 1);
  assert.deepEqual(wakeStates, [false, true, false]);
  unsubscribe();
});

test('live game subscription authenticates without putting the token in the URL', () => {
  const OriginalWebSocket = globalThis.WebSocket;
  const sockets = [];
  globalThis.WebSocket = class {
    constructor(url, protocols) { this.url = url; this.protocols = protocols; sockets.push(this); }
    close() { this.closed = true; }
  };
  try {
    const snapshots = [];
    const unsubscribe = createClient('https://backend.example').subscribe(
      { code: 'abc234', token: 'private-token' },
      snapshot => snapshots.push(snapshot),
    );
    assert.equal(new URL(sockets[0].url).protocol, 'wss:');
    assert.equal(new URL(sockets[0].url).searchParams.get('code'), 'ABC234');
    assert.equal(sockets[0].url.includes('private-token'), false);
    assert.deepEqual(sockets[0].protocols, ['inglisc-live', 'token.private-token']);
    sockets[0].onmessage({ data: JSON.stringify({ type: 'snapshot', snapshot: { rev: 3 } }) });
    assert.deepEqual(snapshots, [{ rev: 3 }]);
    unsubscribe();
    assert.equal(sockets[0].closed, true);
  } finally {
    if (OriginalWebSocket) globalThis.WebSocket = OriginalWebSocket;
    else delete globalThis.WebSocket;
  }
});
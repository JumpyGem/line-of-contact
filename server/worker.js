// Line of Contact web server (one Cloudflare Worker, free plan)
//  1. Serves the game as a website from the game/ folder, so people can play in a browser without downloading.
//  2. /peerjs: the game's own connection server. It introduces players' games to each other (it speaks the
//     PeerJS signalling protocol) and makes sure only one player online holds each username.
//     After the introduction, game traffic goes straight between players; it does not pass through here.
//  3. /relay: IP hiding. Players' games each keep one connection to this Worker and all game and voice traffic
//     is passed on through it, so players only ever see Cloudflare's address, never each other's IP.
import { DurableObject } from 'cloudflare:workers';

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$/;
const FORWARD = new Set(['OFFER', 'ANSWER', 'CANDIDATE', 'LEAVE', 'EXPIRE']);
const STALE_MS = 20000; // a connection that hasn't been heard from in this long is treated as gone

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/peerjs' || url.pathname === '/peerjs/' || url.pathname === '/relay') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      const id = url.searchParams.get('id') || '', token = url.searchParams.get('token') || '';
      if (!ID_RE.test(id) || !token || token.length > 64) return new Response('Bad id', { status: 400 });
      return env.SIGNAL.get(env.SIGNAL.idFromName('main')).fetch(req);
    }
    if (url.pathname === '/health') return new Response('ok', { headers: { 'Cache-Control': 'no-store' } });
    return env.ASSETS.fetch(req);
  }
};

export class Signal extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // answer keep-alives without waking up, and remember when each connection last sent one
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"type":"HEARTBEAT"}', '{"type":"HEARTBEAT"}'));
  }
  seen(ws) {
    const a = ws.deserializeAttachment() || {}, hb = this.ctx.getWebSocketAutoResponseTimestamp(ws);
    return Math.max(a.t || 0, hb ? hb.getTime() : 0);
  }
  live(id) {
    const now = Date.now();
    return this.ctx.getWebSockets(id).filter(w => {
      if (now - this.seen(w) < STALE_MS) return true;
      try { w.close(1001, 'timed out'); } catch (e) {}
      return false;
    });
  }
  async fetch(req) {
    const url = new URL(req.url), id = url.searchParams.get('id'), token = url.searchParams.get('token');
    const relay = url.pathname === '/relay';
    const [client, server] = Object.values(new WebSocketPair());
    const holders = this.live(id);
    if (holders.some(w => (w.deserializeAttachment() || {}).token !== token)) {
      // someone else is online with this id (a username or player id): refuse, like the PeerJS server does
      server.accept();
      server.send(JSON.stringify(relay ? { k: 'taken' } : { type: 'ID-TAKEN', payload: { msg: 'ID is taken' } }));
      server.close(1008, 'ID is taken');
      return new Response(null, { status: 101, webSocket: client });
    }
    for (const w of holders) { try { w.close(1000, 'reconnected'); } catch (e) {} } // same player reconnecting
    this.ctx.acceptWebSocket(server, [id]);
    server.serializeAttachment({ id, token, t: Date.now(), relay });
    server.send(JSON.stringify(relay ? { k: 'open' } : { type: 'OPEN' }));
    return new Response(null, { status: 101, webSocket: client });
  }
  // relay: pass each message on to the player it's addressed to, grouped so each player gets one frame
  relayMsgs(ws, a, m) {
    const list = Array.isArray(m.b) ? m.b.slice(0, 256) : [m], out = new Map();
    for (const x of list) {
      if (!x || typeof x !== 'object' || typeof x.to !== 'string' || !ID_RE.test(x.to) || typeof x.k !== 'string') continue;
      let g = out.get(x.to); if (!g) out.set(x.to, g = []);
      g.push({ f: a.id, c: x.c, k: x.k, d: x.d });
    }
    for (const [to, g] of out) {
      const w = this.live(to).filter(v => (v.deserializeAttachment() || {}).relay).pop();
      if (w) { try { w.send(JSON.stringify(g.length === 1 ? g[0] : { b: g })); continue; } catch (e) {} }
      // nobody there: tell the sender, but only for new connections and calls
      for (const x of g) if (x.k === 'conn' || x.k === 'call') { try { ws.send(JSON.stringify({ k: 'x', f: to, c: x.c })); } catch (e) {} }
    }
  }
  async webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > 262144) return;
    let m; try { m = JSON.parse(msg); } catch (e) { return; }
    const a = ws.deserializeAttachment(); if (!a || !m || typeof m !== 'object') return;
    a.t = Date.now(); ws.serializeAttachment(a);
    if (a.relay) return this.relayMsgs(ws, a, m);
    if (msg.length > 65536 || !FORWARD.has(m.type) || typeof m.dst !== 'string' || !ID_RE.test(m.dst)) return;
    const to = this.live(m.dst).filter(v => !(v.deserializeAttachment() || {}).relay).pop();
    if (to) { try { to.send(JSON.stringify({ type: m.type, src: a.id, dst: m.dst, payload: m.payload })); return; } catch (e) {} }
    if (m.type === 'OFFER') ws.send(JSON.stringify({ type: 'EXPIRE', src: m.dst, dst: a.id })); // nobody there
  }
  async webSocketClose(ws, code) { try { ws.close(code === 1005 ? 1000 : code, 'bye'); } catch (e) {} }
  async webSocketError(ws) { try { ws.close(1011, 'error'); } catch (e) {} }
}

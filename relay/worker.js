// Line of Contact relay helper (Cloudflare Worker).
// Hands the game short-lived passwords for Cloudflare's TURN relay, so players only ever
// see the relay's address and never each other's home IP. The secret API token stays here.
//
// Settings → Variables and Secrets on this Worker:
//   TURN_KEY_ID         (Text)   the TURN key's ID
//   TURN_KEY_API_TOKEN  (Secret) the TURN key's API token
export default {
  async fetch(req, env) {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    const { pathname } = new URL(req.url);
    if (pathname === '/') return json({ ok: true, service: 'line-of-contact relay' });
    if (pathname !== '/ice') return json({ error: 'not found' }, 404);
    if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return json({ error: 'TURN_KEY_ID or TURN_KEY_API_TOKEN is not set on this Worker' }, 500);
    const base = `https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials`;
    const ask = path => fetch(`${base}/${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: 43200 }) // passwords last 12 hours
    });
    let r = await ask('generate-ice-servers');
    if (r.status === 404) r = await ask('generate');
    if (!r.ok) return json({ error: 'Cloudflare TURN refused the request', status: r.status }, 502);
    const j = await r.json();
    let ice = j.iceServers;
    if (!Array.isArray(ice)) ice = [ice];
    return json({ iceServers: ice });
  }
};

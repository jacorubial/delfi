// Función "avisos": manda las notificaciones del BeReal a los celulares.
// No tiene claves escritas: las genera sola y las guarda en la tabla "privado", que solo ella puede leer.
const URL_SB = Deno.env.get('SUPABASE_URL')!;
const PAGINA = 'https://jacorubial.github.io/delfi/';
const LLAVE = (() => {
  try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); if (k.default) return k.default as string; } catch { /* sigue con la otra */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
})();
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-clave', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const responde = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function db(ruta: string, init: RequestInit = {}) {
  const h: Record<string, string> = { apikey: LLAVE, 'Content-Type': 'application/json', ...(init.headers as Record<string, string>) };
  if (!LLAVE.startsWith('sb_')) h.Authorization = 'Bearer ' + LLAVE;
  const r = await fetch(`${URL_SB}/rest/v1/${ruta}`, { ...init, headers: h });
  if (!r.ok) throw Error(`base ${r.status}: ${await r.text()}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}

/* ---------- Web Push (RFC 8291 y 8292) ---------- */
type B = Uint8Array<ArrayBuffer>;
const txt = (s: string) => new TextEncoder().encode(s) as B;
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const de64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)) as B;
const une = (...p: Uint8Array[]) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o as B; };
async function hkdf(salt: B, ikm: B, info: B, n: number) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, n * 8)) as B;
}
type Vapid = { pub: string; jwk: JsonWebKey };
async function vapid(): Promise<Vapid> {
  const lee = async () => (await db('privado?clave=eq.vapid&select=valor'))[0]?.valor;
  let v = await lee();
  if (!v) {
    const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const nueva = { pub: b64(new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey))), jwk: await crypto.subtle.exportKey('jwk', k.privateKey) };
    await db('privado?on_conflict=clave', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ clave: 'vapid', valor: JSON.stringify(nueva) }) });
    v = await lee();
  }
  return JSON.parse(v);
}
async function empujar(sub: { endpoint: string; keys: { p256dh: string; auth: string } }, msg: unknown, v: Vapid) {
  const dest = new URL(sub.endpoint); if (dest.protocol !== 'https:') return 0;
  const suya = de64(sub.keys.p256dh), par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const mia = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)) as B;
  const ella = await crypto.subtle.importKey('raw', suya, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: ella }, par.privateKey, 256)) as B;
  const ikm = await hkdf(de64(sub.keys.auth), ecdh, une(txt('WebPush: info\0'), suya, mia), 32), salt = crypto.getRandomValues(new Uint8Array(16)) as B;
  const cek = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, txt('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, ikm, txt('Content-Encoding: nonce\0'), 12);
  const cif = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cek, une(txt(JSON.stringify(msg)), new Uint8Array([2]))));
  const cuerpo = une(salt, new Uint8Array([0, 0, 16, 0, 65]), mia, cif);
  const jwt = b64(txt('{"typ":"JWT","alg":"ES256"}')) + '.' + b64(txt(JSON.stringify({ aud: dest.origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: PAGINA })));
  const priv = await crypto.subtle.importKey('jwk', v.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const firma = b64(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, priv, txt(jwt))));
  const r = await fetch(dest, { method: 'POST', body: cuerpo, headers: { Authorization: `vapid t=${jwt}.${firma}, k=${v.pub}`, 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '14400', Urgency: 'high' } });
  if (!r.ok) console.log('aviso rechazado', dest.host, r.status, await r.text()); else await r.body?.cancel();
  return r.status;
}
async function avisar(filtro: (de: string) => boolean, msg: unknown) {
  const v = await vapid(), subs = (await db('items?kind=eq.push&select=id,data')).filter((x: { data: { de: string } }) => filtro(x.data.de));
  let enviados = 0;
  await Promise.all(subs.map(async (x: { id: string; data: { sub: Parameters<typeof empujar>[0] } }) => {
    try { const s = await empujar(x.data.sub, msg, v); if (s >= 200 && s < 300) enviados++; if (s === 404 || s === 410) await db('items?id=eq.' + encodeURIComponent(x.id), { method: 'DELETE' }); } catch (e) { console.error(e); }
  }));
  return { celulares: subs.length, enviados };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const { accion, emoji, quien } = await req.json().catch(() => ({}));
    if (accion === 'momento') { // lo llama la base de datos, una vez por día
      const c = (await db('privado?clave=eq.cron&select=valor'))[0]?.valor;
      if (!c || req.headers.get('x-clave') !== c) return responde({ error: 'no autorizado' }, 401);
      return responde(await avisar(() => true, { t: '¡Es hora del BeReal!', x: 'Tenés 2 minutos para mostrar qué estás haciendo.', tag: 'momento' }));
    }
    // el resto lo llama la página: tiene que ser uno de los dos
    const u = await fetch(`${URL_SB}/auth/v1/user`, { headers: { apikey: LLAVE, Authorization: req.headers.get('Authorization') || '' } });
    if (!u.ok) { await u.body?.cancel(); return responde({ error: 'no autorizado' }, 401); }
    const cuenta = (await db('miembros?select=nombre&user_id=eq.' + (await u.json()).id))[0]?.nombre;
    if (!cuenta) return responde({ error: 'no autorizado' }, 403);
    const yo = quien === 'Jaco' || quien === 'Delfi' ? quien : cuenta; // los dos pueden usar la misma cuenta
    if (accion === 'clave') return responde({ clave: (await vapid()).pub, version: 2 });
    if (accion === 'probar') return responde(await avisar((d) => d === yo, { t: '¡Funciona!', x: 'Así te van a llegar los avisos del BeReal.', tag: 'prueba' }));
    if (accion === 'mande') return responde(await avisar((d) => d !== yo, { t: `${yo} mandó su BeReal`, x: 'Entrá a ver qué está haciendo.', tag: 'foto' }));
    if (accion === 'reaccion') return responde(await avisar((d) => d !== yo, { t: `${yo} reaccionó a tu BeReal ${String(emoji || '').slice(0, 8)}`, x: 'Tocá para verlo.', tag: 'reaccion' }));
    return responde({ error: 'acción desconocida' }, 400);
  } catch (e) { console.error(e); return responde({ error: 'falló el aviso' }, 500); }
});

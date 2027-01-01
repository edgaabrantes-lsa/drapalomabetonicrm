// Comparação de hashes de tamanho fixo, sem aceitar chave ausente.
export async function validWebhookToken(expected, received) {
  if (typeof expected !== 'string' || typeof received !== 'string' || !expected || !received || received.length > 1024) return false;
  const enc = new TextEncoder();
  const [a,b] = await Promise.all([expected,received].map(v=>crypto.subtle.digest('SHA-256',enc.encode(v))));
  const x=new Uint8Array(a),y=new Uint8Array(b);
  let diff=0;
  for(let i=0;i<x.length;i++)diff|=x[i]^y[i];
  return diff===0;
}
export function safeProviderId(v){
  return typeof v==='string' && /^[A-Za-z0-9_-]{1,160}$/.test(v);
}

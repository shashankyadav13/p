import { createHmac } from 'node:crypto';

const json = (status, payload, origin) => new Response(JSON.stringify(payload), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...(origin ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin' } : {}) }
});

export default async (request, context) => {
  const origin = request.headers.get('origin');
  const allowed = process.env.ALLOWED_ORIGIN;
  if (!allowed || !origin || origin !== allowed) return json(403, {error:'Request not permitted.'});
  if (request.method === 'OPTIONS') return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'}});
  if (request.method !== 'POST') return json(405, {error:'Method not allowed.'},origin);
  const respond = (status,payload) => json(status,payload,origin);
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().startsWith('application/json')) return respond(415, {error:'Invalid request.'});
  const {RESEND_API_KEY, WISH_TO_EMAIL, WISH_FROM_EMAIL, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, RATE_LIMIT_SECRET} = process.env;
  if (![RESEND_API_KEY,WISH_TO_EMAIL,WISH_FROM_EMAIL,UPSTASH_REDIS_REST_URL,UPSTASH_REDIS_REST_TOKEN,RATE_LIMIT_SECRET].every(Boolean)) return respond(503,{error:'Wish delivery is not configured yet. Please try again later.'});
  if (!context.ip) return respond(503,{error:'Wish delivery is temporarily unavailable. Please try again later.'});
  let payload;
  try { const text=await request.text(); if(text.length>6000)return respond(413,{error:'That wish is too long.'}); payload=JSON.parse(text); }
  catch { return respond(400,{error:'Please check your wish and try again.'}); }
  if (!payload || typeof payload.wish !== 'string' || (payload.website && typeof payload.website !== 'string')) return respond(400,{error:'Please check your wish and try again.'});
  // Ignore invisible control characters; preserve line breaks and ordinary Unicode.
  const wish=payload.wish.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,'').trim();
  if (!wish || wish.length>2000) return respond(400,{error:'Please write a wish of up to 2,000 characters.'});
  // Do not make automated submissions observable to the sender.
  if (payload.website) return respond(200,{ok:true});
  const ipHash=createHmac('sha256',RATE_LIMIT_SECRET).update(context.ip).digest('hex');
  const script="local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],3600) end; return n";
  try {
    const rate=await fetch(UPSTASH_REDIS_REST_URL,{method:'POST',headers:{Authorization:`Bearer ${UPSTASH_REDIS_REST_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify(['EVAL',script,1,`wish:${ipHash}`])});
    if(!rate.ok) throw new Error('Rate limiter unavailable');const data=await rate.json();if(typeof data.result!=='number')throw new Error('Rate limiter error');
    if(data.result>5)return respond(429,{error:'Too many wishes were sent recently. Please try again later.'});
    const result=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${RESEND_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({from:WISH_FROM_EMAIL,to:[WISH_TO_EMAIL],subject:'A wish for 2027 ✦',text:`A wish was shared through The First Page of 2027:\n\n${wish}`})});
    if(!result.ok) throw new Error('Email provider rejected request');
    return respond(200,{ok:true});
  } catch { return respond(502,{error:'Your wish could not be sent. Please try again.'}); }
};

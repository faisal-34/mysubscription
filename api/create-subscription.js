const plans = {
 web: { amount:19900, id:'price_1T60LzLBbiKaLshEDceI8gn2' },
 cloud: { amount:29900, id:'price_1T60KQLBbiKaLshEdKpkg6yS' },
 ai: { amount:79900, id:'price_1T60N3LBbiKaLshElJqiruCP' },
 enterprise: { amount:199900 }
};
const crypto = require('node:crypto');
const {isIP}=require('node:net');
function handlerFactory(getStripe, env=process.env, getStore=()=>require('./store').store(env)) {
 return async function(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST') return res.status(405).json({error:'Method not allowed'});
  if(!env.SITE_ORIGIN || req.headers.origin!==env.SITE_ORIGIN) return res.status(403).json({error:'Origin not allowed'});
  if (env.CHECKOUT_ENABLED !== 'true') return res.status(503).json({error:'Online checkout is temporarily unavailable. Please contact us.'});
  const {plan, requestId, name, email} = req.body || {};
  if(typeof plan!=='string'||!Object.hasOwn(plans,plan)||typeof requestId!=='string'||!/^[a-f0-9-]{36}$/i.test(requestId)||typeof name!=='string'||!name.trim()||name.length>120||typeof email!=='string'||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({error:'Invalid checkout details'});
  const entry=plans[plan], id=env['STRIPE_PRICE_'+plan.toUpperCase()] || (env.STRIPE_SECRET_KEY?.startsWith('sk_live_') ? entry.id : undefined);
  if(!id || !env.STRIPE_SECRET_KEY) return res.status(503).json({error:'This plan is not available for online checkout. Please contact us.'});
  try {
   const db=getStore();
   const digest=v=>crypto.createHash('sha256').update(v).digest('hex');
   const identity=digest(email.trim().toLowerCase());
   const ip=req.headers['x-vercel-forwarded-for'];
   if(env.REQUIRE_TRUSTED_IP==='true' && (typeof ip!=='string'||!isIP(ip))) return res.status(503).json({error:'Checkout temporarily unavailable'});
   if((typeof ip==='string'&&isIP(ip)&&!await db.limit('checkout:ip:'+digest(ip),20,600))||!await db.limit('checkout:rate:'+identity,5,600)||!await db.limit('checkout:global',100,60))return res.status(429).json({error:'Too many requests. Try later.'});
   const stripe=getStripe(env.STRIPE_SECRET_KEY), price=await stripe.prices.retrieve(id);
   if(!price.active||price.currency!=='usd'||price.unit_amount!==entry.amount||price.recurring?.interval!=='month'||price.recurring?.interval_count!==1||price.recurring?.usage_type!=='licensed'||price.livemode!==env.STRIPE_SECRET_KEY.startsWith('sk_live_')) return res.status(503).json({error:'Plan configuration unavailable. Please contact us.'});
   const key=crypto.createHash('sha256').update(JSON.stringify([requestId,plan,email.trim().toLowerCase()])).digest('hex');
   const lock='checkout:pending:'+identity+':'+plan;
   const existing=await db.cmd('GET',lock);
   if(existing!==key && !await db.lock(lock,key))return res.status(409).json({error:'A checkout is already pending. Contact us if you need assistance.'});
   // Check existing Stripe subscriptions across matching customers, including pagination.
   for await(const customer of stripe.customers.list({email:email.trim().toLowerCase(),limit:100})){
    for await(const sub of stripe.subscriptions.list({customer:customer.id,status:'all',limit:100})){
     if(['canceled','incomplete_expired'].includes(sub.status))continue;
     let match=sub.items.data.some(item=>item.price.id===id);
     if(!match&&sub.items.has_more){for await(const item of stripe.subscriptionItems.list({subscription:sub.id,limit:100})){if(item.price.id===id){match=true;break;}}}
     if(match){if(db.unlock)await db.unlock(lock,key);return res.status(409).json({error:'A subscription already exists. Contact us.'});}
    }
   }
   const session=await stripe.checkout.sessions.create({mode:'subscription',line_items:[{price:id,quantity:1}],customer_email:email.trim().toLowerCase(),success_url:env.SITE_ORIGIN+'/subscribe.html?checkout=returned',cancel_url:env.SITE_ORIGIN+'/subscribe.html?checkout=cancelled',metadata:{plan,lock_key:lock,lock_token:key,cancel_hash:digest(requestId)},subscription_data:{metadata:{plan}}}, {idempotencyKey:'portfolio-'+key});
   if(!session.url || (session.status && session.status!=='open'))return res.status(409).json({error:'This checkout attempt is no longer open. Contact us or try a new attempt.'});
   return res.status(200).json({url:session.url,sessionId:session.id});
  } catch(e) { return res.status(502).json({error:'Checkout could not be started. Please retry or contact us.'}); }
 };
}
module.exports=handlerFactory(key=>require('stripe')(key));
module.exports.handlerFactory=handlerFactory;

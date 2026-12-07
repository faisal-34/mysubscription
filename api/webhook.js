const MAX=1024*1024;
async function raw(req){const chunks=[];let size=0;for await(const chunk of req){const b=Buffer.from(chunk);size+=b.length;if(size>MAX)throw Error('Too large');chunks.push(b);}return Buffer.concat(chunks);}
function factory(getStripe,env=process.env,getStore=()=>require('./store').store(env)){return async(req,res)=>{
 if(req.method!=='POST')return res.status(405).end();
 if(!env.STRIPE_SECRET_KEY||!env.STRIPE_WEBHOOK_SECRET)return res.status(503).end();
 if(typeof req.headers['stripe-signature']!=='string')return res.status(400).end();
 let event,stripe;try{stripe=getStripe(env.STRIPE_SECRET_KEY);event=stripe.webhooks.constructEvent(await raw(req),req.headers['stripe-signature'],env.STRIPE_WEBHOOK_SECRET);}catch{return res.status(400).json({error:'Invalid webhook'});}
 if(event.livemode!==env.STRIPE_SECRET_KEY.startsWith('sk_live_'))return res.status(400).end();
 try { const db=getStore(); const obj=event.data?.object;
  // Replays repeat the compare-and-delete safely, even if receipt storage previously failed.
  if(event.type==='checkout.session.expired' && obj?.status==='expired' && obj.mode==='subscription'){
   const m=obj.metadata||{};
   if(/^checkout:pending:[a-f0-9]{64}:(web|cloud|ai|enterprise)$/.test(m.lock_key||'') && /^[a-f0-9]{64}$/.test(m.lock_token||'')) await db.unlock(m.lock_key,m.lock_token);
  }
  if(['customer.subscription.created','customer.subscription.updated','customer.subscription.deleted'].includes(event.type)&&obj?.id&&typeof obj.status==='string'&&Number.isInteger(event.created)) { if(db.reconcile) await db.reconcile(stripe,obj.id); else await db.subscription(event); }
  if(db.reconcile && ['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed'].includes(event.type) && typeof obj?.subscription==='string') await db.reconcile(stripe,obj.subscription);
  await db.event(event); } catch { return res.status(503).json({error:'Event storage unavailable'}); }
 // Durable event receipt only; no entitlement or fulfillment side effects.
 return res.status(200).json({received:true});
};}
module.exports=factory(key=>require('stripe')(key));
module.exports.config={api:{bodyParser:false}};
module.exports.factory=factory;

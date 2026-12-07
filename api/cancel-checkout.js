const crypto=require('node:crypto');
function factory(getStripe,env=process.env,getStore=()=>require('./store').store(env)){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 if(!env.SITE_ORIGIN||req.headers.origin!==env.SITE_ORIGIN)return res.status(403).json({error:'Origin not allowed'});
 const {sessionId,requestId}=req.body||{};
 if(typeof sessionId!=='string'||!/^cs_(test|live)_[A-Za-z0-9]{1,200}$/.test(sessionId)||typeof requestId!=='string'||!/^[a-f0-9-]{36}$/i.test(requestId))return res.status(400).json({error:'Invalid request'});
 if(!env.STRIPE_SECRET_KEY)return res.status(503).json({error:'Unavailable'});
 try{const db=getStore(),stripe=getStripe(env.STRIPE_SECRET_KEY),hash=crypto.createHash('sha256').update(requestId).digest('hex');
 if(!await db.limit('cancel:session:'+crypto.createHash('sha256').update(sessionId).digest('hex'),10,600)||!await db.limit('cancel:global',100,60))return res.status(429).json({error:'Try later'});
 let session=await stripe.checkout.sessions.retrieve(sessionId);const m=session.metadata||{};
 if(session.mode!=='subscription'||session.livemode!==env.STRIPE_SECRET_KEY.startsWith('sk_live_')||m.cancel_hash!==hash||!/^checkout:pending:[a-f0-9]{64}:(web|cloud|ai|enterprise)$/.test(m.lock_key||'')||!/^[a-f0-9]{64}$/.test(m.lock_token||''))return res.status(403).json({error:'Cancellation not authorized'});
 if(session.status==='open'){try{session=await stripe.checkout.sessions.expire(sessionId);}catch{session=await stripe.checkout.sessions.retrieve(sessionId);}}
 if(session.status!=='expired')return res.status(409).json({error:'Checkout cannot be cancelled; contact us'});
 await db.unlock(m.lock_key,m.lock_token);return res.status(200).json({cancelled:true});
 }catch{return res.status(503).json({error:'Cancellation could not be verified; retry or contact us'});}
};}
module.exports=factory(key=>require('stripe')(key));module.exports.factory=factory;

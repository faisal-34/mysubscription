module.exports=function(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET')return res.status(405).end();
 const e=process.env;
 const enabled=e.CHECKOUT_ENABLED==='true'&&!!e.STRIPE_SECRET_KEY&&!!e.REDIS_REST_URL&&!!e.REDIS_REST_TOKEN&&!!e.SITE_ORIGIN;
 return res.status(200).json({enabled});
};

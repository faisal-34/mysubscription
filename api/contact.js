const crypto = require('node:crypto');
const { isIP } = require('node:net');

const ALLOWED_SERVICES = ['Cloud infrastructure', 'Website maintenance', 'AI development', 'Enterprise partner', 'Other'];

function handlerFactory(env = process.env, getStore = () => require('./store').store(env), fetcher = fetch) {
 return async function (req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!env.SITE_ORIGIN || req.headers.origin !== env.SITE_ORIGIN) return res.status(403).json({ error: 'Origin not allowed' });

  const b = req.body || {};
  const str = v => (typeof v === 'string' ? v : '');
  // Honeypot: real users never fill this hidden field. Accept silently and drop.
  if (str(b.website).trim() !== '') return res.status(200).json({ ok: true });

  const name = str(b.name).trim(), email = str(b.email).trim(), company = str(b.company).trim(),
        service = str(b.service).trim(), details = str(b.details).trim();
  if (!name || name.length > 120 ||
      email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      company.length > 120 ||
      (service && !ALLOWED_SERVICES.includes(service)) ||
      !details || details.length > 2000) {
   return res.status(400).json({ error: 'Invalid contact details' });
  }

  let db;
  try { db = getStore(); } catch { return res.status(503).json({ error: 'Contact form is temporarily unavailable. Please email directly.' }); }

  try {
   const digest = v => crypto.createHash('sha256').update(v).digest('hex');
   const ip = req.headers['x-vercel-forwarded-for'];
   const ipOk = typeof ip === 'string' && isIP(ip);
   if ((ipOk && !await db.limit('contact:ip:' + digest(ip), 5, 3600)) || !await db.limit('contact:global', 200, 3600)) {
    return res.status(429).json({ error: 'Too many requests. Please try again later.' });
   }

   const entry = {
    name, email,
    company: company || null,
    service: service || null,
    details,
    at: new Date().toISOString(),
    ipHash: ipOk ? digest(ip).slice(0, 16) : null,
    ua: str(req.headers['user-agent']).slice(0, 200) || null,
   };
   // Capture newest-first and keep the most recent 1000 leads.
   await db.cmd('LPUSH', 'contact:leads', JSON.stringify(entry));
   await db.cmd('LTRIM', 'contact:leads', 0, 999);

   // Best-effort out-of-band notification (Slack/Zapier/email relay). Never blocks capture.
   if (env.CONTACT_NOTIFY_URL) {
    try {
     const u = new URL(env.CONTACT_NOTIFY_URL);
     if (u.protocol === 'https:') {
      await fetcher(u, {
       method: 'POST',
       headers: { 'Content-Type': 'application/json' },
       body: JSON.stringify({ text: `New consultation request\nName: ${name}\nEmail: ${email}\nCompany: ${company || '—'}\nService: ${service || '—'}\n\n${details}` }),
       redirect: 'error',
       signal: AbortSignal.timeout(4000),
      });
     }
    } catch { /* notification is best-effort; the lead is already stored */ }
   }

   return res.status(200).json({ ok: true });
  } catch (e) {
   return res.status(502).json({ error: 'Could not submit your message. Please email directly.' });
  }
 };
}

module.exports = handlerFactory();
module.exports.handlerFactory = handlerFactory;

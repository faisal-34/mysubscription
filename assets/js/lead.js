'use strict';
(function () {
  var form = document.getElementById('lead');
  if (!form) return;
  var statusEl = document.getElementById('lead-status');
  var button = form.querySelector('button[type=submit]');

  function mailtoFallback(f) {
    var body = ['name', 'email', 'company', 'service', 'details']
      .map(function (k) { return k + ': ' + (f.get(k) || ''); }).join('\n');
    statusEl.textContent = 'Opening your email app so you can send this message…';
    location.href = 'mailto:info@xentaa.com?subject=' + encodeURIComponent('Consultation request') +
      '&body=' + encodeURIComponent(body);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = new FormData(form);
    if ((f.get('website') || '').toString().trim() !== '') return; // honeypot: silently ignore bots
    button.disabled = true;
    statusEl.textContent = 'Sending…';
    var payload = {
      name: f.get('name'), email: f.get('email'), company: f.get('company'),
      service: f.get('service'), details: f.get('details'), website: f.get('website')
    };
    fetch('/api/contact', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; });
      })
      .then(function (res) {
        if (res.ok && res.j && res.j.ok) {
          form.reset();
          statusEl.textContent = 'Thanks — your message has been received. I’ll reply by email soon.';
        } else {
          mailtoFallback(f); // API unavailable or rejected the request
        }
        button.disabled = false;
      })
      .catch(function () { mailtoFallback(f); button.disabled = false; });
  });

  button.disabled = false;
})();

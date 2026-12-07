'use strict';
document.getElementById('lead').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.currentTarget);const body=['name','email','company','service','details'].map(k=>`${k}: ${f.get(k)}`).join('\n');const url='mailto:info@xentaa.com?subject='+encodeURIComponent('Consultation request')+'&body='+encodeURIComponent(body);document.getElementById('lead-status').textContent='Email prepared. Send it from your email application to complete the request.';location.href=url;});

document.querySelector('#lead button[type=submit]').disabled=false;

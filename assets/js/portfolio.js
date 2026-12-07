'use strict';
const menu=document.getElementById('hamburger'), links=document.getElementById('navLinks');
function setMenu(open,restore=false){links.classList.toggle('open',open);menu.setAttribute('aria-expanded',String(open));if(restore)menu.focus();}
menu.addEventListener('click',()=>setMenu(menu.getAttribute('aria-expanded')!=='true'));
links.addEventListener('click',e=>{if(e.target.closest('a'))setMenu(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true')setMenu(false,true);});
for(const selector of ['.arch-tab','.svc-btn']){const buttons=[...document.querySelectorAll(selector)];for(const button of buttons)button.addEventListener('click',()=>{for(const b of buttons){const active=b===button;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));const panel=document.getElementById(b.getAttribute('aria-controls'));panel.hidden=!active;panel.classList.toggle('active',active);}});}
function activeLink(){for(const a of links.querySelectorAll('a')){if(a.pathname===location.pathname && a.hash && a.hash===location.hash)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');}}
window.addEventListener('hashchange',activeLink);activeLink();document.getElementById('year').textContent=new Date().getFullYear();

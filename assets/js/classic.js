
    // Hamburger menu
    function toggleNav(){
      document.getElementById('navLinks').classList.toggle('open');
      document.getElementById('hamburger').classList.toggle('open');
    }
    function closeNav(){
      document.getElementById('navLinks').classList.remove('open');
      document.getElementById('hamburger').classList.remove('open');
    }

    // Cursor
    var cur=document.getElementById('cursor'), ring=document.getElementById('ring');
    var mx=0,my=0,rx=0,ry=0;
    document.addEventListener('mousemove',function(e){ mx=e.clientX; my=e.clientY; cur.style.left=mx+'px'; cur.style.top=my+'px'; });
    (function loop(){ rx+=(mx-rx)*.12; ry+=(my-ry)*.12; ring.style.left=rx+'px'; ring.style.top=ry+'px'; requestAnimationFrame(loop); })();
    document.querySelectorAll('a,button,.svc-btn,.arch-tab').forEach(function(el){
      el.addEventListener('mouseenter',function(){ cur.classList.add('hov'); ring.classList.add('hov'); });
      el.addEventListener('mouseleave',function(){ cur.classList.remove('hov'); ring.classList.remove('hov'); });
    });

    // Scroll reveal for skill blocks
    var obs=new IntersectionObserver(function(entries){ entries.forEach(function(e){ if(e.isIntersecting){ e.target.style.opacity='1'; e.target.style.transform='translateY(0)'; } }); },{threshold:.1});
    document.querySelectorAll('.skill-block,.project-card,.stat-card').forEach(function(el){
      el.style.opacity='0'; el.style.transform='translateY(16px)';
      el.style.transition='opacity .5s ease, transform .5s ease';
      obs.observe(el);
    });

    // Service tabs
    function showSvc(btn,id){
      document.querySelectorAll('.svc-panel').forEach(function(p){ p.classList.remove('active'); });
      document.querySelectorAll('.svc-btn').forEach(function(b){ b.classList.remove('active'); });
      document.getElementById(id).classList.add('active');
      btn.classList.add('active');
    }

    // Arch tabs — handles both arch-panel and certs-panel
    function showArch(btn,id){
      document.querySelectorAll('.arch-panel,.certs-panel').forEach(function(p){ p.classList.remove('active'); });
      document.querySelectorAll('.arch-tab').forEach(function(t){ t.classList.remove('active'); });
      document.getElementById(id).classList.add('active');
      btn.classList.add('active');
    }
  
document.querySelectorAll('[data-classic-action]').forEach(function(el){el.addEventListener('click',function(){var a=el.dataset.classicAction;if(a==='closeNav')closeNav();else if(a==='toggleNav')toggleNav();else if(a==='showArch')showArch(el,el.dataset.classicTarget);else if(a==='showSvc')showSvc(el,el.dataset.classicTarget);});});

var _y=document.getElementById('year');if(_y)_y.textContent=new Date().getFullYear();

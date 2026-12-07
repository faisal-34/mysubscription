from pathlib import Path
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
root=Path(__file__).resolve().parents[1]
files=[p for p in root.rglob('*.html') if p.name!='subscribe.html']
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for f in files:
  soup=BeautifulSoup(f.read_text(),'html.parser')
  for a in soup.select('a[href]'):
   u=urlsplit(a['href'])
   if u.scheme or u.netloc: continue
   dest=(f.parent/u.path) if u.path else f
   assert dest.is_file(),(f,a['href'])
   if u.fragment: assert BeautifulSoup(dest.read_text(),'html.parser').find(id=u.fragment),(f,a['href'])
  for w in [320,390,768,1440]:
   page=b.new_page(viewport={'width':w,'height':900}); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.set_content(str(soup));page.add_style_tag(path=root/'assets/css/portfolio.css');page.add_script_tag(path=root/'assets/js/portfolio.js')
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),(f,w)
   if w<760:
    page.locator('#hamburger').click();assert page.locator('#navLinks').is_visible();page.keyboard.press('Escape');assert not page.locator('#navLinks').is_visible()
   assert not errors,errors
   page.close()
  print('PASS',f.relative_to(root))
 b.close()

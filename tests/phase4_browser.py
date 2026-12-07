from pathlib import Path
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
root=Path(__file__).resolve().parents[1]
import sys
files=sorted(root.rglob('*.html')); files=files[int(sys.argv[1]):] if len(sys.argv)>1 else files; count=0
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for f in files:
  soup=BeautifulSoup(f.read_text(),'html.parser');assert soup.html.get('lang') and len(soup.select('h1'))==1 and soup.select_one('link[rel=canonical]')
  for a in soup.select('a[href],img[src],script[src],link[rel=stylesheet]'):
   u=urlsplit(a.get('href',a.get('src','')))
   if u.scheme or u.netloc:continue
   dest=f.parent/u.path if u.path else f;assert dest.is_file(),(f,u)
   if u.fragment:assert BeautifulSoup(dest.read_text(),'html.parser').find(id=u.fragment),(f,u)
  for img in soup.select('img'):assert img.has_attr('alt')
  for w,h in [(320,568),(375,667),(390,844),(430,932),(768,1024),(568,320),(667,375),(844,390),(932,430),(1024,768),(1280,800),(1440,900),(1920,1080)]:
   page=b.new_page(viewport={'width':w,'height':h});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.set_content(str(soup));page.add_style_tag(path=root/'assets/css/portfolio.css');page.add_script_tag(path=root/'assets/js/portfolio.js')
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),(f,w,h)
   page.keyboard.press('Tab');assert page.locator('.skip-link').evaluate('(e)=>e===document.activeElement')
   if w<=760:
    page.locator('#hamburger').click();assert page.locator('#navLinks').is_visible();page.keyboard.press('Escape');assert not page.locator('#navLinks').is_visible()
   assert not errors,errors;page.close();count+=1
  print('PASS',f.relative_to(root),flush=True)
 b.close()
print('TOTAL',count)

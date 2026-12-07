from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text().replace('<link href="assets/css/portfolio.css" rel="stylesheet"/>','')
# In-memory rendering avoids environment navigation restrictions; external links are not visited.
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w in [320,375,390,430,768,1024,1280,1440,1920]:
  page=b.new_page(viewport={'width':w,'height':900}); errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
  page.set_content(html); page.add_style_tag(path=root/'assets/css/portfolio.css'); page.add_script_tag(path=root/'assets/js/portfolio.js')
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),w
  for selector in ['.arch-tab','.svc-btn']:
   for button in page.locator(selector).all():
    button.click(); assert button.get_attribute('aria-pressed')=='true'; assert page.locator('#'+button.get_attribute('aria-controls')).is_visible()
  if w<=760:
   page.locator('#hamburger').click(); assert page.locator('#navLinks').is_visible(); page.keyboard.press('Escape'); assert not page.locator('#navLinks').is_visible()
  assert not errors,errors
  print(f'PASS {w}px: overflow, panel controls, applicable mobile menu, JS errors')
  page.close()
 b.close()

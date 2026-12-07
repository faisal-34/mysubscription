from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for file,script in [('subscribe.html','checkout.js'),('contact.html','lead.js')]:
  for w in [320,390,768,1440]:
   page=b.new_page(viewport={'width':w,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.set_content((root/file).read_text());page.add_style_tag(path=root/'assets/css/portfolio.css');page.add_script_tag(path=root/'assets/js/portfolio.js');page.evaluate('window.fetch=async()=>({ok:true,json:async()=>({enabled:true})})');page.add_script_tag(path=root/'assets/js'/script)
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
   assert not page.locator('form').evaluate('(f)=>f.checkValidity()')
   page.locator('[name=name]').fill('Test');page.locator('[name=email]').fill('test@example.test')
   if file=='subscribe.html':
    page.locator('[type=checkbox]').check();page.evaluate('window.fetch=async()=>({ok:false,json:async()=>({error:"Mock unavailable"})}); Object.defineProperty(crypto,"randomUUID",{value:()=>"12345678-1234-1234-1234-123456789012"})');page.locator('form button').click();page.wait_for_function('document.getElementById("checkout-status").textContent==="Mock unavailable"');assert page.locator('form button').is_enabled()
   else:
    page.locator('[name=details]').fill('Mock inquiry');assert page.locator('form').evaluate('(f)=>f.checkValidity()')
   assert not errors,errors;page.close();print('PASS',file,w)
 b.close()

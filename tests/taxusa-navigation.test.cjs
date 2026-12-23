const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
test('login abre directamente el dashboard y descarta retornos anteriores',()=>{const text=read('assets/login-app.js'),fn=text.slice(text.indexOf('function goToApp()'),text.indexOf('async function initScreen()'));let dest;const map=new Map([['taxusa_pending_redirect','obsolete.html']]);const context={installRequested:false,localStorage:{removeItem:k=>map.delete(k)},hideSplash:callback=>callback(),window:{location:{replace:value=>dest=value}}};vm.runInNewContext(fn+'\ngoToApp();',context);assert.equal(dest,'index.html');assert.equal(map.size,0)});
test('ajustes solo conserva acciones de cuenta, perfiles y preferencias',()=>{const settings=read('assets/settings.js');assert.ok(!/switchapp|switch_app|showSwitcher/i.test(settings));for(const action of ['profile','theme','logout','email','password'])assert.ok(settings.includes('case "'+action+'"'))});
test('dashboard y módulos no contienen menús para cambiar aplicación',()=>{for(const file of fs.readdirSync(root).filter(f=>f.endsWith('.html'))){assert.ok(!/switchAppModal|openSwitchApp|doSwitchApp|app-routes\.js/i.test(read(file)),file)}});
test('archivos precacheados existen después de quitar módulos adicionales',()=>{const entries=JSON.parse(/const PRECACHE = (\[.*?\]);/s.exec(read('sw.js'))[1]);for(const entry of entries.filter(e=>e.startsWith('./')))assert.ok(fs.existsSync(path.join(root,entry.slice(2))),entry)});
test('selección de perfil vuelve al dashboard de TaxUSA',()=>{assert.match(read('assets/profiles-app.js'),/window\.location\.replace\("index\.html"\)/);assert.match(read('profiles.html'),/<body class="tema-usa">/)});

test('phones get one bar: + in the middle, calculator, Taxie and guide inside More, no floating buttons',()=>{
  const fs=require('node:fs'),path=require('node:path'),read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),assert=require('node:assert/strict');
  const ui=read('assets/ui.js'),css=read('assets/tf-plus.css'),plus=read('assets/tf-plus.js'),tax=read('assets/tax.js');
  assert.match(ui,/id="navAdd"/);assert.match(ui,/data-nav-act="taxie"/);assert.match(ui,/data-nav-act="guide"/);
  assert.match(css,/#ai-bubble, html body \.tfg-launch-pill \{ display: none !important; \}/);
  assert.match(plus,/window\.taxflyQuickExpense = openSheet/);assert.doesNotMatch(plus,/tfp-fab/);
  // La cuenta regresiva nunca parte de una fecha inventada.
  assert.doesNotMatch(tax,/2027-01-01/);
});

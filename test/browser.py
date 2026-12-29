import os, shutil
import pathlib, sys
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent
url = (root / 'dist/index.html').as_uri()
shots = root / 'shots'; shots.mkdir(exist_ok=True)
fails = []
def check(name, ok, extra=''):
    print(('PASS ' if ok else 'FAIL ') + name + (' ' + str(extra) if extra else ''))
    if not ok: fails.append(name)

# offline rendering of the real audio engine
AUDIO = """async () => {
  async function rms(fn) {
    const ctx = new OfflineAudioContext(2, 44100, 44100), a = PW.makeAudio(ctx, {volume:1}); a.listener(0,0,0); fn(a);
    const b = await ctx.startRendering(), e = c => { const d=b.getChannelData(c); let s=0; for (let i=2000;i<d.length;i++) s+=d[i]*d[i]; return Math.sqrt(s/d.length); };
    let hf = 0; const d = b.getChannelData(0), d1 = b.getChannelData(1); for (let i=2001;i<d.length;i++) hf += (d[i]-d[i-1])**2 + (d1[i]-d1[i-1])**2;
    return {l:e(0), r:e(1), hf};
  }
  const hold = (n,x,z,o) => a => a.hold('k', n, x, z, o);
  const out = {};
  for (const n of ['wail','yelp','hilo','airhorn','horn']) out[n] = await rms(hold(n, 0, 8));
  for (const n of ['tot','whistle','radio','toa','speech']) out[n] = await rms(a => a.shot(n, 0, 8));
  out.near = await rms(hold('wail', 0, 8)); out.far = await rms(hold('wail', 0, 90));
  out.sideA = await rms(hold('wail', 20, 1)); out.sideB = await rms(hold('wail', -20, 1));
  out.inside = await rms(hold('wail', 0, 8, {inside:true, own:true}));
  return out;
}"""

with sync_playwright() as p:
    chrome = os.getenv('CHROME_BIN')
    if not chrome and not pathlib.Path(p.chromium.executable_path).exists():
        chrome = shutil.which('google-chrome') or shutil.which('chromium')
    b = p.chromium.launch(executable_path=chrome, args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
    for label, vp, touch in [('pc', {'width':1280,'height':720}, False), ('phone', {'width':390,'height':844}, True), ('phone-wide', {'width':844,'height':390}, True), ('small-window', {'width':960,'height':540}, False)]:
        ctx = b.new_context(viewport=vp, has_touch=touch, is_mobile=touch)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        pg.goto(url); pg.wait_for_selector('#screen h1')
        check(f'{label} graphics default', pg.evaluate('PW.app.settings.quality') == ('low' if touch else 'high'))
        for t in ['Play','Choose Role','Patwal Officer','VIP Driver','Mission Control','Free Roam','Garage','Settings']:
            check(f'{label} menu has {t}', pg.get_by_role('button', name=t, exact=True).count() == 1)
        pg.screenshot(path=str(shots/f'{label}-menu.png'))
        for t in ['Mission Control','Garage','Settings']:
            pg.get_by_role('button', name=t, exact=True).click(); pg.get_by_role('button', name='Back').click()
        pg.get_by_role('button', name='Choose Role', exact=True).click()
        check(f'{label} two role cards', pg.locator('.big .card').count() == 2)
        pg.screenshot(path=str(shots/f'{label}-roles.png'))
        for role in ['patwal','vip']:
            if role == 'vip': pg.locator('.big .vip').click()
            else: pg.locator('.big .patwal').click()
            pg.get_by_role('button', name='Start').click(); pg.wait_for_function('PW.app.game.time > 0.3')
            check(f'{label} {role} runs', pg.evaluate('PW.app.game.time > 0.3 && PW.app.game.role') == role)
            vis = pg.evaluate("""[...document.querySelectorAll('#tools button,#horns button,.pad button')].filter(b=>b.offsetParent).map(b=>({t:b.textContent,r:b.getBoundingClientRect().toJSON()}))""")
            names = [v['t'] for v in vis]
            check(f'{label} {role} controls match role', ('Siren (1)' in names) == (role=='patwal') and ('Hazard (X)' in names) == (role=='vip'), len(names))
            off = [v['t'] for v in vis if v['r']['x'] < 0 or v['r']['y'] < 0 or v['r']['right'] > vp['width']+1 or v['r']['bottom'] > vp['height']+1]
            over = [(a['t'],c['t']) for i,a in enumerate(vis) for c in vis[i+1:] if a['r']['x'] < c['r']['right']-1 and c['r']['x'] < a['r']['right']-1 and a['r']['y'] < c['r']['bottom']-1 and c['r']['y'] < a['r']['bottom']-1]
            check(f'{label} {role} buttons on screen, not overlapping', not off and not over, (off, over[:4]) if off or over else '')
            x0 = pg.evaluate('[PW.app.game.player.x, PW.app.game.player.z]')
            def wait_for_motion():
                pg.wait_for_function('([x,z]) => Math.hypot(PW.app.game.player.x-x,PW.app.game.player.z-z)>1', arg=x0)
            if touch:
                g = pg.locator('[data-hold=gas]')
                bb = g.bounding_box(); cdp = ctx.new_cdp_session(pg)
                pt = [{'x':bb['x']+bb['width']/2,'y':bb['y']+bb['height']/2}]
                cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':pt}); wait_for_motion()
                cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
            else:
                pg.keyboard.down('KeyW'); wait_for_motion(); pg.keyboard.up('KeyW')
            x1 = pg.evaluate('[PW.app.game.player.x, PW.app.game.player.z]')
            check(f'{label} {role} vehicle moves by {"touch" if touch else "keyboard"}', abs(x1[0]-x0[0])+abs(x1[1]-x0[1]) > 1)
            cams = []
            for i in range(3):
                cams.append(pg.text_content('#camera')); pg.screenshot(path=str(shots/f'{label}-{role}-cam{i}.png')); pg.locator('[data-act=camera]').click(); pg.wait_for_timeout(700)
            check(f'{label} {role} cameras', len(set(cams)) == 3, cams)
            if role == 'patwal':
                for want in ['WAIL','YELP','HILO','OFF']:
                    pg.locator('[data-act=siren]').click(); pg.wait_for_timeout(350)
                    st = pg.text_content('#status'); playing = pg.evaluate('PW.app.audio.active.siren ? PW.app.audio.active.siren.name : "off"')
                    check(f'{label} siren {want}', f'Siren: {want}' in st and playing == want.lower(), playing)
                pg.locator('[data-act=tot]').click(); check(f'{label} tot-tot', pg.evaluate('PW.app.game.totT > 0'))
                for n, key in [('airhorn','air'),('horn','horn')]:
                    bb = pg.locator(f'[data-hold={n}]').bounding_box(); pg.mouse.move(bb['x']+bb['width']/2, bb['y']+bb['height']/2); pg.mouse.down(); pg.wait_for_timeout(400)
                    on = pg.evaluate(f'!!PW.app.audio.active.{key}'); pg.mouse.up(); pg.wait_for_timeout(400)
                    check(f'{label} {n} hold/release', on and not pg.evaluate(f'!!PW.app.audio.active.{key}'))
                pg.locator('[data-act=toa]').click(); pg.screenshot(path=str(shots/f'{label}-toa.png'))
                pg.locator('#toaMenu button').first.click(); pg.wait_for_timeout(200)
                check(f'{label} loudspeaker', pg.evaluate("PW.app.heard.some(h=>h[0]=='announce')"))
            pg.locator('[data-act=radio]').click(); pg.locator('#radioMenu button').first.click(); pg.wait_for_timeout(200)
            check(f'{label} {role} radio', pg.evaluate("PW.app.heard.some(h=>h[0]=='radio')"))
            if role == 'vip':
                for action, value in [('left', -1), ('right', 1)]:
                    pg.locator(f'[data-act={action}]').click()
                    check(f'{label} VIP {action}', pg.evaluate('PW.app.game.indicator') == value)
                pg.locator('[data-act=hazard]').click()
                check(f'{label} VIP hazard', pg.evaluate('PW.app.game.hazard'))
            pg.locator('[data-act=pause]').click()
            t0 = pg.evaluate('PW.app.game.time'); pg.wait_for_timeout(500)
            check(f'{label} {role} pause stops time', pg.evaluate('PW.app.game.time') == t0)
            pg.get_by_role('button', name='Main menu').click()
            if role == 'patwal': pg.get_by_role('button', name='Choose Role', exact=True).click()
        if label == 'pc':
            r = pg.evaluate(AUDIO)
            for n in ['wail','yelp','hilo','airhorn','horn','tot','whistle','radio','toa','speech']: check(f'audio {n} produces signal', r[n]['l'] > 0.002, round(r[n]['l'],4))
            check('audio quieter far away', r['far']['l'] < r['near']['l']*0.3, (round(r['near']['l'],3), round(r['far']['l'],3)))
            # listener faces +z, so +x is on the left
            check('audio pans left and right', r['sideA']['l'] > r['sideA']['r']*2 and r['sideB']['r'] > r['sideB']['l']*2)
            check('audio muffled inside cabin', r['inside']['hf'] < r['near']['hf']*0.4, round(r['inside']['hf']/r['near']['hf'],3))
            # staged scene for a visual check of officer, convoy and ambulance
            pg.get_by_role('button', name='Patwal Officer', exact=True).click(); pg.get_by_role('button', name='Start').click(); pg.wait_for_timeout(500)
            pg.evaluate("() => { const g=PW.app.game; for (let i=0;i<300;i++) g.step(1/30); g.player.x=163; g.player.z=176.5; g.player.h=Math.PI/2; g.setSiren('wail'); g.dispatch('ambulance',[2,0],[2,4]); for (let i=0;i<60;i++) g.step(1/30); }")
            pg.wait_for_timeout(1500); pg.screenshot(path=str(shots/'scene.png'))
        check(f'{label} no page errors', not errs, errs[:3])
        ctx.close()
    b.close()
print('FAILED:', fails if fails else 'none'); sys.exit(1 if fails else 0)

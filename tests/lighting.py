"""Force adaptive quality transitions while driving at night in Chromium."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright
import sys

html = Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/"index.html"
source = html.read_text().replace('Q = pickQuality(prefQ);','Q = pickQuality("high");').replace(
    'M.debug = () =>', 'M.testQuality = n => {degrade=n;applyDegrade()}; M.debug = () =>')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=which('chromium'),args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':640,'height':360})
    errors=[]
    page.on('pageerror',lambda err: errors.append(str(err)))
    page.on('console',lambda msg: errors.append(msg.text) if 'Shader Error' in msg.text else None)
    page.add_init_script("""const raf=window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame=f=>f.name==='frame'?(window.tick=f,0):raf(f)""")
    page.route('http://localhost/',lambda route:route.fulfill(body=source,content_type='text/html; charset=utf-8'))
    page.goto('http://localhost/')
    page.wait_for_function('()=>!!window.tick', timeout=120000)
    frames=page.evaluate("""()=>{
      Main.manual=true; Main.startPlaying();
      const {scene,truck,S,Q}=Main.debug();
      const light=scene.children.find(o=>o.isDirectionalLight && o.castShadow);
      const shadow=light.shadow, update=shadow.updateMatrices.bind(shadow);
      let count=0;
      shadow.updateMatrices=(...args)=>{count++;return update(...args)};
      Weather.set(.85);
      for(const minute of [328,720,1210,1380]){
        S.time=minute;
        Main.frameManual(.033);
        if(!(Post.expo>=.62 && Post.expo<=2.55))throw Error('Exposure '+minute);
      }
      const out=[];
      for(const n of [2,3,4,4,4,3,2]){
        S.time=1380;
        if(n!==out.at(-1)?.level)Main.testQuality(n);
        const x=truck.x+=.35;
        Main.debugCam={x:x+5,z:truck.z+12,y:truck.y+7,lx:x,lz:truck.z,ly:truck.y,fov:60};
        count=0;
        Main.frameManual(.033);
        const center=new THREE.Vector3().applyMatrix4(shadow.camera.matrixWorldInverse);
        const step=2*shadow.camera.right/shadow.mapSize.x;
        const snapped=[center.x,center.y].every(v=>Math.abs(v/step-Math.round(v/step))<1e-5);
        out.push({level:n,snapped,bloom:Post._int().gradeMat.uniforms.uBloom.value,updates:count,size:shadow.map.width});
      }
      return out;
    }""")
    print(frames)
    browser.close()
    assert not errors, errors
    for f in frames:
        assert (f['bloom']>0)==(f['level']<3), f
        assert f['updates']==1 and f['snapped'], f
        assert f['size']==(1024 if f['level']==4 else 2048), f

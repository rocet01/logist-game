"""Run with Python and Playwright Chromium in a disposable browser context."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

# Force two lanes into one at five junctions. Ignore lights to isolate yielding.
scenario = """() => {
  Main.manual = true;
  Main.startPlaying();
  World.signalStop = () => false;
  Traffic.setMax(2);
  Traffic.scale = 1;
  const truck = Main.debug().truck;
  return World.crashes.map(({e}) => {
    const node = World.nodeById[e.b], links = node.adj;
    const link = links.find(l => l.e !== e && l.e.kind !== 'drive');
    const exit = link.e, lanes = exit.lanes;
    node.adj = [link];
    exit.lanes = [lanes[0]];
    truck.placeAt(node.x + 90, node.z + 90, 0);
    const cars = [0,1].map(lane => {
      const s = e.len - e.trimB - 95, p = World.edgeFrame(e,s);
      return {e,lane,s,x:p.x+p.rx*e.lanes[lane],z:p.z+p.rz*e.lanes[lane],y:p.y,
              tx:p.tx,tz:p.tz,h:Math.atan2(-p.tx,-p.tz),dir:1,type:'sedan',
              v:22,vmax:22,hit:0,turn:null};
    });
    Traffic.cars.length = 0;
    Traffic.cars.push(...cars);
    const passed = new Set();
    let distance = null;
    for(let i=0;i<600 && passed.size<2;i++){
      Traffic.update(.04,truck);
      const [a,b] = cars;
      if(!cars.every(c=>Traffic.cars.includes(c)))throw Error('Despawn on '+e.label);
      if(cars.every(c=>c.turn?.node===node))throw Error('Concurrent merge on '+e.label);
      for(const c of cars)if(c.e===exit)passed.add(c);
      if(passed.size===2)distance=Math.hypot(a.x-b.x,a.z-b.z);
    }
    node.adj = links;
    exit.lanes = lanes;
    return [e.label,passed.size,distance];
  });
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which("chromium"), args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 800, "height": 375}, is_mobile=True, has_touch=True)
    page.add_init_script("""const raf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = f => f.name==='frame' ? (window.tick=f,0) : raf(f);""")
    html = Path(__file__).resolve().parents[1] / "index.html"
    page.route("http://localhost/", lambda route: route.fulfill(path=html))
    page.goto("http://localhost/")
    page.wait_for_function("()=>!!window.tick", timeout=120000)
    print(page.evaluate(Path(__file__).with_name("signs.js").read_text()))
    print(page.evaluate(Path(__file__).with_name("network.js").read_text()))
    print(page.evaluate(Path(__file__).with_name("cities.js").read_text()))
    print(page.evaluate(Path(__file__).with_name("exploration.js").read_text()))
    results = page.evaluate(scenario)
    print(results)
    assert len(results) == 5
    for label, passed, distance in results:
        assert passed == 2 and distance >= 7, label
    passing = page.evaluate(Path(__file__).with_name("passing.js").read_text())
    print(passing)
    assert len(passing) == 6
    for result in passing:
        direction, mode, first, change, passed, right, lights, off, indicator, gap = result
        assert first == 0 and lights == 2 and off and indicator == 0, result
        if mode == "pass":
            assert change >= 23 and passed and right and gap > 15, result
        else:
            assert change == -1 and not passed and gap < 0, result
    flow = page.evaluate(Path(__file__).with_name("flow.js").read_text())
    print(flow)
    assert flow["counts"] == [7, 21, 16, 21, 7]
    assert flow["retained"] and flow["low"] < 21 < flow["high"] <= 26
    assert flow["morning"] > flow["evening"] + .1
    assert flow["nightTrucks"] > flow["dayTrucks"] + .1
    assert {"paz", "routeVan"} <= set(flow["klin"])
    assert "bus" in flow["moscow"]
    assert not {"paz", "routeVan"}.intersection(flow["night"])
    assert "loaf" in flow["klin"]
    assert "tipper" in flow["industrial"]
    assert "tipper" not in flow["night"]
    stops = page.evaluate(Path(__file__).with_name("roadside.js").read_text())
    print(stops)
    assert stops["clear"] and stops["joined"]
    assert stops["road"] == 0 and stops["spot"] == stops["total"] > 0
    assert stops["onPad"] == stops["gas"] > 0
    assert not stops["blocked"] and not stops["gasBlocked"]
    trip = page.evaluate(Path(__file__).with_name("sol_trip.js").read_text())
    print(trip)
    assert trip["finished"] and not trip["collisions"] and not trip["offPavement"], trip
    for reverse in (False, True):
        local = page.evaluate(Path(__file__).with_name("local_traffic.js").read_text(), reverse)
        print(local)
        assert local["entered"] and local["red"] and local["yielded"] and local["merged"], local
        assert local["maxAngle"] < .25, local
    meeting = page.evaluate(Path(__file__).with_name("sol_trip.js").read_text(), True)
    print(meeting)
    assert meeting["finished"] and meeting["encounters"] >= 1, meeting
    assert not meeting["collisions"] and not meeting["offPavement"], meeting
    district = page.evaluate(Path(__file__).with_name("district_flow.js").read_text())
    print(district)
    assert district["peak"] <= 20 and district["arrivals"] >= 2, district
    assert district["returned"] >= 2 and district["longest"] < 60, district
    assert district["directions"] == 2 and 3 < district["closest"] < 12, district
    print(page.evaluate(Path(__file__).with_name("farm_jobs.js").read_text()))
    print(page.evaluate(Path(__file__).with_name("field_jobs.js").read_text()))
    print(page.evaluate(Path(__file__).with_name("bus_stops.js").read_text()))
    browser.close()

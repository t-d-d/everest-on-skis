// the opening shots: never in the ground, no jerks, end exactly where the camera takes over (any camera), and can be skipped

export default async function (g) {
  const sl = ms => new Promise(r => setTimeout(r, ms)),
    o = [];
  g.shots = true;
  const C = g.cam3,
    F = () => {
      const e = C.matrixWorld.elements;
      C.updateMatrixWorld();
      return [C.position.x, C.position.y, C.position.z, -e[8], -e[9], -e[10]];
    };
  for (const [k, cam] of g.PLACES.filter(p => p.grade).map((p, i) => [p.k, [1, 3, 0, 2, 2, 1][i]])) {
    g.cam = cam;
    const pr = g.begin(k);
    while (g.state !== 'intro') await sl(20);
    await sl(1300);
    const s = g.shot(),
      dt = 1 / 60;
    let clear = 1e9,
      turn = 0,
      jerk = 0,
      p0 = null,
      w0 = 0;
    while (s.t < 8.5 - dt) {
      g.shotCam(dt);
      const q = F();
      clear = Math.min(clear, q[1] - g.height(q[0], q[2], 2));
      if (p0) {
        const w = Math.acos(Math.min(1, q[3] * p0[3] + q[4] * p0[4] + q[5] * p0[5])) * 57.3 * 60;
        turn = Math.max(turn, w);
        if (s.t > 0.2) jerk = Math.max(jerk, Math.abs(w - w0));
        w0 = w;
      }
      p0 = q;
    }
    const a = F();
    g.shotCam(dt);
    await sl(80);
    const st = g.state;
    g.sim(0.001);
    const b = F();
    await pr;
    o.push(
      k +
        ' cam ' +
        cam +
        ': lowest ' +
        clear.toFixed(1) +
        ' m, fastest turn ' +
        turn.toFixed(0) +
        ' deg/s, jerk ' +
        jerk.toFixed(1) +
        ', handover ' +
        Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]).toFixed(2) +
        ' m ' +
        (Math.acos(Math.min(1, a[3] * b[3] + a[4] * b[4] + a[5] * b[5])) * 57.3).toFixed(2) +
        ' deg, then ' +
        st,
    );
  }
  g.cam = 1;
  const pr = g.begin(g.PLACES.filter(p => p.grade).at(-1).k);
  while (g.state !== 'intro') await sl(20);
  const title = document.getElementById('title').innerText;
  g.shotCam(0.6);
  dispatchEvent(new PointerEvent('pointerup'));
  await pr;
  o.push('skipped: ' + g.state + ' fade ' + g.fade + ' busy ' + g.busy + ' title was ' + title.replace(/\n+/g, ' | '));
  g.shots = undefined;
  return o;
}

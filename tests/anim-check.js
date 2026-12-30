/* 校验 anim-data.js 的所有姿势：关节点是否落在画布内、是否有 NaN */
const fs = require('fs');
const vm = require('vm');
const dir = 'C:/Users/Administrator/WorkBuddy/2026-12-29-15-25-53/fitfree/js/';
const sandbox = { window: {}, document: { querySelectorAll: () => [] }, requestAnimationFrame: () => 0, cancelAnimationFrame: () => {} };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(dir + 'anim.js', 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(dir + 'anim-data.js', 'utf8'), sandbox);
const A = sandbox.window.FIT_ANIM;
const res = sandbox.window.FitAnim._resolve;
const pts = sandbox.window.FitAnim._points;

const dataSrc = fs.readFileSync(dir + 'data.js', 'utf8');
const exSrc = dataSrc.slice(dataSrc.indexOf('const EXERCISES = ['), dataSrc.indexOf('const PLANS = ['));
const ids = exSrc.match(/id: '([a-z0-9-]+)', name:/g).map(s => s.match(/id: '([^']+)'/)[1]);
console.log('动作 id 数:', ids.length, '| 示范数:', Object.keys(A).length);
const missing = ids.filter(id => !A[id]);
/* guide:true 的示范是「拉力绳使用动态讲解」，本来就不在动作库里，不算多余 */
const guides = Object.keys(A).filter(id => A[id].guide);
const extra = Object.keys(A).filter(id => ids.indexOf(id) < 0 && !A[id].guide);
console.log('缺示范:', missing, '| 多余:', extra, '| 使用教学:', guides);

let bad = 0, warn = 0;
Object.keys(A).forEach(id => {
  const sp = A[id];
  const fr = sp.frames;
  if (!fr.length) { console.log('!! 无帧', id); bad++; }
  fr.forEach(f => {
    if (!sp.poses[f.pose]) { console.log('!! 缺姿势', id, f.pose); bad++; return; }
    const v = res(sp.poses[f.pose]);
    const q = pts(v);
    const all = [q.P, q.S, q.H, ...q.armN, ...q.armF, ...q.legN, ...q.legF];
    all.forEach(p => {
      if (!isFinite(p[0]) || !isFinite(p[1])) { console.log('!! NaN', id, f.pose, p); bad++; }
    });
    const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    if (minX < -5 || maxX > 325 || minY < -5 || maxY > 225) {
      console.log('!! 越界', id, f.pose, [minX, maxX, minY, maxY].map(n => n.toFixed(0)).join(',')); bad++;
    } else if (minX < 8 || maxX > 312 || minY < 8 || maxY > 214) {
      console.log('~  贴边', id, f.pose, [minX, maxX, minY, maxY].map(n => n.toFixed(0)).join(',')); warn++;
    }
    if (f.step != null && (f.step < 0 || f.step > 3)) { console.log('!! step 越界', id, f.pose, f.step); bad++; }
    if (!(f.dur > 0)) { console.log('!! dur', id, f.pose); bad++; }
  });
  const steps = fr.map(f => f.step).filter(s => s != null);
  if ([0,1,2,3].some(s => steps.indexOf(s) < 0)) console.log('~  步骤不全', id, steps);
});
console.log('=== 错误', bad, '贴边警告', warn, '===');

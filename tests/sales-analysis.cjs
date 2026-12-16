const assert=require('node:assert/strict');
global.window=global;
require('../web/sales-analysis.js');
const A=SalesAnalysis;
function generate(first,n){
  const x=A.empty();
  x.catalog.drink=['Trà','TEA'];
  for(let i=0;i<n;i++){
    const day=A.move(first,i);
    x.days[day]={s:[1000,1],p:{drink:[1,1000,1000]}};
  }
  return x;
}
const x=generate('2026-01-01',28);
const week=generate('2026-01-26',7);
const y=A.merge(x,week);
assert.equal(y.newDates.length,4);assert.equal(y.same.length,3);
assert.equal(A.dates(y.data).length,32);
assert.equal(A.merge(y.data,week).same.length,7);
const r=A.calculate(y.data,'2026-02-01',7);
assert.equal(r.ok,true);assert.equal(r.b.rev,7000);assert.equal(r.a.count,7);
const corrected=generate('2026-02-01',1);
corrected.days['2026-02-01']={s:[2000,2]};
const edit=A.merge(y.data,corrected);
assert.equal(edit.stale.length,1);assert(!edit.data.days['2026-02-01'].p);
const a=A.calculate(edit.data,'2026-02-01',1);
assert.equal(a.a.keys[0],'2026-01-25');assert.equal(a.b.rev,2000);assert(!a.comparable);
edit.data.days['2026-02-01'].partial=true;
assert(!A.calculate(edit.data,'2026-02-01',1).ok);
delete edit.data.days['2026-01-25'];
assert(!A.calculate(edit.data,'2026-01-30',7).ok);
assert.throws(()=>A.check({...A.empty(),days:{'2026-02-30':{s:[0,0]}}}));
for(const k of A.dates(x))x.days[k]={s:[0,0],p:{}};
assert(!/NaN|Infinity/.test(JSON.stringify(A.calculate(x,'2026-01-28',14).summary)));
console.log('Sales comparison, repeated imports, incomplete periods and reconciliation passed');

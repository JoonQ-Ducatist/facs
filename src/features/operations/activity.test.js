import test from 'node:test';
import assert from 'node:assert/strict';
import { countAccounts, grouped, periodRange, snapshotModel } from './activity.js';

const asOf = '2026-12-26T01:00:00Z';
const event = (kind,account,date,photo,extra={})=>({
  kind,account,at:date+'T01:00:00Z',photo,...extra,
});
const rows = [
  event('signup',1,'2026-10-01'),
  event('signup',2,'2026-12-20'),
  event('photo',1,'2026-11-01',1),
  event('vote',2,'2026-12-21',1),
  event('vote',2,'2026-12-22',2),
  event('photo',2,'2026-12-23',3),
  event('invite',2,'2026-12-24',3),
  event('guest',null,'2026-12-25',3),
  event('report',1,'2026-11-05',null,{state:'received',reason:'spam',target:1}),
  event('report',2,'2026-12-25',null,{state:'resolved',reason:'spam',target:1}),
  event('review',2,'2026-12-26',null,{state:'resolved',reason:'spam',target:1}),
];

test('all-time and pending counts remain independent of the selected window and match grouped rows',()=>{
  const model = snapshotModel({asOf,rows});
  for (const period of ['today','yesterday',7,30,'month','custom']) {
    const stats = model.select(periodRange(asOf,period,'2026-12-23','2026-12-25'));
    assert.equal(model.cumulative.signup.length,2);
    assert.equal(model.cumulative.pending.length,1);
    assert.equal(model.cumulative.vote.length,2);
    assert.equal(countAccounts(model.cumulative.vote),1);
    assert.equal(countAccounts(model.cumulative.guest),0);
    const lists = [...Object.values(model.cumulative), ...Object.values(stats.totals).map(row=>row.list),
      ...stats.steps.map(step=>step.list),...stats.retention.map(item=>item.returned),stats.waiting];
    for (const list of lists) {
      const groups = grouped(list);
      assert.equal(groups.reduce((sum,g)=>sum+g.count,0),list.length);
      assert.equal(groups.filter(g=>g.account).length,countAccounts(list));
    }
    assert.ok(stats.steps.every(step=>step.rate===null || step.rate<=100));
  }
  assert.ok(model.trend(90).every(day=>day.dau<=day.mau && day.mau<=2));
  assert.equal(model.select(periodRange(asOf,7)).waiting.length,0);
});

test('KST days, invalid dates and unknown members fail closed',()=>{
  assert.equal(periodRange('2026-12-25T15:00:00Z','today').first,periodRange(asOf,'today').first);
  assert.equal(periodRange(asOf,'custom','2026-12-26','2026-12-25'),null);
  assert.throws(()=>snapshotModel({asOf,rows:[{...rows[0],at:'invalid'}]}));
  assert.throws(()=>snapshotModel({asOf,rows:[event('vote',99,'2026-12-21',1)]}));
});

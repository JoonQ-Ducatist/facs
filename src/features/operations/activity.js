const dayMs = 86400000;
const day = time => Math.floor((time + 9 * 3600000) / dayMs);
export const dateName = value => new Date(value * dayMs).toISOString().slice(0, 10);
const number = input => Date.parse(input);
const byAccount = rows => new Set(rows.map(r => r.account).filter(Boolean));
const percent = (a, b) => b ? Math.round(1000 * a / b) / 10 : null;

export function periodRange(asOf, period, start, end) {
  const today = day(number(asOf));
  const monthStart = day(number(dateName(today).slice(0, 7) + '-01T00:00:00+09:00'));
  const last = period === 'custom' ? day(number(end)) : today - (period === 'yesterday' ? 1 : 0);
  const first = period === 'custom' ? day(number(start)) : period === 'month' ? monthStart
    : last - (Number(period) || 1) + 1;
  if (!Number.isFinite(first + last) || first > last || last > today || last - first >= 366) return null;
  return { first, last, length: last - first + 1 };
}

export function snapshotModel(data) {
  const now = number(data.asOf);
  if (!Number.isFinite(now) || !Array.isArray(data.rows)) throw Error('Invalid snapshot');
  const rows = data.rows.map(r => {
    const time = number(r.at);
    if (!Number.isFinite(time) || time > now || (r.kind !== 'guest' && !r.account)) throw Error('Invalid activity');
    return { ...r, time, day: day(time), date: dateName(day(time)) };
  });
  const accounts = byAccount(rows.filter(r => r.kind === 'signup'));
  if (rows.some(r => r.account && !accounts.has(r.account))) throw Error('Unregistered account');
  const activity = rows.filter(r => r.account && r.kind !== 'review');
  const daily = new Map();
  for (const row of activity) {
    if (!daily.has(row.day)) daily.set(row.day, []);
    daily.get(row.day).push(row);
  }
  const activeDays = new Map();
  for (const [d, list] of daily) activeDays.set(d, byAccount(list));
  const cumulative = {
    signup: rows.filter(r => r.kind === 'signup'),
    vote: rows.filter(r => r.kind === 'vote'),
    photo: rows.filter(r => r.kind === 'photo'),
    invite: rows.filter(r => r.kind === 'invite'),
    pending: rows.filter(r => r.kind === 'report' && ['received', 'triaged'].includes(r.state)),
    guest: rows.filter(r => r.kind === 'guest'),
  };
  const feedback = rows.filter(r => r.kind === 'vote' || r.kind === 'guest');
  const firstFeedback = new Map();
  for (const row of feedback) {
    const first = firstFeedback.get(row.photo);
    if (!first || row.time < first.time) firstFeedback.set(row.photo, row);
  }
  const waiting = cumulative.photo.filter(row => !firstFeedback.has(row.photo));
  const photos = cumulative.photo.filter(row => firstFeedback.get(row.photo)?.time >= row.time);

  function trend(length) {
    return Array.from({length}, (_,index) => {
      const d = day(now) - length + 1 + index;
      const members = new Set();
      for (let i = d - 29; i <= d; i++) {
        for (const id of activeDays.get(i) ?? []) members.add(id);
      }
      const list = daily.get(d) ?? [];
      return { date: dateName(d), list, dau: byAccount(list).size, mau: members.size };
    });
  }

  function select(range) {
    const { first, last, length } = range;
    const period = rows.filter(r => r.day >= first && r.day <= last);
    const previous = rows.filter(r => r.day >= first - length && r.day < first);
    const totals = Object.fromEntries(['signup','vote','photo','invite','guest','comment','report','review'].map(kind => {
      const list = period.filter(r => r.kind === kind);
      const prior = previous.filter(r => r.kind === kind).length;
      return [kind,{list, prior, change: prior ? percent(list.length - prior,prior) : null}];
    }));
    const steps = [];
    let candidates = totals.signup.list;
    for (const kind of ['signup','vote','photo','invite']) {
      if (kind !== 'signup') {
        const prior = new Map(candidates.map(r => [r.account,r.time]));
        const next = new Map();
        for (const row of totals[kind].list) {
          if (prior.has(row.account) && row.time >= prior.get(row.account) && !next.has(row.account)) next.set(row.account,row);
        }
        candidates = [...next.values()];
      }
      steps.push({kind,list:candidates,rate:percent(candidates.length,totals.signup.list.length)});
    }
    const retention = [1,7,30].map(n => {
      const cohort = totals.signup.list.filter(r => r.day+n < day(now));
      const returned = cohort.filter(r => activeDays.get(r.day+n)?.has(r.account));
      return { n, cohort:cohort.length, returned, rate:percent(returned.length,cohort.length) };
    });
    const categories = [...new Set(period.map(r=>r.category).filter(Boolean))].map(category => ({
      category, photos: totals.photo.list.filter(r=>r.category===category),
      votes: totals.vote.list.filter(r=>r.category===category),
    }));
    const published = new Set(totals.photo.list.map(r=>r.photo));
    const rated = totals.vote.list.filter(r=>published.has(r.photo));
    const reports = totals.report.list;
    const targets = new Set(reports.map(r=>r.target)).size;
    const reasons = [...new Set(reports.map(r=>r.reason))].map(reason=>({reason,list:reports.filter(r=>r.reason===reason)}));
    const selectedPhotos = photos.filter(r=>published.has(r.photo));
    const firstMinutes = selectedPhotos.reduce((sum,r)=>sum+(firstFeedback.get(r.photo).time-r.time)/60000,0);
    return {totals,steps,retention,categories,targets,reasons,
      waiting: waiting.filter(r=>published.has(r.photo)),
      average:published.size ? rated.length / published.size : null,
      minutes:selectedPhotos.length ? firstMinutes / selectedPhotos.length : null};
  }
  return { cumulative, trend, select, asOf:data.asOf };
}

export const countAccounts = list => byAccount(list).size;
export function grouped(list) {
  const result = new Map();
  for (const row of list) {
    const key = row.account ?? 'guest';
    const item = result.get(key) ?? { ...row, count:0 };
    result.set(key, { ...item, date:row.date, count:item.count+1 });
  }
  return [...result.values()];
}

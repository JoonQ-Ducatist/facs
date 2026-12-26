import { identity, failure, json } from '../../server/growthCore.js';
import { analyticsAccessToken } from '../../server/googleAccess.js';
import { externalEventFilter } from '../../server/analyticsAudience.js';
import { GA_INSIGHT_EVENTS } from '../../server/gaInsights.js';

const cache = new Map();

const activeUsers = [{ name: 'activeUsers' }];
const externalActivity = externalEventFilter(['page_view', 'external_active', ...GA_INSIGHT_EVENTS]);

async function query(property, token, method, body) {
  const response = await fetch('https://analyticsdata.googleapis.com/v1beta/properties/'+property+':'+method, {
    method:'POST', headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(body), signal:AbortSignal.timeout(7000),
  });
  if (!response.ok) {
    console.warn('GA4 report unavailable', method, response.status);
    return null;
  }
  const result = await response.json();
  if (result.metadata?.subjectToThresholding || result.metadata?.samplingMetadatas?.length || result.rowCount > 500) return null;
  // GA4 can omit empty rows and zero-valued fields from a successful report.
  if (!result.rows && result.rowCount !== 0 && !result.metricHeaders?.length && result.kind !== 'analyticsData#'+method) {
    console.warn('GA4 missing report fields', method, Object.keys(result));
    return null;
  }
  const rows = (result.rows ?? []).map(r=>({name:r.dimensionValues?.[0]?.value,count:Number(r.metricValues[0].value)}));
  return rows.every(r=>Number.isSafeInteger(r.count) && r.count >= 0) ? rows : null;
}

async function gaReport(days) {
  const property = process.env.GA4_PROPERTY_ID || '557370310';
  if (!/^\d+$/.test(property)) throw Error('UNAVAILABLE');
  const key = property + ':' + days;
  const current = cache.get(key);
  if (current && current.until > Date.now()) return current.data;
  const token = await analyticsAccessToken();
  const dateRanges = [{startDate:days+'daysAgo',endDate:'yesterday'}];
  const report = (dimension, metrics, filter=externalActivity) => query(property, token, 'runReport', {
    dateRanges, dimensions:[{name:dimension}], metrics, dimensionFilter:filter, limit:500,
  });
  const reports = await Promise.allSettled([
    report('country',activeUsers), report('browser',activeUsers),
    report('eventName',[{name:'eventCount'}],externalEventFilter(GA_INSIGHT_EVENTS)),
    report('date',activeUsers),
    query(property,token,'runReport',{
      dateRanges:[{startDate:'30daysAgo',endDate:'yesterday'}],
      metrics:activeUsers, dimensionFilter:externalActivity,
    }),
  ]);
  const [countries,browsers,events,daily,monthly] = reports.map(r=>r.status==='fulfilled'?r.value:null);
  if (!events && !daily && !browsers && !countries && !monthly) throw Error('UNAVAILABLE');
  const data = {countries,browsers,events,daily,mau:monthly ? monthly[0]?.count ?? 0 : null,checkedAt:new Date().toISOString()};
  cache.set(key,{data,until:Date.now()+600000});
  return data;
}

async function realtimeReport() {
  const property = process.env.GA4_PROPERTY_ID || '557370310';
  if (!/^\d+$/.test(property)) throw Error('UNAVAILABLE');
  const token = await analyticsAccessToken();
  // The realtime API accepts event names, but not event-scoped custom dimensions.
  const rows = await query(property,token,'runRealtimeReport',{
    dimensions:[{name:'eventName'}], metrics:activeUsers,
    dimensionFilter:{filter:{fieldName:'eventName',stringFilter:{matchType:'EXACT',value:'external_active'}}},
  });
  if (!rows || rows.length > 1 || (rows.length && rows[0].name !== 'external_active')) return null;
  return {count:rows[0]?.count ?? 0, checkedAt:new Date().toISOString()};
}

export async function GET(request) {
  try {
    const {member} = await identity(request,{admin:true});
    const params = new URL(request.url).searchParams;
    if (params.get('source') === 'realtime' && params.size === 1) {
      try {
        return json({ok:true,data:await realtimeReport()});
      } catch {
        console.warn('GA4 realtime request failed');
        return json({ok:true,data:null,code:'GA4_UNAVAILABLE'});
      }
    }
    if (params.get('source') === 'ga4') {
      const days = Number(params.get('days'));
      if (![7,30,60,90].includes(days)) throw Error('INPUT');
      try {
        return json({ok:true,data:await gaReport(days)});
      } catch {
        return json({ok:true,data:null,code:'GA4_UNAVAILABLE'});
      }
    }
    if (params.size) throw Error('INPUT');
    const {data,error} = await member.rpc('admin_activity_snapshot');
    if (error) throw Error(error.code==='42501'?'FORBIDDEN':'UNAVAILABLE');
    return json({ok:true,data});
  } catch (error) {
    return failure(error);
  }
}

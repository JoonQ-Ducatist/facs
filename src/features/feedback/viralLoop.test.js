import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validViralResult,resultCardText,drawViralResult} from './viralResult.js';
import {rememberViralReferral,claimViralReferral} from './viralReferral.js';

const example={available:true,source:'community',evaluation:'binary',total:5,yes:3,checkedAt:'2026-12-23T00:00:00Z'};
const storage=()=>{const values=new Map();return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};};

test('viral result export requires five valid saved opinions and handles each approved evaluation source',()=>{
 assert.equal(validViralResult({...example,total:4}),false);
 assert.equal(validViralResult({...example,yes:6}),false);
 assert.equal(validViralResult({...example,source:'unclassified'}),false);
 assert.equal(validViralResult(example),true);
 assert.equal(validViralResult({...example,evaluation:'numeric_age',averageAge:34.2}),true);
 assert.equal(validViralResult({...example,source:'invite',evaluation:'numeric_age',averageAge:34.2}),false);
});

test('four-language graphics use stored totals and no user photo, handle, or question',()=>{
 for(const locale of ['ko','en','zh','es']){
  const values=[];const context={fillRect(){},fillText(value){values.push(value);}};
  const canvas={getContext:()=>context};
  drawViralResult(canvas,{...example,question:'private health question',author:'private-user',imageUrl:'https://example.test/private'},locale);
  assert.equal(canvas.width,1080);assert.equal(canvas.height,1350);
  assert.equal(resultCardText(example,locale).value,'60%');
  assert.ok(values.includes('factsmack.com'));
  assert.doesNotMatch(values.join(' '),/private|https:/);
 }
});

test('verified referral receipt keeps first eligible claim, retries transient errors, and emits no token to analytics',async()=>{
 const state=storage();const first='a'.repeat(64);const second='b'.repeat(64);
 rememberViralReferral('invalid',state);rememberViralReferral(first,state);rememberViralReferral(second,state);
 assert.equal(await claimViralReferral('ko',state,async()=>({ok:false}),()=>assert.fail()),false);
 let requests=0;const events=[];
 assert.equal(await claimViralReferral('ko',state,async(action,body)=>{requests++;assert.equal(action,'claim-viral-referral');assert.equal(body.claim,first);return {ok:true,claimed:true};},(...args)=>events.push(args)),true);
 assert.deepEqual(events,[['invite_referral_claimed',{locale:'ko'}]]);
 assert.equal(await claimViralReferral('ko',state,async()=>{requests++;return{ok:true};}),false);assert.equal(requests,1);
});

test('viral aggregate is admin-only, filters classified recipients, and prevents incomplete cohort ratios',async()=>{
 const sql=await readFile(new URL('../../../supabase/migrations/202612230001_viral_invite_loop.sql',import.meta.url),'utf8');
 assert.match(sql,/get_viral_invite_metrics\(window_days integer\)/);assert.match(sql,/role='admin'\) then raise insufficient_privilege/);
 assert.match(sql,/where a\.eligible/);assert.match(sql,/effective_at/);assert.match(sql,/activated_at<now\(\)-interval '14 days'/);
 assert.match(sql,/get_my_viral_result\(target_post_id uuid\)/);assert.match(sql,/p\.author_id=auth\.uid\(\).*p\.visibility='public'/);
});

test('invite composer requires consent and guest reply has explicit photo upload destination',async()=>{
 const composer=await readFile(new URL('./QuickInviteDialog.jsx',import.meta.url),'utf8');const guest=await readFile(new URL('./GuestFeedback.jsx',import.meta.url),'utf8');
 assert.match(composer,/if\(!photo \|\| !consent \|\| pending\.current\)return/);
 assert.match(composer,/photo\.activeInvite&&/);assert.match(guest,/entryUrl\('upload',locale\)/);assert.match(guest,/entryUrl\('rate',locale\)/);
});

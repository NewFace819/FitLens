/* Schedule model: Session[] in localStorage. Pure logic, no DOM. Pass the Storage object in.
   Session = { id, workoutId, date 'YYYY-MM-DD', time 'HH:mm'|null, status 'planned'|'done'|'skipped', light? 1|2, extra? 1..60 }
   light: set by the draft after a hard (1) or pain (2) week; the workout is run with that many sets fewer
   (draft-model.js lightenWorkout). Missing = the workout as written.
   extra: set by the draft so the session fills the minutes the user chose; the workout is run with that many
   steps added (draft-model.js extendWorkout: a set, or a minute for a timed block). Missing = as written.
   skipped: started but stopped for pain before the first set.
   Mutations return { ok:true, ... } or { ok:false, reason }, so the UI can explain a refusal. */
(function(root){
'use strict';
/* Static require() calls so React Native's Metro bundler can follow them; the browser has no `module`, so it uses the globals. */
const CJS=typeof module!=='undefined'&&Boolean(module.exports);
const Dates=CJS?require('./shared/dates.js'):root.FitLensDates;
const Storage=CJS?require('./shared/storage.js'):root.FitLensStorage;
const Ids=CJS?require('./shared/ids.js'):root.FitLensIds;
const C=CJS?require('./shared/constants.js'):root.FitLensConstants;
const KEY='fitlens.sessions';
const LEGACY_LIBRARY_TO_TEMPLATE={bodyweight:'tpl-bodyweight',upper:'tpl-upper-plan',lower:'tpl-lower-plan',core:'tpl-core',bands:'tpl-bands',walk:'tpl-walk',cardio:'tpl-cardio',full:'tpl-full-plan'};

const isLight=v=>v===1||v===2;
const isExtra=v=>Number.isInteger(v)&&v>=1&&v<=60;
function cleanSession(raw){
 if(!raw||typeof raw.id!=='string'||!raw.id||typeof raw.workoutId!=='string'||!raw.workoutId||!Dates.isValidDate(raw.date))return null;
 const s={id:raw.id,workoutId:raw.workoutId,date:raw.date,time:Dates.isValidTime(raw.time)?raw.time:null,status:C.SessionStatus.includes(raw.status)?raw.status:'planned'};
 if(typeof raw.legacyKey==='string')s.legacyKey=raw.legacyKey;
 if(isLight(raw.light))s.light=raw.light;
 if(isExtra(raw.extra))s.extra=raw.extra;
 return s;
}
const byWhen=(a,b)=>Dates.compare(a.date,b.date)||Dates.compare(a.time||'99:99',b.time||'99:99')||Dates.compare(a.id,b.id);
const copy=s=>({...s});

/* opts.workoutExists(id): boolean (optional) */
function createScheduleModel(storage,opts={}){
 const workoutExists=opts.workoutExists||(()=>true);
 const read=()=>{const raw=Storage.read(storage,KEY,[]);return (Array.isArray(raw)?raw:[]).map(cleanSession).filter(Boolean);};
 const write=list=>Storage.write(storage,KEY,list);
 const clashes=(list,date,time,exceptId)=>time!==null&&list.some(s=>s.id!==exceptId&&s.date===date&&s.time===time);

 function listSessions(){return read().sort(byWhen).map(copy);}
 function getSession(id){const s=read().find(x=>x.id===id);return s?copy(s):null;}
 function getWeekSchedule(weekStart){
  const days=Dates.weekDates(weekStart);if(!days.length)return [];
  return read().filter(s=>s.date>=days[0]&&s.date<=days[6]).sort(byWhen).map(copy);
 }
 function addSession(data={}){
  const time=data.time===undefined||data.time===null?null:data.time;
  if(typeof data.workoutId!=='string'||!data.workoutId||!workoutExists(data.workoutId))return {ok:false,reason:'workoutNotFound'};
  if(!Dates.isValidDate(data.date))return {ok:false,reason:'invalidDate'};
  if(time!==null&&!Dates.isValidTime(time))return {ok:false,reason:'invalidTime'};
  const list=read();if(clashes(list,data.date,time,null))return {ok:false,reason:'conflict'};
  const s={id:Ids.newId('ss'),workoutId:data.workoutId,date:data.date,time,status:'planned'};
  if(isLight(data.light))s.light=data.light;
  if(isExtra(data.extra))s.extra=data.extra;
  list.push(s);return write(list)?{ok:true,session:copy(s)}:{ok:false,reason:'storage'};
 }
 function updateSession(id,patch={}){
  const list=read(),i=list.findIndex(s=>s.id===id);if(i<0)return {ok:false,reason:'notFound'};
  const next={...list[i]};
  if(patch.date!==undefined){if(!Dates.isValidDate(patch.date))return {ok:false,reason:'invalidDate'};next.date=patch.date;}
  if(patch.time!==undefined){if(patch.time!==null&&!Dates.isValidTime(patch.time))return {ok:false,reason:'invalidTime'};next.time=patch.time;}
  if(clashes(list,next.date,next.time,id))return {ok:false,reason:'conflict'};
  list[i]=next;return write(list)?{ok:true,session:copy(next)}:{ok:false,reason:'storage'};
 }
 const moveSession=(id,date)=>updateSession(id,{date});
 function removeSession(id){const list=read();if(!list.some(s=>s.id===id))return false;return write(list.filter(s=>s.id!==id));}
 function markSessionDone(id){
  const list=read(),i=list.findIndex(s=>s.id===id);if(i<0)return null;
  list[i]={...list[i],status:'done'};return write(list)?copy(list[i]):null;
 }
 /* The session was started but stopped (pain) before its first set: it is over, and it is not a done session.
    A session that is already done stays done. null = not found or storage. */
 function markSessionSkipped(id){
  const list=read(),i=list.findIndex(s=>s.id===id);if(i<0)return null;
  if(list[i].status!=='planned')return copy(list[i]);
  list[i]={...list[i],status:'skipped'};return write(list)?copy(list[i]):null;
 }
 /* Undo of markSessionDone / markSessionSkipped, for when the workout recorded for a session is deleted:
    the session goes back to planned. A planned session is returned unchanged. null = not found or storage. */
 function reopenSession(id){
  const list=read(),i=list.findIndex(s=>s.id===id);if(i<0)return null;
  if(list[i].status==='planned')return copy(list[i]);
  list[i]={...list[i],status:'planned'};return write(list)?copy(list[i]):null;
 }
 /* Copies a week's sessions to the same weekdays of another week, as new planned sessions.
    options.replace: first remove the target week's PLANNED sessions, so the target week ends up
    matching the source week instead of piling up. Done/skipped sessions are history and stay.
    Without it, sessions are added next to what is there and a timed clash is skipped.
    The light flag is NOT copied: a lighter week answers one check-in, it should not repeat by copy.
    options.fromDate (YYYY-MM-DD, usually today): days before it are over, so nothing is copied onto
    them and replace leaves their sessions alone. Those copies count as skipped. */
 function copyWeek(fromWeek,toWeek,options={}){
  const from=Dates.weekStartOf(fromWeek),to=Dates.weekStartOf(toWeek);
  if(!from||!to)return {ok:false,reason:'invalidDate'};if(from===to)return {ok:false,reason:'sameWeek'};
  const fromDate=options&&Dates.isValidDate(options.fromDate)?options.fromDate:null,open=d=>!fromDate||d>=fromDate;
  const toDays=Dates.weekDates(to),inTarget=s=>s.date>=toDays[0]&&s.date<=toDays[6];
  let list=read();const before=list.length;
  if(options&&options.replace)list=list.filter(s=>!(inTarget(s)&&s.status==='planned'&&open(s.date)));
  const removed=before-list.length;
  const fromDays=Dates.weekDates(from),created=[];let skipped=0;
  for(const s of list.filter(x=>x.date>=fromDays[0]&&x.date<=fromDays[6]).sort(byWhen)){
   const date=Dates.addDays(to,fromDays.indexOf(s.date));
   if(!open(date)||clashes(list,date,s.time,null)){skipped++;continue;}
   const c={id:Ids.newId('ss'),workoutId:s.workoutId,date,time:s.time,status:'planned'};if(isExtra(s.extra))c.extra=s.extra;list.push(c);created.push(c);
  }
  return write(list)?{ok:true,created:created.map(copy),skipped,removed}:{ok:false,reason:'storage'};
 }
 /* Puts a new plan into a week in ONE write: the week's planned sessions are replaced by `sessions`
    ({workoutId,date,time,light?,extra?}); done/skipped sessions stay. A new session outside the week, with an unknown
    workout or bad values, or clashing with one that stays, is skipped. If storage fails nothing changes,
    so the old plan is never lost half-way (unlike removing sessions one by one and then adding). */
 function replaceWeekPlan(weekStart,sessions){
  const start=Dates.weekStartOf(weekStart);if(!start||!Array.isArray(sessions))return {ok:false,reason:'invalidDate'};
  const days=Dates.weekDates(start),inWeek=d=>d>=days[0]&&d<=days[6];
  let list=read();const before=list.length;
  list=list.filter(s=>!(inWeek(s.date)&&s.status==='planned'));
  const removed=before-list.length,created=[];let skipped=0;
  for(const s of sessions){
   const time=s&&s.time!==undefined&&s.time!==null?s.time:null;
   if(!s||typeof s.workoutId!=='string'||!workoutExists(s.workoutId)||!Dates.isValidDate(s.date)||!inWeek(s.date)||
     (time!==null&&!Dates.isValidTime(time))||clashes(list,s.date,time,null)){skipped++;continue;}
   const c={id:Ids.newId('ss'),workoutId:s.workoutId,date:s.date,time,status:'planned'};if(isLight(s.light))c.light=s.light;if(isExtra(s.extra))c.extra=s.extra;list.push(c);created.push(c);
  }
  return write(list)?{ok:true,created:created.map(copy),skipped,removed}:{ok:false,reason:'storage'};
 }
 /* Next planned session at or after `now`. A session with no time counts for the whole day. */
 function getNextSession(now=new Date()){
  const today=Dates.todayStr(now),time=Dates.nowTimeStr(now);
  const next=read().filter(s=>s.status==='planned'&&(s.date>today||(s.date===today&&(s.time===null||s.time>=time)))).sort(byWhen)[0];
  return next?copy(next):null;
 }
 /* One-way migration of old data. Input is already parsed:
    plan = FitLensPlan weekly plan {weekStart, days[7]} | null, singles = FitLensReminders.singles(),
    resolveSingle(single) -> workoutId | null (the caller makes a custom Workout for it). Safe to run repeatedly. */
 function migrateLegacy({plan=null,singles=[],resolveSingle=()=>null}={}){
  const list=read(),known=new Set(list.map(s=>s.legacyKey).filter(Boolean));let added=0;
  /* getWorkoutId is lazy so a custom Workout is only created for a session that will really be added. */
  const push=(legacyKey,getWorkoutId,date,time)=>{
   if(known.has(legacyKey)||!Dates.isValidDate(date)||clashes(list,date,time,null))return;
   const workoutId=getWorkoutId();if(!workoutId)return;
   list.push({id:Ids.newId('ss'),workoutId,date,time,status:'planned',legacyKey});known.add(legacyKey);added++;
  };
  if(plan&&Array.isArray(plan.days)&&Dates.isValidDate(plan.weekStart)){
   plan.days.forEach((d,i)=>{
    if(!d||typeof d.id!=='string')return;
    const tplId=LEGACY_LIBRARY_TO_TEMPLATE[d.id];if(!tplId)return;
    const time=d.timing&&Dates.isValidTime(d.timing.time)?d.timing.time:null;
    push('plan:'+plan.weekStart+':'+(typeof d.sessionId==='string'?d.sessionId:i),()=>tplId,Dates.addDays(plan.weekStart,i),time);
   });
  }
  for(const s of Array.isArray(singles)?singles:[]){
   if(!s||typeof s.id!=='string'||!s.schedule)continue;
   const key='single:'+s.id;if(known.has(key))continue;
   push(key,()=>resolveSingle(s),s.schedule.date,Dates.isValidTime(s.schedule.time)?s.schedule.time:null);
  }
  return added&&!write(list)?{ok:false,reason:'storage',added:0}:{ok:true,added};
 }
 return {listSessions,getSession,getWeekSchedule,addSession,updateSession,moveSession,removeSession,markSessionDone,markSessionSkipped,reopenSession,copyWeek,replaceWeekPlan,getNextSession,migrateLegacy};
}
const api={KEY,createScheduleModel};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FitLensScheduleModel=api;
})(typeof window!=='undefined'?window:globalThis);

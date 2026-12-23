/* Draft model: suggests a week from a profile. Pure logic, no storage, no DOM.
   profile = { goal, daysPerWeek 2..5, minutes, equipment[], avoidRegions[] }  (docs/design/DATA_CONTRACT.md)
   Safety rule: a workout is never suggested if ANY of its exercises loads a region in avoidRegions.
   (The old FitLensPlan.build compared whole routines; this checks the exercises themselves.) */
(function(root){
'use strict';
/* Static require() calls so React Native's Metro bundler can follow them; the browser has no `module`, so it uses the globals. */
const CJS=typeof module!=='undefined'&&Boolean(module.exports);
const WM=CJS?require('./workout-model.js'):root.FitLensWorkoutModel;
const Ex=CJS?require('./shared/exercises.js'):root.FitLensExercises;
const Dates=CJS?require('./shared/dates.js'):root.FitLensDates;
const C=CJS?require('./shared/constants.js'):root.FitLensConstants;

/* Weekday offsets from Monday for each frequency; same spread as the old FitLensPlan. */
const PATTERNS=Object.freeze({2:[1,4],3:[0,2,4],4:[0,1,3,5],5:[0,1,3,4,5]});
const GYM_EQUIPMENT=Object.freeze(['dumbbells','bands','mat','bench']);

/* Turn the old onboarding form (FitLensPlan.normalize output) into a profile. */
function profileFromLegacyForm(form){
 const f=form||{};
 const equipment=f.place==='gym'?[...GYM_EQUIPMENT]:(Array.isArray(f.equipment)?f.equipment.filter(x=>C.Equipment.includes(x)):[]);
 return {goal:f.goal||'habit',experience:f.experience||'new',daysPerWeek:f.frequency||3,minutes:f.duration||30,equipment,avoidRegions:f.body==='yes'&&Array.isArray(f.regions)?f.regions.filter(r=>C.Region.includes(r)):[]};
}

/* Experience, as the app stores it (beginner/intermediate/advanced). Older onboarding wrote new/returning/regular. */
const EXPERIENCE=['beginner','intermediate','advanced'];
const LEGACY_EXPERIENCE={new:'beginner',returning:'beginner',regular:'intermediate'};
function cleanExperience(e){return EXPERIENCE.includes(e)?e:LEGACY_EXPERIENCE[e]||'beginner';}

function cleanProfile(p){
 const x=p&&typeof p==='object'?p:{};
 return {
  goal:C.Goal.includes(x.goal)?x.goal:'habit',
  experience:cleanExperience(x.experience),
  daysPerWeek:Number.isInteger(x.daysPerWeek)&&PATTERNS[x.daysPerWeek]?x.daysPerWeek:3,
  minutes:Number.isFinite(x.minutes)&&x.minutes>0?x.minutes:30,
  equipment:[...new Set((Array.isArray(x.equipment)?x.equipment:[]).filter(e=>C.Equipment.includes(e)))],
  avoidRegions:[...new Set((Array.isArray(x.avoidRegions)?x.avoidRegions:[]).filter(r=>C.Region.includes(r)))]
 };
}
const overlaps=(a,b)=>a.some(x=>b.includes(x));

/* Most training days in a row within a week: beginners 2, everyone else 3 (the longest run in PATTERNS). */
const maxRunFor=experience=>cleanExperience(experience)==='beginner'?2:3;
/* Longest run of consecutive day offsets, e.g. [3,4,5,6] -> 4. */
function longestRun(offsets){
 let best=0,run=0,prev=-2;
 for(const o of [...offsets].sort((a,b)=>a-b)){run=o===prev+1?run+1:1;best=Math.max(best,run);prev=o;}
 return best;
}
/* Which weekdays (offsets from Monday) get a session. Days before fromDate are already over, so they are never used.
   The usual pattern is kept when it still fits; otherwise the sessions are spread over the days left, starting today.
   With fewer days left than sessions wanted, every day left gets one (the caller shows how many were dropped).
   No more than maxRun days in a row: if the choice above breaks that, the most days that keep it are used,
   with the fewest back-to-back days, earliest first. Sessions that do not fit are dropped for this week. */
function pickDays(start,want,fromDate,maxRun=3){
 const pattern=PATTERNS[want]||PATTERNS[3];
 const left=[0,1,2,3,4,5,6].filter(o=>!fromDate||Dates.addDays(start,o)>=fromDate);
 const choice=pattern.every(o=>left.includes(o))?[...pattern]
  :left.length<=want?left
  :want===1?[left[0]]
  :Array.from({length:want},(_,i)=>left[Math.round(i*(left.length-1)/(want-1))]);
 if(longestRun(choice)<=maxRun)return choice;
 let best=null;
 for(let mask=1;mask<1<<left.length;mask++){
  const days=left.filter((_,i)=>mask>>i&1);
  if(days.length>want||longestRun(days)>maxRun)continue;
  const pairs=days.filter((d,i)=>i>0&&days[i-1]===d-1).length;
  if(!best||days.length>best.days.length||(days.length===best.days.length&&(pairs<best.pairs||(pairs===best.pairs&&days.join()<best.days.join()))))best={days,pairs};
 }
 return best?best.days:[];
}

/* Last week's check-in result (Tu's getLoadAdjustForWeek): -0.3 (pain) … +0.1 (felt easy). Anything else → 0.
   Hard (-0.1/-0.2) and pain (-0.3) weeks choose the SAME workouts as a normal week and lower the dose of
   each session instead (lightenWorkout: 1 set less after hard, 2 after pain; and extraFor adds only half of
   the usual extra after hard, none after pain). A pain week also drops one session
   (never below 2 a week). An easy week (+0.1) gets a bigger time budget and prefers longer workouts.
   The safety filter (avoidRegions, equipment) runs first and is never relaxed.
   adjust.minutes is the check-in's time budget; workouts are chosen with it only in an easy week. */
const LOAD_MIN=-0.3,LOAD_MAX=0.1;
function adjustFor(p,loadAdjust){
 const a=Number.isFinite(loadAdjust)?Math.min(LOAD_MAX,Math.max(LOAD_MIN,loadAdjust)):0;
 const reason=a<=LOAD_MIN?'pain':a<0?'hard':a>0?'easy':null;
 return {loadAdjust:a,reason,minutes:Math.max(10,Math.round(p.minutes*(1+a))),daysPerWeek:reason==='pain'?Math.max(2,p.daysPerWeek-1):p.daysPerWeek};
}
/* Sets to take off each session: 1 after a hard week, 2 after a pain week, 0 otherwise. */
const lightFor=reason=>reason==='pain'?2:reason==='hard'?1:0;
const TIMED=/^(\d+)\s*min/i;
/* A lighter COPY of a workout; the workout passed in (a template, usually) is not changed.
   n sets are removed in total, each from the exercise with the highest level (tie: the one with more sets;
   tie: the last one), never below 1 set per exercise. A timed block ("5 min") has no sets to drop, so it
   loses n minutes instead, never below 1. The exercises and their order stay the same, so the regions and
   the equipment (the safety filter) cannot change. n other than 1 or 2 returns a plain copy. */
function lightenWorkout(workout,n){
 const items=workout.items.map(i=>({...i})),out={...workout,items};
 if(n!==1&&n!==2)return out;
 const level=i=>{const e=Ex.getExercise(i.exerciseId);return e?e.level:1;};
 for(const i of items){const m=TIMED.exec(String(i.reps));if(m)i.reps=Math.max(1,Number(m[1])-n)+' min';}
 for(let k=0;k<n;k++){
  const pick=items.filter(i=>!TIMED.test(String(i.reps))&&i.sets>1)
   .sort((a,b)=>level(b)-level(a)||b.sets-a.sets||items.indexOf(b)-items.indexOf(a))[0];
  if(pick)pick.sets-=1;
 }
 return out;
}

/* The other direction: a longer COPY of a workout, so a session can fill the minutes the user chose.
   n steps are added, each to the exercise that takes the least time so far (tie: the first one): one more set,
   or one more minute for a timed block. Same exercises, same order, so the regions and the equipment cannot
   change. extraFor decides n; a session keeps it as `extra`. */
const itemSeconds=i=>{const m=TIMED.exec(String(i.reps));return i.sets*((m?Number(m[1])*60:40)+i.rest);};
const nextToGrow=items=>items.reduce((best,i)=>!best||itemSeconds(i)<itemSeconds(best)?i:best,null);
function grow(i){const m=TIMED.exec(String(i.reps));if(m)i.reps=Number(m[1])+1+' min';else i.sets+=1;}
function extendWorkout(workout,n){
 const items=workout.items.map(i=>({...i})),out={...workout,items};
 if(!items.length||!Number.isInteger(n)||n<1)return out;
 for(let k=0;k<Math.min(n,60);k++)grow(nextToGrow(items));
 return out;
}
/* Most sets of one exercise, and most minutes of one timed block, that extraFor goes up to. */
const capsFor=experience=>cleanExperience(experience)==='beginner'?{sets:3,minutes:10}:{sets:4,minutes:15};
/* How many steps to add so the workout comes as close to `minutes` as it can without going over it or over the caps.
   reason (adjustFor): after a hard week half of them, after a pain week none; an easy week may go 2 steps past
   the caps, so it is also a little longer for someone already at them. */
function extraFor(workout,minutes,experience,reason=null){
 if(reason==='pain'||!workout.items.length)return 0;
 const caps=capsFor(experience),items=workout.items.map(i=>({...i}));let n=0,bonus=reason==='easy'?2:0;
 while(n<60){
  const pick=nextToGrow(items),m=TIMED.exec(String(pick.reps));
  if((m?Number(m[1])>=caps.minutes:pick.sets>=caps.sets)&&bonus--<=0)break;
  grow(pick);
  if(items.reduce((s,i)=>s+itemSeconds(i),0)>minutes*60)break;
  n++;
 }
 return reason==='hard'?Math.floor(n/2):n;
}
/* The workout as a planned session runs it: its extra steps first, then the sets taken off after a hard or pain week. */
const sessionWorkout=(workout,session)=>lightenWorkout(extendWorkout(workout,session&&session.extra),session&&session.light);

/* How heavy a workout is on paper, as two numbers that must be read together (neither is fair alone):
   seconds = the same sum as estimateMinutes, not rounded; effort = sets x exercise level.
   Levels were set by hand. This measures the plan, not the body. */
function loadOf(workout){
 let seconds=0,effort=0;
 for(const i of workout.items){const m=TIMED.exec(String(i.reps)),e=Ex.getExercise(i.exerciseId);
  seconds+=i.sets*((m?Number(m[1])*60:40)+i.rest);effort+=i.sets*(e?e.level:1);}
 return {seconds,effort};
}
/* workouts: Workout[] (usually listWorkouts()). Only workouts that carry `goals` are suggested (the plan templates).
   Returns { weekStart, profile, adjust, sessions:[{workoutId,date,time:null}], missedDays } or null when nothing safe is available.
   After a hard or pain week every session also carries light: 1|2 (the sets lightenWorkout takes off).
   A session shorter than the user's minutes carries extra: n (the steps extendWorkout adds).
   adjust = { loadAdjust, reason: 'pain'|'hard'|'easy'|null, minutes, daysPerWeek } (what was actually used).
   options.fromDate (YYYY-MM-DD, usually today): no session is put before it. missedDays = sessions wanted that no longer fit this week.
   restLimited = some of those were dropped to keep rest days (maxRunFor), not because the days ran out.
   options.time (HH:MM): every session gets this time, so reminders can fire. Missing or invalid → null (no set time). */
function generateDraft(profile,weekStart,workouts,loadAdjust=0,options={}){
 const p=cleanProfile(profile),start=Dates.weekStartOf(weekStart);
 if(!start||!Array.isArray(workouts))return null;
 const adjust=adjustFor(p,loadAdjust);
 const safe=workouts.filter(w=>Array.isArray(w.goals)&&w.items.length>0
  &&WM.equipmentOf(w).every(e=>p.equipment.includes(e))
  &&!overlaps(WM.regionsOf(w),p.avoidRegions));
 if(!safe.length)return null;
 // Hard and pain weeks choose like a normal week (same budget, same sort); only the dose changes.
 const light=lightFor(adjust.reason),budget=light?p.minutes:adjust.minutes;
 const fits=safe.filter(w=>WM.estimateMinutes(w)<=budget);
 const pool=(fits.length?fits:safe).map(w=>({w,onGoal:w.goals.includes(p.goal),muscles:WM.musclesOf(w),minutes:WM.estimateMinutes(extendWorkout(w,extraFor(w,budget,p.experience)))}));
 // Closest to the chosen minutes first (nothing goes over them). Beginners stay gentler through capsFor:
 // at most 3 sets of an exercise and 10 minutes of a timed block.
 pool.sort((a,b)=>Number(b.onGoal)-Number(a.onGoal)||b.minutes-a.minutes||(a.w.id<b.w.id?-1:1));
 // Workouts for the goal; when only one of those is safe, the other safe ones join so the week is not one
 // workout repeated (they still come after it, see the order below).
 const forGoal=pool.filter(c=>c.onGoal),preferred=forGoal.length>1?forGoal:pool;
 const fromDate=options&&Dates.isValidDate(options.fromDate)?options.fromDate:null;
 const time=options&&Dates.isValidTime(options.time)?options.time:null;
 const longest=Math.max(...preferred.map(c=>c.minutes)),near=c=>c.minutes>=longest*0.6;
 const days=pickDays(start,adjust.daysPerWeek,fromDate,maxRunFor(p.experience)),sessions=[];let prev=null;const used=new Map();
 const restLimited=days.length<pickDays(start,adjust.daysPerWeek,fromDate,7).length;
 days.forEach((offset,i)=>{
  // Not the same workout twice in a row, even if the other one is shorter. Then close to the chosen minutes,
  // unless the previous session was yesterday: then variety matters more. After that: least used, a different
  // muscle group from the previous session, then the order above.
  const rested=i===0||offset-days[i-1]>1,again=c=>prev&&c.w.id===prev.w.id;
  const ranked=[...preferred].sort((a,b)=>Number(!!again(a))-Number(!!again(b))
   ||(rested?Number(near(b))-Number(near(a)):0)
   ||(used.get(a.w.id)||0)-(used.get(b.w.id)||0)
   ||Number(prev?overlaps(a.muscles,prev.muscles):0)-Number(prev?overlaps(b.muscles,prev.muscles):0)
   ||preferred.indexOf(a)-preferred.indexOf(b));
  const pick=ranked[0];used.set(pick.w.id,(used.get(pick.w.id)||0)+1);prev=pick;
  const extra=extraFor(pick.w,budget,p.experience,adjust.reason);
  sessions.push({workoutId:pick.w.id,date:Dates.addDays(start,offset),time,...(extra?{extra}:{}),...(light?{light}:{})});
 });
 return {weekStart:start,profile:p,adjust,sessions,missedDays:adjust.daysPerWeek-sessions.length,restLimited};
}

/* Writes a draft into the schedule. scheduleModel = createScheduleModel(...).
   Skips a session if the same workout is already planned on that date, so applying twice adds nothing new.
   options.replace: the draft replaces the week's planned sessions in one write (scheduleModel.replaceWeekPlan);
   done sessions stay. `removed` counts the planned sessions it replaced.
   The light flag of every session comes from draft.adjust.reason, not from the session objects, so a week
   whose sessions were rebuilt (the AI arrangement) is lightened too. */
function applyDraft(draft,scheduleModel,options={}){
 if(!draft||!Array.isArray(draft.sessions))return {ok:false,reason:'invalidDraft'};
 const light=lightFor(draft.adjust&&draft.adjust.reason);
 const flag=s=>({workoutId:s.workoutId,date:s.date,time:s.time,...(s.extra?{extra:s.extra}:{}),...(light?{light}:{})});
 if(options&&options.replace){
  const r=scheduleModel.replaceWeekPlan(draft.weekStart,draft.sessions.map(s=>s&&flag(s)));
  return r.ok?{ok:true,added:r.created.length,skipped:r.skipped,removed:r.removed}:{ok:false,reason:r.reason};
 }
 const existing=scheduleModel.getWeekSchedule(draft.weekStart);let added=0,skipped=0;
 for(const s of draft.sessions){
  if(existing.some(e=>e.workoutId===s.workoutId&&e.date===s.date&&e.status==='planned')){skipped++;continue;}
  const r=scheduleModel.addSession(flag(s));
  if(r.ok)added++;else skipped++;
 }
 return {ok:true,added,skipped};
}
const api={PATTERNS,pickDays,maxRunFor,longestRun,GYM_EQUIPMENT,LOAD_MIN,LOAD_MAX,adjustFor,lightFor,lightenWorkout,extendWorkout,extraFor,capsFor,sessionWorkout,loadOf,cleanProfile,profileFromLegacyForm,generateDraft,applyDraft};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FitLensDraftModel=api;
})(typeof window!=='undefined'?window:globalThis);

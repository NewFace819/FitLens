'use strict';
/* The lighter week: after a hard or pain check-in the draft keeps the workouts of a normal week and lowers
   the dose of each session (draft-model.js lightenWorkout). "Lighter" is measured with two numbers together,
   because neither is fair alone: seconds (the same sum as estimateMinutes, not rounded) and
   L = sets x exercise level. Levels were set by hand, and this is a measure of the plan, not of the body. */
const test=require('node:test'),assert=require('node:assert/strict');
const Dr=require('../draft-model.js'),W=require('../workout-model.js'),Sch=require('../schedule-model.js'),Ex=require('../shared/exercises.js'),C=require('../shared/constants.js');
const {MemoryStorage}=require('./helpers.js');
const WEEK='2026-11-09';
const workouts=W.createWorkoutModel(new MemoryStorage()).listWorkouts();
const byId=Object.fromEntries(workouts.map(w=>[w.id,w]));
const plan=workouts.filter(w=>Array.isArray(w.goals));
const subsets=a=>a.reduce((acc,x)=>acc.concat(acc.map(s=>[...s,x])),[[]]);
const timed=i=>/^(\d+)\s*min/i.exec(String(i.reps));
const secs=w=>w.items.reduce((s,i)=>{const m=timed(i);return s+i.sets*((m?Number(m[1])*60:40)+i.rest);},0);
const sets=w=>w.items.reduce((n,i)=>n+i.sets,0);
const L=w=>w.items.reduce((n,i)=>n+i.sets*Ex.getExercise(i.exerciseId).level,0);
const load=list=>({n:list.length,sec:list.reduce((s,w)=>s+secs(w),0),L:list.reduce((s,w)=>s+L(w),0)});
const week=d=>d.sessions.map(s=>Dr.sessionWorkout(byId[s.workoutId],s));
const bare=s=>{const {extra,light,...rest}=s;return rest;};

test('lightenWorkout: templates are not changed; same exercises in the same order; nothing drops below 1',()=>{
 const before=JSON.stringify(W.TEMPLATES);
 for(const w of workouts)for(const n of [1,2]){
  const copy=JSON.stringify(w),m=Dr.lightenWorkout(w,n);
  assert.equal(JSON.stringify(w),copy,'the workout passed in is not changed');
  assert.deepEqual(m.items.map(i=>i.exerciseId),w.items.map(i=>i.exerciseId));
  assert.deepEqual(W.regionsOf(m),W.regionsOf(w));assert.deepEqual(W.equipmentOf(m),W.equipmentOf(w));
  for(const i of m.items){assert.ok(i.sets>=1);const t=timed(i);if(t)assert.ok(Number(t[1])>=1);}
 }
 assert.equal(JSON.stringify(W.TEMPLATES),before);
});
test('lightenWorkout: sets come off the hardest exercise first (tie: more sets, then the last one); timed blocks lose minutes',()=>{
 const core=byId['tpl-core']; // dead-bug is level 2, the other two level 1; 2 sets each
 assert.deepEqual(core.items.map(i=>i.sets),[2,2,2]);
 assert.deepEqual(Dr.lightenWorkout(core,1).items.map(i=>i.sets),[1,2,2]);
 assert.deepEqual(Dr.lightenWorkout(core,2).items.map(i=>i.sets),[1,2,1]); // dead-bug stays at 1, then the last of the tie
 const walk=byId['tpl-walk'];
 assert.deepEqual(walk.items.map(i=>i.reps),['5 min','5 min','5 min']);
 assert.deepEqual(Dr.lightenWorkout(walk,1).items.map(i=>i.reps),['4 min','4 min','4 min']);
 assert.deepEqual(Dr.lightenWorkout(walk,2).items.map(i=>i.reps),['3 min','3 min','3 min']);
 assert.deepEqual(Dr.lightenWorkout(walk,2).items.map(i=>i.sets),walk.items.map(i=>i.sets));
 // Floors: one set and one minute are never taken away.
 const tiny={id:'wk-x',source:'custom',title:'x',updatedAt:null,items:[{exerciseId:'dead-bug',sets:1,reps:'8-12',rest:60},{exerciseId:'march-in-place',sets:1,reps:'2 min',rest:0}]};
 assert.deepEqual(Dr.lightenWorkout(tiny,2).items.map(i=>[i.sets,i.reps]),[[1,'8-12'],[1,'1 min']]);
 // Anything other than 1 or 2 is a plain copy.
 for(const n of [0,3,undefined,null,'1'])assert.deepEqual(Dr.lightenWorkout(core,n),core);
 assert.equal(Dr.lightFor('hard'),1);assert.equal(Dr.lightFor('pain'),2);assert.equal(Dr.lightFor('easy'),0);assert.equal(Dr.lightFor(null),0);
});
test('every plan template really gets lighter: seconds down, sets x level not up; pain below hard',()=>{
 for(const w of plan){const h=Dr.lightenWorkout(w,1),p=Dr.lightenWorkout(w,2);
  assert.ok(secs(h)<secs(w),w.id);assert.ok(L(h)<=L(w),w.id);assert.ok(sets(h)<=sets(w),w.id);
  assert.ok(secs(p)<secs(h),w.id);assert.ok(L(p)<=L(h),w.id);
  // What the Plan screen says is true: a set less, or (timed workouts) at least a minute shorter.
  assert.ok(sets(h)<sets(w)||secs(h)<=secs(w)-60,w.id);
  assert.ok(W.estimateMinutes(h)<W.estimateMinutes(w),w.id+': the card shows fewer minutes');
 }
});
test('EXHAUSTIVE: hard and pain weeks keep the normal week’s workouts, stay safe, and are strictly lighter, in order',()=>{
 let drafts=0,nulls=0;
 for(const goal of C.Goal)for(const experience of ['beginner','intermediate','advanced'])for(const daysPerWeek of [2,3,4,5])
 // Only dumbbells and bands matter to the plan templates today; draft.test.js runs the safety check over all 16
 // equipment sets for every loadAdjust. This keeps the run to about 2 seconds (36,864 profiles).
 for(const equipment of subsets(['dumbbells','bands']))for(const avoidRegions of subsets([...C.Region]))for(const minutes of [10,30,60]){
  const p={goal,experience,daysPerWeek,equipment,avoidRegions,minutes};
  const N=Dr.generateDraft(p,WEEK,workouts,0),h1=Dr.generateDraft(p,WEEK,workouts,-0.1),h2=Dr.generateDraft(p,WEEK,workouts,-0.2),pain=Dr.generateDraft(p,WEEK,workouts,-0.3);
  if(!N){nulls++;assert.equal(h1,null);assert.equal(h2,null);assert.equal(pain,null);continue;}drafts++;
  assert.ok(N.sessions.every(s=>!('light' in s)));
  // Same workouts on the same days as a normal week, each flagged.
  for(const h of [h1,h2]){assert.deepEqual(h.sessions.map(bare),N.sessions.map(bare));assert.ok(h.sessions.every(s=>s.light===1));}
  assert.equal(pain.sessions.length,Math.max(2,daysPerWeek-1));
  // One session fewer means other weekdays, so which workouts follow each other can differ from a normal week;
  // it starts with the same one, and the load checks below hold for all of them.
  assert.equal(pain.sessions[0].workoutId,N.sessions[0].workoutId);assert.ok(pain.sessions.every(s=>!('extra' in s)));
  assert.ok(pain.sessions.every(s=>s.light===2));
  // Safety is untouched.
  for(const w of [...week(h2),...week(pain)]){
   assert.ok(!W.regionsOf(w).some(r=>avoidRegions.includes(r)),w.id);
   assert.ok(W.equipmentOf(w).every(e=>equipment.includes(e)),w.id);
  }
  const ln=load(week(N)),lh=load(week(h2)),lp=load(week(pain));
  assert.ok(lh.sec<ln.sec&&lh.L<=ln.L&&lh.n===ln.n,'hard is strictly lighter than normal');
  assert.ok(lp.sec<lh.sec&&lp.L<=lh.L&&lp.n<=lh.n,'pain is strictly lighter than hard');
 }
 assert.ok(drafts>0&&nulls>0,'both outcomes should occur: drafts '+drafts+', null '+nulls);
});
test('easy week: never fewer minutes than a normal week, and never a light flag',()=>{
 const mins=d=>week(d).reduce((n,w)=>n+W.estimateMinutes(w),0);
 for(const goal of C.Goal)for(const experience of ['beginner','intermediate','advanced'])for(const daysPerWeek of [2,3,4,5])
 for(const equipment of subsets(['dumbbells','bands']))for(const avoidRegions of subsets([...C.Region]))for(const minutes of [10,30,60]){
  const p={goal,experience,daysPerWeek,equipment,avoidRegions,minutes},N=Dr.generateDraft(p,WEEK,workouts,0),easy=Dr.generateDraft(p,WEEK,workouts,0.1);
  if(!N){assert.equal(easy,null);continue;}
  assert.ok(mins(easy)>=mins(N));assert.ok(easy.sessions.every(s=>!('light' in s)));
 }
});
test('applyDraft stores the flag (from adjust.reason, also when the sessions were rebuilt); copyWeek does not copy it',()=>{
 const p={goal:'habit',daysPerWeek:3,minutes:30,equipment:[],avoidRegions:[]};
 for(const [adj,light] of [[-0.2,1],[-0.3,2]])for(const replace of [true,false]){
  const sch=Sch.createScheduleModel(new MemoryStorage()),d=Dr.generateDraft(p,WEEK,workouts,adj);
  // Like the AI arrangement (ai-plan.ts readResponse): sessions rebuilt without the flag, adjust kept.
  const rebuilt={...d,sessions:d.sessions.map(s=>({workoutId:s.workoutId,date:s.date,time:s.time}))};
  assert.equal(Dr.applyDraft(rebuilt,sch,{replace}).ok,true);
  const stored=sch.getWeekSchedule(WEEK);
  assert.equal(stored.length,d.sessions.length);assert.ok(stored.every(s=>s.light===light));
  assert.equal(sch.copyWeek(WEEK,'2026-11-16').ok,true);
  const copied=sch.getWeekSchedule('2026-11-16');
  assert.equal(copied.length,stored.length);assert.ok(copied.every(s=>!('light' in s)));
 }
 const sch=Sch.createScheduleModel(new MemoryStorage());
 Dr.applyDraft(Dr.generateDraft(p,WEEK,workouts,0),sch);Dr.applyDraft(Dr.generateDraft(p,'2026-11-16',workouts,0.1),sch,{replace:true});
 assert.ok(sch.listSessions().length>0&&sch.listSessions().every(s=>!('light' in s)));
});
test('loadOf gives the two numbers this file measures with (seconds as in estimateMinutes, effort = sets x level)',()=>{
 for(const w of workouts){
  assert.deepEqual(Dr.loadOf(w),{seconds:secs(w),effort:L(w)});
  assert.equal(Math.round(Dr.loadOf(w).seconds/60),W.estimateMinutes(w));
 }
});

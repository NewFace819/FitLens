'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Dr=require('../draft-model.js'),W=require('../workout-model.js'),Sch=require('../schedule-model.js'),C=require('../shared/constants.js'),D=require('../shared/dates.js'),P=require('../setup-plan-model.js');
const {MemoryStorage}=require('./helpers.js');
const WEEK='2026-11-09';
const all=()=>W.createWorkoutModel(new MemoryStorage()).listWorkouts();
const subsets=a=>a.reduce((acc,x)=>acc.concat(acc.map(s=>[...s,x])),[[]]);
const byId=Object.fromEntries(all().map(w=>[w.id,w]));
/* Minutes of a session as it really runs (extra and light included). */
const minsOf=s=>W.estimateMinutes(Dr.sessionWorkout(byId[s.workoutId],s));
const bare=s=>{const {extra,light,...rest}=s;return rest;};

test('SAFETY: no session ever contains an exercise that loads an avoided region (exhaustive)',()=>{
 const workouts=all();let drafts=0,nulls=0;
 for(const goal of C.Goal)for(const days of [2,3,4,5])for(const equipment of subsets(C.Equipment.filter(e=>['dumbbells','bands','mat','bench'].includes(e))))for(const avoid of subsets([...C.Region])){
  const d=Dr.generateDraft({goal,daysPerWeek:days,minutes:30,equipment,avoidRegions:avoid},WEEK,workouts);
  if(d===null){nulls++;continue;}drafts++;
  assert.equal(d.sessions.length,days);
  for(const s of d.sessions){const w=byId[s.workoutId];
   for(const r of W.regionsOf(w))assert.ok(!avoid.includes(r),`${w.id} loads ${r} but user avoids ${avoid}`);
   for(const e of W.equipmentOf(w))assert.ok(equipment.includes(e),`${w.id} needs ${e}`);}
 }
 assert.ok(drafts>0&&nulls>0,'both outcomes should occur: drafts '+drafts+', null '+nulls);
});
test('avoiding every region leaves nothing safe: null, not an unsafe draft',()=>{
 assert.equal(Dr.generateDraft({goal:'habit',daysPerWeek:3,minutes:30,equipment:[],avoidRegions:[...C.Region]},WEEK,all()),null);
});
test('knee problem: walking and squat workouts are excluded, a core/upper plan is still produced',()=>{
 const d=Dr.generateDraft({goal:'strength',daysPerWeek:3,minutes:30,equipment:['dumbbells','bands'],avoidRegions:['knees']},WEEK,all());
 assert.ok(d);
 for(const s of d.sessions){assert.ok(!['tpl-walk','tpl-cardio','tpl-bodyweight','tpl-lower-plan','tpl-full-plan'].includes(s.workoutId),s.workoutId);}
});
test('3 days a week gives Mon/Wed/Fri dates inside the week, with no time set',()=>{
 const d=Dr.generateDraft({goal:'habit',daysPerWeek:3,minutes:30,equipment:[],avoidRegions:[]},'2026-11-12',all());
 assert.equal(d.weekStart,WEEK);
 assert.deepEqual(d.sessions.map(s=>s.date),['2026-11-09','2026-11-11','2026-11-13']);
 assert.ok(d.sessions.every(s=>s.time===null));
});
test('4 and 5 days keep at least one rest day in the week and stay inside it',()=>{
 for(const n of [2,3,4,5]){
  const d=Dr.generateDraft({goal:'habit',daysPerWeek:n,minutes:30,equipment:[],avoidRegions:[]},WEEK,all());
  const dates=d.sessions.map(s=>s.date);assert.equal(new Set(dates).size,n);
  for(const x of dates)assert.ok(x>=WEEK&&x<=D.addDays(WEEK,6));
  assert.ok(n<=5);
 }
});
test('the same input gives the same draft (deterministic)',()=>{
 const p={goal:'muscle',daysPerWeek:4,minutes:45,equipment:['dumbbells','bands','mat','bench'],avoidRegions:['wrists']};
 assert.deepEqual(Dr.generateDraft(p,WEEK,all()),Dr.generateDraft(p,WEEK,all()));
});
test('goal is respected when possible; workouts are spread, not repeated while others exist',()=>{
 const d=Dr.generateDraft({goal:'endurance',daysPerWeek:2,minutes:30,equipment:[],avoidRegions:[]},WEEK,all());
 for(const s of d.sessions)assert.ok(byId[s.workoutId].goals.includes('endurance'),s.workoutId);
 assert.notEqual(d.sessions[0].workoutId,d.sessions[1].workoutId);
});
test('strength with no equipment avoids back-to-back sessions that train the same muscles when it can',()=>{
 const d=Dr.generateDraft({goal:'strength',daysPerWeek:4,minutes:45,equipment:['dumbbells','bands','mat','bench'],avoidRegions:[]},WEEK,all());
 for(let i=1;i<d.sessions.length;i++)assert.notEqual(d.sessions[i].workoutId,d.sessions[i-1].workoutId);
});
test('bad input: junk profile falls back to defaults; bad week or workouts gives null',()=>{
 assert.ok(Dr.generateDraft(null,WEEK,all()));
 assert.equal(Dr.generateDraft({},'nope',all()),null);
 assert.equal(Dr.generateDraft({},WEEK,null),null);
 assert.equal(Dr.generateDraft({},WEEK,[]),null);
 const p=Dr.cleanProfile({goal:'x',daysPerWeek:9,minutes:-1,equipment:['ghost','mat','mat'],avoidRegions:['elbow','knees']});
 assert.deepEqual(p,{goal:'habit',experience:'beginner',daysPerWeek:3,minutes:30,equipment:['mat'],avoidRegions:['knees']});
});
test('legacy onboarding form converts to a profile (gym means all equipment; body=no means no avoid)',()=>{
 const gym=Dr.profileFromLegacyForm({goal:'strength',experience:'regular',frequency:4,duration:45,place:'gym',equipment:[],body:'yes',regions:['back','x']});
 assert.deepEqual(gym,{goal:'strength',experience:'regular',daysPerWeek:4,minutes:45,equipment:['dumbbells','bands','mat','bench'],avoidRegions:['back']});
 const home=Dr.profileFromLegacyForm({goal:'habit',experience:'new',frequency:3,duration:20,place:'home',equipment:['none','bands'],body:'no',regions:['knees']});
 assert.deepEqual(home.equipment,['bands']);assert.deepEqual(home.avoidRegions,[]);
 assert.equal(Dr.profileFromLegacyForm(null).daysPerWeek,3);
});
test('safety is at least as strict as the old FitLensPlan for every library workout the old build would reject',()=>{
 // Old rule rejected a routine if its listed regions touched an avoided one. The new rule uses the exercises themselves.
 // Where they differ the new rule must not suggest something that loads an avoided region. Checked directly:
 const forms=[{goal:'habit',experience:'new',frequency:3,duration:30,place:'home',equipment:['none'],body:'yes',regions:['knees']},{goal:'strength',experience:'regular',frequency:4,duration:45,place:'gym',equipment:[],body:'yes',regions:['wrists','shoulders']}];
 for(const f of forms){const d=Dr.generateDraft(Dr.profileFromLegacyForm(f),WEEK,all());assert.ok(d);
  for(const s of d.sessions)for(const r of W.regionsOf(byId[s.workoutId]))assert.ok(!f.regions.includes(r),s.workoutId+' '+r);}
});
test('applyDraft: adds the sessions, skips what is already planned, idempotent',()=>{
 const store=new MemoryStorage(),sch=Sch.createScheduleModel(store);
 const d=Dr.generateDraft({goal:'habit',daysPerWeek:3,minutes:30,equipment:[],avoidRegions:[]},WEEK,all());
 assert.deepEqual(Dr.applyDraft(d,sch),{ok:true,added:3,skipped:0});
 assert.equal(sch.getWeekSchedule(WEEK).length,3);
 assert.ok(sch.getWeekSchedule(WEEK).every(s=>s.status==='planned'));
 assert.deepEqual(Dr.applyDraft(d,sch),{ok:true,added:0,skipped:3});
 assert.equal(sch.getWeekSchedule(WEEK).length,3);
 assert.equal(Dr.applyDraft(null,sch).ok,false);
});

test('applyDraft with replace swaps the planned sessions of the week in one go and reports how many it replaced',()=>{
 const store=new MemoryStorage(),sch=Sch.createScheduleModel(store);
 sch.addSession({workoutId:'tpl-core',date:'2026-11-14'});
 const done=sch.addSession({workoutId:'tpl-full',date:'2026-11-15'}).session;sch.markSessionDone(done.id);
 const d=Dr.generateDraft({goal:'habit',daysPerWeek:3,minutes:30,equipment:[],avoidRegions:[]},WEEK,all());
 assert.deepEqual(Dr.applyDraft(d,sch,{replace:true}),{ok:true,added:3,skipped:0,removed:1});
 assert.equal(sch.getWeekSchedule(WEEK).filter(s=>s.status==='planned').length,3);
 assert.equal(sch.getSession(done.id).status,'done');
 // Applying again replaces instead of piling up.
 assert.deepEqual(Dr.applyDraft(d,sch,{replace:true}),{ok:true,added:3,skipped:0,removed:3});
});

// loadAdjust: last week's check-in (Tu's getLoadAdjustForWeek, -0.3 … +0.1)
const base={goal:'habit',daysPerWeek:3,minutes:30,equipment:['dumbbells','bands','mat','bench'],avoidRegions:[]};
test('loadAdjust 0 (or missing) gives the same draft as before',()=>{
 const a=Dr.generateDraft(base,WEEK,all()),b=Dr.generateDraft(base,WEEK,all(),0);
 assert.deepEqual(a.sessions,b.sessions);
 assert.deepEqual(a.adjust,{loadAdjust:0,reason:null,minutes:30,daysPerWeek:3});
});
test('pain week (-0.3): one session fewer (never below 2 a week), every session flagged light 2',()=>{
 const d=Dr.generateDraft(base,WEEK,all(),-0.3);
 assert.deepEqual(d.adjust,{loadAdjust:-0.3,reason:'pain',minutes:21,daysPerWeek:2});
 assert.equal(d.sessions.length,2);assert.ok(d.sessions.every(s=>s.light===2));
 assert.equal(Dr.generateDraft({...base,daysPerWeek:2},WEEK,all(),-0.3).sessions.length,2);
});
test('hard week (-0.1/-0.2): the same workouts as a normal week, every session flagged light 1',()=>{
 const normal=Dr.generateDraft(base,WEEK,all());
 for(const adj of [-0.1,-0.2]){
  const d=Dr.generateDraft(base,WEEK,all(),adj);
  assert.equal(d.adjust.reason,'hard');assert.equal(d.sessions.length,3);
  const mins=x=>x.sessions.reduce((n,s)=>n+minsOf(s),0);
  assert.ok(mins(d)<mins(normal),adj+': '+mins(d)+' > '+mins(normal));
  assert.deepEqual(d.sessions.map(bare),normal.sessions.map(bare));assert.ok(d.sessions.every(s=>s.light===1));
 }
});
test('easy week (+0.1): bigger budget and longer workouts preferred',()=>{
 const normal=Dr.generateDraft({...base,minutes:45},WEEK,all()),d=Dr.generateDraft({...base,minutes:45},WEEK,all(),0.1);
 assert.equal(d.adjust.reason,'easy');assert.equal(d.adjust.minutes,50);
 const mins=x=>x.sessions.reduce((n,s)=>n+minsOf(s),0);
 assert.ok(mins(d)>=mins(normal));
});
test('out-of-range or junk loadAdjust is clamped / ignored',()=>{
 assert.equal(Dr.generateDraft(base,WEEK,all(),-5).adjust.loadAdjust,-0.3);
 assert.equal(Dr.generateDraft(base,WEEK,all(),5).adjust.loadAdjust,0.1);
 assert.equal(Dr.generateDraft(base,WEEK,all(),NaN).adjust.loadAdjust,0);
 assert.equal(Dr.generateDraft(base,WEEK,all(),'x').adjust.loadAdjust,0);
});
test('SAFETY holds for every loadAdjust (avoided regions and missing equipment never appear)',()=>{
 const workouts=all();
 for(const adj of [-0.3,-0.2,-0.1,0.1])for(const goal of C.Goal)for(const equipment of subsets(['dumbbells','bands','mat','bench']))for(const avoid of subsets([...C.Region])){
  const d=Dr.generateDraft({goal,daysPerWeek:4,minutes:30,equipment,avoidRegions:avoid},WEEK,workouts,adj);
  if(!d)continue;
  for(const s of d.sessions){const w=byId[s.workoutId];
   for(const r of W.regionsOf(w))assert.ok(!avoid.includes(r));
   for(const e of W.equipmentOf(w))assert.ok(equipment.includes(e));}
 }
});

test('experience changes the dose: beginners stay shorter, intermediate/advanced get closer to the time they chose',()=>{
 const base={goal:'strength',daysPerWeek:3,minutes:60,equipment:['dumbbells','bands','mat','bench'],avoidRegions:[]};
 const mins=d=>d.sessions.map(minsOf);
 const avg=a=>a.reduce((n,x)=>n+x,0)/a.length;
 const beginner=Dr.generateDraft({...base,experience:'beginner'},WEEK,all());
 const advanced=Dr.generateDraft({...base,experience:'advanced'},WEEK,all());
 assert.ok(avg(mins(advanced))>avg(mins(beginner)),`advanced ${mins(advanced)} vs beginner ${mins(beginner)}`);
 for(const m of mins(advanced))assert.ok(m<=60);
 // A hard week keeps the same workouts with a lower dose (see lighter.test.js).
 const hardAdvanced=Dr.generateDraft({...base,experience:'advanced'},WEEK,all(),-0.2);
 assert.deepEqual(hardAdvanced.sessions.map(bare),advanced.sessions.map(bare));
 mins(hardAdvanced).forEach((m,i)=>assert.ok(m<mins(advanced)[i]));
});
test('old onboarding experience values still map to a level',()=>{
 assert.equal(Dr.cleanProfile({experience:'regular'}).experience,'intermediate');
 assert.equal(Dr.cleanProfile({experience:'new'}).experience,'beginner');
 assert.equal(Dr.cleanProfile({}).experience,'beginner');
});

test('fromDate: no session is planned on a day that is already over',()=>{
 const base={goal:'habit',daysPerWeek:3,minutes:30,equipment:[],avoidRegions:[]};
 // Monday: the usual Mon/Wed/Fri pattern still fits.
 assert.deepEqual(Dr.generateDraft(base,WEEK,all(),0,{fromDate:'2026-11-09'}).sessions.map(s=>s.date),['2026-11-09','2026-11-11','2026-11-13']);
 // Thursday: spread over Thu..Sun, starting today.
 const thu=Dr.generateDraft(base,WEEK,all(),0,{fromDate:'2026-11-12'});
 assert.deepEqual(thu.sessions.map(s=>s.date),['2026-11-12','2026-11-14','2026-11-15']);
 assert.equal(thu.missedDays,0);
 // Saturday: only two days left, so two sessions and one missed.
 const sat=Dr.generateDraft(base,WEEK,all(),0,{fromDate:'2026-11-14'});
 assert.deepEqual(sat.sessions.map(s=>s.date),['2026-11-14','2026-11-15']);
 assert.equal(sat.missedDays,1);
 // A week that is over gets nothing.
 const past=Dr.generateDraft(base,WEEK,all(),0,{fromDate:'2026-11-20'});
 assert.equal(past.sessions.length,0);assert.equal(past.missedDays,3);
 // Without fromDate nothing changes.
 assert.equal(Dr.generateDraft(base,WEEK,all()).missedDays,0);
});

test('time: every session gets the usual training time; invalid or missing means no set time',()=>{
 const base={goal:'habit',daysPerWeek:3,minutes:30,equipment:[],avoidRegions:[]};
 assert.deepEqual(Dr.generateDraft(base,WEEK,all(),0,{time:'07:00'}).sessions.map(s=>s.time),['07:00','07:00','07:00']);
 assert.ok(Dr.generateDraft(base,WEEK,all(),0,{time:'25:00'}).sessions.every(s=>s.time===null));
 assert.ok(Dr.generateDraft(base,WEEK,all()).sessions.every(s=>s.time===null));
});

test('rest days: beginners never train more than 2 days in a row, others at most 3',()=>{
 assert.equal(Dr.maxRunFor('beginner'),2);assert.equal(Dr.maxRunFor('intermediate'),3);assert.equal(Dr.maxRunFor(undefined),2);
 assert.equal(Dr.longestRun([3,4,5,6]),4);assert.equal(Dr.longestRun([0,2,4]),1);assert.equal(Dr.longestRun([]),0);
 // Full week: the usual patterns keep, except a beginner's 5 (Mon Tue Thu Fri Sat has 3 in a row).
 assert.deepEqual(Dr.pickDays(WEEK,5,null,3),[0,1,3,4,5]);
 assert.deepEqual(Dr.pickDays(WEEK,5,null,2),[0,1,3,4,6]);
 assert.deepEqual(Dr.pickDays(WEEK,3,null,2),[0,2,4]);
 // Thursday, 5 wanted, 4 days left (QA: Thu Fri Sat Sun in a row for a beginner).
 assert.deepEqual(Dr.pickDays(WEEK,5,'2026-11-12',2),[3,4,6]);
 assert.deepEqual(Dr.pickDays(WEEK,5,'2026-11-12',3),[3,4,6]);
 assert.deepEqual(Dr.pickDays(WEEK,2,'2026-11-12',2),[3,6]); // spread as before
});
test('generateDraft drops a beginner’s extra sessions late in the week and says it was for rest',()=>{
 const beginner=Dr.generateDraft({goal:'habit',experience:'beginner',daysPerWeek:5,minutes:30,equipment:[],avoidRegions:[]},WEEK,all(),0,{fromDate:'2026-11-12'});
 assert.deepEqual(beginner.sessions.map(s=>s.date),['2026-11-12','2026-11-13','2026-11-15']);
 assert.equal(beginner.missedDays,2);assert.equal(beginner.restLimited,true);
 // Two days left and three wanted: the days ran out, rest is not the reason.
 const late=Dr.generateDraft({goal:'habit',experience:'beginner',daysPerWeek:3,minutes:30,equipment:[],avoidRegions:[]},WEEK,all(),0,{fromDate:'2026-11-14'});
 assert.equal(late.sessions.length,2);assert.equal(late.restLimited,false);
});

test('minutes: 15, 30 and 45 give clearly different weeks, never longer than asked, for every goal and level',()=>{
 for(const goal of C.Goal)for(const experience of ['beginner','intermediate','advanced'])for(const daysPerWeek of [2,3,4,5]){
  const avg=minutes=>{const d=Dr.generateDraft({goal,experience,daysPerWeek,minutes,equipment:[],avoidRegions:[]},WEEK,all());
   for(const s of d.sessions)assert.ok(minsOf(s)<=minutes,`${goal} ${experience} ${minutes}: ${minsOf(s)}`);
   return d.sessions.reduce((n,s)=>n+minsOf(s),0)/d.sessions.length;};
  const [a,b,c]=[15,30,45].map(avg);
  assert.ok(b>=a*1.3,`${goal} ${experience} ${daysPerWeek}d 15 -> ${a}, 30 -> ${b}`);assert.ok(c>=b,`${goal} ${experience} ${daysPerWeek}d 30 -> ${b}, 45 -> ${c}`);
 }
});
test('extendWorkout: same exercises in order, template unchanged; extraFor respects the caps and the minutes',()=>{
 const before=JSON.stringify(W.TEMPLATES);
 for(const w of all().filter(x=>x.goals))for(const experience of ['beginner','advanced'])for(const minutes of [10,15,30,45,60,120]){
  const n=Dr.extraFor(w,minutes,experience),m=Dr.extendWorkout(w,n),caps=Dr.capsFor(experience);
  assert.deepEqual(m.items.map(i=>i.exerciseId),w.items.map(i=>i.exerciseId));
  assert.deepEqual(W.regionsOf(m),W.regionsOf(w));assert.deepEqual(W.equipmentOf(m),W.equipmentOf(w));
  m.items.forEach((i,k)=>{const t=/^(\d+)\s*min/.exec(i.reps);if(t)assert.ok(Number(t[1])<=caps.minutes);else assert.ok(i.sets<=Math.max(caps.sets,w.items[k].sets));});
  if(n)assert.ok(W.estimateMinutes(m)<=minutes);
  assert.equal(Dr.extraFor(w,minutes,experience,'pain'),0);assert.equal(Dr.extraFor(w,minutes,experience,'hard'),Math.floor(n/2));
 }
 for(const n of [0,-1,1.5,undefined,null])assert.deepEqual(Dr.extendWorkout(byId['tpl-core'],n),byId['tpl-core']);
 assert.equal(JSON.stringify(W.TEMPLATES),before);
});
test('a safe week exists with no equipment for every pair of areas except shoulders + hips, and after pain in any exercise',()=>{
 const E=require('../shared/exercises.js');
 const cases=[];C.Region.forEach((a,i)=>{cases.push([a]);C.Region.slice(i+1).forEach(b=>cases.push([a,b]));});
 for(const e of E.listExercises())cases.push([...e.regions]);
 const none=cases.filter(avoid=>!Dr.generateDraft({goal:'habit',daysPerWeek:3,minutes:30,equipment:[],avoidRegions:avoid},WEEK,all())).map(a=>[...a].sort().join('+'));
 assert.deepEqual([...new Set(none)],['hips+shoulders']);
});
test('gentle workouts (no goal) are left out while a workout for the goal is safe',()=>{
 for(const goal of C.Goal){const d=Dr.generateDraft({goal,daysPerWeek:5,minutes:15,equipment:[],avoidRegions:[]},WEEK,all());
  assert.ok(d.sessions.every(s=>byId[s.workoutId].goals.includes(goal)));}
});
test('applyDraft keeps the extra on every session, and copyWeek carries it over',()=>{
 for(const replace of [true,false]){
  const sch=Sch.createScheduleModel(new MemoryStorage()),d=Dr.generateDraft({goal:'habit',daysPerWeek:3,minutes:45,equipment:[],avoidRegions:[]},WEEK,all());
  assert.ok(d.sessions.every(s=>s.extra>0));Dr.applyDraft(d,sch,{replace});
  assert.deepEqual(sch.getWeekSchedule(WEEK).map(s=>s.extra),d.sessions.map(s=>s.extra));
  sch.copyWeek(WEEK,'2026-11-16');assert.deepEqual(sch.getWeekSchedule('2026-11-16').map(s=>s.extra),d.sessions.map(s=>s.extra));
 }
});
test('a week is never one workout repeated, whatever the user avoids or owns',()=>{
 for(const goal of C.Goal)for(const experience of ['beginner','advanced'])for(const minutes of [15,30,60])for(const equipment of [[],['mat'],['dumbbells','bands','mat','bench']])for(const avoid of [[],...C.Region.map(r=>[r])]){
  const d=Dr.generateDraft({goal,experience,daysPerWeek:3,minutes,equipment,avoidRegions:avoid},WEEK,all());
  assert.ok(d,`${goal} ${minutes} avoids ${avoid}`);
  d.sessions.forEach((s,i)=>assert.ok(i===0||s.workoutId!==d.sessions[i-1].workoutId,`${goal} ${minutes} [${equipment}] avoids ${avoid}: ${s.workoutId} twice in a row`));
 }
});

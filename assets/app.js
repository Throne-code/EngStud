(function () {
  'use strict';
  const art=window.QuestArt, main=document.getElementById('main');
  const names={dashboard:'Home',quests:'Learning Path',cases:'Case Missions',tenses:'Tenses',tests:'Mock Tests',grammar:'Grammar Lab',leaderboard:'Leaderboard'};
  const paths={
    dashboard:'<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/>',
    quests:'<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
    cases:'<path d="M4 4h12a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3zM7 4v13a3 3 0 0 0 3 3M9 8h6M9 11h6M9 14h4"/>',
    tests:'<path d="M8 4h8l1 3h3v14H4V7h3zM8 4v4h8V4M8 12h8M8 16h6"/>',
    grammar:'<path d="M9 3h6M10 3v7L4 19c-1 2 1 3 3 3h10c2 0 4-1 3-3l-6-9V3M7 16h10"/>',
    leaderboard:'<path d="M8 3h8v7c0 4-8 4-8 0zM8 5H4v3c0 3 2 4 5 4M16 5h4v3c0 3-2 4-5 4M12 14v5M8 21h8"/>',
    tenses:'<path d="M4 5h12v14H4zM8 3h12v14M7 9h6M7 12h6M7 15h4"/>'
  };
  const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+paths[k]+'</svg>';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const answerFor=q=>q.type==='text'?q.answer:q.options[q.answer];
  const hasResponse=()=>!!run&&(run.questions[run.index]?.type==='text'?typeof run.typedAnswer==='string'&&!!run.typedAnswer.trim():run.selected!==null);
  const emptyProgress=()=>({xp:0,best:{},days:[],history:[]});
  const internationalRequirements={toeic:'intermediate',toefl:'upper',ielts:'advanced'};
  let bank, curriculum, tenseBank, levelTests, eventCache, profile=null, progress=emptyProgress(), run=null, timer=null, route='', toastTimer, deviceId='';
  let caseFilter={tier:'all',interest:'all'};
  let draft=null, setupMode='create', setupStep=1, pendingRoute='quests';
  function getDeviceId(){
    try{
      const saved=localStorage.getItem('linguaquest-device-id');
      if(saved&&/^[a-zA-Z0-9_-]{24,80}$/.test(saved))return saved;
    }catch(e){}
    let id;
    try{
      const bytes=new Uint8Array(20);window.crypto.getRandomValues(bytes);
      id='browser_'+Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
    }catch(e){id='browser_'+Array.from({length:32},()=>Math.floor(Math.random()*16).toString(16)).join('');}
    try{localStorage.setItem('linguaquest-device-id',id);}catch(e){}
    return id;
  }
  async function request(url,method='GET',body){
    const res=await fetch(url,{method,headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
    const data=await res.json();if(!res.ok)throw new Error(data.error||'Request failed.');return data;
  }
  function setProfile(learner){
    profile=learner;progress=learner?{...emptyProgress(),...learner.progress}:emptyProgress();
    if(learner)try{localStorage.setItem('linguaquest-learner-id',learner.id);}catch(e){}
    updateProfile();
  }
  async function api(data){
    const res=await fetch(window.QUEST_API || 'api/learning',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    const json=await res.json(); if(!res.ok)throw new Error(json.error||'Request failed.');return json;
  }
  function toast(s){const el=document.getElementById('toast');el.textContent=s;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600);}
  function today(){return new Date().toLocaleDateString('en-CA');}
  function streak(){
    let d=new Date(),n=0;const days=new Set(progress.days);
    if(!days.has(d.toDateString()))d.setDate(d.getDate()-1);
    while(days.has(d.toDateString())){n++;d.setDate(d.getDate()-1);}return n;
  }
  function updateProfile(){
    document.getElementById('profileName').textContent=profile?profile.nickname:'Set up profile';
    document.getElementById('streakPill').innerHTML='🔥 <b>'+streak()+'</b><span> day streak</span>';
  }
  function award(key,score,total){
    const earned=score*10,previous=progress.best[key]||0,delta=Math.max(0,earned-previous);
    progress.best[key]=Math.max(previous,earned);progress.xp+=delta;
    if(!progress.days.includes(new Date().toDateString()))progress.days.push(new Date().toDateString());
    progress.history.unshift({key,score,total,date:new Date().toLocaleDateString()});
    progress.history=progress.history.slice(0,30);
    if(profile){
      profile.progress=progress;
      request('api/learners/'+profile.id+'/progress','PUT',{progress}).catch(()=>toast('Progress could not sync. Please retry after reconnecting.'));
    }
    updateProfile();return delta;
  }
  const tile=(name,color,size=37)=>'<span class="icon-tile tile-'+color+'">'+art.icon(name,size)+'</span>';
  const go=(id,label,cls='btn')=>'<button class="'+cls+'" data-go="'+id+'">'+label+'</button>';
  const heading=(title,sub)=>'<div class="page-heading"><h1>'+title+'</h1><p>'+sub+'</p></div>';
  const tierIndex=id=>curriculum.levels.findIndex(x=>x.id===id);
  function unlocked(){
    if(!profile)return 0;
    let i=Math.max(0,tierIndex(profile.startingTier));
    while(i<curriculum.levels.length-1&&curriculum.lessons.filter(l=>l.tier===curriculum.levels[i].id).every(l=>(progress.best['lesson-'+l.id]||0)>=20))i++;
    return i;
  }
  function activeTier(){return curriculum.levels[unlocked()];}
  function testRequirement(test){
    if(test.tier)return curriculum.levels.find(x=>x.id===test.tier);
    return curriculum.levels.find(x=>x.id===internationalRequirements[test.id])||null;
  }
  function testAccess(test){
    const required=testRequirement(test),allowed=!!profile&&!!required&&unlocked()>=tierIndex(required.id);
    return {required,allowed};
  }
  function testCard(test,levelTest=false){
    const access=testAccess(test),levelName=access.required?.name||'required level';
    const color=levelTest?({beginner:'mint',intermediate:'gold',upper:'lilac',advanced:'coral'})[test.tier]:test.color;
    return '<article class="test-card '+(access.allowed?'':'test-locked')+'" '+(!access.allowed?'aria-label="'+esc(test.title)+' locked. Requires '+esc(levelName)+' level."':'')+'>'+
      tile(levelTest?'trophy':test.icon,color)+
      '<span class="tag '+(access.allowed?'':'tag-locked')+'">'+(access.allowed?'UNLOCKED':'🔒 LOCKED')+' · '+esc(levelTest?test.range:levelName.toUpperCase())+'</span>'+
      '<h3 style="margin-top:10px">'+esc(test.title)+'</h3><p>'+esc(test.description)+'</p>'+
      (!access.allowed?'<p class="lock-explanation">Unlocks at <b>'+esc(levelName)+'</b>. Finish the learning path up to this level.</p>':'')+
      (access.allowed?go('test/'+test.id,levelTest?'Start level test →':'Start practice →'):'<button class="btn locked-button" type="button" disabled aria-label="'+esc(test.title)+' locked. Requires '+esc(levelName)+' level">🔒 Requires '+esc(levelName)+'</button>')+
      '</article>';
  }
  function recommended(){
    const interests=profile?profile.interests:[];
    const ranked=curriculum.lessons.filter(l=>l.tier===activeTier().id).map(lesson=>({lesson,matches:lesson.interests.filter(id=>interests.includes(id))}))
      .sort((a,b)=>b.matches.length-a.matches.length);
    const matched=profile?ranked.filter(item=>item.matches.length):ranked;
    return (matched.length?matched:ranked).slice(0,3);
  }
  function pathMap(){
    const current=unlocked();
    return '<div class="level-path">'+curriculum.levels.map((l,i)=>{
      const count=curriculum.lessons.filter(x=>x.tier===l.id&&(progress.best['lesson-'+x.id]||0)>=20).length;
      const state=i>current?'locked':i===current?'current':'available';
      return '<button class="level-stop '+state+' level-'+l.color+'" data-go="quests/'+l.id+'"><span class="level-medallion">'+art.icon(l.icon,40)+'</span><span class="level-info"><span class="level-number">LEVEL 0'+(i+1)+' · '+l.range+'</span><strong>'+l.name+'</strong><span class="level-status">'+(state==='locked'?'▣ Locked':state==='current'?'● Current path':count===3?'✓ Complete':'Available for review')+'</span></span><span class="level-progress"><i style="width:'+Math.round(count/3*100)+'%"></i></span></button>';
    }).join('')+'</div>';
  }
  function nextCase(lesson){
    const cases=[lesson.caseStudy,...(lesson.alternateCases||[])].filter(Boolean);
    if(!cases.length)return null;
    const attempts=progress.history.filter(item=>item.key==='lesson-'+lesson.id).length;
    return cases[attempts%cases.length];
  }
  function questCard(l,matches=[]){
    const done=Math.round((progress.best['lesson-'+l.id]||0)/10),percent=Math.round(done/l.questions.length*100);
    const matchNames=matches.map(id=>curriculum.interests.find(item=>item.id===id)?.name||id);
    const caseStudy=nextCase(l),caseCount=1+(l.alternateCases||[]).length;
    return '<article class="quest-card"><div class="quest-cover tile-'+l.color+'"><span class="cover-spark">✦</span>'+art.icon(l.icon,68)+'<span class="tag">'+l.level+'</span></div><div class="quest-body"><div class="mini-label">'+esc(l.questions[0].skill)+' QUEST</div>'+(matches.length?'<span class="match-chip">✦ Picked for '+esc(matchNames.join(' · '))+'</span>':'')+(caseStudy?'<span class="case-card-label">'+caseCount+' CASES · NEXT: '+esc(caseStudy.title)+'</span>':'')+'<h3>'+esc(l.title)+'</h3><p>'+esc(l.description)+'</p><div class="card-meta"><span>Quest progress</span><span>'+done+' / '+l.questions.length+'</span></div><div class="card-meter"><i style="width:'+percent+'%"></i></div><button class="card-action" data-go="lesson/'+l.id+'">'+(percent===100?'Replay quest':'Start quest')+' →</button></div></article>';
  }
  function caseEntries(){
    return curriculum.lessons.flatMap(lesson=>[lesson.caseStudy,...(lesson.alternateCases||[])].filter(Boolean).map((mission,index)=>({lesson,mission,index})));
  }
  function caseCard(item){
    const {lesson,mission,index}=item,required=curriculum.levels.find(x=>x.id===lesson.tier),locked=!!profile&&tierIndex(lesson.tier)>unlocked();
    const matches=profile?lesson.interests.filter(id=>profile.interests.includes(id)):[];
    const interestNames=lesson.interests.map(id=>curriculum.interests.find(x=>x.id===id)?.name||id);
    return '<article class="case-view-card '+(locked?'case-view-locked':'')+'"><div class="case-view-top"><span class="tag">'+esc(required?.range||lesson.level)+'</span><span class="case-view-count">CASE '+String(index+1).padStart(2,'0')+'</span>'+(matches.length?'<span class="case-view-match">✦ YOUR INTEREST</span>':'')+'</div><div class="section-kicker">'+esc(lesson.title)+'</div><h2>'+esc(mission.title)+'</h2><p>'+esc(mission.scenario)+'</p><div class="case-view-objective"><b>MISSION</b><span>'+esc(mission.mission)+'</span></div><div class="case-view-interests">'+interestNames.map(name=>'<span>'+esc(name)+'</span>').join('')+'</div>'+
      (locked?'<p class="case-locked-note">🔒 Unlock this case at '+esc(required?.name||lesson.level)+'.</p>':go('case/'+lesson.id+'/'+index,profile?'Start this case →':'Create explorer to start →','btn'))+'</article>';
  }
  function casesPage(){
    const entries=caseEntries().filter(({lesson})=>(caseFilter.tier==='all'||lesson.tier===caseFilter.tier)&&(caseFilter.interest==='all'||lesson.interests.includes(caseFilter.interest)))
      .sort((a,b)=>Number(!!profile&&b.lesson.interests.some(id=>profile.interests.includes(id)))-Number(!!profile&&a.lesson.interests.some(id=>profile.interests.includes(id)))||tierIndex(a.lesson.tier)-tierIndex(b.lesson.tier)||a.lesson.title.localeCompare(b.lesson.title)||a.index-b.index);
    main.innerHTML=heading('Case Missions','Browse real-life scenarios and launch the matching quest from here.')+
      '<section class="panel case-library"><div class="case-library-intro"><span class="case-library-emblem">▤</span><div><div class="section-kicker">FIELD GUIDE · '+caseEntries().length+' SCENARIOS</div><h2>Choose a situation to practice</h2><p>Every mission connects vocabulary and grammar to a clear goal. Replays rotate the next case automatically.</p></div></div><div class="case-filters"><label>Learning level<select data-case-filter="tier"><option value="all" '+(caseFilter.tier==='all'?'selected':'')+'>All levels</option>'+curriculum.levels.map(level=>'<option value="'+level.id+'" '+(caseFilter.tier===level.id?'selected':'')+'>'+esc(level.name)+' · '+esc(level.range)+'</option>').join('')+'</select></label><label>Interest<select data-case-filter="interest"><option value="all" '+(caseFilter.interest==='all'?'selected':'')+'>All interests</option>'+curriculum.interests.map(interest=>'<option value="'+interest.id+'" '+(caseFilter.interest===interest.id?'selected':'')+'>'+esc(interest.name)+'</option>').join('')+'</select></label><span class="case-result-count">'+entries.length+' missions</span></div></section>'+ 
      (entries.length?'<div class="case-view-grid">'+entries.map(caseCard).join('')+'</div>':'<section class="panel case-empty"><h2>No cases match those filters yet.</h2><p>Try another level or interest.</p></section>');
  }
  const practices=[
    {route:'cases',title:'Case Missions',desc:'Explore real-life scenarios',icon:'scroll',color:'lilac'},
    {route:'tests',title:'Mock Tests',desc:'TOEIC · TOEFL · IELTS',icon:'trophy',color:'gold'},
    {route:'grammar',title:'Grammar Lab',desc:'Check your writing',icon:'potion',color:'mint'}
  ];
  function dashboard(){
    main.className='dashboard-main';
    const recommendations=recommended();
    const interestSummary=profile?profile.interests.map(id=>curriculum.interests.find(item=>item.id===id)?.name||id).join(' · '):'';
    main.innerHTML='<section class="adventure-hero"><canvas id="landscape" aria-hidden="true"></canvas>'+window.QuestExperience.motion()+'<div class="adventure-copy"><div class="hero-kicker">✦ &nbsp; YOUR LANGUAGE ADVENTURE &nbsp; ✦</div><h1><span class="sr-only">English Quest</span>'+window.AdventureArt.title()+'</h1><p>'+(profile?'Welcome back, '+esc(profile.nickname)+'! Your next chapter awaits.':'Learn English, collect XP, and explore at your own level.')+'</p>'+go(profile?'quests':'onboarding',profile?'Continue adventure &nbsp; →':'Create your explorer &nbsp; →','adventure-btn')+'</div><span class="hero-caption">LEARNING PATH &nbsp; / &nbsp; 01–04</span></section>'+
      '<div class="dashboard-content"><section id="homeEvent" class="home-event"><p class="muted">Loading daily event…</p></section><section><div class="section-head"><div><div class="section-kicker">THE JOURNEY</div><h2>Choose your learning path</h2><p>Four stages, from first words to advanced expression.</p></div><button class="text-link" data-go="quests">View path →</button></div>'+pathMap()+'</section>'+
      '<section class="practice-section"><div class="section-head"><div><div class="section-kicker">PICKED FOR YOU</div><h2>'+(profile?'Recommended case missions':'Explore the first quests')+'</h2><p>'+(profile?'Matches '+esc(interestSummary)+' at your current level.':'Set up your explorer to personalize case missions.')+'</p></div></div><div class="quest-grid">'+recommendations.map(item=>questCard(item.lesson,item.matches)).join('')+'</div></section>'+
      '<section class="practice-section"><div class="section-head"><div><div class="section-kicker">MORE TO EXPLORE</div><h2>Practice tools</h2><p>Each learning session has its own mini-game bonus.</p></div></div><div class="practice-grid">'+practices.map(p=>'<button class="practice-card" data-go="'+p.route+'">'+tile(p.icon,p.color,34)+'<span><h3>'+p.title+'</h3><p>'+p.desc+'</p></span><span class="arrow">→</span></button>').join('')+'</div></section></div>';
    window.AdventureArt.landscape(document.getElementById('landscape'));
    loadEvent();
  }
  function quests(id){
    const i=tierIndex(id),selected=i<0?unlocked():i,level=curriculum.levels[selected],locked=selected>unlocked();
    main.innerHTML=heading('Learning path','Follow the stages and master each quest to unlock the next level.')+pathMap()+
      '<section class="practice-section"><div class="section-head"><div><div class="section-kicker">LEVEL 0'+(selected+1)+' · '+level.range+'</div><h2>'+level.name+'</h2><p>'+level.subtitle+'</p></div></div>'+
      (locked?'<div class="panel locked-panel">▣ &nbsp; Complete all three quests in the current path with at least 2 correct answers each to unlock this stage.</div>':'<div class="quest-grid">'+curriculum.lessons.filter(l=>l.tier===level.id).map(l=>questCard(l)).join('')+'</div>')+'</section>';
  }
  function beginSetup(mode){
    setupMode=mode;setupStep=1;
    draft=mode==='edit'&&profile?{nickname:profile.nickname,startingTier:profile.startingTier,interests:[...profile.interests]}:{nickname:'',startingTier:'beginner',interests:[]};
    setup();
  }
  function setup(){
    const editing=setupMode==='edit';
    main.innerHTML=heading(editing?'Edit your explorer':'Create your explorer','Personalize your English adventure in two steps.')+
      '<div class="setup-layout"><section class="panel setup-panel"><div class="step-indicator"><span class="step '+(setupStep===1?'on':'done')+'">01 &nbsp; Profile</span><i></i><span class="step '+(setupStep===2?'on':'')+'">02 &nbsp; Interests</span></div>'+
      (setupStep===1?
      '<form id="setupForm"><label class="field">Your nickname <span class="field-hint">Shown on the leaderboard. Use 3–16 letters, numbers or underscores.</span><input name="nickname" value="'+esc(draft.nickname)+'" minlength="3" maxlength="16" pattern="[a-zA-Z0-9_]{3,16}" required autocomplete="off" placeholder="e.g. WordExplorer"></label>'+
      '<fieldset class="setup-fieldset"><legend>Where are you starting?</legend><p class="field-hint">Choose the level that feels right. You can change it later.</p><div class="setup-levels">'+curriculum.levels.map((l,i)=>'<label class="select-level level-'+l.color+'"><input type="radio" name="tier" value="'+l.id+'" '+(draft.startingTier===l.id?'checked':'')+'><span class="select-icon">'+art.icon(l.icon,32)+'</span><span><b>'+l.name+'</b><small>'+l.range+' · '+l.subtitle+'</small></span></label>').join('')+'</div></fieldset>'+
      '<div class="actions"><button class="adventure-btn" type="submit">Choose interests →</button>'+go(editing?'profile':'dashboard','Cancel','btn secondary')+'</div></form>':
      '<form id="setupForm"><fieldset class="setup-fieldset"><legend>What do you want to learn for?</legend><p class="field-hint">Pick one or more interests to prioritize your quests.</p><div class="interest-grid">'+curriculum.interests.map(i=>'<label class="interest-option"><input type="checkbox" name="interest" value="'+i.id+'" '+(draft.interests.includes(i.id)?'checked':'')+'>'+art.icon(i.icon,30)+'<span>'+esc(i.name)+'</span></label>').join('')+'</div></fieldset>'+
      '<div class="actions"><button class="adventure-btn" type="submit">'+(editing?'Save profile':'Start adventure')+' →</button><button class="btn secondary" type="button" data-action="setup-back">← Back</button></div></form>')+
      '<p class="form-error" id="setupError" role="alert"></p></section><aside class="setup-aside"><div class="setup-avatar">'+art.icon('avatar',76)+'</div><h2>Your explorer</h2><p>Earn XP, unlock new stages, and appear on the leaderboard with your nickname.</p><div class="aside-note">Your starting level is self-assessed.</div></aside></div>';
  }
  async function saveSetup(form){
    const values=new FormData(form),error=document.getElementById('setupError');
    if(setupStep===1){
      draft.nickname=String(values.get('nickname')||'').trim();draft.startingTier=String(values.get('tier')||'beginner');
      setupStep=2;setup();return;
    }
    draft.interests=values.getAll('interest').map(String);
    if(!draft.interests.length){error.textContent='Choose at least one interest.';return;}
    const button=form.querySelector('[type=submit]');button.disabled=true;error.textContent='';
    try{
      let legacy;
      if(setupMode==='create'){try{legacy=JSON.parse(localStorage.getItem('linguaquest-progress')||'null');}catch(e){}}
      const learner=await request(setupMode==='edit'?'api/learners/'+profile.id:'api/learners',setupMode==='edit'?'PUT':'POST',{...draft,deviceId,progress:legacy});
      setProfile(learner);toast(setupMode==='edit'?'Profile updated.':'Explorer created!');
      const dest=setupMode==='edit'?'profile':pendingRoute;location.hash=dest;
      if(route===dest)navigate();
    }catch(e){
      if(setupMode==='create'&&e.message.includes('already has an explorer')){
        try{const existing=await request('api/learners/device/'+encodeURIComponent(deviceId));setProfile(existing);toast('Your saved explorer is ready.');location.hash='dashboard';return;}catch(ignore){}
      }
      error.textContent=e.message;button.disabled=false;
    }
  }
  function profilePage(){
    const level=activeTier();
    main.innerHTML=heading('Explorer profile','Your learning preferences and progress.')+
      '<section class="panel profile-panel"><div class="profile-hero"><span class="profile-large">'+art.icon('avatar',64)+'</span><div><div class="section-kicker">EXPLORER</div><h2>'+esc(profile.nickname)+'</h2><p>Level '+(Math.floor(progress.xp/100)+1)+' · '+progress.xp+' XP · '+streak()+' day streak</p></div></div>'+
      '<div class="profile-details"><div><span class="mini-label">CURRENT PATH</span><strong>'+level.name+' · '+level.range+'</strong></div><div><span class="mini-label">INTERESTS</span><strong>'+profile.interests.map(id=>esc(curriculum.interests.find(x=>x.id===id)?.name||id)).join(' · ')+'</strong></div></div>'+
      '<div class="actions">'+go('edit-profile','Edit profile','btn')+go('leaderboard','Leaderboard','btn secondary')+'</div><p class="profile-device-note">One explorer profile is saved in this browser.</p></section>';
  }
  async function leaderboard(){
    main.innerHTML=heading('Leaderboard','See how explorers are progressing.')+'<section class="panel leaderboard-panel" id="ranking"><p class="muted">Loading rankings…</p></section>';
    const target=document.getElementById('ranking');
    try{
      const rows=await request('api/leaderboard');
      if(!rows.length){target.innerHTML='<p class="muted">No explorers yet. Create a nickname and complete a quest to join.</p>'+go('onboarding','Create your explorer →','adventure-btn');return;}
      target.innerHTML='<div class="ranking-head"><span>RANK</span><span>EXPLORER</span><span>XP</span></div>'+rows.map((r,i)=>'<div class="ranking-row '+(profile&&r.nickname===profile.nickname?'you':'')+'"><span class="rank-number">'+String(i+1).padStart(2,'0')+'</span><strong>'+esc(r.nickname)+(profile&&r.nickname===profile.nickname?' <small>YOU</small>':'')+'</strong><b>'+r.xp+'</b></div>').join('');
    }catch(e){target.innerHTML='<p class="form-error">'+esc(e.message)+'</p>';}
  }
  function countdown(){
    const el=document.getElementById('eventCountdown');if(!el||!eventCache)return;
    const seconds=Math.max(0,Math.ceil((Date.parse(eventCache.endsAt)-Date.now())/1000));
    const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;
    el.textContent=String(h).padStart(2,'0')+'h '+String(m).padStart(2,'0')+'m '+String(s).padStart(2,'0')+'s';
    if(seconds===0){eventCache=null;loadEvent();}
  }
  function eventMarkup(event){
    const played=(progress.best['event-'+event.date]||0)>0;
    return '<div class="event-art" aria-hidden="true"><span class="event-spark">✦</span>'+art.icon('trophy',58)+'</div>'+
      '<div class="event-copy"><div class="section-kicker">DAILY EVENT · '+esc(event.range)+'</div><h2>'+esc(event.title)+'</h2><p>'+esc(event.description)+'</p></div>'+
      '<div class="event-actions"><span class="event-clock">◷ Ends in <b id="eventCountdown">--</b></span>'+go('event',played?'Play again →':'Join challenge →','adventure-btn')+'</div>';
  }
  let eventLoading=false;
  async function loadEvent(){
    const target=document.getElementById('homeEvent');if(!target||eventLoading)return;
    const tier=activeTier().id,today=new Date().toISOString().slice(0,10);
    if(eventCache&&eventCache.tier===tier&&eventCache.date===today){target.innerHTML=eventMarkup(eventCache);countdown();return;}
    eventLoading=true;
    try{
      eventCache=await request('api/events/current?tier='+encodeURIComponent(tier));
      if(target.isConnected){target.innerHTML=eventMarkup(eventCache);countdown();}
    }catch(e){if(target.isConnected)target.innerHTML='<p>Daily event unavailable. <button class="text-link" data-action="reload-event">Retry</button></p>';}
    finally{eventLoading=false;if(!target.isConnected&&document.getElementById('homeEvent'))loadEvent();}
  }
  async function startEvent(){
    main.innerHTML=heading('Daily Skill Challenge','Loading today’s challenge…');
    try{
      const event=await request('api/events/current?tier='+encodeURIComponent(activeTier().id));
      if(route.split('/')[0]!=='event')return;
      eventCache=event;
      run={kind:'event',id:event.date,bankId:event.bankId,entry:event,questions:event.questions,title:event.title,seconds:180,index:0,answers:[],selected:null,graded:null,finished:false,deadline:Date.now()+180000};
      timer=setInterval(tick,250);renderQuestion();
    }catch(e){if(route.split('/')[0]==='event')main.innerHTML=heading('Daily event','Could not load the challenge.')+go('dashboard','Back to Home','btn secondary');}
  }
  function tenses(id){
    const item=tenseBank.find(x=>x.id===id);
    if(id&&!item){location.hash='tenses';return;}
    if(item){
      main.innerHTML=heading(item.name,'Tenses · '+esc(item.stage))+
        '<section class="panel tense-detail"><div class="tense-detail-head">'+tile('scroll','lilac')+'<span class="tag">'+esc(item.stage)+'</span></div>'+
        '<h2>When to use it</h2><p>'+esc(item.usage)+'</p><div class="tense-form"><span class="mini-label">STRUCTURE</span><strong>'+esc(item.form)+'</strong></div>'+
        '<h3>Examples</h3><div class="example-list">'+item.examples.map((ex,i)=>'<div><span>'+['Affirmative','Negative','Question'][i]+'</span><p>'+esc(ex)+'</p></div>').join('')+'</div>'+
        '<p class="muted"><b>Common cues</b> · '+esc(item.cues)+'</p><aside class="tense-game-callout"><span aria-hidden="true">✦</span><div><b>Mini-game: Answer Portal</b><p>Finish all '+item.questions.length+' questions to unlock a matching round with this tense’s prompts and earn bonus XP.</p></div></aside><div class="actions">'+go('tense/'+item.id,'Practice this tense · '+item.questions.length+' questions →','adventure-btn')+go('tenses','All tenses','btn secondary')+'</div></section>';
      return;
    }
    main.innerHTML=heading('English Tenses','Explore the 12 common tense forms, from foundation to advanced use.')+
      ['Foundation','Developing','Advanced'].map((stage,i)=>'<section class="practice-section"><div class="section-head"><div><div class="section-kicker">STAGE 0'+(i+1)+'</div><h2>'+stage+'</h2></div></div><div class="tense-grid">'+
      tenseBank.filter(t=>t.stage===stage).map(t=>'<button class="tense-card" data-go="tenses/'+t.id+'"><span class="tense-card-top">'+tile('scroll',['mint','gold','lilac'][i],32)+'<span class="tag">'+((progress.best['tense-'+t.id]||0)>=t.questions.length*10?'Complete':t.questions.length+' questions')+'</span></span><strong>'+esc(t.name)+'</strong><span>'+esc(t.usage)+'</span><b>Read lesson →</b></button>').join('')+'</div></section>').join('');
  }
  function tests(){
    main.innerHTML=heading('Mock Tests','Choose a level practice set or an international exam-style exercise.')+
      '<section><div class="section-head"><div><div class="section-kicker">BY LEARNING LEVEL</div><h2>Level practice</h2><p>Ten questions per set, with a timer and answer review.</p></div></div><div class="test-grid level-test-grid">'+levelTests.map(t=>testCard(t,true)).join('')+'</div></section>'+
      '<section class="practice-section"><div class="section-head"><div><div class="section-kicker">EXAM FORMATS</div><h2>International practice</h2><p>Recommended level is shown on each test.</p></div></div><div class="test-grid">'+bank.tests.map(t=>testCard(t,false)).join('')+'</div></section>'+
      '<div class="panel practice-section reference"><h3>About these practice sets</h3><p>Original, shortened exercises inspired by the skills in each exam. Results are practice accuracy only and do not predict official scores. Each set also includes optional self-guided speaking and writing prompts.</p><p>Format references: <a href="https://www.ets.org/toeic/about/listening-reading.html" target="_blank" rel="noreferrer">ETS TOEIC</a> · <a href="https://www.ets.org/toefl/test-takers/ibt/about/content.html" target="_blank" rel="noreferrer">ETS TOEFL</a> · <a href="https://ielts.org/take-a-test/test-types/ielts-academic-test/" target="_blank" rel="noreferrer">IELTS Academic</a></p></div>';
  }
  function grammar(){
    main.innerHTML=heading('Grammar Lab','Check a sentence or short passage for common English errors.')+
      '<section class="panel question-box"><div class="card-top">'+tile('potion','mint')+'<span class="tag">Rule-based check</span></div><form id="grammarForm"><label class="field">Your English text<textarea id="grammarText" maxlength="5000" required placeholder="For example: She go to the library every day."></textarea></label><div class="actions"><button class="btn" type="submit">Check grammar →</button><button class="btn secondary" type="button" data-action="example">Try an example</button></div></form><div id="grammarResult" aria-live="polite"></div><p class="empty-note">Checks a limited set of common agreement and spelling patterns. Review suggestions in context.</p></section>';
  }
  function start(kind,id,caseIndex=null){
    let entry,questions,title,seconds=0;
    if(kind==='lesson'){
      entry=curriculum.lessons.find(x=>x.id===id);
      if(entry&&tierIndex(entry.tier)>unlocked()){toast('Complete the previous level to unlock this quest.');location.hash='quests/'+entry.tier;return;}
      if(entry){questions=entry.questions;title=entry.title;}
    }
    if(kind==='test'){
      entry=[...levelTests,...bank.tests].find(x=>x.id===id);
      if(entry&&!testAccess(entry).allowed){
        toast('This test unlocks at the '+(testRequirement(entry)?.name||'required')+' level.');
        location.hash='tests';return;
      }
      if(entry){questions=entry.questions;title=entry.title+' practice';seconds=entry.minutes*60;}
    }
    if(kind==='tense'){entry=tenseBank.find(x=>x.id===id);if(entry){questions=entry.questions;title=entry.name+' practice';}}
    if(!entry){location.hash='dashboard';return;}
    const availableCases=entry.caseStudy?[entry.caseStudy,...(entry.alternateCases||[])]:[];
    const selectedCase=kind==='lesson'&&Number.isInteger(caseIndex)&&availableCases[caseIndex]?availableCases[caseIndex]:kind==='lesson'?nextCase(entry):null;
    run={kind,id,entry,caseStudy:selectedCase,bankId:entry.id,questions,title,seconds,index:0,answers:[],selected:null,typedAnswer:'',graded:null,finished:false,phase:'quiz',hasBonus:['lesson','tense','test'].includes(kind),deadline:seconds?Date.now()+seconds*1000:0};
    if(seconds)timer=setInterval(tick,250);
    renderQuestion();tick();
  }
  function tick(){
    if(!run||run.finished)return;
    if(run.phase==='bonus'&&run.bonusDeadline){
      const left=Math.max(0,Math.ceil((run.bonusDeadline-Date.now())/1000));
      const el=document.getElementById('bonusTime');
      if(el)el.textContent=left+'s';
      if(!left)finishBonus();
      return;
    }
    if(!run.deadline)return;
    const left=Math.max(0,Math.ceil((run.deadline-Date.now())/1000)),el=document.getElementById('timeLeft');
    if(el)el.textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
    if(!left){clearInterval(timer);finish();}
  }
  function renderQuestion(){
    const q=run.questions[run.index],n=run.index+1,total=run.questions.length;
    const caseStudy=run.kind==='lesson'&&run.caseStudy
      ?'<aside class="case-brief"><div class="case-brief-top"><span class="section-kicker">CASE MISSION · STEP '+n+'</span><span class="tag">'+esc(run.entry.tier)+'</span></div><h3>'+esc(run.caseStudy.title)+'</h3><p>'+esc(run.caseStudy.scenario)+'</p><b>Mission:</b> '+esc(run.caseStudy.mission)+'</aside>':'';
    const response=q.type==='text'
      ?'<label class="typed-answer-field"><span>Your answer</span><input class="typed-answer '+(run.graded?(run.graded.correct?'answer-input-correct':'answer-input-wrong'):'')+'" type="text" data-typed-answer value="'+esc(run.typedAnswer)+'" placeholder="Type your answer" autocomplete="off" maxlength="120" '+(run.graded?'disabled':'')+'></label>'
      :'<div class="choices">'+q.options.map((o,i)=>'<button class="choice '+(run.selected===i?'selected':'')+(run.graded?(i===run.graded.answer?' correct answer-correct':run.selected===i?' wrong answer-wrong':''):'')+'" data-choice="'+i+'" '+(run.graded?'disabled':'')+'>'+String.fromCharCode(65+i)+'. &nbsp; '+esc(o)+'</button>').join('')+'</div>';
    main.innerHTML=heading(run.title,['test','event'].includes(run.kind)?'Timed practice · Answer feedback appears after each question.':run.hasBonus?'Choose the best answer. Finish the set to enter a session-specific mini-game.':'Choose the best answer to continue.')+
      '<section class="panel question-box"><div class="card-top"><span class="tag">'+esc(q.skill)+'</span>'+(run.deadline?'<span class="tag">◷ <b id="timeLeft"></b></span>':'')+'</div><div class="card-meta"><span>Question '+n+' of '+total+'</span></div><div class="progress-line"><i style="width:'+((n-1)/total*100)+'%"></i></div>'+caseStudy+
      (q.passage?'<div class="passage">'+esc(q.passage)+'</div>':'')+
      (q.audio?'<div class="actions"><button class="btn secondary" data-action="listen">▶ Listen to audio</button></div>':'')+
      '<div class="question-text">'+esc(q.prompt)+'</div>'+response+
      (run.graded?'<div class="feedback answer-feedback"><b>'+(run.graded.correct?'Correct!':'Not quite.')+'</b> '+esc(run.graded.why)+(q.type==='text'?'<p>Accepted answer: '+esc(q.answer)+'</p>':'')+(q.audio?'<p>Transcript: '+esc(q.audio)+'</p>':'')+'</div>':'')+
      '<div class="actions"><button class="btn" id="nextButton" data-action="next" '+(!hasResponse()||run.transitioning?'disabled':'')+'>'+(run.transitioning?(run.graded.correct?'Correct!':'Reviewing answer…'):run.graded?(n===total?'See results →':'Next question →'):(['test','event'].includes(run.kind)?'Submit answer →':'Check answer →'))+'</button>'+go(run.kind==='lesson'?'quests':run.kind==='test'?'tests':run.kind==='tense'?'tenses/'+run.id:'dashboard','Leave practice','btn secondary')+'</div></section>';
    tick();
  }
  function renderBonus(){
    const pairs=run.bonusPairs,order=pairs.map((_,i)=>i);
    if(order.length>1)order.push(order.shift());
    const skill=run.kind==='tense'?'Tense Tune-up':run.kind==='test'?'Test Prep Match':'Quest Recall';
    main.innerHTML=heading('Bonus mini-game',skill+' · match each prompt to the correct answer.')+
      '<section class="panel question-box bonus-panel"><div class="bonus-banner"><span class="bonus-pixel">✦</span><div><div class="section-kicker">BONUS ROUND</div><strong>Answer Portal</strong><span>Match the cards from this learning session.</span></div><span class="bonus-clock">⏱ <b id="bonusTime"></b></span></div>'+
      '<div class="bonus-score-row"><span>Pairs matched</span><b>'+run.bonusMatched.length+' / '+pairs.length+'</b><span>First try · '+run.bonusCorrect+'</span></div>'+
      '<div class="match-grid bonus-grid"><div class="choices">'+pairs.map((p,i)=>'<button class="choice bonus-card '+(run.bonusMatched.includes(i)?'correct':run.bonusSelected===i?'selected':'')+'" data-mini-left="'+i+'" '+(run.bonusMatched.includes(i)?'disabled':'')+'><small>QUESTION</small>'+esc(p.prompt)+'</button>').join('')+'</div>'+
      '<div class="choices">'+order.map(i=>'<button class="choice bonus-card '+(run.bonusMatched.includes(i)?'correct':'')+'" data-mini-right="'+i+'" '+(run.bonusMatched.includes(i)||run.bonusSelected===null?'disabled':'')+'><small>ANSWER</small>'+esc(pairs[i].answer)+'</button>').join('')+'</div></div>'+
      '<p class="muted bonus-message" id="bonusMessage" aria-live="polite">Pick a prompt, then find its answer.</p><div class="actions"><button class="btn secondary" data-action="skip-bonus">Skip bonus round</button></div></section>';
    tick();
  }
  function selectBonusPrompt(index){
    if(!run||run.phase!=='bonus'||run.bonusMatched.includes(index))return;
    run.bonusSelected=index;renderBonus();
  }
  function matchBonusAnswer(index){
    if(!run||run.phase!=='bonus'||run.bonusSelected===null||run.bonusMatched.includes(index))return;
    const prompt=run.bonusSelected;
    if(prompt!==index){
      if(!run.bonusMissed.includes(prompt))run.bonusMissed.push(prompt);
      const message=document.getElementById('bonusMessage');
      if(message)message.textContent='Not that one. Keep the selected prompt and try another card.';
      return;
    }
    run.bonusMatched.push(index);
    if(!run.bonusMissed.includes(index))run.bonusCorrect++;
    run.bonusSelected=null;
    if(run.bonusMatched.length===run.bonusPairs.length)finishBonus();
    else renderBonus();
  }
  function finishBonus(){
    if(!run||run.phase!=='bonus'||run.finished||run.bonusDone)return;
    run.bonusDone=true;
    run.bonusXp=award('mini-'+run.kind+'-'+run.id,run.bonusCorrect,run.bonusPairs.length);
    clearInterval(timer);run.bonusDeadline=0;
    completeRun();
  }
  function advanceQuestion(){
    if(run.index===run.questions.length-1){finish();return;}
    run.index++;run.selected=null;run.typedAnswer='';run.graded=null;renderQuestion();
  }
  async function next(){
    if(!run||run.finished||run.transitioning||!hasResponse())return;
    const current=run;
    if(!run.graded){
      const submitted=run.questions[run.index].type==='text'?run.typedAnswer.trim():run.selected;
      const b=document.getElementById('nextButton');b.disabled=true;
      try{
        const result=await api({action:'grade',id:run.bankId,index:run.index,answer:submitted,learnerId:profile?.id});
        if(run!==current||run.finished)return;
        run.graded=result;run.answers.push({selected:submitted,...result});
        if(!['test','event'].includes(run.kind)){renderQuestion();return;}
        run.transitioning=true;renderQuestion();
        window.setTimeout(()=>{
          if(run!==current||run.finished||run.phase!=='quiz'||!run.transitioning)return;
          run.transitioning=false;advanceQuestion();
        },850);
        return;
      }catch(e){toast('Could not check answer. Please try again.');b.disabled=false;return;}
    }
    advanceQuestion();
  }
  function finish(){
    if(!run||run.finished)return;
    if(run.hasBonus&&!run.bonusDone){
      run.phase='bonus';run.bonusPairs=run.questions.map((q,i)=>({id:i,prompt:q.prompt,answer:answerFor(q)}));
      run.bonusMatched=[];run.bonusMissed=[];run.bonusCorrect=0;run.bonusSelected=null;
      run.deadline=0;clearInterval(timer);run.bonusDeadline=Date.now()+45000;timer=setInterval(tick,250);renderBonus();return;
    }
    completeRun();
  }
  function completeRun(){
    if(!run||run.finished)return;run.finished=true;clearInterval(timer);
    const score=run.answers.filter(a=>a.correct).length,total=run.questions.length;
    const xp=award(run.kind+'-'+run.id,score,total);
    main.innerHTML=heading('Quest results',run.title+' · Practice summary')+
      '<section class="panel question-box"><div class="card-top">'+tile('trophy','gold')+'<span class="tag green">Completed</span></div><div class="result-number">'+score+' / '+total+'</div><p class="muted">'+Math.round(score/total*100)+'% accuracy · +'+xp+' XP earned</p>'+(run.hasBonus?'<div class="bonus-result"><b>Answer Portal</b><span>'+run.bonusCorrect+' / '+run.bonusPairs.length+' matched on first try · +'+run.bonusXp+' bonus XP</span></div>':'')+
      '<h3 style="margin-top:20px">Answer review</h3>'+run.questions.map((q,i)=>{const a=run.answers[i];return '<div class="review-item"><b>'+(i+1)+'. '+esc(q.prompt)+'</b><p>'+(!a?'Not answered':a.correct?'Correct':'Incorrect')+' · Answer: '+esc(answerFor(q))+'</p>'+(q.type==='text'&&a?'<p>Your typed answer: '+esc(a.selected)+'</p>':'')+'<p class="muted">'+esc(q.why)+'</p></div>';}).join('')+
      (run.kind==='test'?'<div class="feedback"><b>Optional speaking and writing practice</b><p>Write your response, then speak your answer aloud. Review clarity, organization and language accuracy yourself.</p></div><form id="reflectionForm"><label class="field">Writing · '+esc(run.entry.writing)+'<textarea name="writing" maxlength="5000"></textarea></label><label class="field">Speaking notes · '+esc(run.entry.speaking)+'<textarea name="speaking" maxlength="3000"></textarea></label><button class="btn secondary" type="submit">Save practice notes</button></form>':'')+
      '<div class="actions">'+go(run.kind==='event'?'event':run.kind==='tense'?'tenses/'+run.id:run.kind+'/'+run.id,run.kind==='tense'?'Back to lesson →':'Try again →')+go('dashboard','Back to dashboard','btn secondary')+'</div></section>';
    if(run.kind==='test'){
      try{const notes=JSON.parse(localStorage.getItem('linguaquest-notes-'+run.id));if(notes){const form=document.getElementById('reflectionForm');form.elements.writing.value=notes.writing||'';form.elements.speaking.value=notes.speaking||'';}}catch(e){}
    }
  }
  function navigate(){
    clearInterval(timer);if(window.speechSynthesis)window.speechSynthesis.cancel();run=null;
    route=location.hash.slice(1)||'dashboard';const [kind,id,caseIndex]=route.split('/');
    if(profile&&kind==='onboarding'){location.hash='dashboard';return;}
    if(kind==='new-learner'){location.hash=profile?'profile':'onboarding';return;}
    if(!profile&&!['dashboard','onboarding','leaderboard','cases'].includes(kind)){
      pendingRoute=route;location.hash='onboarding';return;
    }
    const active=kind==='lesson'?'quests':kind==='case'?'cases':kind==='test'?'tests':kind==='tense'?'tenses':kind==='event'?'dashboard':kind;
    document.getElementById('navigation').innerHTML=Object.keys(names).map(k=>'<a class="nav-item '+(active===k?'active':'')+'" href="#'+k+'">'+icon(k)+names[k]+'</a>').join('');
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('menuToggle').setAttribute('aria-expanded','false');
    main.className='';
    if(kind==='dashboard')dashboard();else if(kind==='quests')quests(id);else if(kind==='cases')casesPage();else if(kind==='tests')tests();else if(kind==='grammar')grammar();
    else if(kind==='tenses')tenses(id);
    else if(kind==='event')startEvent();
    else if(kind==='onboarding')beginSetup('create');
    else if(kind==='edit-profile')beginSetup('edit');
    else if(kind==='profile')profilePage();
    else if(kind==='leaderboard')leaderboard();
    else if(kind==='case')start('lesson',id,Number(caseIndex));
    else if(['lesson','test','tense'].includes(kind))start(kind,id);else location.hash='dashboard';
    window.scrollTo(0,0);
  }
  document.addEventListener('click',e=>{
    const goEl=e.target.closest('[data-go]');if(goEl){const dest=goEl.dataset.go;if(location.hash.slice(1)===dest)navigate();else location.hash=dest;return;}
    const choice=e.target.closest('[data-choice]');
    if(choice&&run&&!run.graded&&!run.finished){run.selected=Number(choice.dataset.choice);renderQuestion();return;}
    const miniLeft=e.target.closest('[data-mini-left]');if(miniLeft){selectBonusPrompt(Number(miniLeft.dataset.miniLeft));return;}
    const miniRight=e.target.closest('[data-mini-right]');if(miniRight){matchBonusAnswer(Number(miniRight.dataset.miniRight));return;}
    const action=e.target.closest('[data-action]')?.dataset.action;
    if(action==='next')next();
    if(action==='skip-bonus')finishBonus();
    if(action==='reload-event'){eventCache=null;loadEvent();}
    if(action==='setup-back'){
      draft.interests=new FormData(document.getElementById('setupForm')).getAll('interest').map(String);
      setupStep=1;setup();
    }
    if(action==='listen'){
      if(!window.speechSynthesis){toast('Speech playback is unavailable in this browser.');return;}
      const u=new SpeechSynthesisUtterance(run.questions[run.index].audio);u.lang='en-US';u.rate=.9;window.speechSynthesis.cancel();window.speechSynthesis.speak(u);
    }
    if(action==='example'){document.getElementById('grammarText').value='She go to the library every day. They is studying English.';}
  });
  document.addEventListener('input',e=>{
    const field=e.target.closest('[data-typed-answer]');
    if(!field||!run||run.finished||run.graded)return;
    run.typedAnswer=field.value;
    const button=document.getElementById('nextButton');
    if(button)button.disabled=!hasResponse()||!!run.transitioning;
  });
  document.addEventListener('change',e=>{
    const filter=e.target.closest('[data-case-filter]');
    if(!filter)return;
    caseFilter[filter.dataset.caseFilter]=filter.value;casesPage();
  });
  document.addEventListener('submit',async e=>{
    if(e.target.id==='setupForm'){e.preventDefault();saveSetup(e.target);return;}
    if(e.target.id==='reflectionForm'){
      e.preventDefault();const values=Object.fromEntries(new FormData(e.target).entries());
      try{localStorage.setItem('linguaquest-notes-'+run.id,JSON.stringify(values));toast('Practice notes saved on this device.');}catch(err){toast('Could not save practice notes.');}return;
    }
    if(e.target.id!=='grammarForm')return;e.preventDefault();
    const text=document.getElementById('grammarText').value.trim(),out=document.getElementById('grammarResult');
    if(!text)return;
    out.innerHTML='<p class="muted">Checking…</p>';
    try{const result=await api({action:'grammar',text});out.innerHTML='<div class="feedback"><h3>Suggested text</h3><p>'+esc(result.corrected)+'</p>'+(result.notes.length?'<b>Suggestions</b><ul>'+result.notes.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul>':'<p>No matching errors found by the current rules.</p>')+'</div>';}
    catch(err){out.innerHTML='<p class="feedback">'+esc(err.message)+'</p>';}
  });
  document.getElementById('menuToggle').addEventListener('click',()=>{
    const open=document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('menuToggle').setAttribute('aria-expanded',String(open));
  });
  document.getElementById('brandMark').innerHTML=art.icon('logo',36);
  document.getElementById('topAvatar').innerHTML=art.icon('avatar',32);
  updateProfile();
  (async function boot(){
    try{
      const [b,c,t,l]=await Promise.all(['data/bank.json','data/levels.json','data/tenses.json','data/level-tests.json'].map(url=>request(url)));
      bank=b;curriculum=c;tenseBank=t;levelTests=l;
      deviceId=getDeviceId();
      try{setProfile(await request('api/learners/device/'+encodeURIComponent(deviceId)));}catch(e){}
      let id;try{id=localStorage.getItem('linguaquest-learner-id');}catch(e){}
      if(!profile&&id){
        try{
          const saved=await request('api/learners/'+encodeURIComponent(id));
          if(!saved.deviceId||saved.deviceId===deviceId){
            const linked=saved.deviceId===deviceId?saved:await request('api/learners/'+encodeURIComponent(id),'PUT',{...saved,deviceId});
            setProfile(linked);
          }
        }catch(e){toast('Saved explorer could not be loaded.');}
      }
      window.addEventListener('hashchange',navigate);navigate();
      window.QuestExperience.welcome(()=>{if(!profile)location.hash='onboarding';});
      setInterval(countdown,1000);
    }catch(e){main.innerHTML='<div class="panel">Unable to load the learning path. Please check the local server.</div>';}
  })();
})();

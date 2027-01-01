window.QuestExperience=(function(){
  function motion(){
    return '<div class="hero-motion" aria-hidden="true">'+
      Array.from({length:15},(_,i)=>'<i class="mote" style="--x:'+((i*37+5)%100)+'%;--y:'+((i*23+12)%85)+'%;--delay:-'+(i%7)+'s;--duration:'+(4+i%5)+'s"></i>').join('')+
      '<span class="pixel-cloud cloud-one"></span><span class="pixel-cloud cloud-two"></span><span class="flying-bird bird-one">⌁</span><span class="flying-bird bird-two">⌁</span></div>';
  }
  function welcome(onEnter){
    let seen=false;try{seen=sessionStorage.getItem('linguaquest-welcome')==='seen';}catch(e){}
    if(seen){if(typeof onEnter==='function')onEnter();return;}
    if(document.getElementById('welcomeDialog'))return;
    const dialog=document.createElement('dialog');dialog.id='welcomeDialog';dialog.className='welcome-dialog';
    dialog.setAttribute('aria-labelledby','welcomeTitle');dialog.setAttribute('aria-describedby','welcomeDescription');
    dialog.innerHTML='<canvas class="welcome-landscape" aria-hidden="true"></canvas>'+motion()+
      '<div class="welcome-content"><div class="welcome-emblem" aria-hidden="true">'+window.QuestArt.icon('book',62)+'</div>'+
      '<div class="welcome-kicker">✦ &nbsp; LINGUAQUEST &nbsp; ✦</div><h1 id="welcomeTitle">Welcome, explorer!</h1>'+
      '<p id="welcomeDescription">Your English learning adventure is ready to begin.</p>'+
      '<button class="adventure-btn welcome-continue" type="button">Continue &nbsp; →</button></div>';
    document.body.appendChild(dialog);
    window.AdventureArt.landscape(dialog.querySelector('canvas'));
    let closed=false,portalTimer=null;
    const close=()=>{
      if(closed)return false;closed=true;window.clearTimeout(portalTimer);
      try{sessionStorage.setItem('linguaquest-welcome','seen');}catch(e){}
      if(dialog.open)dialog.close();dialog.remove();document.getElementById('main')?.focus({preventScroll:true});
      return true;
    };
    const enter=()=>{
      if(dialog.classList.contains('portal-entering'))return;
      const button=dialog.querySelector('.welcome-continue');button.disabled=true;button.textContent='Entering Wordwild…';
      const portal=document.createElement('div');portal.className='welcome-portal';portal.setAttribute('aria-hidden','true');
      portal.innerHTML='<div class="portal-frame"><span class="portal-rune rune-a">✦</span><span class="portal-rune rune-b">✧</span><i class="portal-core"></i><b>WORDWILD</b></div><div class="portal-caption"><b>BUILDING YOUR EXPLORER…</b><span>The portal is finding your learning path.</span><i><em></em></i></div>';
      dialog.appendChild(portal);dialog.classList.add('portal-entering');
      const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      portalTimer=window.setTimeout(()=>{if(close()&&typeof onEnter==='function')onEnter();},reduced?0:2750);
    };
    dialog.querySelector('.welcome-continue').addEventListener('click',enter);
    dialog.addEventListener('cancel',e=>{e.preventDefault();if(close()&&typeof onEnter==='function')onEnter();});
    if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
  }
  return {motion,welcome};
})();

(function(){
  function preferred(){
    try{const saved=localStorage.getItem('linguaquest-theme');if(saved==='light'||saved==='dark')return saved;}catch(e){}
    return window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
  }
  function apply(theme){
    document.documentElement.dataset.theme=theme;
    const button=document.getElementById('themeToggle');
    if(button){
      const label=theme==='dark'?'Switch to light theme':'Switch to dark theme';
      button.setAttribute('aria-label',label);button.title=label;
    }
  }
  apply(preferred());
  document.addEventListener('DOMContentLoaded',()=>{
    apply(document.documentElement.dataset.theme);
    document.getElementById('themeToggle')?.addEventListener('click',()=>{
      const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';
      apply(theme);try{localStorage.setItem('linguaquest-theme',theme);}catch(e){}
    });
  });
})();

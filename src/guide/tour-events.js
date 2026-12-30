  by('send-plan').addEventListener('click',()=>{
    by('planTask').value=result.value;
    by('planTask').dispatchEvent(new Event('input'));
    by('planForm').requestSubmit();go('coach');
  });
  document.addEventListener('sheet-change',e=>{
    active=e.detail;
    if(!changing&&step>=0)finish();
    paint();
  });
  by('open-coach').addEventListener('click',()=>go('coach'));
  by('open-tips').addEventListener('click',()=>go('tips'));
  document.querySelectorAll('[data-open]').forEach(el=>el.addEventListener('click',()=>go(el.dataset.open)));
  launcher.addEventListener('click',()=>step>=0?finish():walk(0));
  back.addEventListener('click',()=>walk(step-1));
  next.addEventListener('click',()=>walk(step+1));
  document.addEventListener('click',e=>{
    if(step>=0&&e.target.closest('nav a,.brand,#home a,#demo-tour,[data-notebook]'))finish();
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&step>=0&&!document.querySelector('dialog[open],body.tour-running,#mascot-hint:not([hidden])')){
      finish();launcher.focus({preventScroll:true});
    }
  });
  window.addEventListener('hashchange',()=>{
    if(!changing&&step>=0&&location.hash!==(step?'#research':'#home'))finish();
    paint();
  });

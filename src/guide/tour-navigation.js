  function finish(){
    step=-1;paint();
    try{localStorage.setItem(key,'done')}catch{}
  }
  function move(name){
    changing=true;
    try{
      const onHome=name==='home';
      if(name==='catalog'&&step===1) {
        by('catReset').click();
        by('catSort').value='installs';
        by('catSort').dispatchEvent(new Event('input'));
      }
      if(!onHome)open(name);
      const target=onHome?'#home':'#research';
      if(location.hash!==target){
        location.hash=target;
      }
      paint();
      window.scrollTo({top:0,behavior:'instant'});
      const title=q('h1',onHome?home:intro);
      title.tabIndex=-1;
      title.focus({preventScroll:true});
    }finally{changing=false}
  }
  function walk(i){
    if(i>=steps.length){finish();location.hash='#results';return}
    step=i;move(steps[step][0]);
  }
  function go(name){
    if(step>=0)finish();
    move(name);
  }

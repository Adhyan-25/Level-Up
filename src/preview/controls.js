  function setup(id){
    const root=document.getElementById(id),arena=id==='results',main=id!=='frontend';
    const pair=root.querySelector(main?'.design-pair':'.pair');
    const slots=all(main?'.design-slot':'.panel',root);
    const controls=el('div','live-controls');
    const tabs=el('div','live-switch');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Preview mode');
    const live=btn('Live preview','',()=>group.show(true)),still=btn('Screenshots','',()=>group.show(false));
    const label=el('label','live-sync'),linked=el('input');linked.type='checkbox';linked.checked=true;
    label.append(linked,'Sync filters');
    const scrollLabel=el('label','live-follow'),following=el('input');following.type='checkbox';
    scrollLabel.append(following,'Sync scroll');
    const reset=btn('Reset previews','live-reset',()=>{
      group.shared=null;
      for(const key of Object.keys(pages))if(main!==key.startsWith('pilot-'))cache.delete(key);
      root.querySelector(main?'[data-view=top]':'[data-mode=top]').click();
      for(const x of frames)if(x.group===group)send(x,{state:{category:'all',query:''},position:'top'});
    });
    const hint=el('span','live-hint');
    const sharing=el('div','live-sharing');
    const url=el('input','live-url');url.readOnly=true;url.setAttribute('aria-label','Public comparison link');
    const message=el('span','live-notice');message.setAttribute('role','status');
    const link=btn('Share pair','live-link',()=>{
      sharing.hidden=!sharing.hidden;
      link.setAttribute('aria-expanded',String(!sharing.hidden));
      if(!sharing.hidden){setLink();url.focus({preventScroll:true});url.select()}
    });
    const copy=btn('Copy link','live-copy',async()=>{
      const value=url.value;
      try{await navigator.clipboard.writeText(value);if(url.value===value)message.textContent='Link copied.'}
      catch{url.focus();url.select();message.textContent='Select and copy this link.'}
    });
    sharing.hidden=true;
    sharing.id=id+'-sharing';
    link.setAttribute('aria-controls',sharing.id);
    link.setAttribute('aria-expanded','false');
    sharing.append(url,copy,message);
    tabs.append(live,still);if(!arena)controls.append(tabs,hint);controls.append(label,scrollLabel,reset,link);pair.before(controls,sharing);
    function setLink(){
      const [a,b]=slots.map(s=>s.querySelector('select').value);
      const query=new URLSearchParams({a,b,view:choice('mobile')?'mobile':'desktop',at:choice('workshops')?'workshops':'top'});
      url.value='https://level-up-lab-red.vercel.app/?'+query+'#'+id;
      message.textContent='Includes designs and layout. Search text stays private.';
    }
    const attr=main?'data-view':'data-mode';
    const choice=name=>root.querySelector('['+attr+'="'+name+'"]').getAttribute('aria-pressed')==='true';
    let enabled=true;
    const group={arena,linked,following,shared:null,show(value){
      enabled=value;
      tabs.children[0].setAttribute('aria-pressed',String(enabled));
      still.setAttribute('aria-pressed',String(!enabled));
      label.hidden=reset.hidden=scrollLabel.hidden=link.hidden=!enabled;
      if(!enabled&&!sharing.hidden)link.click();
      hint.textContent=enabled?'Try either page.':'Original captures from the recorded runs.';
      sync();
    }};
    const state=slots.map(slot=>{
      const host=el('div','live-host'),foot=el('div','live-actions');
      const slotState={slot,host,foot,item:null};
      const expand=btn('Expand preview ↗','live-open',()=>enlarge(slotState.item));
      const mark=el('span','live-label','Interactive');
      const jump=btn(slot===slots[0]?'Go to B ↓':'Go to A ↑','live-jump',()=>{
        const other=slots.find(s=>s!==slot);
        other.scrollIntoView({block:'start'});
        other.querySelector('select').focus({preventScroll:true});
      });
      foot.append(mark,jump,expand);
      slot.querySelector(arena?'.reason':main?'.design-head':'.panelhead').after(host,foot);
      return slotState;
    });
    group.first=key=>state[0].item?.key===key;
    group.other=key=>state.find(s=>s.item&&s.item.key!==key)?.item;
    function sync(){
      const mobile=choice('mobile');
      const position=choice('workshops')?'workshops':'top';
      if(!sharing.hidden)setLink();
      const reference=state.find(s=>s.item?.update&&s.item.mobile===mobile&&s.item.target===position);
      const amount=following.checked&&reference?progress(reference.item):null;
      for(const s of state){
        const sel=s.slot.querySelector('select');
        const key=main?sel.value:'pilot-'+sel.value;
        const label=sel.selectedOptions[0].textContent;
        const image=s.slot.querySelector(main?'.rendered':'[data-output]:not([hidden]) .shot');
        if(image)image.hidden=enabled;
        s.host.hidden=s.foot.hidden=!enabled;
        if(!enabled||!root.offsetWidth){
          remove(s.item);s.item=null;continue;
        }
        if(!s.item||s.item.key!==key){
          remove(s.item);
          s.item=mount(s.host,group,key,label,mobile,position);
          if(amount!=null)follow(s.item,amount);
        }else if(s.item.mobile!==mobile||s.item.target!==position){
          s.item.mobile=mobile;s.item.position=position;fit(s.item);send(s.item,{position});
        }
        s.item.target=position;
        s.foot.querySelector('.live-label').textContent=(mobile?'390 × 844':'1280 × 720')+' · Live';
        s.foot.querySelector('.live-open').setAttribute('aria-label','Expand '+label+' preview');
      }
      if(enabled&&linked.checked&&state[0].item&&state[1].item){
        const v=group.shared||cache.get(state[0].item.key)||{category:'all',query:''};
        group.shared=v;
        for(const s of state){cache.set(s.item.key,v);send(s.item,{state:v})}
      }
    }
    linked.addEventListener('change',()=>{group.shared=null;sync()});
    following.addEventListener('change',()=>{
      const [left,right]=state.map(s=>s.item);
      if(following.checked&&left?.update&&right)follow(right,progress(left));
    });
    root.addEventListener('change',e=>{if(e.target.matches('select'))sync()});
    root.addEventListener('click',e=>{
      const t=e.target.closest('[data-view],[data-mode],[data-compare],.reset-pair');
      if(!t)return;
      if(t.classList.contains('reset-pair'))reset.click();
      sync();
      const requested=t.dataset.view||t.dataset.mode;
      if(requested==='top'||requested==='workshops'){
        for(const s of state)if(s.item){s.item.position=requested;send(s.item,{position:requested})}
      }
    });
    new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['class']});
    // A fresh deep link can resolve :target after deferred scripts have run.
    let visible=Boolean(root.offsetWidth);
    new ResizeObserver(()=>{
      if(visible===Boolean(root.offsetWidth))return;
      visible=!visible;
      sync();
    }).observe(root);
    window.addEventListener('hashchange',sync);
    group.show(true);
    // Accept only values already present in the two fixed menus.
    const params=new URLSearchParams(location.search);
    const values=[params.get('a'),params.get('b')];
    if(location.hash==='#'+id&&values[0]!==values[1]&&values.every((v,i)=>
      Array.from(slots[i].querySelector('select').options).some(o=>o.value===v))){
      slots.forEach((s,i)=>{
        const select=s.querySelector('select');
        select.value=values[i];select.dispatchEvent(new Event('change',{bubbles:true}));
      });
      for(const [key,allowed] of [['view',['mobile','desktop']],['at',['workshops','top']]]){
        const value=params.get(key);
        if(allowed.includes(value))root.querySelector('['+attr+'="'+value+'"]').click();
      }
    }
  }
  setup('design');setup('frontend');if(document.getElementById('results'))setup('results');
})();

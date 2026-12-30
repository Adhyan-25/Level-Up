(() => {
  'use strict';
  const pages=window.LevelUpPages;
  delete window.LevelUpPages;
  const all=(q,p=document)=>Array.from(p.querySelectorAll(q));
  const el=(tag,cls,txt)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(txt)a.textContent=txt;return a};
  const btn=(name,cls,click)=>{const b=el('button',cls,name);b.type='button';b.addEventListener('click',click);return b};
  const retry=()=>btn('Retry previews','live-reset',()=>location.reload());
  if(!pages||Object.keys(pages).length<8){
    // The earlier studies already render still images. Results relies on pages.js.
    const pair=document.querySelector('#results .design-pair');
    if(pair){
      const notice=el('div','live-controls');
      const status=el('span',null,'Interactive previews could not load. Scores and test records are still available below.');
      status.setAttribute('role','status');
      notice.append(status,retry());
      pair.before(notice);
    }
    return;
  }
  const zoom=el('dialog','live-dialog');
  const zoomTop=el('div','live-title');
  const heading=el('strong');heading.id='live-title';zoom.setAttribute('aria-labelledby',heading.id);
  const dismiss=btn('Close ×','live-close',()=>zoom.close());
  const toggleSize=btn('Actual size','live-size',()=>{zoom.classList.toggle('actual');toggleSize.textContent=zoom.classList.contains('actual')?'Fit width':'Actual size';if(big)fit(big)});
  const swap=btn('Show B','live-swap',()=>{
    const other=big.group.other(big.key);
    if(!other)return;
    remove(big);
    showLarge(other);
    zoom.scrollTop=0;
  });
  heading.setAttribute('aria-live','polite');
  zoomTop.append(heading,swap,toggleSize,dismiss);
  zoom.append(zoomTop);document.body.append(zoom);
  // The controller is built from the fixed, reviewed directory script.
// The sandboxed page contains markup and styles only. It cannot run scripts.

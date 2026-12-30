  const scratch=pick('scratch'), draft=pick('editText'), diff=pick('editDiff'), feedback=pick('editStatus');
  const apply=pick('editApply'),undo=pick('editUndo'),download=pick('editDownload');
  let pending=null,applied=null,request=null;
  function clearPreview(){
    pending=null;
    diff.hidden=true;diff.replaceChildren();
    apply.disabled=true;
    feedback.textContent='';
  }
  function changed(){
    clearPreview();
    applied=null;undo.disabled=download.disabled=true;
  }
  function preview(){
    clearPreview();
    if(!request)return;
    try{
      const {from,to}=request;
      const before=draft.value;
      const {index,line}=window.LevelUpCorrections.locate(before,from,to);
      const start=before.slice(0,index),end=before.slice(index+from.length);
      pending={before,after:start+to+end};
      diff.append(start.split('\n').pop().slice(-70),el('del',from),' ',el('ins',to),end.split('\n')[0].slice(0,70));
      diff.hidden=false;
      feedback.textContent='One match on line '+line+'. The draft is unchanged.';
      apply.disabled=false;
    }catch(e){feedback.textContent=e.message}
  }
  draft.addEventListener('input',changed);
  pick('editPreview').addEventListener('click',preview);
  apply.addEventListener('click',()=>{
    if(!pending||draft.value!==pending.before){changed();return}
    applied=pending;
    draft.value=pending.after;
    clearPreview();
    undo.disabled=download.disabled=false;
    feedback.textContent='One word changed in this draft. You can undo or download a copy.';
  });
  undo.addEventListener('click',()=>{
    if(!applied||draft.value!==applied.after){changed();return}
    draft.value=applied.before;
    changed();
    feedback.textContent='Original draft restored.';
  });
  download.addEventListener('click',()=>{
    if(!applied||draft.value!==applied.after){changed();return}
    const url=URL.createObjectURL(new Blob([draft.value],{type:'text/plain;charset=utf-8'}));
    const a=link('Save',url,false);a.download='corrected.txt';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
  });
  pick('tryEdit').addEventListener('click',()=>{
    task.setCustomValidity('');
    task.value="Fix the typo 'Recieve' to 'Receive' in README.md";
    plan();scratch.scrollIntoView({block:'center'});
    draft.focus({preventScroll:true});
  });

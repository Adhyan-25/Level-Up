(()=>{
  'use strict';
  // Only the fixed, reviewed reference functions are included during packaging.
    const filterBefore=(()=>{
function filterBoard(tasks, controls) {
  const status = controls.clear ? 'all' : controls.status;
  const query = controls.clear ? '' : controls.query.trim().toLowerCase();
  const ids = tasks.filter(task => {
    const inStatus = status === 'all' || task.status === status;
    const inTitle = task.title.toLowerCase().includes(query);
    return inStatus || inTitle;
  }).map(task => task.id);
  return {ids, count: ids.length, empty: ids.length === 0, status, query};
}

return filterBoard;})();
  const filterAfter=(()=>{
function filterBoard(tasks, controls) {
  const status = controls.clear ? 'all' : controls.status;
  const query = controls.clear ? '' : controls.query.trim().toLowerCase();
  const ids = tasks.filter(task => {
    const inStatus = status === 'all' || task.status === status;
    const inTitle = task.title.toLowerCase().includes(query);
    return inStatus && inTitle;
  }).map(task => task.id);
  return {ids, count: ids.length, empty: ids.length === 0, status, query};
}

return filterBoard;})();
  const reserveBefore=(()=>{
function reserve(state, request) {
  const {id, count} = request ?? {};
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,32}$/.test(id) ||
      !Number.isSafeInteger(count) || count <= 0) {
    return {status: 'invalid', state};
  }
  if (count > state.remaining) return {status: 'unavailable', state};
  const match = state.reservations.find(row => row.id === id);
  if (match) return {status: match.count === count ? 'duplicate' : 'conflict', state};
  const next = {
    remaining: state.remaining - count,
    reservations: [...state.reservations, {id, count}]
  };
  return {status: 'accepted', state: next};
}

return reserve;})();
  const reserveAfter=(()=>{
function reserve(state, request) {
  const {id, count} = request ?? {};
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,32}$/.test(id) ||
      !Number.isSafeInteger(count) || count <= 0) {
    return {status: 'invalid', state};
  }
  const match = state.reservations.find(row => row.id === id);
  if (match) return {status: match.count === count ? 'duplicate' : 'conflict', state};
  if (count > state.remaining) return {status: 'unavailable', state};
  const next = {
    remaining: state.remaining - count,
    reservations: [...state.reservations, {id, count}]
  };
  return {status: 'accepted', state: next};
}

return reserve;})();
  const get=id=>document.getElementById(id);
  const row=(label,result,detail)=>{
    const r=document.createElement('div');
    for(const [tag,text] of [['strong',label],['output',result],['span',detail]]){
      const child=document.createElement(tag);child.textContent=text;r.append(child);
    }
    return r;
  };
  const book=get('bookSample'),board=get('filterSample');
  function showBooking(){
    const remaining=Number(get('seatState').value);
    const state={remaining,reservations:[{id:'r1',count:1},{id:'r2',count:1}].slice(0,2-remaining)};
    const request={id:get('seatId').value,count:Number(get('seatCount').value)};
    const rows=[['Original',reserveBefore],['Prompt only',reserveAfter],['With TDD',reserveAfter]].map(([name,run])=>{
      const response=run(state,request), n=response.state.remaining;
      return row(name,response.status,n+(n===1?' seat left':' seats left'));
    });
    book.querySelector('.sampleRows').replaceChildren(...rows);
  }
  function showTasks(clear=false){
    const controls={status:get('boardState').value,query:get('boardQuery').value,clear};
    const tasks=[{id:'A',title:'Write docs',status:'todo'},{id:'B',title:'Review routes',status:'done'},{id:'C',title:'Test filters',status:'todo'}];
    const rows=[['Original',filterBefore],['Prompt only',filterAfter],['With AGENTS.md',filterAfter]].map(([name,run])=>{
      const result=run(tasks,controls);
      const titles=tasks.filter(t=>result.ids.includes(t.id)).map(t=>t.title);
      return row(name,result.count+(result.count===1?' task':' tasks'),titles.join(' · ')||'No matching titles');
    });
    board.querySelector('.sampleRows').replaceChildren(...rows);
  }
  book.addEventListener('input',showBooking);
  book.querySelector('button').addEventListener('click',()=>{
    get('seatId').value='r2';get('seatCount').value='1';get('seatState').value='0';showBooking();
  });
  board.addEventListener('input',()=>showTasks());
  board.querySelector('button').addEventListener('click',()=>{
    showTasks(true);get('boardState').value='all';get('boardQuery').value='';
  });
  showTasks();showBooking();
  book.hidden=board.hidden=false;
})();

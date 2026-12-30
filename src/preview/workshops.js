function attachDirectory(document, notify){
  'use strict';
const category = document.querySelector('#category');
const query = document.querySelector('#query');
const workshops = [...document.querySelectorAll('[data-workshop-id]')];
function update() {
  const term = query.value.trim().toLowerCase();
  let count = 0;
  for (const card of workshops) {
    const matchesCategory = category.value === 'all' || category.value === card.dataset.category;
    const matchesTitle = card.querySelector('h3').textContent.toLowerCase().includes(term);
    card.hidden = !(matchesCategory && matchesTitle);
    if (!card.hidden) count++;
  }
  document.querySelector('#count').textContent = count + (count === 1 ? ' workshop' : ' workshops');
  document.querySelector('#empty').hidden = count !== 0;
}
category.addEventListener('change', update);
query.addEventListener('input', update);
document.querySelector('#clear').addEventListener('click', () => {
  category.value = 'all';
  query.value = '';
  update();
});
update();

  const view=document.defaultView;
  const report=()=>notify({event:'change',category:category.value,query:query.value.slice(0,512)});
  category.addEventListener('change',report);
  query.addEventListener('input',report);
  document.querySelector('#clear').addEventListener('click',report);
  const go=id=>{
    const target=id==='top'?null:document.getElementById(id);
    const top=target?view.scrollY+target.getBoundingClientRect().top:0;
    view.scrollTo({top,behavior:'instant'});
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape')notify({event:'escape'})});
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href]');
    if(!a)return;
    e.preventDefault();
    const id=a.getAttribute('href').slice(1);
    if(['overview','workshops','faq'].includes(id)){
      go(id);notify({event:'navigate',id});
    }
  });
  return ({state,position})=>{
    if(state){
      category.value=state.category;
      query.value=state.query;
      update();
    }
    if(position)go(position);
  };
}


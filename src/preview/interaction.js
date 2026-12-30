  function receive(item,data){
    if(!frames.has(item))return;
    const {key,group}=item;
    if(data.event==='escape'&&item===big)zoom.close();
    else if(data.event==='navigate'&&['overview','workshops','faq'].includes(data.id)){
      item.position=data.id;
      if(group.linked.checked)item.lastScroll=item.frame.contentWindow.scrollY;
      for(const x of frames)if(x!==item&&x.group===group&&(x.key===key||group.linked.checked)){
        send(x,{position:data.id});
      }
    }else if(data.event==='change'&&['all','ai','backend'].includes(data.category)&&typeof data.query==='string'){
      const state={category:data.category,query:data.query.slice(0,512)};
      if(group.linked.checked)group.shared=state;
      cache.set(key,state);
      for(const x of frames)if(x!==item&&x.group===group&&(x.key===key||group.linked.checked)){
        cache.set(x.key,state);send(x,{state});
      }
    }
  }

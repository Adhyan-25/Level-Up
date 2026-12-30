  for(const r of research){
    const row=el('article');
    row.append(link(r.title+' ↗',r.url),el('p',r.note),el('small','Reviewed '+r.date));
    pick('readingList').append(row);
  }

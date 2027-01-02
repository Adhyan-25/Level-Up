const paths={
  pen:'M4 16l12-12a2.8 2.8 0 014 4L8 20l-5 1 1-5zm10-10 4 4',
  design:'M4 3l6 17 2.6-7.4L20 10 4 3zM13 13l6 6',
  walk:'M13 6a1.8 1.8 0 110-3.6A1.8 1.8 0 0113 6zM5 13l2-4 5-1 3 4 4 1M12 8l-2 7-2 5-3 1M10 15l5 1 2 5',
  undo:'M9 4L3 10l6 6M4 10h11a6 6 0 016 6v3',
  redo:'M15 4l6 6-6 6M20 10H9a6 6 0 00-6 6v3',
  camera:'M5 7l2 0 2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2zM16 13a4 4 0 11-8 0 4 4 0 018 0z',
  save:'M5 3h11l5 5v11a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2zm2 18v-8h10v8M8 3v5h7V3',
  settings:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zm7 10a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z',
  check:'M4 12l5 5L20 6',
  box:'M12 2L2.8 7v10l9.2 5 9.2-5V7L12 2zm0 20V12l9-5M12 12L3 7',
  sofa:'M6 12V7a3 3 0 013-3h6a3 3 0 013 3v5M6 14h12v-2a2 2 0 014 0v5a2 2 0 01-2 2H4a2 2 0 01-2-2v-5a2 2 0 014 0v2zM5 19v2m14-2v2',
  bulb:'M9 17c0-4-4-4-4-9a7 7 0 0114 0c0 5-4 5-4 9H9zm.5 4h5',
  room:'M3 10l9-8 9 8v9q0 2-2 2h-5v-8h-4v8H5q-2 0-2-2v-9z',
  search:'M17.5 10a7.5 7.5 0 11-15 0 7.5 7.5 0 0115 0zM15.5 15.5 21 21',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  close:'M6 6l12 12M18 6 6 18',
  arrow:'M6 9l6 6 6-6',
  full:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',
  shrink:'M3 8h5V3m13 5h-5V3M8 21v-5H3m13 5v-5h5',
  fit:'M3 9V5q0-2 2-2h4m6 0h4q2 0 2 2v4M3 15v4q0 2 2 2h4m6 0h4q2 0 2-2v-4M8 8h8v8H8z',
  grid:'M9 3v18m6-18v18M3 9h18M3 15h18M3 3h18v18H3z',
  move:'M12 2v20m-4-16 4-4 4 4m0 12-4 4-4-4M2 12h20M6 8l-4 4 4 4m12-8 4 4-4 4',
  rotate:'M21 4v6h-6m6 0a9 9 0 10-1 6',
  copy:'M11 8h8q2 0 2 2v9q0 2-2 2h-8q-2 0-2-2v-9q0-2 2-2zM5 16q-2 0-2-2V5q0-2 2-2h9q2 0 2 2',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 13q0 2 2 2h8q2 0 2-2l1-13m-9 5v6m4-6v6',
  reset:'M3 4v6h6m-6 0a9 9 0 111 6',
  help:'M22 12a10 10 0 11-20 0 10 10 0 0120 0zm-13-3a3 3 0 116 0c0 3-3 2-3 5M12 17v.1',
  mouse:'M5 9a7 7 0 0114 0v6a7 7 0 01-14 0zM12 6v4',
  orbit:'M20 17Q14 23 6 18T5 6M4 12a8 8 0 0116 0m-3-2 3 3 3-3',
  top:'M3 3h18v18H3zM11 3v9H3m8 0v2m10-4h-5',
  pointer:'M9 4L4 9l5 5M4 9h10a6 6 0 110 12',
  empty:'M5 6l14 14M19 6L5 20',
  eye:'M2 12Q12 -4 22 12Q12 28 2 12zm13 0a3 3 0 11-6 0 3 3 0 016 0',
  down:'M4 8l8 8 8-8',
  pad:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2zM6 10h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8'
}
export const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'
export function icons(root=document){
  root.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
  root.querySelectorAll('button[title]').forEach(el=>el.setAttribute('aria-label',el.title))
}

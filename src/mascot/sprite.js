// Only the viewer hosts the mascot. The recorded workshop pages stay untouched.
(() => {
  'use strict';
  const engine=window.Piixpal;
  if (!engine?.sprite || !engine.behavior || !window.customElements?.get('piix-pal')) return;

  // icon.svg in its original pixel grid, without the transparent top/bottom rows.
  const crown=[
    '.......kk.......',
    '......kggk......',
    '.....kgwggk.....',
    '....kgwggggk....',
    '...kgwggggggk...',
    '..kgwggggggggk..',
    '.kgwggggggggggk.'
  ];
  const feet={
    stand:['.....k....k.....','....kk....kk....'],
    left: ['....kk....k.....','..........kk....'],
    right:['.....k....kk....','....kk..........'],
    tuck: ['....kk....kk....','................'],
    wide: ['....k......k....','...kk......kk...']
  };
  function draw(step='stand',eyes='open'){
    const gaze={open:'gkggkg',left:'kggkgg',right:'ggkggk',shut:'gggggg'}[eyes];
    return [...crown,'.kkkk' + gaze + 'kkkk.',
      eyes==='shut' ? '....kkkgkkgk....' : '....k'+gaze+'k....',
      '....kggggggk....','....kssssssk....','.....kkkkkk.....',...feet[step]];
  }
  const rest=draw(), blink=draw('stand','shut'), left=draw('stand','left'), right=draw('stand','right');
  const stride=[draw('left'),rest,draw('right'),rest];
  engine.sprite('level-up',{
    w:16,h:14,scale:2,does:'navbar',
    palette:{k:'#1e2118',g:'#c3f844',w:'#f1ffae',s:'#8bb83c'},
    frames:{
      walk:[...stride,...stride,...stride,draw('left','shut'),...stride.slice(1)],
      idle:[rest,rest,rest,blink,rest,rest], look:[left,left,blink,right,right,rest],
      sniff:[rest,draw('tuck'),blink,rest], alarm:[draw('wide'),draw('tuck')],
      hop:[draw('tuck')], flip:[draw('wide'),draw('tuck','shut'),draw('left'),draw('right')],
      c:[rest],l:[left],r:[right],u:[rest],ul:[left],ur:[right],d:[draw('tuck')],
      blink:[blink],eep:[draw('wide','shut')]
    },
    fps:{idle:6,look:5,sniff:5,alarm:8,flip:8}
  });


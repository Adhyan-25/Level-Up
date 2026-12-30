// Exact typo corrections shared by the browser and the local CLI. No I/O.
(function(root,factory){
  const rules=factory();
  if(typeof module==='object' && module.exports)module.exports=rules;
  else root.LevelUpCorrections=rules;
})(globalThis,function(){
'use strict';
function must(ok,message){if(!ok)throw Error(message)}
const exclude = /(?:secret|password|passwd|token|credential|private|session|auth(?:entication)?-?data|keyfile|\.min\.|\.lock\.|package-lock|node_modules|^vendor$|^dist$|^coverage$|^build$)/i;
const instructions=/^(?:Fix|Correct) (?:the )?typo '([a-z]{1,64})' to '([a-z]{1,64})' in (\S+)$/i;
const restricted=/^(?:agents?|instructions?|handoff|skill|claude|gemini|system|prompt|policy|security|license|copying|codeowners|con|prn|nul|aux|com\d|lpt\d)(?:\.|$)/i;
function parse(prompt) {
  const parsed=instructions.exec(prompt.trim());
  if(!parsed)return null;
  const [,from,to,rel]=parsed;
  validate(rel,from,to);
  return {from,to,rel};
}
function validate(rel,from,to) {
  must(typeof rel==='string' && rel.length<=220 &&
    /^(?:[a-z0-9_][a-z0-9_-]{0,63}\/){0,4}[a-z0-9_][a-z0-9_-]{0,100}\.(md|txt)$/i.test(rel) &&
    !rel.split('/').some(x=>exclude.test(x)||restricted.test(x)), 'Only ordinary project prose files with safe relative .md or .txt names can be edited.');
  must([from,to].every(w=>typeof w==='string' && /^[a-z]{1,64}$/i.test(w)) && from!==to, 'Use two different alphabetic words.');
}
function locate(str,from,to){
  must([from,to].every(w=>typeof w==='string'&&/^[a-z]{1,64}$/i.test(w))&&from!==to,'Use two different alphabetic words.');
  const rx=new RegExp('(?<![\\p{L}\\p{M}\\p{N}_])'+from+'(?![\\p{L}\\p{M}\\p{N}_])','gu');
  const hit=rx.exec(str);
  must(hit && !rx.exec(str),'The original word must appear exactly once, with matching capitalization.');
  const lineStart=str.lastIndexOf('\n',hit.index)+1;
  const line=str.slice(lineStart).split(/\r?\n/,1)[0];
  must(!/^(?:---|\+\+\+)\s*[\r\n]|^(?:[ \t]*)(?:~~~|\x60\x60\x60)/m.test(str) &&
       !/^(?: {4}|\t)|[<>{}\[\]\x60$\\]|https?:|@/.test(line),
    'Use simple prose without front matter, fenced code, inline markup or links on the edited line.');
  return {index:hit.index,line:str.slice(0,hit.index).split(/\r\n|\n|\r/).length};
}
return Object.freeze({exclude,parse,validate,locate});
});

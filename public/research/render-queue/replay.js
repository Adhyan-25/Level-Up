// Local, precomputed counts at each tenth of a second. No servers start in the browser.
const traces = JSON.parse(document.querySelector('#counts').textContent);
const pass = document.querySelector('#pass');
const slider = document.querySelector('#time');
function render() {
  const tick = Number(slider.value);
  const seconds = (tick / 10).toFixed(1) + ' s';
  document.querySelector('#seconds').textContent = seconds;
  slider.setAttribute('aria-valuetext',seconds);
  for (const arm of ['plain','coach']) {
    const values = traces[arm].map(series=>series[tick]);
    const total = pass.value==='median' ? values.sort((a,b)=>a-b)[1] : values[Number(pass.value)-1];
    document.querySelector('#'+arm).textContent = total.toLocaleString('en-US');
    document.querySelector('#'+arm+'-bar').style.width = (total/12)+'%';
  }
}
pass.addEventListener('change',render);
slider.addEventListener('input',render);
document.querySelector('#reset').addEventListener('click',()=>{
  pass.value = 'median';
  slider.value = 30;
  render();
});
document.querySelectorAll('#replay [hidden]').forEach(el=>el.hidden=false);
render();

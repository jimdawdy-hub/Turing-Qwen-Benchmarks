'use strict';
const byId = id => document.getElementById(id);
const fmt = (n, digits=1) => Number(n).toLocaleString('en-US', {minimumFractionDigits:digits, maximumFractionDigits:digits});
async function load(name) {
  const response = await fetch(name+'.csv'+(name==='accuracy'?'?v=2':''));
  if (!response.ok) throw Error(name);
  // These aggregate files use simple unquoted fields without embedded commas.
  const [header,...rows] = (await response.text()).trim().split(/\r?\n/);
  const keys = header.split(',');
  return rows.map(line => {
    const values = line.split(',');
    if (values.length !== keys.length || /[<>"]/.test(line)) throw Error(name);
    return Object.fromEntries(keys.map((key,i)=>[key,values[i]]));
  });
}
function bar(title, value, max, label, style='') {
  return '<div class="bar '+style+'"><span>'+title+'</span><div aria-hidden="true" class="track"><div class="fill" style="width:'+100*value/max+'%"></div></div><strong>'+label+'</strong></div>';
}
function choose(id, render) {
  const buttons = byId(id).querySelectorAll('button');
  buttons.forEach(b => b.onclick = () => {
    buttons.forEach(other => other.setAttribute('aria-pressed',String(b===other)));
    render();
  });
}
const selected = id => byId(id).querySelector('[aria-pressed=true]').dataset.value;
const names = {IQ3_S:'GSQ-RCO IQ3_S',Q4:'UD-Q4_K_XL',Q5:'UD-Q5_K_XL',Q6:'UD-Q6_K_XL'};
function charts([turing,accuracy,blackwell]) {
  function speed() {
    const long = selected('length')==='long';
    const metric = byId('metric').value;
    const time = metric==='seconds';
    const rows = turing.filter(r=>r.workload===selected('length'));
    byId('metricTitle').textContent = {decode:'Reply speed',prefill:'Prompt speed',seconds:'Elapsed time'}[metric];
    byId('unit').textContent = time?'Median seconds · lower is better':'Median tokens/s · higher is better';
    const max = Math.max(...rows.map(r=>+r[metric]));
    byId('speedBars').innerHTML = rows.map(r=>bar(r.quant,r[metric],max,fmt(r[metric],time?2:1),r.quant==='IQ3_S'?'ref':'')).join('');
    byId('speedNote').textContent = (time?'Q5 had the shortest median time among Q4–Q6.':metric==='prefill'?'Q5 processed input fastest among Q4–Q6.':'Q4 generated fastest among Q4–Q6.')+(long?' Stripes mark the earlier IQ3_S run.':' No matched short IQ3_S run was recorded.');
  }
  choose('length',speed);
  byId('metric').onchange=speed;
  speed();
  byId('memory').innerHTML=turing.filter(r=>r.workload==='long').map(r=>bar(r.quant,r.resident,10240,fmt(100*r.resident/10240)+'%',r.quant==='IQ3_S'?'ref':'')).join('');
  function range(r,key,prefix,digits=1) {
    return '<td>'+fmt(r[key],digits)+'<small>'+fmt(r[prefix+'_min'],digits)+'–'+fmt(r[prefix+'_max'],digits)+'</small></td>';
  }
  byId('timings').innerHTML=turing.map(r=>'<tr><td>'+names[r.quant]+'</td><td>'+fmt(r.input,0)+'</td><td>'+r.runs+'</td>'+range(r,'prefill','pp')+range(r,'decode','dec')+range(r,'seconds','sec',3)+'</tr>').join('');
  byId('scores').innerHTML=accuracy.sort((a,b)=>b.correct-a.correct).map(r=>bar(r.model+'<small>'+r.quant+' · '+r.gpu+'</small><small class="size">'+fmt(r.model_gb,2)+' GB</small>',r.correct,285,fmt(r.percent,2)+'%<small>'+r.correct+'/285</small>',r.gpu==='Blackwell'?'purple':'')).join('');
  function comparison() {
    const work=selected('work'), lookup=work==='lookup', key=lookup?'prefill':'decode';
    const rows=blackwell.filter(r=>r.workload===work).sort((a,b)=>b[key]-a[key]);
    byId('bwTitle').textContent=lookup?'Lookup prefill':'Generation';
    byId('bwUnit').textContent='Median tokens/s · '+{standard:'15 runs up to 256 output tokens',chat:'5 runs with 512 output tokens',lookup:'3 uncached prompts of about 15K tokens'}[work];
    byId('bwBars').innerHTML=rows.map(r=>{
      const parts=r.model.split(/ (?=QUASAR|NVFP4)/);
      return bar(parts.shift()+'<small>'+parts.join(' ')+'</small>',r[key],rows[0][key],fmt(r[key]));
    }).join('');
    byId('bwNote').textContent=lookup?'All three models recovered the correct record in all three trials. Each reply used eight tokens.':'Flash Next and Qwen4 reused prompt prefixes in some requests. The 27B run used fresh prompts.';
  }
  choose('work',comparison);
  comparison();
}
Promise.all(['turing','accuracy','blackwell'].map(load)).then(charts).catch(()=>{
  byId('error').innerHTML='Charts unavailable. <a href="https://github.com/jimdawdy-hub/Turing-Qwen-Benchmarks#readme">Open the results tables</a>.';
});

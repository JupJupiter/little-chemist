const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n);
const normalize=s=>s.toLowerCase().replaceAll('ё','е');
function load(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{}}
const initial=load('wega-settings',{});
const state={jugs:Math.min(50,Math.max(1,Math.round(Number(initial.jugs)||2))),volume:[100,200,240,300,1000].includes(initial.volume)?initial.volume:240,step:[1,5,10].includes(initial.step)?initial.step:5,search:'',onlyFavorites:false,favorites:new Set(load('wega-favorites',[]))};
const catalog=[...RECIPES,...INTERMEDIATES].filter(r=>r.inputs);
const plans=new Map();
const overrides=load('little-chemist-overrides',{});
let activeTab='chemistry';
let editingId=null;
const FLASK='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6M10 3v7l-6 9a1.3 1.3 0 0 0 1 2h14a1.3 1.3 0 0 0 1-2l-6-9V3M7 16h10"/></svg>';
function recipeConfig(id){const o=overrides[id];return o&&Number.isInteger(o.jugs)&&o.jugs>=1&&o.jugs<=50&&[100,200,240,300,1000].includes(o.volume)&&[1,5,10].includes(o.step)?o:state;}
// Distinct UI markers, not claims about the in-game reagent's actual colour.
const MED_COLORS={Bruizine:'#ffad72',Puncturase:'#f4d773',Lacerinol:'#fa91ac',Pyrazine:'#ff8076',Leporazine:'#ccabff',Insuzine:'#79baff',Sigynate:'#90d68b',DexalinPlus:'#70ddeb',Saline:'#b4cbe6',Diphenhydramine:'#e5a4ec',Dylovene:'#b9db70',Arithrazine:'#66d9b4',Phalanximine:'#aaadff',Oculine:'#dfc2a0'};
const MED_ROLES={Bruizine:'Ушибы',Puncturase:'Уколы',Lacerinol:'Порезы',Pyrazine:'Термические ожоги',Leporazine:'Температура тела',Insuzine:'Электрические ожоги',Sigynate:'Кислотные ожоги',DexalinPlus:'Удушье',Saline:'Кровопотеря',Diphenhydramine:'Яды / гистамин',Dylovene:'Яды',Arithrazine:'Радиация',Phalanximine:'Клеточные повреждения',Oculine:'Повреждения глаз'};
Object.assign(MED_COLORS,{UnstableMutagen:'#b1e36f',SpaceCleaner:'#78d6f0',SpaceLube:'#d9b2ee',Ethylredoxrazine:'#eed192'});
Object.assign(MED_ROLES,{UnstableMutagen:'Для ботаники / компонент фаланги · не лекарство',SpaceCleaner:'Уборка разливов · не вводить',SpaceLube:'Смазка оборудования · скользко, не вводить',Ethylredoxrazine:'Против алкогольного опьянения'});
Object.assign(MED_COLORS,{Sedin:'#e8ba81',EZNutrient:'#a6dc7d',RobustHarvest:'#77d5a5',Left4Zed:'#d1a2ed',Diethylamine:'#7ec9e9',Ammonia:'#e2da87',PlantBGone:'#f0a08d'});
Object.assign(MED_ROLES,{Sedin:'Восстанавливает семена за счёт потенции',EZNutrient:'Базовое питание растений',RobustHarvest:'Потенция · избыток снижает урожайность',Left4Zed:'Питание и мутации · повреждает растения',Diethylamine:'Удобрение · борьба с вредителями',Ammonia:'Питание растений',PlantBGone:'Уничтожение растений / кудзу'});
const GROUPS=[
  {id:'brute',name:'Мех',hint:'Ушибы · уколы · порезы',color:'#fa91ac',ids:['Bruizine','Puncturase','Lacerinol']},
  {id:'burn',name:'Ожоги / температура',hint:'Термические · электрические · кислотные',color:'#ffad72',ids:['Pyrazine','Leporazine','Insuzine','Sigynate']},
  {id:'air',name:'Удушье / кровь',hint:'Дексалин + и физраствор',color:'#70ddeb',ids:['DexalinPlus','Saline']},
  {id:'toxin',name:'Яды / радиация',hint:'ДФГ · диловен · аритразин',color:'#b9db70',ids:['Diphenhydramine','Dylovene','Arithrazine']},
  {id:'utility',name:'Полезное',hint:'Глаза · клеточные · помощь на смене',color:'#aaadff',ids:['Phalanximine','Oculine','UnstableMutagen','SpaceCleaner','SpaceLube','Ethylredoxrazine']}
];
const BOTANY_GROUPS=[{id:'seeds',name:'Семена / мутации',hint:'Восстановление семян и изменение растений',color:'#e8ba81',ids:['Sedin','UnstableMutagen','Left4Zed']},{id:'fertilizer',name:'Удобрения',hint:'Питание · потенция · рост',color:'#a6dc7d',ids:['EZNutrient','RobustHarvest','Diethylamine','Ammonia']},{id:'plant-care',name:'Уход / очистка',hint:'Растительность и уборка рабочего места',color:'#7ec9e9',ids:['PlantBGone','SpaceCleaner']}];
let toastTimer;
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2500);}
function ingredientText(inputs){return Object.entries(inputs).map(([k,v])=>`${esc(k)} <b>${fmt(v)} u</b>`).join(' <span class="plus">+</span> ');}
function batchMarkup(stage){
  // Consecutive identical batches are shown once, with an explicit repeat count.
  const groups=[];
  stage.batches.forEach(b=>{const key=JSON.stringify(b);const last=groups.at(-1);if(last?.key===key)last.count++;else groups.push({key,b,count:1});});
  return groups.map(({b,count})=>`<div class="batch"><div class="batch-title">${count>1?`<b>×${count}</b> · `:''}партия → ${fmt(b.output)} u</div><div class="formula">${ingredientText(b.inputs)}</div>${Object.keys(b.byproducts).length?`<p class="warning">Убрать побочное: ${ingredientText(b.byproducts)}.</p>`:''}</div>`).join('');
}
function planMarkup(r){
  const config=recipeConfig(r.id);
  if(!r.inputs)return '<div class="missing-recipe">В сохранённой вики нет рецепта смешивания. Калькулятор для этого вещества недоступен.</div>';
  let p;
  try{p=planRecipe(r,config.jugs*config.volume,config.step,config.volume,catalog);plans.set(r.id,p);}catch(e){return `<p class="warning">План не построен: ${esc(e.message)}. Уменьши шаг или увеличь ёмкость. Исходный состав: ${ingredientText(r.inputs)} → ${fmt(r.output)} u.</p>`;}
  return `<div class="recipe-config-label">${recipeConfig(r.id)!==state?'Индивидуально':'Общие'}: ${config.jugs} × ${config.volume} u · шаг ${config.step} u</div><div class="inline-totals"><span>Цель <b>${fmt(config.jugs*config.volume)}</b></span><span>Выход <b>${fmt(p.final.output)} u</b></span><span>Лишнее <b>+${fmt(p.final.leftover)}</b></span><button class="quiet" data-copy="${r.id}" aria-label="Копировать план: ${esc(r.name)}">⧉ План</button></div><div class="recipe-columns"><div class="preparation"><h3>Компоненты · по порядку</h3>${p.stages.slice(0,-1).map((s,i)=>`<section class="inline-stage"><h4><span class="step-number">${i+1}</span>${esc(s.name)} <span class="stage-volume">${fmt(s.output)} u</span></h4>${batchMarkup(s)}${stageNote(s)}</section>`).join('')||'<p class="stage-note">Используй базовые реагенты.</p>'}</div><div class="final-preparation"><h3>Финальная смесь</h3>${batchMarkup(p.final)}${stageNote(p.final,true,config)}</div></div>`;
}
function stageNote(s,final=false,config=state){return `<p class="stage-note">${s.heat?`<span class="heat">♨ &gt; ${fmt(s.heat)} K</span> · `:''}${Object.keys(s.catalysts).length?`Кат./партию: ${ingredientText(s.catalysts)} · `:''}${final?`Разлить <strong>${config.jugs} × ${config.volume} u</strong>`:`Взять <strong>${fmt(s.need)} u</strong>`}${s.leftover?` · убрать ${fmt(s.leftover)} u`:''}</p>`;}
function render(){
  plans.clear();
  const query=normalize(state.search.trim());
  const activeGroups=activeTab==='botany'?BOTANY_GROUPS:GROUPS;
  const ids=new Set(activeGroups.flatMap(g=>g.ids));
  const list=RECIPES.filter(r=>ids.has(r.id)&&(!state.onlyFavorites||state.favorites.has(r.id))&&normalize([r.name,r.aliases,r.id==='Sedin'?'семенин семинин':'',r.description,r.effects,...Object.keys(r.inputs||{})].join(' ')).includes(query));
  $('#result-count').textContent=`${list.length}/${ids.size}`;
  $('#empty').hidden=!!list.length;
  $('#favorites').classList.toggle('active',state.onlyFavorites);
  $('#favorites').setAttribute('aria-pressed',String(state.onlyFavorites));
  const groups=activeGroups.map(g=>({...g,items:g.ids.map(id=>list.find(r=>r.id===id)).filter(Boolean)})).filter(g=>g.items.length);
  $('#quick-nav').innerHTML=groups.map(g=>`<a href="#group-${g.id}" style="--accent:${g.color}"><span></span>${g.name}</a>`).join('');
  $('#cards').innerHTML=groups.map(g=>`<section class="recipe-group" id="group-${g.id}" style="--group-color:${g.color}" aria-labelledby="heading-${g.id}"><header class="group-heading"><h2 id="heading-${g.id}">${g.name}<span>${g.items.length}</span></h2><p>${g.hint}</p></header><div class="group-recipes">${g.items.map((r,i)=>`<article class="recipe-entry" id="recipe-${r.id}" style="--accent:${MED_COLORS[r.id]};--delay:${Math.min(i*15,120)}ms"><header class="entry-header"><div><h2><span class="medicine-dot"></span>${esc(r.name)}</h2><span class="medicine-role">${MED_ROLES[r.id]}</span></div><button class="star ${state.favorites.has(r.id)?'saved':''}" data-favorite="${r.id}" aria-label="Избранное: ${esc(r.name)}" aria-pressed="${state.favorites.has(r.id)}">${state.favorites.has(r.id)?'★':'☆'}</button></header>${planMarkup(r)}<section class="effect-block"><h3>Эффекты / ограничения</h3><ul>${r.effects.split('\n').filter(Boolean).map(line=>`<li>${esc(line)}</li>`).join('')||'<li>В источнике не указаны.</li>'}</ul></section><a class="source-link" href="https://fish.station.wiki.shizainc.com/guides/chemistry#chem_${encodeURIComponent(r.id)}" target="_blank" rel="noopener">Источник ↗</a></article>`).join('')}</div></section>`).join('');
  document.querySelectorAll('.recipe-entry').forEach(entry=>{
    const id=entry.id.replace('recipe-','');
    const button=document.createElement('button');
    button.className='flask-button'+(recipeConfig(id)!==state?' customized':'');
    button.dataset.settings=id;
    button.setAttribute('aria-label','Индивидуальные настройки: '+RECIPES.find(r=>r.id===id).name);
    button.title='Кувшины, объём и шаг для этого рецепта';
    button.innerHTML=FLASK;
    entry.querySelector('.entry-header').insertBefore(button,entry.querySelector('.star'));
  });
}
document.querySelectorAll('[data-tab]').forEach(button=>button.onclick=()=>{
  activeTab=button.dataset.tab;
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  render();
});
function closeSettings(){const id=editingId;$('#settings-dialog').close();editingId=null;document.querySelector(`[data-settings="${id}"]`)?.focus();}
$('#close-settings').onclick=closeSettings;
$('#recipe-settings').onsubmit=e=>{
  e.preventDefault();
  if(!editingId)return;
  overrides[editingId]={jugs:Math.min(50,Math.max(1,Math.round(Number($('#local-jugs').value)||1))),volume:Number($('#local-volume').value),step:Number($('#local-step').value)};
  save('little-chemist-overrides',overrides);render();closeSettings();
};
$('#reset-settings').onclick=()=>{if(!editingId)return;delete overrides[editingId];save('little-chemist-overrides',overrides);render();closeSettings();};
for(const name of ['jugs','volume','step']){
  $('#'+name).value=state[name];
  $('#'+name).addEventListener('change',e=>{state[name]=name==='jugs'?Math.min(50,Math.max(1,Math.round(Number(e.target.value)||1))):Number(e.target.value);e.target.value=state[name];save('wega-settings',{jugs:state.jugs,volume:state.volume,step:state.step});render();});
}
$('#search').oninput=e=>{state.search=e.target.value;render();};
$('#favorites').onclick=()=>{state.onlyFavorites=!state.onlyFavorites;render();};
$('#cards').onclick=async e=>{
  const settingsButton=e.target.closest('[data-settings]');
  if(settingsButton){editingId=settingsButton.dataset.settings;const config=recipeConfig(editingId);$('#settings-title').textContent=RECIPES.find(r=>r.id===editingId).name;for(const key of ['jugs','volume','step'])$('#local-'+key).value=config[key];$('#settings-dialog').showModal();return;}
  const favorite=e.target.closest('[data-favorite]');
  if(favorite){const id=favorite.dataset.favorite;state.favorites.has(id)?state.favorites.delete(id):state.favorites.add(id);save('wega-favorites',[...state.favorites]);favorite.classList.toggle('saved',state.favorites.has(id));favorite.textContent=state.favorites.has(id)?'★':'☆';favorite.setAttribute('aria-pressed',String(state.favorites.has(id)));if(state.onlyFavorites)render();return;}
  {
  const button=e.target.closest('[data-copy]');
  const state=button?recipeConfig(button.dataset.copy):null;
  if(button){const p=plans.get(button.dataset.copy);if(!p)return;const text=[p.final.name,`Цель ${state.jugs*state.volume} u, выход ${p.final.output} u, излишек ${p.final.leftover} u.`,...p.stages.map((s,i)=>`${i+1}. ${s.name}\n${s.batches.map(b=>`${Object.entries(b.inputs).map(([k,v])=>`${k} ${v} u`).join(' + ')} → ${b.output} u${Object.keys(b.byproducts).length?`; побочные: ${Object.entries(b.byproducts).map(([k,v])=>`${k} ${v} u`).join(', ')}`:''}`).join('\n')}\n${s.heat?`Нагрев > ${s.heat} K. `:''}Катализаторы: ${Object.entries(s.catalysts).map(([k,v])=>`${k} ${v} u на партию`).join(', ')||'нет'}. Отобрать ${s.need} u, остаток ${s.leftover} u.`)].join('\n\n');try{await navigator.clipboard.writeText(text);toast('План скопирован');}catch{toast('Копирование недоступно — открой сайт через localhost.');}}
  }
};
document.addEventListener('keydown',e=>{if(e.key==='/'&&!$('#settings-dialog').open&&!['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();$('#search').focus();}});
render();

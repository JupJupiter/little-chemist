// Fish Wiki snapshot supplied by the user. Wega compatibility is not assumed.
const fishSource=typeof module!=='undefined'?require('./fish-data.js'):FISH_DATA;
function fromFish(record){
  const v=record.variants[0];
  const text=record.effects+' '+record.description;
  const category=/Механические|Ушибы|Порезы|Уколы/i.test(text)?'brute':/Термические|Обморожение|Электрические|Кислотные/i.test(text)?'burn':/Удушение/i.test(text)?'air':/кров|кровотеч/i.test(text)?'blood':/Яды|Радиация/i.test(text)?'toxin':'support';
  const scale=v?10**Math.max(0,...Object.values(v.inputs).map(n=>(String(n).split('.')[1]||'').length),(String(v.output).split('.')[1]||'').length):1;
  return {id:record.id,name:record.name.replaceAll('\n',' '),category:record.section==='Медицина'?category:'utility',description:record.description,effects:record.effects,section:record.section,aliases:({Dexalin:'декс',DexalinPlus:'декс плюс',Saline:'физ',Arithrazine:'ари',Diphenhydramine:'дфг дифенгидрамин'})[record.id]||'',tags:[record.section],inputs:v?Object.fromEntries(Object.entries(v.inputs).map(([k,n])=>[k,Math.round(n*scale)])):null,output:v?v.output*scale:null,catalysts:v?.catalysts||{},heat:v?.heat,action:v?.action||'',byproducts:v?Object.fromEntries(Object.entries(v.outputs).filter(([k])=>k!==record.name).map(([k,n])=>[k,n*scale])):{},source:true};
}
// Only the everyday set explicitly requested by the user, in their order.
const EVERYDAY_IDS=['Bruizine','Puncturase','Lacerinol','Pyrazine','Leporazine','Insuzine','Sigynate','DexalinPlus','Saline','Diphenhydramine','Dylovene','Arithrazine','Phalanximine','Oculine','UnstableMutagen','SpaceCleaner','SpaceLube','Ethylredoxrazine'];
const BOTANY_IDS=['Sedin','EZNutrient','RobustHarvest','Left4Zed','Diethylamine','Ammonia','UnstableMutagen','PlantBGone'];
const RECIPES=[...new Set([...EVERYDAY_IDS,...BOTANY_IDS])].map(id=>fishSource.find(r=>r.id===id)).filter(Boolean).map(fromFish);
const INTERMEDIATES=fishSource.filter(r=>r.section!=='Элементы'&&r.variants.length).map(fromFish).filter(r=>!RECIPES.some(c=>c.name===r.name));
if(typeof module!=='undefined')module.exports={RECIPES,INTERMEDIATES};

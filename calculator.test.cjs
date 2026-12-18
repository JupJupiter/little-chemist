const assert=require('node:assert/strict');
const {RECIPES,INTERMEDIATES}=require('./recipes.js');
const {planRecipe}=require('./calculator.js');
const catalog=[...RECIPES,...INTERMEDIATES];
let tested=0;
for(const r of RECIPES.filter(r=>r.inputs)){
  for(const step of [1,5,10])for(const capacity of [100,200,240,300,1000])for(const jugs of [1,2,7,50]){
    let p;
    try { p=planRecipe(r,jugs*capacity,step,capacity,catalog.filter(c=>c.inputs)); }
    catch(e) { if(/нужен меньший шаг/.test(e.message)) continue; throw e; }
    assert(p.final.output>=jugs*capacity);
    assert.equal(p.final.leftover,p.final.output-jugs*capacity);
    for(const s of p.stages){
      const def=catalog.find(c=>c.name===s.name);
      assert(s.output>=s.need);
      assert.equal(s.batches.reduce((a,b)=>a+b.output,0),s.output);
      for(const b of s.batches){
        const catalyst=Object.values(s.catalysts).reduce((a,b)=>a+b,0);
        assert(Object.values(b.inputs).reduce((a,b)=>a+b,0)+catalyst<=capacity);
        assert(b.output+Object.values(b.byproducts).reduce((a,b)=>a+b,0)+catalyst<=capacity);
        for(const [name,n]of Object.entries(b.inputs)){
          assert.equal(n%step,0);
          assert.equal(n/def.inputs[name],b.output/def.output);
        }
      }
    }
    tested++;
  }
}
const saline=planRecipe(RECIPES.find(r=>r.id==='Saline'),400,10,200,catalog.filter(c=>c.inputs));
assert.equal(saline.final.output,400);
assert.equal(saline.final.inputs['Вода'],320);
assert.equal(saline.final.inputs['Столовая соль'],80);
const dex=planRecipe(INTERMEDIATES.find(r=>r.id==='Dexalin'),400,5,200,catalog.filter(c=>c.inputs));
assert.equal(dex.raw['Кислород'],270);
assert.equal(dex.final.catalysts['Плазма'],5);
const saline240=planRecipe(RECIPES.find(r=>r.id==='Saline'),480,5,240,catalog.filter(c=>c.inputs));
assert.equal(saline240.final.output,500);
assert.equal(saline240.final.leftover,20);
assert(saline240.final.batches.every(b=>b.output<=240));
assert.throws(()=>planRecipe(RECIPES[0],NaN,5,200,catalog));
assert.throws(()=>planRecipe(RECIPES[0],200,0,200,catalog));
console.log(`OK: ${tested} plans; ratios, rounding, capacity, catalysts and surplus checked.`);

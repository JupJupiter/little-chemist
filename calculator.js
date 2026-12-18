(function(root) {
  const gcd = (a,b) => b ? gcd(b,a%b) : a;
  const lcm = (a,b) => a*b/gcd(a,b);
  function planRecipe(recipe, wanted, step, capacity, catalog) {
    if (![wanted,step,capacity].every(Number.isFinite) || wanted<=0 || step<=0 || capacity<=0) throw new Error('Некорректные объёмы');
    const stages=[];
    const raw={};
    function build(r,need,chain=[]) {
      if(chain.includes(r.name)) throw new Error('Циклический рецепт');
      // Общий множитель сохраняет пропорции: округлять каждый компонент отдельно нельзя.
      const quantum=Object.values(r.inputs).reduce((q,n)=>lcm(q,step/gcd(step,n)),1);
      const multiplier=Math.ceil(need/(r.output*quantum))*quantum;
      const input=Object.fromEntries(Object.entries(r.inputs).map(([k,v])=>[k,v*multiplier]));
      for (const [name,amount] of Object.entries(input)) {
        const child=catalog.find(c=>c.name===name);
        if(child) build(child,amount,[...chain,r.name]);
        else raw[name]=(raw[name]||0)+amount;
      }
      const catalysts=Object.fromEntries(Object.entries(r.catalysts||{}).map(([k,v])=>[k,Math.ceil(v/step)*step]));
      const byproductVolume=Object.values(r.byproducts||{}).reduce((a,b)=>a+b,0);
      const unitVolume=Math.max(Object.values(r.inputs).reduce((a,b)=>a+b,0),r.output+byproductVolume);
      const maxMultiplier=Math.floor((capacity-Object.values(catalysts).reduce((a,b)=>a+b,0))/(unitVolume*quantum))*quantum;
      if(maxMultiplier<quantum) throw new Error(`Для «${r.name}» нужен меньший шаг или большая ёмкость`);
      const batches=[];
      for(let left=multiplier;left>0;) {
        const m=Math.min(left,maxMultiplier);
        batches.push({inputs:Object.fromEntries(Object.entries(r.inputs).map(([k,v])=>[k,v*m])),output:r.output*m,byproducts:Object.fromEntries(Object.entries(r.byproducts||{}).map(([k,v])=>[k,v*m]))});
        left-=m;
      }
      const stage={name:r.name,need,output:multiplier*r.output,leftover:multiplier*r.output-need,inputs:input,catalysts,batches,heat:r.heat};
      stages.push(stage);
      return stage;
    }
    const final=build(recipe,wanted);
    return {stages,raw,final};
  }
  root.planRecipe=planRecipe;
  if(typeof module!=='undefined') module.exports={planRecipe};
})(typeof globalThis!=='undefined'?globalThis:this);

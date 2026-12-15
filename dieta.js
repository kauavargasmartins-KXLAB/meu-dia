/* Aba Dieta: plano v1 montado no chat, checklist de refeições, proteína do dia, água e suplementos. Salvo no localStorage. */
(function(){
  var S_D="dieta-v1", S_META="dieta-meta-v1";
  // Estimativas aproximadas (kcal / proteína). Plano v1 — 14/12/2026.
  var REF=[
    {id:"cafe",h:"07:45",n:"Café da manhã",c:"3 ovos mexidos + 1 pão francês (ou 2 fatias de pão de forma comum) + 1 fruta (banana, manga ou kiwi) + café",k:440,p:25,
      obs:"Você não tem o hábito: nas 2 primeiras semanas, pode comer metade (2 ovos + meio pão + fruta).",t:["Tapioca (2 colheres de goma) com 2 ovos + 1 fruta","Vitamina de abacate: 200 ml de leite + 2 colheres de abacate + 1 colher de aveia + 2 ovos cozidos"]},
    {id:"almoco",h:"12:30",n:"Almoço",c:"150 g de frango grelhado (pesado pronto, ~200 g cru) + 200 g de arroz (5 colheres cheias) + salada à vontade (alface, rúcula, tomate, cenoura ou beterraba) + brócolis + 1 colher de azeite",k:650,p:50,
      t:["Peixe grelhado 180 g no lugar do frango","200 g de batata, macarrão ou 3 pedaços médios de mandioca no lugar do arroz"]},
    {id:"lanche",h:"15:30",n:"Lanche da tarde",c:"Vitamina: 200 ml de leite + 1 banana + 30 g de aveia (bata no liquidificador)",k:320,p:11,
      obs:"Iogurte entra aos poucos: troque a vitamina por ele 2 ou 3 vezes na semana até acostumar.",t:["Iogurte natural + 30 g de aveia + morangos + 1 colher de mel","Sanduíche de pão francês com frango desfiado, tomate e alface + 1 maçã"]},
    {id:"pre",h:"17:15",n:"Pré-treino",c:"1 pão francês + 1 colher de pasta de amendoim + 1 banana",k:300,p:9,
      t:["Tapioca com banana","150 g de batata-doce + 2 ovos","1 maçã + 1 cacho pequeno de uva + 1 pão francês com 1 ovo"]},
    {id:"jantar",h:"19:15",n:"Jantar (pós-treino)",c:"150 g de carne pronta, ~200 g crua (patinho, alcatra ou churrasco magro) ou peixe + 250 g de arroz, batata ou macarrão + brócolis, cenoura ou beterraba + 1 colher de azeite",k:700,p:45,
      t:["150 g de frango grelhado no lugar da carne","250 g de macarrão cozido com carne moída magra e tomate"]},
    {id:"ceia",h:"22:00",n:"Ceia (opcional)",c:"1 dose de whey com água ou leite + 1 fruta (morango, kiwi ou uva)",k:200,p:22,
      obs:"Use nos dias em que a proteína ainda não bateu a meta.",t:["2 ovos cozidos + 1 fruta","1 iogurte natural + 1 fruta"]}
  ];
  var AGUA_META=12; // copos de 250 ml = 3 L
  window.DIETA_REF=REF;
  var $=function(id){return document.getElementById(id);};
  function pad(n){return (n<10?"0":"")+n;}
  function dkey(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());}
  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
  function toast(t){var el=$("toast");if(!el)return;el.innerHTML=t;el.classList.add("show");clearTimeout(toast._t);toast._t=setTimeout(function(){el.classList.remove("show");},2200);}
  function jl(k,d){try{return JSON.parse(localStorage.getItem(k)||"null")||d;}catch(e){return d;}}
  function js(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){toast("Não deu para salvar neste navegador");}}
  var D=jl(S_D,{});
  window.DietaMeta=function(){return jl(S_META,{kcal:2600,prot:130});};
  function dia(k){var x=D[k]||{};x.m=x.m||[];x.agua=x.agua||0;return x;}
  var openId=null;

  function render(){
    if(!$("v-dieta"))return;
    var ini=null;try{ini=localStorage.getItem("dieta-inicio");}catch(e){}
    var wait=!ini; $("dWait").hidden=!wait; $("dAguaCard").hidden=wait;
    var hk=dkey(new Date()), d=wait?{m:[],agua:0}:dia(hk), meta=window.DietaMeta();
    var kc=0,pr=0; REF.forEach(function(r){if(d.m.indexOf(r.id)>=0){kc+=r.k;pr+=r.p;}});
    $("dKcal").textContent=kc.toLocaleString("pt-BR"); $("dKcalMeta").textContent="de ~"+meta.kcal.toLocaleString("pt-BR")+" kcal";
    $("dProt").textContent=wait?"Em espera":pr+" g"; $("dProtMeta").textContent="de "+meta.prot+" g de proteína";
    $("dProtBar").style.width=Math.min(100,pr/meta.prot*100)+"%";
    $("dAgua").textContent=(d.agua*0.25).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2})+" L";
    $("dAguaBar").style.width=Math.min(100,d.agua/AGUA_META*100)+"%";
    $("dCreat").setAttribute("aria-pressed",d.creat?"true":"false"); $("dCreat").textContent=d.creat?"Creatina tomada ✓":"Creatina 3–5 g";
    $("dWhey").setAttribute("aria-pressed",d.whey?"true":"false"); $("dWhey").textContent=d.whey?"Whey tomado ✓":"Whey (se precisar)";

    var ul=$("dList"); ul.innerHTML="";
    REF.forEach(function(r){
      var ok=d.m.indexOf(r.id)>=0, li=document.createElement("li");
      li.className="g-item"+(openId===r.id?" open":"");
      li.innerHTML='<div class="g-row" style="cursor:default"><div class="g-th" style="font-family:var(--f-mono);font-size:11px;font-weight:700;color:var(--muted)">'+r.h+'</div>'
        +'<button type="button" class="g-mid d-open" style="background:none;border:0;text-align:left;padding:0;cursor:pointer"><strong>'+esc(r.n)+'</strong><span>~'+r.k+' kcal · '+r.p+' g proteína · ver trocas</span></button>'
        +(wait?'<span></span>':'<button type="button" class="chk" aria-pressed="'+(ok?"true":"false")+'" aria-label="'+(ok?"Desmarcar ":"Marcar ")+esc(r.n)+'" style="'+(ok?"background:var(--green);border-color:var(--green)":"")+'"><svg style="stroke:'+(ok?"#04110a":"transparent")+';stroke-width:3"><use href="#i-check"/></svg></button>')+'</div>'
        +'<div class="g-det" style="padding-top:0"><p>'+esc(r.c)+'</p>'+(openId===r.id?((r.obs?'<p class="muted">'+esc(r.obs)+'</p>':'')+'<p class="muted" style="margin-top:2px">Trocas que valem o mesmo:</p>'+r.t.map(function(x){return '<p>• '+esc(x)+'</p>';}).join("")):'')+'</div>';
      li.querySelector(".d-open").addEventListener("click",function(){openId=openId===r.id?null:r.id;render();});
      if(!wait)li.querySelector(".chk").addEventListener("click",function(){var x=dia(hk),i=x.m.indexOf(r.id);if(i>=0)x.m.splice(i,1);else{x.m.push(r.id);toast("Refeição feita: "+esc(r.n));}D[hk]=x;js(S_D,D);render();});
      ul.appendChild(li);
    });
  }
  function init(){
    if(!$("v-dieta"))return;
    $("dStart").addEventListener("click",function(){var b=this;if(!b.dataset.armed){b.dataset.armed="1";b.textContent="Toque de novo para começar hoje";setTimeout(function(){delete b.dataset.armed;b.textContent="Começar a dieta hoje";},4000);return;}try{localStorage.setItem("dieta-inicio",dkey(new Date()));}catch(e){}toast("Dieta iniciada. Bora!");render();if(window.RelatorioRender)window.RelatorioRender();});
    $("dAguaMais").addEventListener("click",function(){var k=dkey(new Date()),x=dia(k);x.agua=Math.min(40,x.agua+1);D[k]=x;js(S_D,D);render();});
    $("dAguaMenos").addEventListener("click",function(){var k=dkey(new Date()),x=dia(k);x.agua=Math.max(0,x.agua-1);D[k]=x;js(S_D,D);render();});
    $("dCreat").addEventListener("click",function(){var k=dkey(new Date()),x=dia(k);x.creat=!x.creat;D[k]=x;js(S_D,D);render();});
    $("dWhey").addEventListener("click",function(){var k=dkey(new Date()),x=dia(k);x.whey=!x.whey;D[k]=x;js(S_D,D);render();});
    window.DietaRender=render; render();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();

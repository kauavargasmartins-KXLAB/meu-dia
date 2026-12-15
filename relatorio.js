/* Relatório semanal (aba Progresso): treinos, cargas/reps/volume vs semana anterior, prontos para subir carga, estagnados, medidas, dieta e ajuste de calorias. */
(function(){
  var $=function(id){return document.getElementById(id);};
  function pad(n){return (n<10?"0":"")+n;}
  function dkey(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());}
  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
  function jl(k,d){try{return JSON.parse(localStorage.getItem(k)||"null")||d;}catch(e){return d;}}
  function num(v){if(v==null||v==="")return null;var n=parseFloat(String(v).replace(",","."));return isFinite(n)?n:null;}
  function br(n,d){return n.toLocaleString("pt-BR",{minimumFractionDigits:d==null?1:d,maximumFractionDigits:d==null?1:d});}
  function sg(n,d,u){return (n>0?"+":n<0?"−":"±")+br(Math.abs(n),d)+(u||"");}
  function toast(t){var el=$("toast");if(!el)return;el.innerHTML=t;el.classList.add("show");clearTimeout(toast._t);toast._t=setTimeout(function(){el.classList.remove("show");},2400);}
  function monday(d){var m=new Date(d);m.setHours(12,0,0,0);m.setDate(m.getDate()-((m.getDay()+6)%7));return m;}
  function days(mon){var a=[];for(var i=0;i<7;i++){var d=new Date(mon);d.setDate(mon.getDate()+i);a.push(dkey(d));}return a;}
  function fd(k){var p=k.split("-");return p[2]+"/"+p[1];}
  function topo(r){var m=String(r).match(/(\d+)\s*(?:–|-)\s*(\d+)/);if(m)return +m[2];var n=String(r).match(/^(\d+)$/);return n?+n[1]:null;}

  var which=null; // 0 = esta semana, 1 = semana passada

  function exList(){
    var F=window.TREINO_FICHA||{}, out=[];
    Object.keys(F).forEach(function(day){F[day].x.forEach(function(x){
      var slug=x[0].toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
      out.push({id:day+"-"+slug,n:x[0],r:x[2]});});});
    return out;
  }
  function weekStats(log,ks,id){
    var best=null,vol=0,any=false;
    ks.forEach(function(k){(log[k]&&log[k][id]||[]).forEach(function(s){var kg=num(s&&s.kg),r=num(s&&s.r);if(r==null)return;any=true;if(kg!=null){vol+=kg*r;if(!best||kg>best.kg||(kg===best.kg&&r>best.r))best={kg:kg,r:r};}else if(!best||best.kg==null&&r>best.r)best={kg:null,r:r};});});
    return any?{best:best,vol:vol}:null;
  }
  function better(a,b){if(!a||!b||!a.best||!b.best)return 0;var x=a.best,y=b.best;if((x.kg||0)!==(y.kg||0))return (x.kg||0)>(y.kg||0)?1:-1;if(x.r!==y.r)return x.r>y.r?1:-1;return 0;}
  function pesoMedio(M,ks){var r=M.filter(function(m){return ks.indexOf(m.d)>=0&&num(m.peso);}),p=r.filter(function(m){return m.pad;});if(p.length)r=p;return r.length?r.reduce(function(s,m){return s+num(m.peso);},0)/r.length:null;}
  function cintUlt(M,ate){var r=M.filter(function(m){return m.d<=ate&&num(m.cintura);}).sort(function(a,b){return a.d<b.d?-1:1;});return r.length?num(r[r.length-1].cintura):null;}

  function build(){
    var hoje=new Date(); if(which===null)which=hoje.getDay()===1?1:0;
    var mon=monday(hoje); mon.setDate(mon.getDate()-7*which);
    var pm=new Date(mon); pm.setDate(mon.getDate()-7);
    var cur=days(mon), prev=days(pm);
    var log=jl("treino-log-v1",{}), chk=jl("rotina-checks-v1",{}), tipos=jl("treino-tipo-v1",{}), M=jl("medidas-v1",[]), D=jl("dieta-v1",{});
    var R={ini:cur[0],fim:cur[6]};
    // Treinos
    var ac=0,mt=0; cur.slice(0,6).forEach(function(k){var mu=jl("treino-muay-v1",{})[k];var f=(chk[k]||[]).indexOf("train")>=0||(tipos[k]==="muay"&&mu&&(mu.dur||mu.nota));if(!f&&log[k])f=Object.keys(log[k]).some(function(id){return id==="_feito"?log[k][id].length:(log[k][id]||[]).some(function(z){return z&&z.r;});});if(f){if(tipos[k]==="muay")mt++;else ac++;}});
    R.ac=ac;R.mt=mt;
    // Exercícios
    var ex=exList(), up=[],down=[],same=[],vC=0,vP=0,ready=[],stuck=[];
    ex.forEach(function(e){
      var a=weekStats(log,cur,e.id), b=weekStats(log,prev,e.id);
      if(a)vC+=a.vol; if(b)vP+=b.vol;
      if(a&&b){var c=better(a,b);(c>0?up:c<0?down:same).push({e:e,a:a,b:b});}
      // pronto para subir: último registro até o fim da semana bateu o topo em todas as séries
      var ks=Object.keys(log).filter(function(k){return k<=cur[6]&&log[k][e.id]&&log[k][e.id].some(function(s){return s&&s.r;});}).sort();
      if(ks.length){var t=topo(e.r),ss=log[ks[ks.length-1]][e.id].filter(function(s){return s&&s.r;});if(t&&ss.length>=2&&ss.every(function(s){return +s.r>=t;}))ready.push(e);}
      // estagnado: 3+ semanas com registro nas últimas 4 sem melhora
      var ws=[];for(var w=3;w>=0;w--){var m2=new Date(mon);m2.setDate(mon.getDate()-7*w);var st=weekStats(log,days(m2),e.id);if(st)ws.push(st);}
      if(ws.length>=3&&!ws.slice(1).some(function(s){return better(s,ws[0])>0;}))stuck.push(e);
    });
    R.up=up;R.down=down;R.same=same;R.vC=vC;R.vP=vP;R.ready=ready;R.stuck=stuck;
    // Medidas
    R.pC=pesoMedio(M,cur);R.pP=pesoMedio(M,prev);R.cC=cintUlt(M,cur[6]);R.cP=cintUlt(M,prev[6]);
    // Dieta
    var ini=null;try{ini=localStorage.getItem("dieta-inicio");}catch(e){}
    R.dWait=!ini||ini>cur[6];
    if(R.dWait)D={}; else{var D2={};Object.keys(D).forEach(function(k){if(k>=ini)D2[k]=D[k];});D=D2;}
    var main=["cafe","almoco","lanche","pre","jantar"],ref=window.DIETA_REF||[],ok=0,pt=0,pd=0,ag=0,cr=0;
    cur.forEach(function(k){var x=D[k];if(!x)return;var n=main.filter(function(id){return (x.m||[]).indexOf(id)>=0;}).length;if(n>=4)ok++;var p=0;ref.forEach(function(r){if((x.m||[]).indexOf(r.id)>=0)p+=r.p;});if((x.m||[]).length){pt+=p;pd++;}ag+=x.agua||0;if(x.creat)cr++;});
    R.dOk=ok;R.prot=pd?Math.round(pt/pd):null;R.cr=cr;
    // Leitura e ajuste
    var meta=window.DietaMeta?window.DietaMeta():{kcal:2600,prot:130}, dP=(R.pC!=null&&R.pP!=null)?R.pC-R.pP:null, dC=(R.cC!=null&&R.cP!=null)?R.cC-R.cP:null;
    R.dP=dP;R.dC=dC;R.adj=0;
    if(R.dWait)R.leit="Dieta em espera: o ajuste de calorias começa quando você iniciar a dieta."+(dP!=null?" Peso médio "+sg(dP,1," kg")+" vs semana anterior.":"");
    else if(dP==null)R.leit="Registre pelo menos 1 pesagem nesta semana e na anterior para eu calcular o ajuste de calorias.";
    else if(ok<4)R.leit="Antes de mexer nas calorias, siga a dieta em pelo menos 4 dias da semana. Por enquanto, mantenha ~"+meta.kcal+" kcal.";
    else if(dP<0.1){R.adj=200;R.leit="Peso parado ou caindo ("+sg(dP,1," kg")+"). Para ganhar massa, suba 200 kcal (ex.: +1 pão com pasta de amendoim no lanche).";}
    else if(dP>0.4||(dC!=null&&dC>1)){R.adj=-150;R.leit="Peso"+(dC!=null&&dC>1?" e cintura":"")+" subindo rápido ("+sg(dP,1," kg")+"). Reduza 150 kcal para ganhar menos gordura.";}
    else R.leit="Ritmo certo ("+sg(dP,1," kg")+" na média). Mantenha as calorias.";
    R.magra=!R.dWait&&dP!=null&&dP>=0.05&&dP<=0.4&&(dC==null||dC<=0.5)&&up.length>down.length;
    R.meta=meta;
    return R;
  }

  function texto(R){
    var L=[];
    L.push("Relatório Meu Dia — semana "+fd(R.ini)+" a "+fd(R.fim));
    L.push("Treinos: "+(R.ac+R.mt)+"/6 (academia "+R.ac+", muay thai "+R.mt+")");
    L.push("Volume total: "+Math.round(R.vC)+" kg"+(R.vP?" ("+sg((R.vC-R.vP)/R.vP*100,0,"%")+" vs semana anterior)":""));
    if(R.up.length)L.push("Evoluíram: "+R.up.map(function(x){return x.e.n+" ("+fmtB(x.b.best)+" → "+fmtB(x.a.best)+")";}).join("; "));
    if(R.down.length)L.push("Caíram: "+R.down.map(function(x){return x.e.n+" ("+fmtB(x.b.best)+" → "+fmtB(x.a.best)+")";}).join("; "));
    if(R.ready.length)L.push("Prontos para subir carga: "+R.ready.map(function(e){return e.n;}).join(", "));
    if(R.stuck.length)L.push("Estagnados há 3+ semanas: "+R.stuck.map(function(e){return e.n;}).join(", "));
    L.push("Peso médio: "+(R.pC!=null?br(R.pC)+" kg":"sem registro")+(R.dP!=null?" ("+sg(R.dP,1," kg")+")":""));
    L.push("Cintura: "+(R.cC!=null?br(R.cC)+" cm":"sem registro")+(R.dC!=null?" ("+sg(R.dC,1," cm")+")":""));
    if(R.dWait)L.push("Dieta: em espera");else L.push("Dieta: "+R.dOk+"/7 dias seguidos · proteína média "+(R.prot!=null?R.prot+" g":"—")+" · creatina "+R.cr+"/7");
    L.push("Meta atual: ~"+R.meta.kcal+" kcal, "+R.meta.prot+" g proteína");
    L.push("Leitura: "+R.leit);
    return L.join("\n");
  }
  function fmtB(b){return b?(b.kg!=null?br(b.kg,b.kg%1?1:0)+" kg × "+b.r:b.r+" reps"):"—";}

  function render(){
    var el=$("rep"); if(!el)return;
    var R=build(), appliedK="dieta-ajuste-"+R.ini, applied=false; try{applied=!!localStorage.getItem(appliedK);}catch(e){}
    var h='<div class="sec-head"><h2>Relatório semanal</h2><span class="xpnum">'+fd(R.ini)+'–'+fd(R.fim)+'</span></div>';
    h+='<div class="seg" style="align-self:stretch"><button type="button" data-w="0" style="flex:1" aria-pressed="'+(which===0)+'">Esta semana</button><button type="button" data-w="1" style="flex:1" aria-pressed="'+(which===1)+'">Semana passada</button></div>';
    h+='<div class="stats"><div class="stat"><b>'+(R.ac+R.mt)+'/6</b><span>treinos ('+R.ac+' acad · '+R.mt+' muay)</span></div><div class="stat"><b>'+(R.vP?sg((R.vC-R.vP)/R.vP*100,0,"%"):"—")+'</b><span>volume vs semana anterior</span></div><div class="stat"><b>'+R.up.length+'</b><span>exercícios evoluíram</span></div></div>';
    var row=function(t,v){return '<div class="ranks"><div><span>'+t+'</span><span style="color:var(--fg);text-align:right">'+v+'</span></div></div>';};
    h+=row("Peso médio",R.pC!=null?br(R.pC)+" kg"+(R.dP!=null?' <em style="font-style:normal;color:var(--muted)">('+sg(R.dP,1," kg")+')</em>':""):"sem pesagem");
    h+=row("Cintura",R.cC!=null?br(R.cC)+" cm"+(R.dC!=null?' <em style="font-style:normal;color:var(--muted)">('+sg(R.dC,1," cm")+')</em>':""):"sem medida");
    h+=row("Dieta seguida",R.dWait?"em espera":R.dOk+"/7 dias");
    if(!R.dWait)h+=row("Proteína média",R.prot!=null?R.prot+" g / "+R.meta.prot+" g":"—");
    if(R.up.length)h+='<p class="r-l"><b style="color:var(--green)">Evoluíram:</b> '+R.up.map(function(x){return esc(x.e.n)+' <span class="r-m">'+fmtB(x.b.best)+' → '+fmtB(x.a.best)+'</span>';}).join(" · ")+'</p>';
    if(R.down.length)h+='<p class="r-l"><b style="color:var(--danger)">Caíram:</b> '+R.down.map(function(x){return esc(x.e.n);}).join(" · ")+'</p>';
    if(R.ready.length)h+='<p class="r-l"><b style="color:var(--cyan)">Subir carga no próximo treino:</b> '+R.ready.map(function(e){return esc(e.n);}).join(" · ")+'</p>';
    if(R.stuck.length)h+='<p class="r-l"><b style="color:#facc15">Estagnados há 3+ semanas:</b> '+R.stuck.map(function(e){return esc(e.n);}).join(" · ")+' <span class="r-m">— mande o relatório que eu troco a variação ou a faixa de reps.</span></p>';
    if(!R.up.length&&!R.down.length&&!R.ready.length)h+='<p class="r-l r-m">Anote carga × repetições na aba Treino para comparar semana a semana.</p>';
    h+='<div class="r-box"><b>Leitura da semana</b><p>'+esc(R.leit)+'</p>'+(R.magra?'<p style="color:var(--green)">Peso subindo devagar, cintura estável e cargas subindo: sinais combinados de ganho de massa magra provável.</p>':'')+'</div>';
    if(R.adj&&!applied)h+='<button type="button" class="btn primary" id="rAdj">Aplicar ajuste: '+(R.adj>0?"+":"")+R.adj+' kcal (meta vira ~'+(R.meta.kcal+R.adj)+')</button>';
    else if(R.adj&&applied)h+='<p class="note">Ajuste desta semana já aplicado. Meta atual: ~'+R.meta.kcal+' kcal.</p>';
    h+='<button type="button" class="btn" id="rCopy">Copiar relatório para mandar ao Claude</button>';
    el.innerHTML=h;
    Array.prototype.forEach.call(el.querySelectorAll("[data-w]"),function(b){b.addEventListener("click",function(){which=+b.dataset.w;render();});});
    var ad=$("rAdj"); if(ad)ad.addEventListener("click",function(){var m=R.meta;m.kcal=m.kcal+R.adj;try{localStorage.setItem("dieta-meta-v1",JSON.stringify(m));localStorage.setItem(appliedK,"1");}catch(e){}toast("Nova meta: ~"+m.kcal+" kcal");if(window.DietaRender)window.DietaRender();render();});
    $("rCopy").addEventListener("click",function(){var t=texto(R);var done=function(){toast("Relatório copiado. Cole no chat com o Claude.");};if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done).catch(function(){fallback(t);});else fallback(t);function fallback(t){var ta=document.createElement("textarea");ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand("copy");done();}catch(e){toast("Não deu para copiar");}ta.remove();}});
  }
  window.RelatorioRender=render;
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",render);else render();
})();

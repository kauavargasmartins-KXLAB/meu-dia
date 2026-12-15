/* Aba Treino: ficha da semana (seg a sáb), séries ajustadas à readaptação e registro de carga × repetições. Salvo no localStorage do aparelho. */
(function(){
  var INICIO="2026-12-14"; // início da readaptação
  var S_LOG="treino-log-v1";
  var DN=["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"];
  var DS=["dom","seg","ter","qua","qui","sex","sáb"];
  // [nome, séries da ficha, repetições, observação opcional]
  var FICHA={
    1:{t:"Peito + tríceps",x:[
      ["Supino reto com barra",3,"8–12"],["Supino inclinado com halteres",3,"8–12"],["Crossover na polia alta",3,"12–15"],
      ["Crucifixo na máquina",2,"12–15"],["Tríceps corda",3,"10–12"],["Tríceps francês na polia",3,"10–12"],
      ["Extensão unilateral de tríceps na polia",2,"12–15"]]},
    2:{t:"Costas + bíceps + antebraço",x:[
      ["Puxada alta aberta",3,"10–12"],["Remada baixa com pegada fechada",3,"10–12"],["Remada unilateral com halter",3,"10–12"],
      ["Pulldown com braços estendidos",2,"12–15"],["Extensão lombar",2,"12–15"],["Rosca direta com barra",3,"8–12"],
      ["Rosca inclinada com halteres",3,"10–12"],["Rosca martelo",2,"10–12"],["Flexão de punho",2,"15"],["Extensão de punho inversa",2,"15"]]},
    3:{t:"Pernas completas A",x:[
      ["Agachamento livre",3,"8–12"],["Leg press 45°",3,"10–12"],["Cadeira extensora",3,"12–15"],["Mesa/cadeira flexora",3,"10–12"],
      ["Cadeira adutora",2,"12–15"],["Cadeira abdutora",2,"12–15"],["Panturrilha em pé",3,"12–15"],["Panturrilha sentada",2,"15–20"]]},
    4:{t:"Peito + tríceps + ombros",x:[
      ["Supino inclinado na máquina",3,"10–12"],["Supino declinado na máquina",3,"10–12"],["Crucifixo na máquina",2,"12–15"],
      ["Tríceps testa com barra EZ",3,"10–12"],["Tríceps corda",2,"12–15"],["Desenvolvimento com halteres",3,"8–12"],
      ["Elevação lateral",3,"12–15"],["Elevação frontal",2,"12–15"]]},
    5:{t:"Costas + bíceps + ombros posteriores",x:[
      ["Puxada neutra",3,"10–12"],["Remada articulada com apoio no peito",3,"10–12","Substitui a remada cavalinho. Alternativa: remada unilateral com halter, 3 × 10–12 por lado."],
      ["Remada articulada",3,"10–12"],["Pullover na polia",2,"12–15"],["Rosca Scott",3,"10–12"],["Rosca direta na polia",3,"10–12"],
      ["Rosca martelo com corda",2,"12"],["Crucifixo inverso na máquina",3,"12–15"],["Face pull",2,"12–15"]]},
    6:{t:"Pernas completas B + abdômen",x:[
      ["Levantamento terra romeno",3,"8–12"],["Mesa flexora",3,"10–12"],["Elevação pélvica",3,"10–12"],["Agachamento búlgaro",2,"10 por perna"],
      ["Cadeira abdutora",2,"12–15"],["Panturrilha no leg press",3,"15–20"],["Abdominal na polia",3,"12–15"],["Elevação de joelhos",3,"12–15"],
      ["Prancha lateral",2,"30–40 s por lado"]]}
  };
  window.TREINO_FICHA=FICHA;

  var $=function(id){return document.getElementById(id);};
  function pad(n){return (n<10?"0":"")+n;}
  function dkey(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());}
  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
  function slug(s){return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");}
  function toast(t){var el=$("toast");if(!el)return;el.innerHTML=t;el.classList.add("show");clearTimeout(toast._t);toast._t=setTimeout(function(){el.classList.remove("show");},2200);}
  function load(){try{return JSON.parse(localStorage.getItem(S_LOG)||"{}")||{};}catch(e){return {};}}
  function persist(){try{localStorage.setItem(S_LOG,JSON.stringify(log));}catch(e){toast("Não deu para salvar neste navegador");}}
  var log=load();
  var S_TIPO="treino-tipo-v1", S_MUAY="treino-muay-v1";
  function jl(k){try{return JSON.parse(localStorage.getItem(k)||"{}")||{};}catch(e){return {};}}
  function js(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
  var tipos=jl(S_TIPO), muay=jl(S_MUAY);

  function semana(){var a=new Date(INICIO+"T12:00:00"),b=new Date(dkey(new Date())+"T12:00:00");return Math.max(1,Math.floor((b-a)/864e5/7)+1);}
  function fase(w){return w<=2?{n:"Semanas 1–2 · readaptação",d:"2 séries por exercício, carga moderada, foco na técnica.",max:2}
    :w<=4?{n:"Semanas 3–4 · readaptação",d:"Até 3 séries, conforme recuperação. Se cansou demais, fique em 2.",max:3}
    :{n:"Semana "+w+" · ficha completa",d:"Volume completo da ficha, se estiver recuperando bem.",max:99};}
  function topo(r){var m=String(r).match(/(\d+)\s*(?:–|-)\s*(\d+)/);if(m)return +m[2];var n=String(r).match(/^(\d+)$/);return n?+n[1]:null;}

  var sel=null, open=null;
  function exId(day,name){return day+"-"+slug(name);}
  function ultima(id,antesDe){
    var ks=Object.keys(log).filter(function(k){return k<antesDe&&log[k][id]&&log[k][id].some(function(s){return s&&(s.kg||s.r);});}).sort();
    if(!ks.length)return null; var k=ks[ks.length-1]; return {k:k,s:log[k][id]};
  }
  function fmtSets(s){return s.filter(function(x){return x&&(x.kg||x.r);}).map(function(x){return (x.kg?x.kg+" kg":"—")+" × "+(x.r||"?");}).join(" · ");}
  function fmtData(k){var p=k.split("-");return p[2]+"/"+p[1];}

  function render(){
    var v=$("v-treino"); if(!v||v.hidden&&sel!==null&&!render._force)return; render._force=false;
    var hoje=new Date(), hd=hoje.getDay(), hk=dkey(hoje);
    if(sel===null)sel=hd===0?1:hd;
    var w=semana(), f=fase(w), isHoje=sel===hd;

    // seletor de dia
    var dh=$("tDays"); dh.innerHTML="";
    for(var d=1;d<=6;d++){(function(d){var b=document.createElement("button");b.type="button";b.className="g-chip";b.textContent=DS[d]+(d===hd?" · hoje":"");b.setAttribute("aria-pressed",d===sel?"true":"false");b.addEventListener("click",function(){sel=d;open=null;render._force=true;render();});dh.appendChild(b);})(d);}

    $("tPhase").textContent=f.n; $("tPhaseD").textContent=f.d;
    var F=FICHA[sel];
    $("tTitle").textContent=DN[sel]+" · "+F.t;
    $("tSub").textContent=hd===0&&!isHoje?"Hoje é domingo: descanso. Caminhada leve opcional.":(isHoje?"Treino de hoje. Anote carga e repetições de cada série.":"Só visualização. O registro abre no dia do treino.");

    // Academia ou Muay Thai (vale para hoje)
    var tp=tipos[hk]||"academia", isMuay=isHoje&&tp==="muay";
    $("tTipoBox").hidden=!isHoje||sel===0;
    $("tAcad").setAttribute("aria-pressed",tp==="academia"?"true":"false"); $("tMuay").setAttribute("aria-pressed",tp==="muay"?"true":"false");
    $("tMuayCard").hidden=!isMuay; $("tAcadBox").hidden=isMuay;
    if(isMuay){var mm=muay[hk]||{};if(document.activeElement!==$("tMDur"))$("tMDur").value=mm.dur||"";$("tMInt").value=mm.int||"";if(document.activeElement!==$("tMNota"))$("tMNota").value=mm.nota||"";}
    if(isMuay)$("tTitle").textContent=DN[sel]+" · Muay Thai";
    if(isMuay)$("tSub").textContent="Hoje é dia de Muay Thai. Anote a aula abaixo.";
    $("tPhaseD").hidden=isMuay;
    semanaResumo(hoje);

    var list=$("tList"); list.innerHTML="";
    var dia=log[hk]||{}, feitos=0;
    F.x.forEach(function(x,ix){
      var id=exId(sel,x[0]), series=Math.min(x[1],f.max), reg=isHoje?(dia[id]||[]):[];
      var mk=isHoje&&(dia._feito||[]).indexOf(id)>=0;
      var cheio=mk||reg.filter(function(s){return s&&s.r;}).length>=series; if(cheio)feitos++;
      var u=ultima(id,isHoje?hk:"9999"), top=topo(x[2]), subir=false;
      if(u&&top){var ss=u.s.filter(function(s){return s&&s.r;});subir=ss.length>=Math.min(series,x[1])&&ss.every(function(s){return +s.r>=top;});}
      var li=document.createElement("li"); li.className="g-item"+(open===id?" open":"");
      var head='<button type="button" class="g-row"><div class="g-th" style="'+(cheio?'background:var(--green);border-color:var(--green)':'')+'">'+(cheio?'<svg style="width:20px;height:20px;stroke:#04110a;stroke-width:3"><use href="#i-check"/></svg>':'<span style="font-family:var(--f-mono);font-weight:700;color:var(--muted)">'+(ix+1)+'</span>')+'</div>'
        +'<div class="g-mid"><strong>'+esc(x[0])+'</strong><span>'+series+' × '+esc(x[2])+(series<x[1]?' <em style="font-style:normal;color:var(--dim)">(ficha: '+x[1]+')</em>':'')+'</span></div>'
        +(subir?'<span class="t-up">subir carga</span>':'<span></span>')+'</button>';
      var body='';
      if(open===id){
        body='<div class="g-det">';
        if(x[3])body+='<p class="muted">'+esc(x[3])+'</p>';
        body+='<p class="muted">'+(u?'Última vez ('+fmtData(u.k)+'): <b style="color:var(--fg)">'+esc(fmtSets(u.s))+'</b>':'Primeira vez registrando este exercício.')+'</p>';
        if(subir)body+='<p style="color:var(--green)">Você bateu o topo da faixa em todas as séries. Suba um pouco a carga hoje.</p>';
        if(isHoje){
          body+='<div class="t-sets">';
          for(var s=0;s<series;s++){var r=reg[s]||{};
            body+='<div class="t-set"><span>Série '+(s+1)+'</span><input inputmode="decimal" placeholder="kg" aria-label="Carga série '+(s+1)+'" data-s="'+s+'" data-f="kg" value="'+esc(r.kg||"")+'"><span>×</span><input inputmode="numeric" placeholder="reps" aria-label="Repetições série '+(s+1)+'" data-s="'+s+'" data-f="r" value="'+esc(r.r||"")+'"></div>';}
          body+='</div><p class="muted" style="font-size:12px">Termine cada série sentindo que ainda faria 2–3 repetições com boa técnica.</p>';
          body+='<button type="button" class="btn t-mark">'+(mk?'Desmarcar exercício':'Marcar como feito (sem anotar carga)')+'</button>';
        }
        body+='</div>';
      }
      li.innerHTML=head+body;
      li.querySelector(".g-row").addEventListener("click",function(){open=open===id?null:id;render._force=true;render();});
      var mb=li.querySelector(".t-mark");
      if(mb)mb.addEventListener("click",function(){log[hk]=log[hk]||{};var a=log[hk]._feito=log[hk]._feito||[],i=a.indexOf(id);if(i>=0)a.splice(i,1);else{a.push(id);open=null;toast("Feito: "+esc(x[0]));}persist();render._force=true;render();});
      Array.prototype.forEach.call(li.querySelectorAll("input"),function(inp){
        inp.addEventListener("change",function(){
          var s=+inp.dataset.s, fld=inp.dataset.f, val=inp.value.trim().replace(".",",");
          if(fld==="r")val=val.replace(/\D/g,"");
          log[hk]=log[hk]||{}; var a=log[hk][id]=log[hk][id]||[]; a[s]=a[s]||{}; a[s][fld]=val; persist();
          var c=a.filter(function(z){return z&&z.r;}).length;
          if(fld==="r"&&c>=series){open=null;render._force=true;render();toast("Exercício completo: "+esc(x[0]));}
          else updateTop();
        });
      });
      list.appendChild(li);
    });
    function updateTop(){var n=0;F.x.forEach(function(x){var id=exId(sel,x[0]),series=Math.min(x[1],f.max),reg=(log[hk]||{})[id]||[];if(((log[hk]||{})._feito||[]).indexOf(id)>=0||reg.filter(function(s){return s&&s.r;}).length>=series)n++;});$("tCount").textContent=isHoje?(n+"/"+F.x.length+" exercícios"):F.x.length+" exercícios";}
    updateTop();
    var btn=$("tDone"); btn.hidden=!isHoje;
    var marcado=window.MeuDia&&window.MeuDia.trainDone();
    btn.textContent=marcado?"Treino marcado na rotina ✓":"Concluir treino de hoje";
    btn.disabled=!!marcado;
  }

  function semanaResumo(hoje){
    var mon=new Date(hoje); mon.setDate(hoje.getDate()-((hoje.getDay()+6)%7));
    var ac=0,mt=0,chk={};try{chk=JSON.parse(localStorage.getItem("rotina-checks-v1")||"{}")||{};}catch(e){}
    for(var i=0;i<6;i++){var d=new Date(mon);d.setDate(mon.getDate()+i);var k=dkey(d);
      var feito=(chk[k]||[]).indexOf("train")>=0||(tipos[k]==="muay"&&muay[k]&&(muay[k].dur||muay[k].nota));
      if(!feito&&log[k])feito=Object.keys(log[k]).some(function(id){return id==="_feito"?log[k][id].length:(log[k][id]||[]).some(function(z){return z&&z.r;});});
      if(feito){if(tipos[k]==="muay")mt++;else ac++;}}
    $("tWeek").innerHTML='<div class="sec-head"><h2>Esta semana</h2><span class="xpnum">'+(ac+mt)+'/6 treinos</span></div><div class="stats" style="grid-template-columns:1fr 1fr"><div class="stat"><b>'+ac+'</b><span>academia</span></div><div class="stat"><b>'+mt+'</b><span>muay thai</span></div></div>';
  }
  function setTipo(t){var k=dkey(new Date());if(t==="academia")delete tipos[k];else tipos[k]=t;js(S_TIPO,tipos);render._force=true;render();if(window.MeuDia&&window.MeuDia.render)window.MeuDia.render();}
  function saveMuay(){var k=dkey(new Date());muay[k]={dur:$("tMDur").value.replace(/\D/g,"").slice(0,3),int:$("tMInt").value,nota:$("tMNota").value.trim().slice(0,300)};js(S_MUAY,muay);}

  function init(){
    if(!$("v-treino"))return;
    $("tAcad").addEventListener("click",function(){setTipo("academia");});
    $("tMuay").addEventListener("click",function(){setTipo("muay");});
    ["tMDur","tMInt","tMNota"].forEach(function(i){$(i).addEventListener("change",function(){saveMuay();semanaResumo(new Date());});});
    $("tDone").addEventListener("click",function(){if(window.MeuDia){window.MeuDia.markTrain();if(tipos[dkey(new Date())]==="muay")saveMuay();toast("Treino concluído. Bom trabalho!");render._force=true;render();}});
    window.TreinoRender=function(){render._force=true;render();};
    render._force=true; render();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();

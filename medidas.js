/* Medidas: peso (média de 7 dias), cintura, peito, braço, gráfico e fotos de evolução. Números no localStorage, fotos no IndexedDB "meudia-fotos". */
(function(){
  var S_M="medidas-v1", S_SEED="medidas-seed-v1";
  var MET=[{k:"peso",n:"Peso",u:"kg"},{k:"cintura",n:"Cintura",u:"cm"},{k:"peito",n:"Peito",u:"cm"},{k:"braco",n:"Braço",u:"cm"}];
  var $=function(id){return document.getElementById(id);};
  function pad(n){return (n<10?"0":"")+n;}
  function dkey(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());}
  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
  function num(v){if(v==null||v==="")return null;var n=parseFloat(String(v).replace(",","."));return isFinite(n)&&n>0?n:null;}
  function br(n,dec){return n==null?"—":n.toLocaleString("pt-BR",{minimumFractionDigits:dec==null?1:dec,maximumFractionDigits:dec==null?1:dec});}
  function fdata(k){var p=k.split("-");return p[2]+"/"+p[1];}
  function toast(t){var el=$("toast");if(!el)return;el.innerHTML=t;el.classList.add("show");clearTimeout(toast._t);toast._t=setTimeout(function(){el.classList.remove("show");},2200);}
  function load(){try{return JSON.parse(localStorage.getItem(S_M)||"[]")||[];}catch(e){return [];}}
  function persist(){try{localStorage.setItem(S_M,JSON.stringify(M));return true;}catch(e){toast("Não deu para salvar neste navegador");return false;}}
  var M=load();
  try{if(!localStorage.getItem(S_SEED)){if(!M.length)M.push({id:"m0",d:"2026-12-14",peso:65.4,cintura:78,pad:false,nota:"Fim da tarde, fora de jejum"});persist();localStorage.setItem(S_SEED,"1");}}catch(e){}

  // Fotos (IndexedDB próprio)
  var dbp=null;
  function db(){if(dbp)return dbp;dbp=new Promise(function(res,rej){if(!("indexedDB" in window))return rej();var r=indexedDB.open("meudia-fotos",1);r.onupgradeneeded=function(){r.result.createObjectStore("fotos");};r.onsuccess=function(){res(r.result);};r.onerror=function(){rej(r.error);};});return dbp;}
  function fput(id,v){return db().then(function(d){return new Promise(function(res,rej){var t=d.transaction("fotos","readwrite");t.objectStore("fotos").put(v,id);t.oncomplete=res;t.onerror=function(){rej(t.error);};});});}
  function fget(id){return db().then(function(d){return new Promise(function(res){var q=d.transaction("fotos").objectStore("fotos").get(id);q.onsuccess=function(){res(q.result||null);};q.onerror=function(){res(null);};});});}
  function fdel(id){return db().then(function(d){d.transaction("fotos","readwrite").objectStore("fotos").delete(id);}).catch(function(){});}
  function shrink(file){return new Promise(function(res,rej){var u=URL.createObjectURL(file),im=new Image();im.onload=function(){var mx=1200,sc=Math.min(1,mx/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement("canvas");c.width=Math.round(im.naturalWidth*sc);c.height=Math.round(im.naturalHeight*sc);c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL("image/jpeg",.82));};im.onerror=rej;im.src=u;});}

  var metric="peso", foto=null, openId=null;

  function sorted(){return M.slice().sort(function(a,b){return a.d<b.d?-1:a.d>b.d?1:0;});}
  function media7(){
    var hoje=new Date(), lim=new Date(hoje); lim.setDate(hoje.getDate()-6); var lk=dkey(lim);
    var r=M.filter(function(m){return m.d>=lk&&num(m.peso);}), p=r.filter(function(m){return m.pad;}); if(p.length)r=p;
    if(!r.length)return null; return {v:r.reduce(function(s,m){return s+num(m.peso);},0)/r.length,n:r.length,pad:p.length>0};
  }

  function chart(){
    var pts=sorted().filter(function(m){return num(m[metric])!=null;});
    var el=$("mChart"), mt=MET.filter(function(x){return x.k===metric;})[0];
    if(pts.length<2){el.innerHTML='<div class="g-empty-s" style="padding:24px 0;text-align:center">'+(pts.length?"Registre mais uma medida de "+mt.n.toLowerCase()+" para ver o gráfico.":"Nenhum registro de "+mt.n.toLowerCase()+" ainda.")+'</div>';return;}
    var W=340,H=150,L=34,R=10,T=12,Bt=24, vs=pts.map(function(m){return num(m[metric]);});
    var lo=Math.min.apply(null,vs),hi=Math.max.apply(null,vs); if(hi-lo<1){lo-=.5;hi+=.5;} var pd=(hi-lo)*.15; lo-=pd; hi+=pd;
    var x=function(i){return L+(W-L-R)*(pts.length===1?.5:i/(pts.length-1));}, y=function(v){return T+(H-T-Bt)*(1-(v-lo)/(hi-lo));};
    var path=vs.map(function(v,i){return (i?"L":"M")+x(i).toFixed(1)+" "+y(v).toFixed(1);}).join(" ");
    var g='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto" role="img" aria-label="Evolução de '+mt.n+'">';
    [hi-pd,(hi+lo)/2,lo+pd].forEach(function(v){g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="rgba(255,255,255,.08)"/><text x="'+(L-6)+'" y="'+(y(v)+4)+'" text-anchor="end" font-size="10" fill="#8a9aab" font-family="JetBrains Mono">'+br(v)+'</text>';});
    g+='<path d="'+path+'" fill="none" stroke="url(#g1)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
    pts.forEach(function(m,i){g+='<circle cx="'+x(i)+'" cy="'+y(vs[i])+'" r="4" fill="'+(m.pad?"#1ee68a":"#04070b")+'" stroke="'+(m.pad?"#1ee68a":"#8a9aab")+'" stroke-width="2"/>';});
    g+='<text x="'+x(0)+'" y="'+(H-6)+'" font-size="10" fill="#8a9aab" text-anchor="start">'+fdata(pts[0].d)+'</text><text x="'+x(pts.length-1)+'" y="'+(H-6)+'" font-size="10" fill="#8a9aab" text-anchor="end">'+fdata(pts[pts.length-1].d)+'</text></svg>';
    el.innerHTML=g;
  }

  function render(){
    if(!$("v-medidas"))return;
    var s=sorted(), last=s.length?s[s.length-1]:null, first=s[0], md=media7();
    $("mPeso").textContent=md?br(md.v)+" kg":"—";
    $("mPesoSub").textContent=md?("média de "+md.n+" pesage"+(md.n>1?"ns":"m")+" nos últimos 7 dias"+(md.pad?"":" (nenhuma padronizada)")):"Sem pesagem nos últimos 7 dias";
    var lc=s.filter(function(m){return num(m.cintura);}), c0=lc[0], c1=lc[lc.length-1];
    $("mCint").textContent=c1?br(num(c1.cintura))+" cm":"—";
    $("mCintSub").textContent=c1&&c0&&c1!==c0?((num(c1.cintura)-num(c0.cintura)>=0?"+":"")+br(num(c1.cintura)-num(c0.cintura))+" cm desde "+fdata(c0.d)):"cintura";
    var hk=dkey(new Date()), hojePad=M.some(function(m){return m.d===hk&&m.pad;});
    $("mRemind").hidden=hojePad;

    var ch=$("mMet"); ch.innerHTML="";
    MET.forEach(function(x){var b=document.createElement("button");b.type="button";b.className="g-chip";b.textContent=x.n;b.setAttribute("aria-pressed",x.k===metric?"true":"false");b.addEventListener("click",function(){metric=x.k;render();});ch.appendChild(b);});
    chart();

    var ul=$("mList"); ul.innerHTML="";
    if(!s.length)ul.innerHTML='<li class="empty">Nenhuma medida registrada.</li>';
    s.slice().reverse().forEach(function(m){
      var li=document.createElement("li"); li.className="g-item"+(openId===m.id?" open":"");
      var parts=MET.filter(function(x){return num(m[x.k])!=null;}).map(function(x){return x.n+" "+br(num(m[x.k]))+" "+x.u;});
      li.innerHTML='<button type="button" class="g-row"><div class="g-th" data-th="'+m.id+'"><span class="g-nop">'+fdata(m.d)+'</span></div><div class="g-mid"><strong>'+esc(parts[0]||"Sem números")+'</strong><span>'+esc(parts.slice(1).join(" · ")||"—")+'</span></div><span class="'+(m.pad?"t-up":"m-np")+'">'+(m.pad?"padrão":"fora do padrão")+'</span></button>';
      if(openId===m.id){
        var det=document.createElement("div"); det.className="g-det";
        det.innerHTML=(m.nota?'<p class="muted">'+esc(m.nota)+'</p>':'')+'<p class="muted">'+fdata(m.d)+" · "+(m.pad?"manhã, em jejum, após o banheiro":"fora do padrão (não usar como referência principal)")+'</p><div data-big></div><button type="button" class="btn danger">Apagar registro</button>';
        var del=det.querySelector(".btn.danger");
        del.addEventListener("click",function(){if(!del.dataset.armed){del.dataset.armed="1";del.textContent="Toque de novo para apagar";return;}M=M.filter(function(z){return z.id!==m.id;});persist();fdel(m.id);openId=null;render();toast("Registro apagado");});
        li.appendChild(det);
      }
      li.querySelector(".g-row").addEventListener("click",function(){openId=openId===m.id?null:m.id;render();});
      ul.appendChild(li);
      if(m.foto)fget(m.id).then(function(u){if(!u)return;var th=li.querySelector("[data-th]");th.innerHTML='<img alt="Foto de '+fdata(m.d)+'" src="'+u+'">';var bg=li.querySelector("[data-big]");if(bg)bg.innerHTML='<img class="g-big" alt="Foto de evolução" src="'+u+'">';});
    });
  }

  function openForm(){
    $("mForm").hidden=false; $("mDate").value=dkey(new Date()); ["mPesoIn","mCintIn","mPeitoIn","mBracoIn","mNota"].forEach(function(i){$(i).value="";});
    var h=new Date().getHours(); $("mPad").checked=h<11; foto=null; $("mPrev").innerHTML="<span>Sem foto</span>"; $("mErr").hidden=true;
    $("mForm").scrollIntoView({behavior:"smooth",block:"start"});
  }
  function save(){
    var r={id:"m"+Date.now(),d:$("mDate").value||dkey(new Date()),peso:num($("mPesoIn").value),cintura:num($("mCintIn").value),peito:num($("mPeitoIn").value),braco:num($("mBracoIn").value),pad:$("mPad").checked,nota:$("mNota").value.trim().slice(0,200)};
    if(r.peso==null&&r.cintura==null&&r.peito==null&&r.braco==null&&!foto){$("mErr").textContent="Preencha pelo menos uma medida ou adicione uma foto.";$("mErr").hidden=false;return;}
    if(r.peso!=null&&(r.peso<30||r.peso>250)){$("mErr").textContent="Confira o peso: o valor parece fora do normal.";$("mErr").hidden=false;return;}
    if(foto)r.foto=1;
    M.push(r); if(!persist())return;
    var done=function(){$("mForm").hidden=true;render();toast("Medida salva");};
    if(foto)fput(r.id,foto).then(done).catch(function(){delete r.foto;persist();done();toast("Medida salva, mas a foto não coube no aparelho");});else done();
  }

  function init(){
    if(!$("v-medidas"))return;
    $("mNew").addEventListener("click",openForm);
    $("mCancel").addEventListener("click",function(){$("mForm").hidden=true;});
    $("mSave").addEventListener("click",save);
    $("mPick").addEventListener("click",function(){$("mFile").click();});
    $("mFile").addEventListener("change",function(e){var f=e.target.files&&e.target.files[0];if(!f)return;shrink(f).then(function(u){foto=u;$("mPrev").innerHTML='<img alt="Prévia" src="'+u+'">';}).catch(function(){toast("Esse arquivo não é uma imagem válida");});e.target.value="";});
    window.MedidasRender=render;
    render();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();

/* Aba Gastos: notas fiscais com foto, valor, categoria e anotação. Tudo salvo no IndexedDB do aparelho. */
(function(){
  var CATS=[
    {id:"alimentacao",n:"Alimentação",c:"#ff9d4d"},
    {id:"mercado",n:"Mercado",c:"#1ee68a"},
    {id:"transporte",n:"Transporte",c:"#2f8cff"},
    {id:"lazer",n:"Lazer",c:"#a78bfa"},
    {id:"saude",n:"Saúde",c:"#22d3ee"},
    {id:"casa",n:"Casa e contas",c:"#facc15"},
    {id:"compras",n:"Compras",c:"#f472b6"},
    {id:"outros",n:"Outros",c:"#8a9aab"}
  ];
  var MESES=["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
  var $=function(id){return document.getElementById(id);};
  var brl=function(v){try{return v.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});}catch(e){return "R$ "+v.toFixed(2).replace(".",",");}};
  function pad(n){return (n<10?"0":"")+n;}
  function today(){var d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());}
  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
  function cat(id){return CATS.filter(function(c){return c.id===id;})[0]||CATS[CATS.length-1];}
  function toast(t){var el=$("toast");if(!el)return;el.innerHTML=t;el.classList.add("show");clearTimeout(toast._t);toast._t=setTimeout(function(){el.classList.remove("show");},2200);}

  // ---------- IndexedDB ----------
  var dbp=null;
  function db(){
    if(dbp)return dbp;
    dbp=new Promise(function(res,rej){
      if(!("indexedDB" in window))return rej(new Error("sem IndexedDB"));
      var r=indexedDB.open("meudia",1);
      r.onupgradeneeded=function(){var d=r.result;if(!d.objectStoreNames.contains("gastos"))d.createObjectStore("gastos",{keyPath:"id"});};
      r.onsuccess=function(){res(r.result);};
      r.onerror=function(){rej(r.error);};
    });
    return dbp;
  }
  function tx(mode,fn){return db().then(function(d){return new Promise(function(res,rej){var t=d.transaction("gastos",mode),s=t.objectStore("gastos"),out=fn(s);t.oncomplete=function(){res(out&&out.result!==undefined?out.result:out);};t.onerror=function(){rej(t.error);};});});}
  function all(){return tx("readonly",function(s){return s.getAll();});}
  function put(g){return tx("readwrite",function(s){s.put(g);});}
  function del(id){return tx("readwrite",function(s){s.delete(id);});}

  // ---------- Foto ----------
  var photoBlob=null, photoURL=null;
  function shrink(file,max){
    return new Promise(function(res,rej){
      var u=URL.createObjectURL(file),img=new Image();
      img.onload=function(){
        var w=img.naturalWidth,h=img.naturalHeight,k=Math.min(1,max/Math.max(w,h));
        var cv=document.createElement("canvas");cv.width=Math.round(w*k);cv.height=Math.round(h*k);
        cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height);URL.revokeObjectURL(u);
        cv.toBlob(function(b){b?res(b):rej(new Error("falha"));},"image/jpeg",.82);
      };
      img.onerror=function(){URL.revokeObjectURL(u);rej(new Error("imagem inválida"));};
      img.src=u;
    });
  }
  function setPhoto(b){
    photoBlob=b; if(photoURL)URL.revokeObjectURL(photoURL); photoURL=b?URL.createObjectURL(b):null;
    var pv=$("gPrev"); pv.innerHTML=b?'<img src="'+photoURL+'" alt="Foto da nota">':'<span>Sem foto</span>';
    $("gOcr").disabled=!b; $("gPhotoDel").hidden=!b;
  }

  // ---------- Leitura do valor (OCR no próprio aparelho) ----------
  var tessP=null;
  function loadTess(){
    if(window.Tesseract)return Promise.resolve();
    if(tessP)return tessP;
    tessP=new Promise(function(res,rej){var s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";s.onload=res;s.onerror=function(){tessP=null;rej(new Error("sem internet"));};document.head.appendChild(s);});
    return tessP;
  }
  function parseNum(s){var v=parseFloat(s.replace(/\s/g,"").replace(/\.(?=\d{3}(\D|$))/g,"").replace(",","."));return isNaN(v)?null:v;}
  function findTotal(text){
    var lines=text.split(/\n+/),re=/(\d{1,3}(?:[.\s]\d{3})*,\d{2})/g,best=null;
    var keys=/(valor\s*a\s*pagar|valor\s*total|total\s*a\s*pagar|total\s*r\$|^\s*total\b|total\s*geral)/i;
    for(var i=0;i<lines.length;i++){
      if(keys.test(lines[i])&&!/(desconto|tribut|imposto|troco|itens|qtd)/i.test(lines[i])){
        var m=(lines[i]+" "+(lines[i+1]||"")).match(re); if(m){var v=parseNum(m[0]);if(v!=null)return {v:v,how:"linha TOTAL"};}
      }
    }
    var all=(text.match(re)||[]).map(parseNum).filter(function(x){return x!=null&&x<100000;});
    if(all.length){best=Math.max.apply(null,all);return {v:best,how:"maior valor da nota"};}
    return null;
  }
  function guessPlace(text){
    var ls=text.split(/\n+/).map(function(l){return l.trim();}).filter(function(l){return l.length>3&&/[a-zA-Z]{3}/.test(l)&&!/(cnpj|cpf|rua|av\.|cupom|fiscal|documento|nfc|ie:|tel)/i.test(l);});
    return ls[0]?ls[0].slice(0,40):"";
  }
  function ocr(){
    if(!photoBlob)return;
    var b=$("gOcr"),st=$("gOcrSt"); b.disabled=true; st.hidden=false; st.textContent="Carregando leitor de notas (só na 1ª vez demora)…";
    loadTess().then(function(){
      return Tesseract.recognize(photoBlob,"por",{logger:function(m){if(m.status==="recognizing text")st.textContent="Lendo a nota… "+Math.round(m.progress*100)+"%";}});
    }).then(function(r){
      var t=(r&&r.data&&r.data.text)||"", f=findTotal(t);
      if(f){$("gVal").value=f.v.toFixed(2).replace(".",",");st.textContent="Achei "+brl(f.v)+" ("+f.how+"). Confira antes de salvar.";}
      else st.textContent="Não consegui achar o valor. Digite manualmente.";
      if(!$("gPlace").value){var p=guessPlace(t);if(p)$("gPlace").value=p;}
    }).catch(function(){st.textContent="Não deu para ler agora (precisa de internet na 1ª vez). Digite o valor.";})
    .then(function(){b.disabled=false;});
  }

  // ---------- Estado e render ----------
  var cur=new Date(); cur.setDate(1);
  var openId=null, items=[], selCat="alimentacao", fCat=null;

  function monthItems(){
    var y=cur.getFullYear(),m=cur.getMonth()+1,pre=y+"-"+pad(m);
    return items.filter(function(g){return g.date.slice(0,7)===pre;}).sort(function(a,b){return a.date<b.date?1:a.date>b.date?-1:b.created-a.created;});
  }
  function render(){
    $("gMonth").textContent=MESES[cur.getMonth()]+" "+cur.getFullYear();
    var list=monthItems(), tot=0, by={};
    list.forEach(function(g){tot+=g.value;by[g.cat]=(by[g.cat]||0)+g.value;});
    $("gTotal").textContent=brl(tot);
    var now=new Date(), isCur=now.getFullYear()===cur.getFullYear()&&now.getMonth()===cur.getMonth();
    var days=isCur?now.getDate():new Date(cur.getFullYear(),cur.getMonth()+1,0).getDate();
    $("gSub").textContent=list.length+(list.length===1?" nota":" notas")+" · média de "+brl(days?tot/days:0)+" por dia";
    // categorias
    var cb=$("gCats"); cb.innerHTML="";
    var ent=Object.keys(by).sort(function(a,b){return by[b]-by[a];});
    if(!ent.length)cb.innerHTML='<div class="g-empty-s">As categorias aparecem aqui quando você registrar o primeiro gasto.</div>';
    ent.forEach(function(k){
      var c=cat(k),p=tot?by[k]/tot*100:0,row=document.createElement("button");
      row.type="button";row.className="g-crow"+(fCat===k?" on":"");
      row.innerHTML='<span class="g-cn"><i style="background:'+c.c+'"></i>'+c.n+'</span><span class="g-cv">'+brl(by[k])+' <em>'+Math.round(p)+'%</em></span><span class="g-cb"><b style="width:'+p.toFixed(1)+'%;background:'+c.c+'"></b></span>';
      row.addEventListener("click",function(){fCat=fCat===k?null:k;render();});
      cb.appendChild(row);
    });
    // lista
    var ul=$("gList"); ul.innerHTML="";
    var shown=fCat?list.filter(function(g){return g.cat===fCat;}):list;
    $("gFilt").hidden=!fCat; if(fCat)$("gFiltTxt").textContent="Filtrando: "+cat(fCat).n;
    if(!shown.length){ul.innerHTML='<li class="empty">Nenhum gasto neste mês ainda. Toque em <b>+ Novo gasto</b> e tire a foto da nota.</li>';}
    var lastDate="";
    shown.forEach(function(g){
      if(g.date!==lastDate){lastDate=g.date;var h=document.createElement("li");h.className="g-day";var p=g.date.split("-");h.textContent=p[2]+"/"+p[1];ul.appendChild(h);}
      var c=cat(g.cat),li=document.createElement("li");li.className="g-item"+(openId===g.id?" open":"");
      var thumb=g.photo?'<img alt="" data-k="'+g.id+'">':'<span class="g-nop">sem foto</span>';
      li.innerHTML='<button type="button" class="g-row"><span class="g-th">'+thumb+'</span><span class="g-mid"><strong>'+esc(g.place||c.n)+'</strong><span><i style="background:'+c.c+'"></i>'+c.n+(g.note?' · '+esc(g.note):'')+'</span></span><span class="g-amt">'+brl(g.value)+'</span></button>';
      if(openId===g.id){
        var d=document.createElement("div");d.className="g-det";
        d.innerHTML=(g.photo?'<img class="g-big" alt="Foto da nota" data-k="'+g.id+'">':'')+(g.note?'<p><b>Anotação:</b> '+esc(g.note)+'</p>':'<p class="muted">Sem anotação.</p>')+'<div class="row"><button type="button" class="btn" data-a="edit">Editar</button><button type="button" class="btn danger" data-a="del">Apagar</button></div>';
        d.querySelector('[data-a="edit"]').addEventListener("click",function(){openForm(g);});
        var db_=d.querySelector('[data-a="del"]');
        db_.addEventListener("click",function(){
          if(!db_.dataset.armed){db_.dataset.armed="1";db_.textContent="Toque de novo para apagar";setTimeout(function(){delete db_.dataset.armed;db_.textContent="Apagar";},4000);return;}
          del(g.id).then(load).then(function(){toast("Gasto apagado");});
        });
        li.appendChild(d);
      }
      li.querySelector(".g-row").addEventListener("click",function(){openId=openId===g.id?null:g.id;render();});
      ul.appendChild(li);
    });
    // imagens
    var urls=render._u||[]; urls.forEach(function(u){URL.revokeObjectURL(u);}); render._u=[];
    ul.querySelectorAll("img[data-k]").forEach(function(im){var g=items.filter(function(x){return x.id===im.dataset.k;})[0];if(g&&g.photo){var u=URL.createObjectURL(g.photo);render._u.push(u);im.src=u;}});
  }
  function load(){return all().then(function(r){items=r||[];render();}).catch(function(){$("gList").innerHTML='<li class="empty">Este navegador bloqueou o armazenamento. Abra pelo ícone na tela de início.</li>';});}

  // ---------- Formulário ----------
  var editing=null;
  function openForm(g){
    editing=g||null;
    $("gForm").hidden=false; $("gNew").hidden=true;
    $("gFormT").textContent=g?"Editar gasto":"Novo gasto";
    $("gVal").value=g?g.value.toFixed(2).replace(".",","):"";
    $("gDate").value=g?g.date:today();
    $("gPlace").value=g?(g.place||""):"";
    $("gNote").value=g?(g.note||""):"";
    selCat=g?g.cat:"alimentacao"; renderChips();
    $("gOcrSt").hidden=true;
    setPhoto(g&&g.photo?g.photo:null);
    try{$("gForm").scrollIntoView({behavior:"smooth",block:"start"});}catch(e){}
  }
  function closeForm(){$("gForm").hidden=true;$("gNew").hidden=false;editing=null;setPhoto(null);}
  function renderChips(){
    var w=$("gChips");w.innerHTML="";
    CATS.forEach(function(c){var b=document.createElement("button");b.type="button";b.className="g-chip";b.setAttribute("aria-pressed",selCat===c.id?"true":"false");b.innerHTML='<i style="background:'+c.c+'"></i>'+c.n;b.addEventListener("click",function(){selCat=c.id;renderChips();});w.appendChild(b);});
  }
  function save(){
    var v=parseNum($("gVal").value||"");
    if(v==null||v<=0){$("gErr").hidden=false;$("gErr").textContent="Digite o valor do gasto. Exemplo: 34,90";$("gVal").focus();return;}
    $("gErr").hidden=true;
    var g={id:editing?editing.id:(Date.now().toString(36)+Math.random().toString(36).slice(2,6)),value:Math.round(v*100)/100,date:$("gDate").value||today(),cat:selCat,place:$("gPlace").value.trim().slice(0,60),note:$("gNote").value.trim().slice(0,300),photo:photoBlob||null,created:editing?editing.created:Date.now()};
    put(g).then(function(){
      var d=g.date.split("-");cur=new Date(+d[0],+d[1]-1,1);openId=null;closeForm();return load();
    }).then(function(){toast((editing?"Gasto atualizado":"Gasto salvo")+" <b>"+brl(g.value)+"</b>");})
    .catch(function(){$("gErr").hidden=false;$("gErr").textContent="Não deu para salvar. Tente uma foto menor ou libere espaço no iPhone.";});
  }

  // ---------- Exportar ----------
  function exportCSV(){
    var list=monthItems(); if(!list.length){toast("Nada para exportar neste mês");return;}
    var rows=[["Data","Valor","Categoria","Local","Anotação"]];
    list.slice().reverse().forEach(function(g){var p=g.date.split("-");rows.push([p[2]+"/"+p[1]+"/"+p[0],g.value.toFixed(2).replace(".",","),cat(g.cat).n,g.place||"",g.note||""]);});
    var csv="﻿"+rows.map(function(r){return r.map(function(x){x=String(x);return /[;"\n]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x;}).join(";");}).join("\n");
    var name="gastos-"+cur.getFullYear()+"-"+pad(cur.getMonth()+1)+".csv";
    var blob=new Blob([csv],{type:"text/csv"});
    try{
      var file=new File([blob],name,{type:"text/csv"});
      if(navigator.canShare&&navigator.canShare({files:[file]})){navigator.share({files:[file],title:name}).catch(function(){});return;}
    }catch(e){}
    var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1000);
  }

  // ---------- Ligações ----------
  function init(){
    if(!$("v-gastos"))return;
    $("gNew").addEventListener("click",function(){openForm(null);});
    $("gCancel").addEventListener("click",closeForm);
    $("gSave").addEventListener("click",save);
    $("gPick").addEventListener("click",function(){$("gFile").click();});
    $("gPhotoDel").addEventListener("click",function(){setPhoto(null);});
    $("gFile").addEventListener("change",function(e){var f=e.target.files&&e.target.files[0];if(!f)return;shrink(f,1400).then(setPhoto).catch(function(){toast("Esse arquivo não é uma imagem válida");});e.target.value="";});
    $("gOcr").addEventListener("click",ocr);
    $("gPrevM").addEventListener("click",function(){cur.setMonth(cur.getMonth()-1);openId=null;render();});
    $("gNextM").addEventListener("click",function(){cur.setMonth(cur.getMonth()+1);openId=null;render();});
    $("gFiltX").addEventListener("click",function(){fCat=null;render();});
    $("gExport").addEventListener("click",exportCSV);
    load();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();

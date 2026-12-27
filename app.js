{
const $=(s,r=document)=>r.querySelector(s), C=window.CONFIG||{}, online=!!(C.url&&C.clave);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const p2=n=>String(n).padStart(2,'0'), ymd=(d=new Date())=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
const dia=s=>{const[a,m,d]=s.split('-').map(Number);return new Date(a,m-1,d)};
const lindo=s=>dia(s).toLocaleDateString('es-AR',{weekday:'long',day:'numeric',month:'long'});
const MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const giro=id=>{let h=0;for(const c of id)h=(h*31+c.charCodeAt(0))|0;return ((Math.abs(h)%50)/10-2.5).toFixed(1)+'deg'};
const D={collage:'M4 5h9v11H4zM13 8l7 2-3 10-9-3',cal:'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',plan:'M12 21c5-6 7-8 7-11a7 7 0 0 0-14 0c0 3 2 5 7 11ZM12 7.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5Z',carta:'M3 6h18v12H3zM3 7l9 6 9-6',msj:'M4 5h16v11H11l-5 4v-4H4z',mas:'M12 5v14M5 12h14',x:'M6 6l12 12M18 6L6 18',izq:'M15 5l-7 7 7 7',der:'M9 5l7 7-7 7',nota:'M9 18V6l10-2v12M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0ZM19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0Z',menu:'M5 7h14M5 12h14M5 17h14'};
const I=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${D[n]}"/></svg>`;
const safe=u=>/^https?:\/\//i.test(u||'')?u:'';

/* ---------- datos: nube (Supabase) o modo prueba (este dispositivo) ---------- */
let yo='Jaco', items=[], urls={}, sb;
const local={
  mem:{},
  async kv(modo,f){try{const db=await new Promise((ok,no)=>{const r=indexedDB.open('delfi',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>ok(r.result);r.onerror=no});
    return await new Promise((ok,no)=>{const t=db.transaction('k',modo),q=f(t.objectStore('k'));t.oncomplete=()=>ok(q.result);t.onerror=no})}catch{return undefined}},
  async all(){const s=await this.kv('readonly',o=>o.get('items'));return s||this.mem.items||(C.demo||[]).map(x=>structuredClone(x))},
  async save(){this.mem.items=items;await this.kv('readwrite',o=>o.put(items,'items'))},
  async put(){await this.save()}, async del(){await this.save()},
  async upload(b){const k='f-'+uid();this.mem[k]=b;await this.kv('readwrite',o=>o.put(b,k));return k},
  async links(ps){for(const p of ps){if(!p.startsWith('f-')){urls[p]=p;continue}const b=this.mem[p]||await this.kv('readonly',o=>o.get(p));if(b)urls[p]=URL.createObjectURL(b)}}
};
const ok=r=>{if(r.error)throw r.error;return r.data};
const nube={
  async all(){let t=[],i=0,r;do{r=ok(await sb.from('items').select('*').order('created_at').order('id').range(i,i+999));t=t.concat(r);i+=1000}while(r.length===1000);return t},
  async put(xs){ok(await sb.from('items').upsert(xs.map(({id,kind,data,author,created_at})=>({id,kind,data,author,created_at}))))},
  async del(id){ok(await sb.from('items').delete().eq('id',id))},
  async upload(b){const au=b.type.startsWith('audio/'),p=uid()+(au?'.mp3':'.jpg');ok(await sb.storage.from('fotos').upload(p,b,{contentType:au?b.type:'image/jpeg'}));return p},
  async links(ps){for(let i=0;i<ps.length;i+=100)for(const x of ok(await sb.storage.from('fotos').createSignedUrls(ps.slice(i,i+100),86400)))if(x.signedUrl)urls[x.path]=x.signedUrl}
};
const st=online?nube:local;
const de=k=>items.filter(x=>x.kind===k), get=id=>items.find(x=>x.id===id);
const rutas=()=>items.flatMap(x=>[x.data.foto,x.data.audio]).filter(p=>p&&!urls[p]);
async function cargar(){items=await st.all();await st.links([...new Set(rutas())])}
async function poner(kind,data,id=uid()){
  const v=get(id),n={id,kind,data:{...v?.data,...data},author:v?.author||yo,created_at:v?.created_at||new Date().toISOString()};
  const antes=items;items=v?items.map(x=>x.id===id?n:x):[...items,n];
  try{await st.put([n])}catch(e){items=antes;throw e}
  const nl=[n.data.foto,n.data.audio].filter(p=>p&&!urls[p]);if(nl.length)await st.links(nl);return n}
async function sacar(id){const antes=items;items=items.filter(x=>x.id!==id);try{await st.del(id)}catch(e){items=antes;throw e}}
/* achica la foto y recorta franjas negras (capturas de pantalla) */
async function achicar(f){
  const u=URL.createObjectURL(f),im=new Image();im.src=u;try{await im.decode()}catch{throw Error('No pude leer esa foto. Probá con JPG o PNG.')}
  const e=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*e);c.height=Math.round(im.naturalHeight*e);
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);
  const negra=y=>{const d=g.getImageData(0,y,c.width,1).data;for(let i=0;i<d.length;i+=16)if(d[i]+d[i+1]+d[i+2]>24)return false;return true};
  let a=0,b=c.height;while(a<b*.45&&negra(a))a++;while(b>c.height*.55&&negra(b-1))b--;
  let o=c;if(a+c.height-b>c.height*.06){o=document.createElement('canvas');o.width=c.width;o.height=b-a-4;o.getContext('2d').drawImage(c,0,-a-2)}
  return new Promise((si,no)=>o.toBlob(x=>x?si(x):no(Error('No pude preparar la foto.')),'image/jpeg',.85))}
const subir=async f=>st.upload(await achicar(f));

/* ---------- ayuda de interfaz ---------- */
let tt;const aviso=t=>{const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),3200)};
const intentar=async(f,btn)=>{if(btn)btn.disabled=true;try{return await f()}catch(e){console.error(e);aviso(e.message?.startsWith('No pude')?e.message:'No se pudo guardar. Revisá la conexión y probá de nuevo.')}finally{if(btn)btn.disabled=false}};
const dlg=$('#dlg');
const abrir=(h,c='')=>{dlg.className=c;dlg.innerHTML=`<button class="ic x" aria-label="Cerrar" data-cerrar>${I('x')}</button>${h}`;if(!dlg.open)dlg.showModal();dlg.scrollTop=0};
const cerrar=()=>dlg.open&&dlg.close();
const src=p=>esc(urls[p]||'');
const pola=(x,b=1)=>`<${b?'button':'div'} class="pola" style="--r:${giro(x.id)}" ${b?`data-foto="${esc(x.id)}" aria-label="${esc(x.data.frase||'Ver foto')}"`:''}><img src="${src(x.data.foto)}" alt="${esc(x.data.frase||'Foto de nosotros')}" loading="${b?'lazy':'eager'}"><span>${esc(x.data.frase)}</span></${b?'button':'div'}>`;
const fotoBtn=(id,t,multi)=>`<label class="b" >${I('mas')}${t}<input type="file" accept="image/*" id="${id}" ${multi?'multiple':''}></label>`;
const borrarBtn=(id,t='Borrar')=>`<button class="b t" data-borrar="${esc(id)}">${t}</button>`;

/* ---------- calcos: nuestras cosas ---------- */
const ahora=new Date(),NAVI=C.navidad??(ahora.getMonth()===11||(ahora.getMonth()===0&&ahora.getDate()<=6));
const CAL={melon:'Melón',tajada:'Tajada de melón',guitarra:'Guitarra',barrita:'Barrita proteica Íntegra',charly:'Dibujo de Charly García',panuelo1:'Pañuelito rojo',panuelo2:'Pañuelito celeste',panuelo3:'Pañuelito amarillo',castillo:'Castillo de cuento',rosa:'Rosa encantada',mate:'Mate',corazon:'Corazón',pua:'Púa con nuestras iniciales',pino:'Arbolito de Navidad',gorro:'Gorro navideño',muerdago:'Muérdago'};
const cal=(k,c='',st='')=>`<button type="button" class="calco ${c}" data-calco="${k}" aria-label="${CAL[k]}" style="${st}"><img src="img/calcos/${k}.png" alt="" draggable="false"></button>`;
const LUGAR={collage:['corazon','melon'],calendario:[NAVI?'pino':'castillo','rosa'],planes:['mate','barrita'],cartas:['rosa','panuelo1']};
const tit=(t,k)=>`<div class="tit"><h1>${t}</h1>${LUGAR[k].map(x=>cal(x,'ch')).join('')}</div>`;
const ENMURO=['guitarra','melon','charly','panuelo2','barrita','castillo','mate',NAVI?'muerdago':'corazon'];
const ENMES=['tajada','corazon','mate','rosa','guitarra','barrita','panuelo2','charly','panuelo3','castillo','melon','pino'];
/* tocar un calco larga corazones; la guitarra y la púa suenan */
let ac;function rasguido(){try{ac??=new(window.AudioContext||window.webkitAudioContext)();ac.resume();[98,123.47,146.83,196,246.94,392].forEach((f,i)=>{const t=ac.currentTime+.02+i*.045,n=Math.round(ac.sampleRate/f),L=ac.sampleRate*2,b=ac.createBuffer(1,L,ac.sampleRate),d=b.getChannelData(0);for(let j=0;j<L;j++)d[j]=j<n?Math.random()*2-1:(d[j-n]+d[j-n+(j>n?-1:0)])*.498;const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;g.gain.value=.16;s.connect(g).connect(ac.destination);s.start(t)})}catch(e){console.warn(e)}}
function tocar(b){const q=b.getBoundingClientRect();if(/guitarra|pua/.test(b.dataset.calco))rasguido();if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  for(let i=0;i<9;i++){const h=document.createElement('i');h.className='vuela';h.style.cssText=`left:${q.left+q.width/2}px;top:${q.top+q.height/2}px;--dx:${(Math.random()*180-90)|0}px;--dy:${-(70+Math.random()*130)|0}px;--g:${(Math.random()*60-30)|0}deg;animation-delay:${i*35}ms`;h.innerHTML='<svg viewBox="0 0 32 32"><path d="M16 28C6 20 3 15 3 10a6.500 6.500 0 0 1 13-2 6.500 6.500 0 0 1 13 2c0 5-3 10-13 18Z"/></svg>';document.body.append(h);setTimeout(()=>h.remove(),1700)}}
const luces=()=>NAVI?`<div class="luces" aria-hidden="true">${Array.from({length:44},(_,i)=>`<i style="--i:${i%4}"></i>`).join('')}</div>`:'';
const lluvia=()=>`<div class="lluvia" aria-hidden="true">${Array.from({length:16},(_,i)=>`<i class="${NAVI&&i%2?'copo':''}" style="left:${(i*61)%100}%;--t:${7+i%5*1.6}s;--d:${-(i*1.7)%11}s;--s:${8+i%4*4}px">${NAVI&&i%2?'':'<svg viewBox="0 0 32 32"><path d="M16 28C6 20 3 15 3 10a6.500 6.500 0 0 1 13-2 6.500 6.500 0 0 1 13 2c0 5-3 10-13 18Z"/></svg>'}</i>`).join('')}</div>`;

/* ---------- vistas ---------- */
const SEC=[['collage','Collage','collage'],['calendario','Calendario','cal'],['planes','Planes','plan'],['cartas','Cartas','carta']];
const hoy=new Date();let mes=[hoy.getFullYear(),hoy.getMonth()],cat='Todos',busca='';
const ym=(a=mes[0],m=mes[1])=>`${a}-${p2(m+1)}`;
const agenda=()=>de('plan').filter(x=>x.data.fecha&&!x.data.hecho).sort((a,b)=>(a.data.fecha+(a.data.hora||'')).localeCompare(b.data.fecha+(b.data.hora||'')));
const cuando=x=>lindo(x.data.fecha)+(x.data.hora?` a las ${esc(x.data.hora)}`:'');
const estado=x=>x.data.hecho?'Hecho':x.data.fecha?cuando(x):'Sin fecha todavía';
const fotoPlan=x=>{const d=x.data,s=d.foto?urls[d.foto]:d.img;return `<div class="fp">${I('plan')}${s?`<img src="${esc(s)}" alt="" loading="lazy" onerror="this.remove()">`:''}</div>`};
const mapa=q=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);
const ir=q=>'https://www.google.com/maps/dir/?api=1&travelmode=transit&destination='+encodeURIComponent(q);
const flor=`<svg class="flor" viewBox="0 0 190 260" aria-hidden="true"><path d="M150 0C130 90 90 150 40 230M138 50C110 50 90 40 78 22M122 96c26 8 40 24 46 46M96 146c-28-4-46-18-54-38M72 184c22 6 34 18 40 36"/>${[[78,22],[168,142],[42,108],[112,220],[40,232]].map(([x,y])=>[0,72,144,216,288].map(a=>`<ellipse class="p" cx="${x}" cy="${y-9}" rx="6" ry="10" transform="rotate(${a} ${x} ${y})"/>`).join('')).join('')}</svg>`;
const V={
 inicio(){const f=de('foto'),ps=f.slice(-5),pr=agenda().find(x=>x.data.fecha>=ymd()),c=de('carta').filter(x=>x.author!==yo&&!x.data.abierta);
  return `<section class="tapa">${flor}<div class="in"><div><h1>Nuestro álbum</h1><p>Un lugar solo para nosotros dos.</p></div>${ps.length?`<div class="pila">${ps.map(x=>pola(x)).join('')}${cal('melon','p1')}${cal('guitarra','p2')}${cal('charly','p3')}${cal(NAVI?'muerdago':'corazon','p4')}</div>`:''}</div></section>
  <section class="sec"><div class="tres">
  <div class="nota"><h2>Próximo plan</h2>${pr?`<h3>${esc(pr.data.t)}</h3><p>${cuando(pr)}</p><button class="b s" data-plan="${esc(pr.id)}">Ver el plan</button>`:`<p>Todavía no le pusieron fecha a ninguno. ¿Y si elige la suerte?</p><button class="b s" data-azar>Ruleta de planes</button>`}</div>
  <div class="nota"><h2>Cartas</h2><p>${c.length?`Tenés ${c.length} ${c.length>1?'cartas cerradas':'carta cerrada'} para abrir en su momento.`:'No tenés cartas sin abrir.'}</p><a class="b s" href="#cartas">Ver las cartas</a></div>
  </div></section>
  <section class="cosas"><h2>Nuestras cosas</h2><div class="hoja">${[['melon','Melones'],['guitarra','La guitarra'],['barrita','Las Íntegra'],['charly','Charly'],['panuelo1','Tus pañuelitos'],['mate','Unos mates'],['castillo','Pelis de Disney'],['rosa','Cuentos'],...(NAVI?[['pino','Navidad']]:[]),['pua','Nosotros']].map(([k,t])=>`<div>${cal(k)}<span>${t}</span></div>`).join('')}</div></section>`},
 collage(){const f=[...de('foto')].reverse();return `<section class="sec"><div class="cab">${tit('Collage','collage')}${fotoBtn('subeFotos','Agregar fotos',1)}</div>${f.length?`<div class="muro">${f.map((x,i)=>pola(x)+(i%2?cal(ENMURO[(i>>1)%ENMURO.length],'enm',`--r:${i%4>1?9:-9}deg`):'')).join('')}</div>`:'<div class="vacio"><h2>Acá van nuestras fotos</h2><p>Podés elegir varias a la vez.</p></div>'}</section>`},
 calendario(){const[a,m]=mes,x=get('mes-'+ym()),n=new Date(a,m+1,0).getDate(),ini=(new Date(a,m,1).getDay()+6)%7;
  const pl=de('plan').filter(p=>p.data.fecha?.startsWith(ym())).sort((p,q)=>p.data.fecha.localeCompare(q.data.fecha));
  return `<section class="sec"><div class="cab">${tit('Una foto por mes','calendario')}</div><div class="cal"><div class="pared">
  ${x?.data.foto?`<button class="fmes" data-foto="${esc(x.id)}" aria-label="Ver la foto del mes"><img src="${src(x.data.foto)}" alt="${esc(x.data.frase||'Foto del mes')}"></button>`:`<div class="fmes sin"><div><img src="img/calcos/${ENMES[m]}.png" alt=""><span>Falta la foto de ${MES[m]}</span></div></div>`}
  <div class="pie"><div class="mm"><button class="ic" data-mes="-1" aria-label="Mes anterior">${I('izq')}</button><h2>${MES[m]} ${a}</h2><button class="ic" data-mes="1" aria-label="Mes siguiente">${I('der')}</button></div>
  ${x?.data.frase?`<p class="carta" style="text-align:center">${esc(x.data.frase)}</p>`:''}
  <div class="dias">${['L','M','M','J','V','S','D'].map(d=>`<b>${d}</b>`).join('')}${'<span></span>'.repeat(ini)}${Array.from({length:n},(_,i)=>{const f=ym()+'-'+p2(i+1),q=pl.filter(p=>p.data.fecha===f),h=f===ymd()?'hoy':'';return q.length?`<button class="con ${h}" data-dia="${f}" aria-label="${i+1}: ${esc(q.map(p=>p.data.t).join(', '))}">${i+1}</button>`:`<span class="${h}">${i+1}</span>`}).join('')}</div>
  <div class="lista">${pl.map(p=>`<button data-plan="${esc(p.id)}"><b>${+p.data.fecha.slice(8)}</b> · ${esc(p.data.t)}${p.data.hecho?' (hecho)':''}</button>`).join('')}</div>
  <p style="margin-top:16px;text-align:center">${fotoBtn('subeMes',x?.data.foto?'Cambiar la foto':'Poner la foto del mes')}</p></div></div>
  <div><div class="mm"><button class="ic" data-anio="-1" aria-label="Año anterior">${I('izq')}</button><h2>${a}</h2><button class="ic" data-anio="1" aria-label="Año siguiente">${I('der')}</button></div><div class="anio">${MES.map((t,i)=>{const y=get('mes-'+ym(a,i));return `<button data-irmes="${i}" aria-pressed="${i===m}"><i ${y?.data.foto?`style="background-image:url('${src(y.data.foto)}')"`:`class="sin" style="background-image:url('img/calcos/${ENMES[i]}.png')"`}></i>${t.slice(0,3)}</button>`}).join('')}</div></div></div></section>`},
 planes(){const T=de('plan'),cs=['Todos','Con fecha',...new Set(T.map(x=>x.data.cat)),'Hechos'];if(!cs.includes(cat))cat='Todos';
  return `<section class="sec"><div class="cab"><div>${tit('Nuestros planes','planes')}<p class="sua" id="cuenta"></p></div><div class="fila"><button class="b s" data-azar>Ruleta de planes</button><button class="b" data-editar="">${I('mas')}Nuevo plan</button></div></div>
  <div class="chips">${cs.map(c=>`<button data-cat="${esc(c)}" aria-pressed="${c===cat}">${esc(c)}</button>`).join('')}</div><p style="margin-bottom:18px"><input id="busca" type="search" aria-label="Buscar un plan" placeholder="Buscar un plan o un barrio" value="${esc(busca)}"></p><div class="planes" id="listaP"></div></section>`},
 cartas(){const c=[...de('carta')].reverse(),mias=c.filter(x=>x.author===yo),otras=c.filter(x=>x.author!==yo),otro=yo==='Jaco'?'Delfi':'Jaco';
  const s=x=>`<button class="sobre ${x.data.abierta?'ab':''}" data-carta="${esc(x.id)}">${x.data.abierta?'':`<b class="lac">${esc(x.author[0])}</b>`}<span>Abrir cuando ${esc(x.data.t)}</span></button>`;
  const id=['me extrañes','tengas un mal día','no puedas dormir','quieras reírte'].filter(t=>!mias.some(x=>x.data.t===t));
  return `<section class="sec"><div class="cab">${tit('Abrir cuando...','cartas')}<button class="b" data-nueva="">${I('mas')}Escribir carta</button></div>
  ${otras.length?`<h2 style="margin-bottom:14px">Para vos</h2><div class="sobres" style="margin-bottom:36px">${otras.map(s).join('')}</div>`:''}
  <h2 style="margin-bottom:14px">Para ${otro}</h2><div class="sobres">${mias.map(s).join('')}${id.map(t=>`<button class="sobre id" data-nueva="${t}"><span>Escribir "Abrir cuando ${t}"</span></button>`).join('')}</div></section>`}
};
const llano=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function listaPlanes(){const T=de('plan'),q=llano(busca);const f=T.filter(x=>(cat==='Todos'||(cat==='Hechos'?x.data.hecho:cat==='Con fecha'?x.data.fecha&&!x.data.hecho:x.data.cat===cat))&&llano([x.data.t,x.data.zona,x.data.dir,x.data.d].join(' ')).includes(q)).sort((a,b)=>(!!a.data.hecho-!!b.data.hecho)||((a.data.orden??999)-(b.data.orden??999)));
  $('#cuenta').textContent=`${T.filter(x=>x.data.hecho).length} de ${T.length} hechos`;
  $("#listaP").innerHTML=f.map(x=>`<button class="plan" data-plan="${esc(x.id)}">${fotoPlan(x)}<div><h3>${esc(x.data.t)}</h3><p class="sua mini">${esc(x.data.zona)}</p><span class="est">${estado(x)}</span></div></button>`).join('')||'<p>No hay planes acá todavía.</p>'}
const vista=()=>{const h=location.hash.slice(1);return V[h]?h:'inicio'};
function pintar(arriba){const v=vista();$('#nav').innerHTML=SEC.map(([k,t,i])=>`<a href="#${k}" ${k===v?'aria-current="page"':''}>${I(i)}${t}</a>`).join('');
  const seed=yo==='Jaco'&&!de('plan').length?`<div class="prueba">El álbum está vacío. <button class="b" data-preparar>Cargar los planes</button></div>`:'';
  $('#v').innerHTML=seed+V[v]();if(v==='planes')listaPlanes();if(arriba)scrollTo(0,0)}
addEventListener('hashchange',()=>{cerrar();pintar(1)});

/* ---------- ventanas ---------- */
function verFoto(id){const x=get(id);if(!x)return;const L=x.kind==='foto'?[...de('foto')].reverse():[x],i=L.findIndex(y=>y.id===id);
  abrir(`<div class="foto"><img src="${src(x.data.foto)}" alt="${esc(x.data.frase||'Foto de nosotros')}"></div><form id="fFrase" data-id="${esc(id)}" class="campos" style="margin-top:16px"><div><label for="frase">Frase</label><input id="frase" maxlength="80" value="${esc(x.data.frase)}" placeholder="Escribí algo de este día"></div><div class="fila" style="display:flex">${L.length>1?`<button type="button" class="ic" data-foto="${esc(L.at(i-1).id)}" aria-label="Foto anterior">${I('izq')}</button><button type="button" class="ic" data-foto="${esc(L[(i+1)%L.length].id)}" aria-label="Foto siguiente">${I('der')}</button>`:''}<button class="b">Guardar</button>${borrarBtn(id,'Borrar foto')}</div></form>`)}
/* ---------- ruleta de planes ---------- */
const COLR=[['#5e1226','#fff'],['#f1d3d2','#3b1720'],['#f0a45d','#3b1720'],['#d99aa2','#3b1720'],['#7d2239','#fff'],['#fbe3b8','#3b1720'],['#2f7d5b','#fff']];
function ruleta(){const libres=de('plan').filter(x=>!x.data.hecho&&!x.data.fecha);if(!libres.length)return aviso('No quedan planes sin fecha');
  const cs=['Todos',...new Set(libres.map(x=>x.data.cat).filter(Boolean))],quieto=matchMedia('(prefers-reduced-motion:reduce)').matches;let ps=[],ang=0,gira=0;
  abrir(`<h2>Ruleta de planes</h2><p><label for="r-cat">¿Qué tienen ganas de hacer?</label><select id="r-cat">${cs.map(c=>`<option>${esc(c)}</option>`).join('')}</select></p><div class="rul"><i></i><svg viewBox="-100 -100 200 200" aria-hidden="true"><g></g></svg></div><p class="carta sale" aria-live="polite"></p><div class="fila"><button class="b" id="r-gira">Girar</button><button class="b s" id="r-ver" hidden>Ver el plan</button></div>`,'ruleta');
  const g=$('g',dlg),sel=$('#r-cat'),bt=$('#r-gira'),ver=$('#r-ver'),sale=$('.sale',dlg);
  const arma=()=>{const q=libres.filter(x=>sel.value==='Todos'||x.data.cat===sel.value);for(let i=q.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[q[i],q[j]]=[q[j],q[i]]}
    ps=q.slice(0,10);const m=[...ps];while(ps.length<4)ps.push(...m);const n=ps.length,w=2*Math.PI/n,p=(a,k=96)=>`${(k*Math.sin(a)).toFixed(2)} ${(-k*Math.cos(a)).toFixed(2)}`;
    ang=0;g.style.transition='none';g.style.transform='rotate(0deg)';sale.textContent='';ver.hidden=true;
    g.innerHTML=ps.map((x,i)=>{const k=i===n-1&&n%7===1?3:i%7,t=x.data.t.replace(/\s*\(.*\)/,''),c=t.length>19?t.slice(0,18).trim()+'…':t;return `<path d="M0 0L${p(i*w)}A96 96 0 0 1 ${p((i+1)*w)}Z" fill="${COLR[k][0]}"/><text x="91" y="0" transform="rotate(${((i+.5)*360/n-90).toFixed(2)})" fill="${COLR[k][1]}">${esc(c)}</text>`}).join('')+'<circle r="13" fill="#fffaf2"/><path d="M0 7C-11-1-5-9 0-3 5-9 11-1 0 7Z" fill="#c8324f"/>'};
  arma();sel.onchange=arma;
  bt.onclick=()=>{if(gira)return;if(!ver.hidden)arma();gira=1;bt.disabled=sel.disabled=true;sale.textContent='';const n=ps.length,i=Math.random()*n|0;g.getBoundingClientRect();
    ang=360*6-(i+.5+(Math.random()-.5)*.7)*360/n;g.style.transition=quieto?'none':'transform 4.2s cubic-bezier(.12,.7,.1,1)';g.style.transform=`rotate(${ang}deg)`;
    setTimeout(()=>{gira=0;if(!g.isConnected)return;bt.disabled=sel.disabled=false;bt.textContent='Girar de nuevo';sale.textContent='¡Salió '+ps[i].data.t+'!';ver.hidden=false;ver.onclick=()=>verPlan(ps[i].id)},quieto?50:4300)}}
function verPlan(id){const x=get(id);if(!x)return;const d=x.data,q=d.q||d.dir,otro=x.data.fechaPor&&x.data.fechaPor!==yo;
  const fila=(t,v)=>v?`<div><dt>${t}</dt><dd>${v}</dd></div>`:'';
  abrir(`${fotoPlan(x)}<h2>${esc(d.t)}</h2><p>${esc(d.d)}</p>
  <dl>${fila('Dónde',esc(d.dir||d.zona))}${fila('Cómo llegar',esc(d.go))}${fila('Horarios',d.h?esc(d.h)+' <span class="sua">Confirmá antes de ir, pueden cambiar.</span>':'')}${fila('Notas',esc(d.notas))}</dl>
  ${(d.stops||[]).map(s=>`<div class="par"><span><b>${esc(s.n)}</b><br><span class="sua mini">${esc(s.x)}</span></span><a class="b s" href="${esc(ir(s.q))}" target="_blank" rel="noopener">Ir</a></div>`).join('')}
  <div class="fila" style="margin-top:14px">${q&&!d.buscar?`<a class="b" href="${esc(ir(q))}" target="_blank" rel="noopener">${I('plan')}Cómo llegar</a><a class="b s" href="${esc(mapa(q))}" target="_blank" rel="noopener">Ver en Maps</a>`:''}${d.buscar?`<a class="b" href="${esc(mapa(d.buscar))}" target="_blank" rel="noopener">${I('plan')}Buscar cerca</a>`:''}${safe(d.web)?`<a class="b s" href="${esc(safe(d.web))}" target="_blank" rel="noopener">Web y entradas</a>`:''}</div>
  <form class="caja" id="fFecha" data-id="${esc(id)}"><h3>${d.hecho?'¡Ya lo hicimos!':d.fecha?'Quedamos el '+cuando(x):'¿Cuándo vamos?'}</h3>
  ${d.fecha&&!d.hecho?`<p>${d.copa?`${esc(d.copa)} dijo "¡me copa!"`:otro?'<button type="button" class="b s" data-copa="'+esc(id)+'">¡Me copa!</button>':'Falta que te confirmen con un "¡me copa!"'}</p>`:''}
  ${d.hecho?'':`<div class="dos"><div><label for="fe">Día</label><input id="fe" type="date" value="${esc(d.fecha)}" required></div><div><label for="ho">Hora</label><input id="ho" type="time" value="${esc(d.hora)}"></div></div><div class="fila"><button class="b">Guardar fecha</button>${d.fecha?`<button type="button" class="b t" data-sinfecha="${esc(id)}">Quitar fecha</button>`:''}</div>`}
  <div class="fila">${d.hecho?`<button type="button" class="b t" data-deshacer="${esc(id)}">Volver a pendientes</button>`:`<label class="b s">Hecho, con foto<input type="file" accept="image/*" id="hechoFoto" data-id="${esc(id)}"></label><button type="button" class="b t" data-hecho="${esc(id)}">Hecho, sin foto</button>`}</div></form>
  <div class="fila"><button class="b s" data-editar="${esc(id)}">Editar plan</button>${borrarBtn(id)}</div>${d.cred&&!d.foto?`<p class="sua" style="font-size:13px;margin-top:14px">Foto: ${safe(d.credurl)?`<a href="${esc(safe(d.credurl))}" target="_blank" rel="noopener" style="color:inherit">${esc(d.cred)}</a>`:esc(d.cred)}</p>`:''}`,'det')}
function editarPlan(id){const d=get(id)?.data||{},cs=[...new Set([...window.PLANES.map(p=>p.cat),d.cat].filter(Boolean))];
  const c=(k,t,v,ex='')=>`<div><label for="p-${k}">${t}</label><input id="p-${k}" value="${esc(v)}" ${ex}></div>`;
  abrir(`<h2>${id?'Editar plan':'Nuevo plan'}</h2><form id="fPlan" data-id="${esc(id)}" class="campos">${c('t','¿Qué hacemos?',d.t,'required maxlength="80"')}<div><label for="p-cat">Tipo de plan</label><select id="p-cat">${cs.map(x=>`<option ${x===d.cat?'selected':''}>${esc(x)}</option>`).join('')}</select></div>${c('dir','Dirección o lugar',d.dir,'placeholder="Ej.: Defensa 963, CABA"')}${c('zona','Barrio',d.zona)}${c('h','Horarios',d.h)}${c('go','Cómo llegar',d.go)}${c('web','Link',d.web,'type="url" placeholder="https://"')}<div><label for="p-notas">Notas</label><textarea id="p-notas">${esc(d.notas)}</textarea></div><div><label class="b s" for="p-foto" style="justify-self:start">Elegir foto del plan<input type="file" accept="image/*" id="p-foto"></label><span id="p-fn" class="mini"></span></div><button class="b">Guardar plan</button></form>`)}
function verCarta(id,ya){const x=get(id),d=x.data;
  if(x.author!==yo&&!d.abierta&&!ya)return abrir(`<h2>Abrir cuando ${esc(d.t)}</h2><p style="margin:12px 0 18px">¿Es el momento? Una vez que rompas el sello, queda abierta.</p><button class="b" data-romper="${esc(id)}">Romper el sello</button>`);
  abrir(`<h2>Abrir cuando ${esc(d.t)}</h2><p class="carta" style="margin:16px 0">${esc(d.x)}</p><p class="sua">${esc(x.author)}</p>${x.author===yo?`<p class="mini" style="margin:12px 0">${d.abierta?'Ya la abrieron.':'Todavía está cerrada.'}</p><div class="fila">${d.abierta?'':`<button class="b s" data-edcarta="${esc(id)}">Editar</button>`}${borrarBtn(id)}</div>`:''}`)}
function escribir(t,id=''){const d=get(id)?.data||{t};abrir(`<h2>Una carta</h2><form id="fCarta" data-id="${esc(id)}" class="campos"><div><label for="c-t">Abrir cuando...</label><input id="c-t" required maxlength="60" value="${esc(d.t)}" placeholder="me extrañes"></div><div><label for="c-x">Carta</label><textarea id="c-x" required style="min-height:220px">${esc(d.x)}</textarea></div><button class="b">Cerrar el sobre</button></form>`)}
const BORRADOR='Delfi:\n\nQuería tener un lugar que fuera solo nuestro, así que lo hice.\n\nAdentro están nuestras fotos, una lista larguísima de planes para hacer juntos y mucho espacio para todo lo que viene.\n\nEspero que te guste.\n\nJaco';
const intro=()=>get('intro')?.data.x||BORRADOR;
function opciones(){abrir(`<h2>Opciones</h2><div class="fila" style="margin:14px 0"><button class="b s" data-intro>Ver la introducción</button>${online?'<button class="b t" data-salir>Cerrar sesión</button>':'<button class="b s" data-cero>Repetir la sorpresa desde la contraseña</button><button class="b t" data-quien>Mirar como '+(yo==='Jaco'?'Delfi':'Jaco')+'</button>'}</div>${yo==='Jaco'?`<form id="fIntro" class="campos"><div><label for="i-x">Carta de la introducción</label><textarea id="i-x" required style="min-height:260px">${esc(intro())}</textarea></div><button class="b">Guardar carta</button></form><h3 style="margin:24px 0 8px">Canción de fondo</h3><div class="fila"><label class="b s">${cancion()?'Cambiar canción':'Elegir canción'}<input type="file" accept="audio/*,.mp3" id="subeMusica"></label>${get('musica')?borrarBtn('musica','Quitar canción'):''}</div>`:''}`)}

/* ---------- música de fondo ---------- */
const son=new Audio();son.loop=true;son.preload='auto';son.volume=.55;let sonP='',sonando=false;
const gusto=v=>{try{if(v!==undefined)localStorage.delfiMusica=v;return localStorage.delfiMusica!=='no'}catch{return true}};
const cancion=()=>get('musica')?.data.audio||C.musica||'';
function botonMusica(){const hay=!!cancion();document.querySelectorAll('[data-musica]').forEach(b=>{b.hidden=!hay;b.classList.toggle('on',sonando);b.setAttribute('aria-pressed',sonando);b.setAttribute('aria-label',sonando?'Apagar la música':'Prender la música');b.title=b.getAttribute('aria-label')})}
function prepararMusica(){const p=cancion();if(p!==sonP){son.pause();sonP=p;if(p)son.src=urls[p]||p;else son.removeAttribute('src')}botonMusica()}
/* los navegadores solo dejan sonar después de un toque: por eso arranca con uno */
async function sonar(){if(!sonP)return;try{await son.play()}catch(e){if(e.name!=='NotAllowedError'&&e.name!=='AbortError'){console.warn(e);if(sonP&&online){try{await st.links([sonP]);son.src=urls[sonP]}catch{}}aviso('No se pudo reproducir la canción. Probá de nuevo.')}}}
son.addEventListener('play',()=>{sonando=true;botonMusica()});son.addEventListener('pause',()=>{sonando=false;botonMusica()});
let volver=false;document.addEventListener('visibilitychange',()=>{if(document.hidden){volver=!son.paused;son.pause()}else if(volver)sonar()});
const notaBtn=c=>`<button type="button" class="ic mus ${c}" data-musica aria-label="Prender la música">${I('nota')}</button>`;

/* ---------- introducción ---------- */
function presentar(){return new Promise(listo=>{const el=$('#intro'),quieto=matchMedia('(prefers-reduced-motion:reduce)').matches;let vivo=1;const T=(f,ms)=>setTimeout(()=>vivo&&f(),quieto?0:ms);
  const fin=()=>{if(!vivo)return;vivo=0;el.classList.add('fin');setTimeout(()=>{el.hidden=true;el.classList.remove('fin');el.innerHTML='';listo()},quieto?0:900)};
  el.hidden=false;el.innerHTML=`${lluvia()}${notaBtn('ni')}<button class="salta">Saltar</button><div class="esc"><button class="gs" aria-label="Abrir el sobre para Delfi"><i class="fon"></i><i class="hoja"></i><i class="fre"></i><i class="sol"></i><b class="lac">D</b><span class="par2">Para Delfi</span></button><p>Tocá el sello</p></div>`;
  botonMusica();$('.salta',el).onclick=fin;const gs=$('.gs',el);
  gs.onclick=()=>{gs.onclick=null;if(gusto())sonar();gs.classList.add('ab');T(()=>{$('.esc',el).classList.add('no');T(carta,600)},1900)};
  const carta=()=>{$('.esc',el).outerHTML=`<div class="esc"><div class="papel"><p class="carta" aria-hidden="true"></p><img class="firma" src="img/nosotros.png" alt=""><button class="b">Seguir</button></div></div>`;
    const p=$('.carta',el),b=$('.papel .b',el),t=[...intro()];p.setAttribute('aria-label',intro());p.removeAttribute('aria-hidden');let i=0;
    const seguir=()=>{const f=de('foto');$('.esc',el).classList.add('no');T(()=>f.length?mesa(f):fin(),700)};b.onclick=seguir;const fi=$('.firma',el),ver=()=>{b.style.opacity=1;fi.style.opacity=1;b.scrollIntoView({block:'nearest'})};b.style.opacity=quieto?1:0;
    const todo=()=>{i=t.length;p.textContent=intro();ver()};p.onclick=todo;if(quieto)return todo();
    (function w(){if(!vivo||i>=t.length){if(vivo)ver();return}p.textContent+=t[i++];{const pa=$('.papel',el),fondo=p.offsetTop+p.offsetHeight;if(fondo>pa.scrollTop+pa.clientHeight-30)pa.scrollTop=fondo-pa.clientHeight+30}setTimeout(w,/[.:,\n]/.test(t[i-1])?210:42)})()};
  const mesa=f=>{const s=f.slice(-10),W=Math.min(innerWidth,900)*.27,H=innerHeight*.27,P=[[-1,-1],[1,-.9],[-.9,.75],[1,.8],[0,-.1],[-1,-.1],[1,0],[0,-1.1],[0,.95],[0,-.05]];
    $('.esc',el).outerHTML=`<div class="esc mesa">${s.map((x,i)=>{const q=i===s.length-1?P[9]:P[i];return `<div class="pola" style="--x:${q[0]*W|0}px;--y:${q[1]*H|0}px;--r:${(i%2?1:-1)*(4+i%4*2)}deg;animation-delay:${quieto?0:i*.45}s"><img src="${src(x.data.foto)}" alt=""></div>`}).join('')}${['melon','guitarra','charly','mate','castillo','panuelo2','barrita'].map((k,i)=>`<img class="cae m${i}" src="img/calcos/${k}.png" alt="" style="animation-delay:${quieto?0:s.length*.45+i*.14}s">`).join('')}<button class="b" style="animation-delay:${quieto?0:s.length*.45+1.5}s">Entrar a nuestro álbum</button></div>`;$('.mesa .b',el).onclick=fin}})}

/* ---------- eventos ---------- */
document.addEventListener('click',e=>{const b=e.target.closest('button,a');if(e.target===dlg)return cerrar();if(!b)return;const d=b.dataset,h=k=>k in d;
  if(b.id==='menu')return opciones();if(h('musica')){if(son.paused){gusto('si');sonar()}else{gusto('no');son.pause()}return}if(h('calco'))return tocar(b);if(h('cerrar'))return cerrar();
  if(h('borrar')){if(!d.seguro){d.seguro=1;b.textContent='¿Seguro? Tocá otra vez';setTimeout(()=>{delete d.seguro;if(b.isConnected)b.textContent='Borrar'},3500);return}return intentar(async()=>{await sacar(d.borrar);cerrar();pintar();if(d.borrar==='musica')prepararMusica();aviso('Borrado')},b)}
  if(h('foto'))verFoto(d.foto);else if(h('plan'))verPlan(d.plan);else if(h('editar'))editarPlan(d.editar);else if(h('carta'))verCarta(d.carta);else if(h('nueva'))escribir(d.nueva);else if(h('edcarta'))escribir('',d.edcarta);
  else if(h('cat')){cat=d.cat;document.querySelectorAll('[data-cat]').forEach(x=>x.setAttribute('aria-pressed',x===b));listaPlanes()}
  else if(h('mes')){const q=new Date(mes[0],mes[1]+ +d.mes,1);mes=[q.getFullYear(),q.getMonth()];pintar()}else if(h('anio')){mes[0]+=+d.anio;pintar()}else if(h('irmes')){mes[1]=+d.irmes;pintar(1)}
  else if(h('dia')){const q=de('plan').filter(x=>x.data.fecha===d.dia);if(q.length===1)verPlan(q[0].id);else abrir(`<h2>${lindo(d.dia)}</h2><div class="lista">${q.map(x=>`<button data-plan="${esc(x.id)}">${esc(x.data.t)}</button>`).join('')}</div>`)}
  else if(h('azar'))ruleta();
  else if(h('copa'))intentar(async()=>{await poner('plan',{copa:yo},d.copa);verPlan(d.copa);pintar()},b);
  else if(h('sinfecha'))intentar(async()=>{await poner('plan',{fecha:'',hora:'',copa:'',fechaPor:''},d.sinfecha);verPlan(d.sinfecha);pintar()},b);
  else if(h('hecho'))intentar(async()=>{await poner('plan',{hecho:true},d.hecho);cerrar();pintar();aviso('¡Un plan menos!')},b);
  else if(h('deshacer'))intentar(async()=>{await poner('plan',{hecho:false},d.deshacer);verPlan(d.deshacer);pintar()},b);
  else if(h('romper'))intentar(async()=>{await poner('carta',{abierta:new Date().toISOString()},d.romper);verCarta(d.romper,1);pintar()},b);
  else if(h('preparar'))intentar(async()=>{await sembrar();pintar();aviso('Planes cargados')},b);
  else if(h('intro')){cerrar();presentar()}else if(h('quien')){yo=yo==='Jaco'?'Delfi':'Jaco';cerrar();pintar();aviso('Ahora lo ves como '+yo)}
  else if(h('cero')){try{delete localStorage.delfiVisto}catch{}cerrar();son.pause();son.currentTime=0;$('#lp').value='';$('#app').hidden=true;$('#login').hidden=false}
  else if(h('salir'))son.pause(),sb.auth.signOut().finally(()=>location.reload())});
document.addEventListener('submit',e=>{const f=e.target,b=$('button.b:not([type=button])',f),v=i=>$('#'+i).value.trim(),id=f.dataset.id;e.preventDefault();
  if(f.id==='fLogin')return entrar(b);
  intentar(async()=>{
   if(f.id==='fFrase'){await poner(get(id).kind,{frase:v('frase')},id);cerrar();pintar()}
   if(f.id==='fFecha'){if(!v('fe'))return;await poner('plan',{fecha:v('fe'),hora:v('ho'),fechaPor:yo,copa:''},id);verPlan(id);pintar();aviso('Ya está en el calendario')}
   if(f.id==='fCarta'){await poner('carta',{t:v('c-t'),x:v('c-x')},id||undefined);cerrar();pintar()}
   if(f.id==='fIntro'){await poner('intro',{x:v('i-x')},'intro');cerrar();aviso('Carta guardada')}
   if(f.id==='fPlan'){const o=get(id)?.data,n={};for(const k of['t','cat','dir','zona','h','go','web','notas'])n[k]=v('p-'+k);if(!o||o.dir!==n.dir){n.q=n.dir;if(n.dir)n.buscar=''}const a=$('#p-foto').files[0];if(a)n.foto=await subir(a);const x=await poner('plan',n,id||undefined);pintar();verPlan(x.id)}
  },b)});
document.addEventListener('input',e=>{if(e.target.id==='busca'){busca=e.target.value;listaPlanes()}});
document.addEventListener('change',e=>{const t=e.target,fs=[...(t.files||[])];if(!fs.length)return;
  if(t.id==='p-foto')return void($('#p-fn').textContent=fs[0].name);
  intentar(async()=>{aviso('Subiendo...');
   if(t.id==='subeFotos'){let n=0;try{for(const f of fs){await poner('foto',{foto:await subir(f)});n++;aviso(`Subiendo ${n} de ${fs.length}`)}}finally{pintar()}aviso('¡Listas!')}
   if(t.id==='subeMusica'){const f=fs[0];if(!/\.mp3$/i.test(f.name)&&!/audio\/(mpeg|mp3|mp4|x-m4a)/.test(f.type))return aviso('Elegí un archivo MP3');if(f.size>45e6)return aviso('Es muy pesada: tiene que ser de menos de 45 MB');await poner('musica',{audio:await st.upload(f.type.startsWith('audio/')?f:new Blob([f],{type:'audio/mpeg'}))},'musica');prepararMusica();cerrar();aviso('¡Canción lista!')}
   if(t.id==='subeMes'){await poner('mes',{foto:await subir(fs[0])},'mes-'+ym());pintar();aviso('Foto del mes guardada')}
   if(t.id==='hechoFoto'){const id=t.dataset.id,x=get(id);await poner('foto',{foto:await subir(fs[0]),frase:x.data.t});await poner('plan',{hecho:true},id);cerrar();pintar();aviso('¡Hecho! La foto ya está en el collage')}
  },t)});
const planItem=(p,i)=>{const{id,...d}=p;return{id:'plan-'+id,kind:'plan',data:{...d,orden:i},author:'Jaco',created_at:new Date().toISOString()}};
async function sembrar(){const n=window.PLANES.map(planItem);await st.put(n);items=[...items,...n];if(!online)await local.save()}

/* ---------- arranque ---------- */
$('#menu').innerHTML=I('menu');$('#menu').insertAdjacentHTML('beforebegin',notaBtn(''));$('header').insertAdjacentHTML('beforeend',luces());
$('#login').insertAdjacentHTML('afterbegin',luces()+lluvia()+['melon','guitarra','rosa','mate','barrita','panuelo1',NAVI?'pino':'castillo','charly'].map((k,i)=>`<img class="lc l${i}" src="img/calcos/${k}.png" alt="">`).join(''));
const pausa=ms=>new Promise(r=>setTimeout(r,ms));
/* la sorpresa aparece una vez por dispositivo */
const claveVisto=()=>online?'delfiVisto-'+yo:'delfiVisto';
const visto=()=>{try{return !!localStorage[claveVisto()]}catch{return false}};
async function mostrar(){await cargar();if(!online&&!de('plan').length)await sembrar();
  const v=visto(),lg=$('#login');pintar();prepararMusica();
  if(v&&gusto())document.addEventListener('click',e=>{if(!e.target.closest?.('[data-musica]')&&gusto()&&son.paused)sonar()},{once:true});
  if(!v&&!lg.hidden&&!matchMedia('(prefers-reduced-motion:reduce)').matches){document.activeElement?.blur();lg.classList.add('abre');await pausa(1900)}
  const fin=v?null:presentar();lg.hidden=true;lg.classList.remove('abre');$('#app').hidden=false;
  if(fin){await fin;try{localStorage[claveVisto()]=1}catch{}}}
async function quien(){const{data:{session:s}}=await sb.auth.getSession();if(!s)return false;const m=ok(await sb.from('miembros').select('nombre').eq('user_id',s.user.id).maybeSingle());if(!m){await sb.auth.signOut();throw Error('sin permiso')}yo=m.nombre;return true}
/* una sola contraseña: se prueba con cada cuenta, primero la de ella */
async function entrar(b){const le=$('#le'),pw=$('#lp').value;le.textContent='';b.disabled=true;
  try{if(!online){if(C.prueba&&fecha(pw)!==C.prueba){le.textContent='Mmm, esa no es. Probá de nuevo.';return}return await mostrar()}
    let r;for(const u of['delfi','jaco']){r=await sb.auth.signInWithPassword({email:u+'@'+C.dominio,password:u==='delfi'?fecha(pw):pw});if(!r.error||r.error.status!==400)break}
    if(r.error){le.textContent=r.error.status===400?'Mmm, esa no es. Probá de nuevo.':'No se pudo entrar. Probá de nuevo en un rato.';return}
    await quien();await mostrar()}catch(e){console.error(e);le.textContent='No se pudo abrir el álbum. Revisá la conexión.'}finally{b.disabled=false}}
$('#pista').textContent=C.pista?'Pista: '+C.pista:'';
/* si escribe la fecha como 2/10/26 o 02-10-2026, también vale */
function fecha(t){const m=t.trim().match(/^(\d{1,2})[\/.\- ](\d{1,2})[\/.\- ](?:20)?(\d{2})$/)||t.trim().match(/^(\d{2})(\d{2})20(\d{2})$/);return m?p2(m[1])+p2(m[2])+m[3]:t.trim()}
(async()=>{if(!online){if(visto())return mostrar();$('#login').hidden=false;return}
  try{await new Promise((a,z)=>{const e=document.createElement('script');e.src='supabase.js';e.onload=a;e.onerror=z;document.head.append(e)});sb=window.supabase.createClient(C.url,C.clave);if(await quien())await mostrar();else $('#login').hidden=false}catch(e){console.error(e);$('#login').hidden=false;$('#le').textContent='No se pudo conectar. Recargá la página.'}
  const ref=async()=>{if($('#app').hidden||dlg.open||!$('#intro').hidden||document.hidden||/INPUT|TEXTAREA/.test(document.activeElement?.tagName))return;try{const a=JSON.stringify(items);await cargar();if(JSON.stringify(items)!==a){pintar();prepararMusica()}}catch(e){console.error(e)}};
  setInterval(ref,30000);addEventListener('focus',ref);setInterval(()=>{urls={}},72e6)})();
}

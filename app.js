{
const $=(s,r=document)=>r.querySelector(s), C=window.CONFIG||{}, online=!!(C.url&&C.clave);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const p2=n=>String(n).padStart(2,'0'), ymd=(d=new Date())=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
const dia=s=>{const[a,m,d]=s.split('-').map(Number);return new Date(a,m-1,d)};
const lindo=s=>dia(s).toLocaleDateString('es-AR',{weekday:'long',day:'numeric',month:'long'});
const MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const giro=id=>{let h=0;for(const c of id)h=(h*31+c.charCodeAt(0))|0;return ((Math.abs(h)%50)/10-2.5).toFixed(1)+'deg'};
const D={collage:'M4 5h9v11H4zM13 8l7 2-3 10-9-3',cal:'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',plan:'M12 21c5-6 7-8 7-11a7 7 0 0 0-14 0c0 3 2 5 7 11ZM12 7.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5Z',carta:'M3 6h18v12H3zM3 7l9 6 9-6',cam:'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7Z',msj:'M4 5h16v11H11l-5 4v-4H4z',mas:'M12 5v14M5 12h14',x:'M6 6l12 12M18 6L6 18',izq:'M15 5l-7 7 7 7',der:'M9 5l7 7-7 7',nota:'M9 18V6l10-2v12M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0ZM19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0Z',menu:'M5 7h14M5 12h14M5 17h14'};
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
const rutas=()=>items.flatMap(x=>[x.data.foto,x.data.foto2,x.data.audio]).filter(p=>p&&!urls[p]);
async function cargar(){items=await st.all();await st.links([...new Set(rutas())])}
async function poner(kind,data,id=uid()){
  const v=get(id),n={id,kind,data:{...v?.data,...data},author:v?.author||yo,created_at:v?.created_at||new Date().toISOString()};
  const antes=items;items=v?items.map(x=>x.id===id?n:x):[...items,n];
  try{await st.put([n])}catch(e){items=antes;throw e}
  const nl=[n.data.foto,n.data.foto2,n.data.audio].filter(p=>p&&!urls[p]);if(nl.length)await st.links(nl);return n}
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
const SEC=[['collage','Collage','collage'],['calendario','Calendario','cal'],['bereal','BeReal','cam'],['planes','Planes','plan'],['cartas','Cartas','carta']];
const hoy=new Date();let mes=[hoy.getFullYear(),hoy.getMonth()],cat='Todos',busca='';
const ym=(a=mes[0],m=mes[1])=>`${a}-${p2(m+1)}`;
const agenda=()=>de('plan').filter(x=>x.data.fecha&&!x.data.hecho).sort((a,b)=>(a.data.fecha+(a.data.hora||'')).localeCompare(b.data.fecha+(b.data.hora||'')));
const cuando=x=>lindo(x.data.fecha)+(x.data.hora?` a las ${esc(x.data.hora)}`:'');
const estado=x=>x.data.hecho?'Hecho':x.data.fecha?cuando(x):'Sin fecha todavía';
const fotoPlan=x=>{const d=x.data,s=d.foto?urls[d.foto]:d.img;return `<div class="fp">${I('plan')}${s?`<img src="${esc(s)}" alt="" loading="lazy" onerror="this.remove()">`:''}</div>`};
const mapa=q=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);
const ir=q=>'https://www.google.com/maps/dir/?api=1&travelmode=transit&destination='+encodeURIComponent(q);
const flor=`<svg class="flor" viewBox="0 0 190 260" aria-hidden="true"><path d="M150 0C130 90 90 150 40 230M138 50C110 50 90 40 78 22M122 96c26 8 40 24 46 46M96 146c-28-4-46-18-54-38M72 184c22 6 34 18 40 36"/>${[[78,22],[168,142],[42,108],[112,220],[40,232]].map(([x,y])=>[0,72,144,216,288].map(a=>`<ellipse class="p" cx="${x}" cy="${y-9}" rx="6" ry="10" transform="rotate(${a} ${x} ${y})"/>`).join('')).join('')}</svg>`;
/* ---------- cuenta regresiva para volver a vernos: el día del reencuentro festeja y al otro día desaparece sola ---------- */
const hoyAR=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Argentina/Buenos_Aires'});
const fechaVuelta=()=>get('reencuentro')?.data.fecha||C.vuelta||'';
const diasHasta=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
const faltaTxt=()=>{const t=Math.max(0,Math.floor((Date.parse(fechaVuelta()+'T00:00:00-03:00')-Date.now())/1000)),u=(n,x)=>`${n} ${x}${n===1?'':'s'}`;return `${u(Math.floor(t/3600),'hora')}, ${u(Math.floor(t/60)%60,'minuto')} y ${u(t%60,'segundo')}`};
let vueltaDias=null;
function vuelta(){const f=fechaVuelta(),n=f?diasHasta(hoyAR(),f):-1;vueltaDias=n;if(n<0)return '';
  if(!n)return `<section class="vta hoy"><h2>¡Hoy nos volvemos a ver!</h2><p>Se terminó la espera.</p>${cal('corazon')}</section>`;
  const t=diasHasta(C.partida||'2026-12-29',f),p=Math.min(94,Math.max(6,100-n/Math.max(t,n)*100));
  return `<section class="vta"><h2>Para volver a vernos ${n===1?'falta':'faltan'}</h2><p class="num"><b>${n}</b> ${n===1?'día':'días'}</p><p class="seg" id="faltan" aria-hidden="true">${faltaTxt()}</p><div class="ruta" aria-hidden="true"><span>Europa</span><i><svg viewBox="0 0 24 24" style="left:${p.toFixed(1)}%"><path d="M22 12c0-1-1-1.500-2-1.500h-5L9 2H7l3 8.500H5L3 8H1.500l1 4-1 4H3l2-2.500h5L7 22h2l6-8.500h5c1 0 2-.5 2-1.500Z"/></svg></i><span>Casa</span></div><p class="cdo">${lindo(f)}</p></section>`}
setInterval(()=>{const e=$('#faltan');if(e)e.textContent=faltaTxt();if(vueltaDias!==null&&vueltaDias>=0&&vista()==='inicio'&&!dlg.open&&!$('#app').hidden&&diasHasta(hoyAR(),fechaVuelta())!==vueltaDias)pintar()},1000);
const V={
 inicio(){const f=de('foto'),ps=f.slice(-5),pr=agenda().find(x=>x.data.fecha>=ymd()),c=de('carta').filter(x=>x.author!==yo&&!x.data.abierta),hr=de('real').filter(x=>x.data.dia===momento().dia),ella=hr.some(x=>x.author!==yo),yoR=hr.some(x=>x.author===yo),tr=ella&&!yoR?`${otra()} ya mandó la suya. ¡Te toca!`:ella?'Hoy ya se mandaron los dos.':yoR?`Mandaste la tuya. Falta ${otra()}.`:'Una foto de lo que están haciendo, todos los días.';
  return `<section class="tapa">${flor}<div class="in"><div><h1>Nuestro álbum</h1><p>Un lugar solo para nosotros dos.</p></div>${ps.length?`<div class="pila">${ps.map(x=>pola(x)).join('')}${cal('melon','p1')}${cal('guitarra','p2')}${cal('charly','p3')}${cal(NAVI?'muerdago':'corazon','p4')}</div>`:''}</div></section>${vuelta()}
  <section class="sec"><div class="tres">
  <div class="nota"><h2>Próximo plan</h2>${pr?`<h3>${esc(pr.data.t)}</h3><p>${cuando(pr)}</p><button class="b s" data-plan="${esc(pr.id)}">Ver el plan</button>`:`<p>Todavía no le pusieron fecha a ninguno. ¿Y si elige la suerte?</p><button class="b s" data-azar>Ruleta de planes</button>`}</div>
  <div class="nota"><h2>BeReal</h2><p>${tr}</p><a class="b s" href="#bereal">Ver el BeReal</a></div>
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
function opciones(){abrir(`<h2>Opciones</h2><div class="fila" style="margin:14px 0"><button class="b s" data-intro>Ver la introducción</button>${online?'<button class="b s" data-quienes>Este celular es de '+yo+'. Cambiar</button><button class="b t" data-salir>Cerrar sesión</button>':'<button class="b s" data-cero>Repetir la sorpresa desde la contraseña</button><button class="b t" data-quien>Mirar como '+(yo==='Jaco'?'Delfi':'Jaco')+'</button>'}</div><p style="margin-bottom:20px"><label for="o-vta">Día en que nos volvemos a ver</label><input type="date" id="o-vta" value="${esc(fechaVuelta())}"></p>${yo==='Jaco'?`<form id="fIntro" class="campos"><div><label for="i-x">Carta de la introducción</label><textarea id="i-x" required style="min-height:260px">${esc(intro())}</textarea></div><button class="b">Guardar carta</button></form><h3 style="margin:24px 0 8px">Canción de fondo</h3><div class="fila"><label class="b s">${cancion()?'Cambiar canción':'Elegir canción'}<input type="file" accept="audio/*,.mp3" id="subeMusica"></label>${get('musica')?borrarBtn('musica','Quitar canción'):''}</div>`:''}`)}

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
  if(b.id==='menu')return opciones();if(h('actualizar'))return void actualizar(b);if(clicReal(b,d,h))return;if(h('soy'))return void soy(d.soy);if(h('quienes'))return preguntarQuien();if(h('musica')){if(son.paused){gusto('si');sonar()}else{gusto('no');son.pause()}return}if(h('calco'))return tocar(b);if(h('cerrar'))return cerrar();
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
  else if(h('salir'))son.pause(),bajaAvisos().then(()=>{try{delete localStorage.delfiQuien}catch{}return sb.auth.signOut()}).finally(()=>location.reload())});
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

/* ---------- BeReal de a dos ---------- */
const TZ_AR='America/Argentina/Buenos_Aires',TZ_EU='Europe/Madrid',mia=Intl.DateTimeFormat().resolvedOptions().timeZone;
const hs=(f,tz)=>new Date(f).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:tz});
const otra=()=>yo==='Jaco'?'Delfi':'Jaco';
/* el momento dura desde un aviso hasta el siguiente */
function momento(){const a=de('aviso').sort((x,y)=>x.id.localeCompare(y.id)).at(-1);
  if(a&&Date.now()-new Date(a.created_at)<26*36e5)return{dia:a.id.slice(6),desde:new Date(a.created_at).getTime()};
  return{dia:new Date().toLocaleDateString('en-CA',{timeZone:TZ_AR}),desde:0}}
const horaAviso=()=>+(get('bereal-hora')?.data.hora??15);
const enEuropa=h=>{const d=new Date();d.setUTCHours(h+3,0,0,0);return +hs(d,TZ_EU).slice(0,2)};
const tarde=m=>m==null?'':m<1?'A tiempo':m<60?`${m} min tarde`:`${Math.floor(m/60)} h tarde`;
const EMO=['❤️','😍','😂','🥹','🔥'];
function tarjetaReal(x,tapada){const d=x.data,suya=x.author!==yo,h=hs(x.created_at),h2=d.tz&&d.tz!==mia?` · ${hs(x.created_at,d.tz)} allá`:'';
  return `<article class="rl ${tapada?'tapada':''}"><header><b>${esc(x.author)}</b><span>${h}${h2}${d.tarde!=null?` · ${tarde(d.tarde)}`:''}</span></header>
  <div class="rf"><img class="g" src="${src(d.foto)}" alt="${tapada?'Foto tapada':'BeReal de '+esc(x.author)}">${d.foto2?`<button class="ch" data-voltear aria-label="Intercambiar las fotos" ${tapada?'disabled':''}><img src="${src(d.foto2)}" alt=""></button>`:''}${tapada?`<div class="velo"><p>Sacá la tuya para ver la de ${esc(x.author)}</p><button class="rb" data-camara>Sacar mi foto</button></div>`:''}</div>
  ${tapada?'':`${d.frase?`<p class="fr">${esc(d.frase)}</p>`:''}<footer>${suya?EMO.map(e=>`<button data-emo="${e}" data-de="${esc(x.id)}" aria-pressed="${d.r===e}" aria-label="Reaccionar ${e}">${e}</button>`).join(''):`${d.r?`<span class="rr">${esc(d.r)} de ${otra()}</span>`:'<span></span>'}<button class="bo" data-borrar="${esc(x.id)}">Borrar</button>`}</footer>`}</article>`}
V.bereal=()=>{const m=momento(),T=de('real'),hoyT=T.filter(x=>x.data.dia===m.dia),mias=hoyT.filter(x=>x.author===yo),suyas=hoyT.filter(x=>x.author!==yo),viejas=T.filter(x=>x.data.dia!==m.dia),o=otra();
  const dias=[...new Set(viejas.map(x=>x.data.dia))].sort().reverse(),orden=a=>[...a].reverse();
  return `<section class="real"><div class="rt"><h1>BeReal</h1><p>${m.desde?`El aviso de hoy llegó a las ${hs(m.desde)}`:`Hoy el aviso llega entre las ${horaTxt()}`}</p><p class="cuenta" id="cuentaReal" role="timer"></p>
  <button class="rb gr" data-camara>${I('cam')}${mias.length?'Sacar otra':'Sacar mi BeReal'}</button></div>${panelAvisos()}
  <div class="rg">${suyas.length?orden(suyas).map(x=>tarjetaReal(x,!mias.length)).join(''):`<div class="rl nada"><p>${o} todavía no mandó la suya.</p></div>`}${orden(mias).map(x=>tarjetaReal(x)).join('')}</div>
  ${dias.length?`<h2>Días anteriores</h2><div class="rd">${dias.map(d=>{const f=viejas.filter(x=>x.data.dia===d);return `<button data-diareal="${esc(d)}"><span class="par">${['Delfi','Jaco'].map(q=>{const z=f.find(x=>x.author===q);return z?`<img src="${src(z.data.foto)}" alt="${q}" loading="lazy">`:'<i></i>'}).join('')}</span>${dia(d).toLocaleDateString('es-AR',{day:'numeric',month:'short'})}</button>`}).join('')}</div>`:''}
  <details class="ra"><summary>Horario del aviso</summary><label for="r-hora">Llega una vez por día, a los dos en el mismo instante, en un minuto sorpresa dentro de esta hora:</label><select id="r-hora">${Array.from({length:15},(_,i)=>i+8).map(h=>`<option value="${h}" ${h===horaAviso()?'selected':''}>${h} a ${h+1} h en Argentina, ${enEuropa(h)} a ${(enEuropa(h)+1)%24} h en Europa</option>`).join('')}</select><p>La hora de Europa es la de España, Francia, Italia y Alemania.</p></details></section>`};
const horaTxt=()=>{const d=new Date();d.setUTCHours(horaAviso()+3,0,0,0);const a=+hs(d).slice(0,2);return `${a} y las ${(a+1)%24} h`};
setInterval(()=>{const e=$('#cuentaReal');if(!e)return;const m=momento(),r=m.desde+12e4-Date.now(),t=m.desde&&r>0&&!de('real').some(x=>x.author===yo&&x.data.dia===m.dia)?`Te quedan ${Math.floor(r/6e4)}:${p2(Math.floor(r/1e3)%60)}`:'';if(e.textContent!==t)e.textContent=t},500);

/* --- avisos al celular --- */
const esIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const instalada=()=>matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;
const puedePush=()=>online&&'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
let avisosOn=false,panelMsg='';
function panelAvisos(){if(!online)return'';
  if(avisosOn)return `<div class="rp ok"><p>Avisos activados en este celular</p><button data-probar>Probar</button></div>`;
  if(!puedePush())return `<div class="rp">${esIOS&&!instalada()?'<p><b>Para que te lleguen los avisos en iPhone:</b> tocá Compartir en Safari, después "Agregar a inicio", y abrí la app desde ese ícono. Ahí te aparece el botón para activarlos.</p>':'<p>Este navegador no permite avisos. En Android usá Chrome; en iPhone, la app agregada a inicio.</p>'}</div>`;
  if(Notification.permission==='denied')return '<div class="rp"><p>Los avisos están bloqueados. Activalos en los ajustes de notificaciones del celular.</p></div>';
  return `<div class="rp"><p>${esc(panelMsg||'Activá los avisos para enterarte cuando sea la hora o cuando '+otra()+' mande la suya.')}</p><button data-avisos>Activar avisos</button></div>`}
const llamar=async(accion,mas)=>{const{data,error}=await sb.functions.invoke(C.funcion||'avisos',{body:{accion,quien:yo,...mas}});if(error)throw error;return data};
const deB64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const aB64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
async function anotar(){const r=await navigator.serviceWorker.ready,{clave}=await llamar('clave');let s=await r.pushManager.getSubscription();
  if(s&&s.options.applicationServerKey&&aB64(s.options.applicationServerKey)!==clave){await s.unsubscribe();s=null}
  s??=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:deB64(clave)});
  const id='push-'+aB64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s.endpoint))).slice(0,24),v=get(id);
  if(v?.data.de!==yo)await poner('push',{de:yo,sub:s.toJSON()},id);avisosOn=true}
/* al abrir la app, si todavía no eligieron, ofrece activar los avisos (si dicen "ahora no", vuelve a preguntar al otro día) */
function ofrecerAvisos(){let t=0;try{t=+localStorage.delfiAvisosDespues||0}catch{}
  if(!puedePush()||(esIOS&&!instalada())||Notification.permission!=='default'||Date.now()<t||dlg.open)return;
  abrir(`<div class="oa">${I('cam')}<h2>Activá las notificaciones</h2><p>Una vez por día te avisa que es la hora del BeReal, y también cuando ${otra()} te manda su foto.</p><button class="b" data-avisos>Activar notificaciones</button><button class="b t" data-despues>Ahora no</button></div>`)}
async function activarAvisos(){const p=await Notification.requestPermission();cerrar();if(p!=='granted'){panelMsg='No diste permiso para los avisos. Tocá de nuevo para activarlos.';return pintar()}
  try{await anotar();aviso('¡Avisos activados!')}catch(e){console.error(e);panelMsg='Ya diste el permiso, pero no se pudo terminar de activar. Tocá para probar de nuevo.';aviso('No se pudieron activar los avisos. Probá de nuevo desde BeReal.')}pintar()}
async function iniciarAvisos(){if(!online||faltaQuien()||!('serviceWorker'in navigator))return;try{await navigator.serviceWorker.register('sw.js');if(puedePush()&&Notification.permission==='granted'){await anotar();if(vista()==='bereal'&&!dlg.open)pintar()}}catch(e){console.error(e)}}
async function bajaAvisos(){try{const r=await navigator.serviceWorker?.getRegistration(),s=await r?.pushManager?.getSubscription();if(s){const id='push-'+aB64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s.endpoint))).slice(0,24);if(get(id))await sacar(id);await s.unsubscribe()}}catch(e){console.error(e)}}

/* --- cámara: las dos juntas si el celular deja (Android); si no, una y enseguida la otra (iPhone) --- */
let cam=null;
const pedir=f=>navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:f},width:{ideal:1920},height:{ideal:1440}}});
const cortar=s=>s?.getTracks().forEach(t=>t.stop());
const espera=(p,ms)=>Promise.race([p,new Promise((_,z)=>setTimeout(()=>z(Error('tardó')),ms))]);
async function ver(v,s){v.srcObject=s;v.muted=true;await v.play().catch(()=>{});await espera(new Promise(r=>{const m=()=>v.videoWidth&&v.readyState>1?r():setTimeout(m,40);m()}),6000)}
const avanza=async v=>{const a=v.currentTime;await pausa(350);return v.currentTime>a&&!v.srcObject.getVideoTracks()[0].muted&&v.srcObject.active};
function foto(v){const w=v.videoWidth,h=v.videoHeight,R=3/4,sw=Math.min(w,h*R),sh=sw/R,k=Math.min(1,1200/sw),c=document.createElement('canvas');c.width=Math.round(sw*k);c.height=Math.round(sh*k);c.getContext('2d').drawImage(v,(w-sw)/2,(h-sh)/2,sw,sh,0,0,c.width,c.height);
  return new Promise((a,z)=>c.toBlob(b=>b?a(b):z(Error('No pude sacar la foto.')),'image/jpeg',.86))}
const contrario=f=>f==='user'?'environment':'user';
function cerrarCam(){if(!cam)return;cortar(cam.s1);cortar(cam.s2);cam.urls.forEach(u=>URL.revokeObjectURL(u));cam=null}
dlg.addEventListener('close',cerrarCam);
async function camara(modo){cerrarCam();const c=cam={f:modo?.f||'environment',dos:modo?.dos??true,urls:[],ocupada:1};
  abrir(`<h2 class="oc">Sacar BeReal</h2><div class="rf vivo"><video class="g" playsinline muted autoplay></video><video class="ch" playsinline muted autoplay hidden></video><p class="ay" role="status">Abriendo la cámara...</p></div>
  <div class="cb"><button data-dos aria-pressed="${c.dos}">${c.dos?'2 cámaras':'1 cámara'}</button><button class="dis" data-disparo aria-label="Sacar la foto" disabled></button><button data-girar aria-label="Cambiar entre cámara trasera y frontal">Girar</button></div>`,'cam');
  const v=$('video.g',dlg),w=$('video.ch',dlg),ay=$('.ay',dlg),sigo=()=>cam===c;
  if(!navigator.mediaDevices?.getUserMedia)return sinCamara('Este navegador no deja usar la cámara desde acá.');
  try{const s=await pedir(c.f);if(!sigo())return cortar(s);c.s1=s;v.classList.toggle('esp',c.f==='user');await ver(v,s);if(!sigo())return}
  catch(e){console.error(e);if(sigo())sinCamara(e.name==='NotAllowedError'?'No diste permiso para usar la cámara. Podés darlo en los ajustes del celular o sacar las fotos así:':'No se pudo abrir la cámara. Podés sacar las fotos así:');return}
  let juntas='';try{juntas=localStorage.delfiJuntas||''}catch{}
  if(c.dos&&/Android/.test(navigator.userAgent)&&juntas!=='no'){let bien=false;
    try{const q=pedir(contrario(c.f));q.then(s=>{if(!sigo()||c.s2===null)cortar(s)},()=>{});const s=await espera(q,3500);if(!sigo())return;c.s2=s;const id=x=>x.getVideoTracks()[0].getSettings().deviceId;if(id(s)!==id(c.s1)){w.classList.toggle('esp',c.f==='environment');w.hidden=false;await ver(w,s);bien=await avanza(v)&&await avanza(w)}}catch(e){console.warn(e)}
    if(!sigo())return;
    if(!bien){cortar(c.s2);c.s2=null;w.hidden=true;w.srcObject=null;try{localStorage.delfiJuntas='no'}catch{}if(!await avanza(v)){cortar(c.s1);try{const s=await pedir(c.f);if(!sigo())return cortar(s);c.s1=s;await ver(v,s)}catch{if(sigo())sinCamara('No se pudo abrir la cámara. Podés sacar las fotos así:');return}}}}
  if(!sigo())return;ay.textContent=!c.dos?'':c.s2?'Las dos cámaras a la vez':`Primero ${c.f==='user'?'la selfie':'lo que ves'}, y enseguida ${c.f==='user'?'lo que ves':'tu selfie'}`;c.ocupada=0;$('.dis',dlg).disabled=false}
async function disparo(){const c=cam;if(!c||c.ocupada)return;c.ocupada=1;dlg.querySelectorAll('.cb button').forEach(b=>b.disabled=true);const v=$('video.g',dlg),w=$('video.ch',dlg),ay=$('.ay',dlg),marco=$('.rf',dlg);
  const flash=()=>{marco.classList.remove('fl');void marco.offsetWidth;marco.classList.add('fl')};
  try{let a,b=null;const cuando=Date.now();flash();
    if(c.s2)[a,b]=await Promise.all([foto(v),foto(w)]);
    else{a=await foto(v);if(c.dos){const f2=contrario(c.f),u=URL.createObjectURL(a);c.urls.push(u);marco.insertAdjacentHTML('beforeend',`<img class="ch" src="${u}" alt="">`);ay.textContent=f2==='user'?'¡Ahora vos! Quedate así...':'¡Ahora lo que ves! Quedate así...';ay.classList.add('gde');cortar(c.s1);
      try{const s=await pedir(f2);if(cam!==c)return cortar(s);c.s1=s;v.classList.toggle('esp',f2==='user');await ver(v,s);await pausa(700);if(cam!==c)return;flash();b=await foto(v)}catch(e){console.warn(e);aviso('La otra cámara no abrió: va con una sola foto')}}}
    if(cam!==c)return;cortar(c.s1);cortar(c.s2);await pausa(180);if(cam===c)revisar(a,b,cuando)}
  catch(e){console.error(e);if(cam===c)sinCamara('No pude sacar la foto. Podés probar así:')}}
function revisar(a,b,cuando){const c=cam;c.a=a;c.b=b;c.cuando=cuando;const u=x=>{const r=URL.createObjectURL(x);c.urls.push(r);return r};
  abrir(`<h2 class="oc">Revisar</h2><div class="rf"><img class="g" src="${u(a)}" alt="Tu foto">${b?`<button class="ch" data-voltear aria-label="Intercambiar las fotos"><img src="${u(b)}" alt=""></button>`:''}</div><input id="r-frase" maxlength="120" placeholder="¿Qué estás haciendo?" aria-label="Qué estás haciendo"><div class="cb"><button data-repetir>Repetir</button><button class="rb" data-mandar>Mandar a ${otra()}</button></div>`,'cam')}
/* si la cámara en vivo no anda, usa la cámara del celular */
function sinCamara(t){const c=cam;if(!c)return;cortar(c.s1);cortar(c.s2);
  abrir(`<div class="sc"><h2>Sacar BeReal</h2><p>${esc(t)}</p><label class="rb">1. Lo que ves<input type="file" accept="image/*" capture="environment" id="r-a"></label><label class="rb">2. Tu selfie<input type="file" accept="image/*" capture="user" id="r-b"></label><button class="rb" data-listas disabled>Seguir</button></div>`,'cam');
  for(const k of['a','b'])$('#r-'+k).onchange=async e=>{e.stopPropagation();const f=e.target.files[0],l=e.target.parentElement;if(!f)return;try{c[k]=await achicar(f);l.classList.add('lista');$('[data-listas]',dlg).disabled=false}catch(x){aviso(x.message)}}}
/* le avisa al otro, reintenta si falla y cuenta cómo salió */
async function avisarAlOtro(){const o=otra();for(let i=0;i<3;i++){try{const r=await llamar('mande');
      return aviso(r.enviados?`¡BeReal mandado! Le avisamos a ${o}`:r.celulares?`Tu foto se mandó, pero el aviso no le llegó a ${o}`:`Tu foto se mandó. ${o} todavía no activó las notificaciones`)}catch(e){console.error(e);if(i<2)await pausa(1500*(i+1))}}
  aviso(`Tu foto se mandó, pero no se pudo avisar a ${o}`)}
async function mandar(b){const c=cam;if(!c)return;const frase=$('#r-frase').value.trim();
  await intentar(async()=>{b.textContent='Mandando...';try{const m=momento(),foto=await st.upload(c.a),foto2=c.b?await st.upload(c.b):'';
    await poner('real',{foto,foto2,frase,dia:m.dia,tz:mia,tarde:m.desde?Math.max(0,Math.ceil((c.cuando-m.desde-12e4)/6e4)):null});
    cerrar();if(vista()!=='bereal')location.hash='bereal';else pintar(1);aviso('¡BeReal mandado!');if(online)avisarAlOtro()}finally{if(b.isConnected)b.textContent='Mandar a '+otra()}},b)}
function clicReal(b,d,h){
  if(h('camara'))camara();else if(h('disparo'))disparo();else if(h('girar'))camara({f:contrario(cam.f),dos:cam.dos});else if(h('dos'))camara({f:cam.f,dos:!cam.dos});else if(h('repetir'))camara({f:cam.f,dos:cam.dos});
  else if(h('listas')){const a=cam.a||cam.b,z=cam.a?cam.b:null;revisar(a,z,Date.now())}else if(h('mandar'))mandar(b);
  else if(h('voltear')){const g=$('.g',b.parentElement),i=$('img',b),t=g.src;g.src=i.src;i.src=t}
  else if(h('emo'))intentar(async()=>{const x=get(d.de),r=x.data.r===d.emo?'':d.emo;await poner('real',{r},x.id);pintar();if(r&&online)llamar('reaccion',{emoji:r}).catch(console.error)},b);
  else if(h('diareal')){const f=de('real').filter(x=>x.data.dia===d.diareal);abrir(`<h2>${lindo(d.diareal)}</h2><div class="rg">${f.map(x=>tarjetaReal(x)).join('')}</div>`,'dr')}
  else if(h('avisos'))activarAvisos();else if(h('despues')){try{localStorage.delfiAvisosDespues=Date.now()+864e5}catch{}cerrar()}else if(h('probar'))intentar(async()=>{const r=await llamar('probar');aviso(r.enviados?'Enviado: te tiene que llegar en unos segundos':'No salió ningún aviso. Cerrá la app, abrila y probá de nuevo.')},b);
  else return false;return true}
document.addEventListener('change',e=>{if(e.target.id==='o-vta'&&/^20\d\d-\d\d-\d\d$/.test(e.target.value))intentar(async()=>{await poner('ajuste',{fecha:e.target.value},'reencuentro');pintar();aviso('Cuenta regresiva actualizada')});if(e.target.id==='r-hora')intentar(async()=>{await poner('ajuste',{hora:+e.target.value},'bereal-hora');pintar();aviso('Horario guardado')})});

/* ---------- quién usa este celular (los dos pueden entrar con la misma contraseña) ---------- */
let cuenta='';
const elegido=()=>{try{const q=localStorage.delfiQuien;return q==='Jaco'||q==='Delfi'?q:''}catch{return ''}};
const faltaQuien=()=>online&&cuenta==='Delfi'&&!elegido();
function preguntarQuien(){abrir(`<div class="oa qs"><h2>¿Quién usa este celular?</h2><p>Así cada foto y cada carta salen con el nombre correcto.</p><div class="fila"><button class="b" data-soy="Delfi">Soy Delfi</button><button class="b" data-soy="Jaco">Soy Jaco</button></div><p class="sua mini">Se pregunta una sola vez. Después se cambia desde las tres rayitas.</p></div>`)}
async function soy(q){try{localStorage.delfiQuien=q}catch{}yo=q;cerrar();pintar();prepararMusica();await iniciarAvisos();aviso('¡Hola, '+q+'!');ofrecerAvisos()}
dlg.addEventListener('close',()=>{if(faltaQuien()&&yo==='Delfi'&&!$('#app').hidden&&$('#intro').hidden)setTimeout(()=>{if(faltaQuien()&&!dlg.open)preguntarQuien()},150)});

/* ---------- versión nueva: avisa abajo y se actualiza con un toque, sin reinstalar ---------- */
const VERSION='20261230215015';let mirado=0;
async function mirarVersion(){if(!online||document.hidden||$('#nueva')||Date.now()-mirado<6e4)return;mirado=Date.now();
  try{const r=await fetch('version.json?'+Date.now(),{cache:'no-store'});if(!r.ok)return;const{v}=await r.json();
    if(v&&v!==VERSION&&!$('#nueva'))$('#app').insertAdjacentHTML('beforeend','<div id="nueva" role="status"><p>Hay una nueva versión</p><button data-actualizar>Actualizar</button></div>')}catch{}}
async function actualizar(b){b.disabled=true;b.textContent='Actualizando...';
  try{await Promise.all(['./','index.html','app.js','estilo.css','config.js','planes.js','imagenes.js','supabase.js','manifest.json','version.json'].map(async f=>{const r=await fetch(f,{cache:'reload'});if(!r.ok)throw Error(f);await r.arrayBuffer()}));location.reload()}
  catch(e){console.error(e);b.disabled=false;b.textContent='Actualizar';aviso('No se pudo actualizar. Revisá la conexión y probá de nuevo.')}}
mirarVersion();setInterval(mirarVersion,3e5);addEventListener('focus',mirarVersion);document.addEventListener('visibilitychange',mirarVersion);

/* ---------- arranque ---------- */
$('#menu').innerHTML=I('menu');$('#menu').insertAdjacentHTML('beforebegin',notaBtn(''));$('header').insertAdjacentHTML('beforeend',luces());
$('#login').insertAdjacentHTML('afterbegin',luces()+lluvia()+['melon','guitarra','rosa','mate','barrita','panuelo1',NAVI?'pino':'castillo','charly'].map((k,i)=>`<img class="lc l${i}" src="img/calcos/${k}.png" alt="">`).join(''));
const pausa=ms=>new Promise(r=>setTimeout(r,ms));
/* la sorpresa aparece una vez por dispositivo */
const claveVisto=()=>online?'delfiVisto-'+cuenta:'delfiVisto';
const visto=()=>{try{return !!localStorage[claveVisto()]}catch{return false}};
async function mostrar(){await cargar();if(!online&&!de('plan').length)await sembrar();
  const v=visto(),lg=$('#login');pintar();prepararMusica();iniciarAvisos();
  if(v&&gusto())document.addEventListener('click',e=>{if(!e.target.closest?.('[data-musica]')&&gusto()&&son.paused)sonar()},{once:true});
  if(!v&&!lg.hidden&&!matchMedia('(prefers-reduced-motion:reduce)').matches){document.activeElement?.blur();lg.classList.add('abre');await pausa(1900)}
  const fin=v?null:presentar();lg.hidden=true;lg.classList.remove('abre');$('#app').hidden=false;
  if(fin){await fin;try{localStorage[claveVisto()]=1}catch{}}faltaQuien()?preguntarQuien():ofrecerAvisos()}
async function quien(){const{data:{session:s}}=await sb.auth.getSession();if(!s)return false;const m=ok(await sb.from('miembros').select('nombre').eq('user_id',s.user.id).maybeSingle());if(!m){await sb.auth.signOut();throw Error('sin permiso')}cuenta=m.nombre;yo=elegido()||cuenta;return true}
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

// Общие UI-утилиты: иконки, форматирование, тосты, модалки, base64, экспорт.
export const $=s=>document.querySelector(s);
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('ru-RU');
export const fmtN=(n,d=0)=>Number.isFinite(n)?nf.format(+n.toFixed(d)):'—';
export const fmtR=n=>Number.isFinite(n)?nf.format(Math.round(n))+' ₽':'—';
export const kg=g=>(g/1000).toFixed(1)+' кг';
export const debounce=(fn,ms)=>{let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms);};};
export function toast(msg,opt={}){
  const el=document.createElement('div');el.className='toast '+(opt.type||'');
  el.innerHTML=`<span>${esc(msg)}</span>`;
  if(opt.action){const b=document.createElement('button');b.textContent=opt.action.label;b.onclick=()=>{opt.action.fn();el.remove();};el.appendChild(b);}
  $('#toasts').appendChild(el);
  setTimeout(()=>{el.style.opacity='0';el.style.transition='opacity .4s';setTimeout(()=>el.remove(),400);},opt.ms||4200);
  return el;
}
export function openModal(id){const m=$(id);m.hidden=false;const f=m.querySelector('input,button');f?.focus?.();}
export function closeModal(m){(typeof m==='string'?$(m):m).hidden=true;}
export function bindModals(){
  document.addEventListener('click',e=>{const c=e.target.closest('[data-close]');if(c){const m=c.closest('.modal,.drawer');if(m)m.hidden=true;}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.querySelectorAll('.modal:not([hidden]),.drawer:not([hidden])').forEach(m=>m.hidden=true);}});
}
export const b64e=s=>{const b=new TextEncoder().encode(s);let r='';b.forEach(x=>r+=String.fromCharCode(x));return btoa(r).replace(/\+/g,'-').replace(/\//g,'_');};
export const b64d=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');const b=atob(s);return new TextDecoder().decode(Uint8Array.from(b,c=>c.charCodeAt(0)));};
export function download(name,content,mime='application/json'){
  const blob=content instanceof Blob?content:new Blob([content],{type:mime});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
export async function copyText(t){try{await navigator.clipboard.writeText(t);return true;}catch(e){const ta=document.createElement('textarea');ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');}catch(_){};ta.remove();return true;}}
const ICONS={
 sound:'<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/>',
 mute:'<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9l5 6M21 9l-5 6"/>',
 dice:'<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.3" fill="currentColor"/><circle cx="15" cy="15" r="1.3" fill="currentColor"/><circle cx="15" cy="9" r="1.3" fill="currentColor"/><circle cx="9" cy="15" r="1.3" fill="currentColor"/>',
 link:'<path d="M10 14a5 5 0 007.1 0l2-2a5 5 0 00-7.1-7.1l-1 1"/><path d="M14 10a5 5 0 00-7.1 0l-2 2a5 5 0 007.1 7.1l1-1"/>',
 gpu:'<rect x="3" y="7" width="17" height="10" rx="2"/><circle cx="9" cy="12" r="2.6"/><circle cx="15.5" cy="12" r="1.8"/><path d="M5 17v3M9 17v3"/>',
 cpu:'<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="10" y="10" width="4" height="4"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>',
 mb:'<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="7" y="7" width="5" height="5"/><path d="M15 7v6M17.5 7v6M7 15h10M7 17.5h6"/>',
 ram:'<rect x="3" y="8" width="18" height="8" rx="1.5"/><path d="M6 8v8M10 8v8M14 8v8M18 8v8M5 16v2M9 16v2M13 16v2M17 16v2"/>',
 psu:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="9" cy="12" r="3.2"/><path d="M16 9h3M16 12h3M16 15h3"/>',
 ssd:'<rect x="4" y="9" width="16" height="6" rx="1.5"/><path d="M7 12h2M12 12h5"/>',
 fan:'<circle cx="12" cy="12" r="2"/><path d="M12 10c0-4 -1.5-6 -4-6 2 0 4 1 4 6zM14 12c4 0 6-1.5 6-4 0 2-1 4-6 4zM12 14c0 4 1.5 6 4 6-2 0-4-1-4-6zM10 12c-4 0-6 1.5-6 4 0-2 1-4 6-4z"/>',
 case:'<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M9 6h6M9 9h6"/><circle cx="12" cy="16" r="2.4"/>',
 water:'<path d="M12 3s6 7 6 11a6 6 0 01-12 0c0-4 6-11 6-11z"/><path d="M9.5 14a2.5 2.5 0 002.5 2.5"/>',
};
export const I=(name,cls='')=>`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]||''}</svg>`;
// SPDX-License-Identifier: GPL-3.0-or-later
// Экспорт: BOM со ссылками, CSV, PNG-спека, PDF через печать.
import { kitGB } from '../data/ram.js';
const RUB=n=>new Intl.NumberFormat('ru-RU').format(Math.round(n));
const shopLink=name=>`https://market.yandex.ru/search?text=${encodeURIComponent(name)}`;
export function buildBOM(B){
  const rows=[];const add=(cat,name,qty,price,weight,spec)=>{if(!name)return;
    rows.push({cat,name,qty,price:price||0,sum:(price||0)*qty,weight:(weight||0)*qty,spec,link:shopLink(name)});};
  if(B.appleChip){
    add('Платформа',B.cpu.name,1,B.cpu.price,B.cpu.weightG,`${B.unifiedGB} ГБ unified · ${B.appleChip.memBWs} ГБ/с`);
    B.ssds.forEach(s=>add('SSD',s.name,1,s.price,s.weightG,`${s.capGB} ГБ · ${s.readMBs} МБ/с`));
    return rows;
  }
  add('Корпус',B.case?.name,1,B.case?.price,B.case?.weightG,`${B.case?.liters} л · ${B.case?.supports.join('/')}`);
  add('Мат. плата',B.mb?.name,1,B.mb?.price,B.mb?.weightG,`${B.mb?.socket} · ${B.mb?.form} · ${B.mb?.memSlots}×${B.mb?.memType}`);
  add('Процессор',B.cpu?.name,1,B.cpu?.price,B.cpu?.weightG,`${B.cpu?.cores}C/${B.cpu?.threads}T · ${B.cpu?.tdp} Вт`);
  add('Охлаждение',B.cooler?.name,1,B.cooler?.price,B.cooler?.weightG,B.cooler?.type==='air'?`${B.cooler.heightMM} мм · ${B.cooler.capW} Вт`:`СЖО ${B.cooler.radMM} мм · ${B.cooler.capW} Вт`);
  const gc={};B.gpus.forEach(g=>gc[g.id]=g);
  Object.values(gc).forEach(g=>add('Видеокарта',g.name,B.gpus.filter(x=>x.id===g.id).length,g.price,g.weightG,`${g.vramGB} ГБ · ${g.bwGBs} ГБ/с · ${g.tdp} Вт`));
  const rc={};B.ramKits.forEach(k=>rc[k.id]=k);
  Object.values(rc).forEach(k=>add('Память',k.name,B.ramKits.filter(x=>x.id===k.id).length,k.price,k.weightG,`${kitGB(k)} ГБ · ${k.speed} MT/s CL${k.cl}`));
  add('Блок питания',B.psu?.name,1,B.psu?.price,B.psu?.weightG,`${B.psu?.watts} Вт · 80+ ${B.psu?.rating}`);
  const sc={};B.ssds.forEach(s=>sc[s.id]=s);
  Object.values(sc).forEach(s=>add('Накопитель',s.name,B.ssds.filter(x=>x.id===s.id).length,s.price,s.weightG,`${s.capGB} ГБ · ${s.iface==='m2'?'M.2 Gen'+s.gen:'SATA'}`));
  B.fanGroups.forEach(g=>{if(g.fan&&g.count)add('Вентилятор',g.fan.name,g.count,g.fan.price,g.fan.weightG,`${g.fan.size} мм · ${g.fan.cfm} CFM · ${g.mount.id}`);});
  if(B.bridge)add('Мост',B.bridge==='nvlink'?'NVLink-мост':'SLI HB мост',1,B.bridge==='nvlink'?8000:2500,90,B.bridge==='nvlink'?'112 ГБ/с':'2 ГБ/с');
  return rows;
}
export function bomCSV(B,state,perf,pw){
  const rows=buildBOM(B);
  const head=['Категория','Компонент','Кол-во','Цена ₽','Сумма ₽','Вес г','Характеристики','Ссылка'];
  const esc=v=>`"${String(v).replace(/"/g,'""')}"`;
  const lines=[head.map(esc).join(';')];
  rows.forEach(r=>lines.push([r.cat,r.name,r.qty,r.price,r.sum,r.weight,r.spec,r.link].map(esc).join(';')));
  lines.push('');
  lines.push(['ИТОГО','','',B.price,'',B.weightG].map(esc).join(';'));
  lines.push(['Из розетки, Вт',pw.wall].map(esc).join(';'));
  lines.push(['Шум, дБА',pw.noise.total.toFixed(1)].map(esc).join(';'));
  lines.push(['Генерация t/s (среднее ★)',(perf.rows.filter(r=>r.m.star).reduce((a,r)=>a+r.gen,0)/3).toFixed(1)].map(esc).join(';'));
  return '\uFEFF'+lines.join('\r\n');
}
export function bomHTML(B,state,perf,pw){
  const rows=buildBOM(B);
  const tr=rows.map(r=>`<tr><td>${r.cat}</td><td><a href="${r.link}" target="_blank" rel="noopener">${r.name}</a></td><td class="n">${r.qty}</td><td class="n">${RUB(r.price)}</td><td class="n">${RUB(r.sum)}</td><td class="n">${r.weight}</td><td>${r.spec}</td></tr>`).join('');
  return `<!DOCTYPE html><html lang="ru"><meta charset="utf-8"><title>BOM — ${state.name}</title>
<style>body{font:14px/1.5 system-ui,sans-serif;margin:24px;color:#111}h1{font-size:20px}
table{border-collapse:collapse;width:100%;margin-top:12px}th,td{border:1px solid #ccc;padding:6px 8px;text-align:left;font-size:13px}
th{background:#f0f2f5}.n{text-align:right;font-variant-numeric:tabular-nums}tfoot td{font-weight:700;background:#f7f8fa}
a{color:#0b62c4}.meta{display:flex;gap:24px;flex-wrap:wrap;margin:12px 0;font-size:13px}
.meta b{display:block;font-size:18px}</style>
<h1>RIG//LAB — спецификация сборки «${state.name}»</h1>
<div class="meta"><span><b>${RUB(B.price)} ₽</b>сумма</span><span><b>${(B.weightG/1000).toFixed(2)} кг</b>вес</span>
<span><b>${RUB(pw.wall)} Вт</b>из розетки</span><span><b>${pw.noise.total.toFixed(1)} дБА</b>шум</span>
<span><b>${B.case?.liters??'—'} л</b>объём</span></div>
<table><thead><tr><th>Категория</th><th>Компонент</th><th>Кол-во</th><th>Цена ₽</th><th>Сумма ₽</th><th>Вес г</th><th>Характеристики</th></tr></thead>
<tbody>${tr}</tbody><tfoot><tr><td colspan="4">ИТОГО</td><td class="n">${RUB(B.price)}</td><td class="n">${B.weightG}</td><td></td></tr></tfoot></table>
<p style="font-size:12px;color:#666;margin-top:16px">Ссылки ведут на поиск компонента в маркетплейсе. Сгенерировано RIG//LAB.</p></html>`;
}
// PNG-спека: 2D-холст со сводкой + BOM + снимок 3D
export async function specPNG(B,state,perf,pw,screenshot){
  const W=1600,H=1100,cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const c=cv.getContext('2d');
  const g=c.createLinearGradient(0,0,W,H);g.addColorStop(0,'#07090F');g.addColorStop(.5,'#0C111C');g.addColorStop(1,'#111A2B');
  c.fillStyle=g;c.fillRect(0,0,W,H);
  c.fillStyle='#38E1FF';c.font='700 34px Bahnschrift,Segoe UI,sans-serif';c.fillText('RIG//LAB',48,64);
  c.fillStyle='#E9EEF7';c.font='600 26px Segoe UI,sans-serif';c.fillText(state.name,48,104);
  c.fillStyle='#8FA0B8';c.font='400 14px Segoe UI,sans-serif';c.fillText(new Date().toLocaleString('ru-RU'),48,130);
  const cards=[['Сумма',RUB(B.price)+' ₽','#FFB020'],['Вес',(B.weightG/1000).toFixed(2)+' кг','#8B5CF6'],
    ['Из розетки',RUB(pw.wall)+' Вт','#FF5A3C'],['Шум',pw.noise.total.toFixed(1)+' дБА','#38E1FF'],
    ['Объём',(B.case?.liters??'—')+' л','#9BE830']];
  cards.forEach((k,i)=>{const x=48+i*230,y=160;
    c.fillStyle='#141D30';c.fillRect(x,y,210,84);c.strokeStyle='rgba(126,158,214,.3)';c.strokeRect(x+.5,y+.5,209,83);
    c.fillStyle=k[2];c.font='700 26px Consolas,monospace';c.fillText(k[1],x+16,y+42);
    c.fillStyle='#8FA0B8';c.font='600 12px Segoe UI,sans-serif';c.fillText(k[0].toUpperCase(),x+16,y+66);});
  if(screenshot){try{const img=new Image();await new Promise((res,rej)=>{img.onload=res;img.onerror=rej;img.src=screenshot;});
    const iw=660,ih=iw*img.height/img.width;c.drawImage(img,W-iw-48,160,iw,Math.min(ih,420));
    c.strokeStyle='rgba(126,158,214,.3)';c.strokeRect(W-iw-48.5,160.5,iw,Math.min(ih,420));}catch(e){}}
  const rows=buildBOM(B);let y=290;
  c.fillStyle='#38E1FF';c.font='700 14px Bahnschrift,sans-serif';c.fillText('СПЕЦИФИКАЦИЯ (BOM)',48,y);y+=26;
  c.font='600 12px Consolas,monospace';c.fillStyle='#5E6E86';
  c.fillText('КАТЕГОРИЯ',48,y);c.fillText('КОМПОНЕНТ',200,y);c.fillText('×',700,y);c.fillText('СУММА ₽',740,y);y+=8;
  c.strokeStyle='rgba(126,158,214,.25)';c.beginPath();c.moveTo(48,y);c.lineTo(860,y);c.stroke();y+=22;
  c.font='400 13px Segoe UI,sans-serif';
  rows.slice(0,22).forEach(r=>{c.fillStyle='#8FA0B8';c.fillText(r.cat.slice(0,18),48,y);
    c.fillStyle='#E9EEF7';c.fillText(r.name.slice(0,52),200,y);
    c.fillStyle='#8FA0B8';c.fillText(String(r.qty),700,y);
    c.fillStyle='#FFB020';c.fillText(RUB(r.sum),740,y);y+=24;});
  const req=perf.rows.filter(r=>r.m.star);let ly=640;
  c.fillStyle='#8B5CF6';c.font='700 14px Bahnschrift,sans-serif';c.fillText('LLM · ГЕНЕРАЦИЯ t/s',900,ly);ly+=28;
  req.forEach(r=>{c.fillStyle='#E9EEF7';c.font='600 14px Segoe UI,sans-serif';c.fillText(r.m.name,900,ly);
    c.fillStyle='#38E1FF';c.font='700 18px Consolas,monospace';c.fillText(r.gen.toFixed(1),1250,ly);
    c.fillStyle='#5E6E86';c.font='400 11px Segoe UI,sans-serif';c.fillText(r.fit,1340,ly);ly+=30;});
  ly+=14;c.fillStyle='#9BE830';c.font='700 14px Bahnschrift,sans-serif';c.fillText('ЭНЕРГИЯ',900,ly);ly+=26;
  c.fillStyle='#E9EEF7';c.font='400 13px Segoe UI,sans-serif';
  c.fillText(`${perf.energy.jPerTok.toFixed(1)} Дж/ток · ${RUB(perf.energy.rubPerM)} ₽/млн токенов`,900,ly);
  c.fillStyle='#5E6E86';c.font='400 11px Segoe UI,sans-serif';
  c.fillText('RIG//LAB · офлайн-симулятор · оценки инженерные ±25%',48,H-32);
  return cv.toDataURL('image/png');
}
export function printPDF(B,state,perf,pw){
  const html=bomHTML(B,state,perf,pw);
  const w=window.open('','_blank');
  if(!w){alert('Разрешите всплывающие окна для печати в PDF');return;}
  w.document.write(html);w.document.close();
  w.onload=()=>setTimeout(()=>{w.focus();w.print();},250);
  setTimeout(()=>{try{w.focus();w.print();}catch(e){}},600);
}
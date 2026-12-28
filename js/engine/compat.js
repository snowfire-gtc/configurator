// Проверки совместимости: сокеты, память, габариты, питание, слоты, охлаждение.
import { kitGB } from '../data/ram.js';
export function checkCompat(B){
  const iss=[];const add=(sev,msg,parts=[])=>iss.push({sev,msg,parts});
  const {case:c,mb,cpu,cooler,psu}=B;
  if(!c)add('err','Не выбран корпус',['case']);
  if(!mb)add('err','Не выбрана материнская плата',['mb']);
  if(!cpu)add('err','Не выбран процессор',['cpu']);
  if(!psu)add('err','Не выбран блок питания',['psu']);
  if(!cooler)add('err','Нет охлаждения CPU — стенд не запустится',['cooler']);
  if(!B.ramKits.length)add('err','Не установлена оперативная память',['ram']);
  if(mb&&cpu){
    if(mb.socket!==cpu.socket)add('err',`Сокет платы ${mb.socket} ≠ сокет CPU ${cpu.socket}`,['mb','cpu']);
    if(!cpu.memTypes.includes(mb.memType))add('err',`${cpu.name} не поддерживает ${mb.memType}`,['cpu','ram']);
  }
  if(c&&mb&&!c.supports.includes(mb.form))add('err',`Формат ${mb.form} не помещается в ${c.name} (${c.supports.join('/')})`,['mb','case']);
  if(mb&&B.ramKits.length){
    const sticks=B.ramKits.reduce((a,k)=>a+k.sticks,0), gb=B.ramKits.reduce((a,k)=>a+kitGB(k),0);
    if(B.ramKits.some(k=>k.type!==mb.memType))add('err',`Плата требует ${mb.memType} — в сборке есть другой тип`,['ram','mb']);
    if(sticks>mb.memSlots)add('err',`${sticks} модулей > ${mb.memSlots} слотов DIMM`,['ram','mb']);
    if(gb>mb.maxRamGB)add('err',`${gb} ГБ > лимита платы ${mb.maxRamGB} ГБ`,['ram','mb']);
    if(cpu&&gb>cpu.maxRamGB)add('err',`${gb} ГБ > лимита контроллера CPU ${cpu.maxRamGB} ГБ`,['ram','cpu']);
    if(mb.rdimmOnly&&B.ramKits.some(k=>!k.rdimm))add('err','Серверная плата требует ECC RDIMM',['ram','mb']);
    if(!mb.rdimmOnly&&B.ramKits.some(k=>k.rdimm))add('err','RDIMM не работает в потребительской плате',['ram','mb']);
    if(B.ramKits.some(k=>k.ecc)&&(!mb.ecc||!cpu?.ecc))add('warn','ECC-модули работают как обычная память (нет поддержки ECC)',['ram']);
    if(mb.memType==='DDR5'&&sticks===4)add('info','4 модуля DDR5: контроллер может снизить частоту до ~4800–5200',['ram']);
  }
  // габариты GPU
  if(c){
    const frontRad=B.layout?.radMount?.m.face==='front'?B.layout.radMount.rad.thick*1000-20:0;
    const avail=c.maxGPUMM-frontRad;
    B.gpus.forEach((g,i)=>{
      if(g.lenMM>avail)add('err',`${g.name}: ${g.lenMM} мм > допустимых ${Math.round(avail)} мм${frontRad?' (радиатор спереди съел место)':''}`,['gpu'+i,'case']);
      if(g.widthMM>c.dimsMM[1]-30)add('warn',`${g.name} шириной ${g.widthMM} мм может упереться в боковую панель`,['gpu'+i]);
      if(g.passive&&c.airflow<0.95)add('warn',`${g.name} пассивная: нужен серверный продув (airflow ≥ 0.95)`,['gpu'+i,'case']);
    });
    const needSlots=B.gpus.reduce((a,g)=>a+Math.ceil(g.slots),0);
    if(needSlots>c.pcieSlots)add('err',`GPU занимают ${needSlots} слотов расширения > ${c.pcieSlots} у корпуса`,['case']);
  }
  if(mb&&B.gpus.length){
    const x16=mb.pcie.filter(s=>s.x>=8);
    if(B.gpus.length>x16.length)add('err',`На плате только ${x16.length} слот(ов) x16/x8 для ${B.gpus.length} GPU`,['mb']);
    for(let i=1;i<Math.min(B.gpus.length,x16.length);i++){
      const gap=(x16[i].pos-x16[i-1].pos)*20.3, need=B.gpus[i-1].slots*20.3;
      if(gap<need)add('err',`${B.gpus[i-1].name} (${B.gpus[i-1].slots} слота) перекрывает следующий PCIe-слот`,['gpu'+(i-1),'mb']);
      else if(gap-need<5)add('warn',`Между GPU всего ${(gap-need).toFixed(0)} мм — верхняя карта будет задыхаться`,['gpu'+(i-1)]);
    }
    if(B.gpus.length>1&&mb.bifurc)add('info','Бифуркация: два GPU работают x8/x8 (Gen5 x8 ≈ Gen4 x16)',['mb']);
    if(B.gpus.length>1&&!mb.bifurc&&mb.pcie.filter(s=>s.x>=8).length>1)add('info','Вторая карта на чипсетных линиях x4 — PCIe-обмен медленный',['mb']);
  }
  if(B.bridge&&B.gpus.length===2){
    const [a,b]=B.gpus;
    if(B.bridge==='nvlink'&&(!a.nvlink||!b.nvlink||a.id.replace('-turbo','')!==b.id.replace('-turbo','')))add('err','NVLink-мост требует две одинаковые карты с NVLink',['gpu0','gpu1']);
    if(B.bridge==='sli'&&(!a.sli||!b.sli))add('err','SLI-мост не поддерживается этими картами',['gpu0','gpu1']);
  }
  // кулер
  if(c&&cooler){
    if(cooler.type==='air'&&cooler.heightMM>c.maxCoolerMM)add('err',`${cooler.name}: высота ${cooler.heightMM} мм > лимита корпуса ${c.maxCoolerMM} мм`,['cooler','case']);
    if(cooler.type==='aio'&&!B.layout?.radMount)add('err',`Радиатор ${cooler.radMM} мм некуда ставить: ${c.name} не поддерживает`,['cooler','case']);
    if(cpu&&!cooler.sockets.includes(cpu.socket))add('err',`Нет крепления ${cooler.name} под ${cpu.socket}`,['cooler','cpu']);
    if(cpu&&cooler.capW<cpu.tdp*0.85)add('warn',`${cooler.name} (${cooler.capW} Вт) слабее ${cpu.name} (${cpu.tdp} Вт) — ждите троттлинг`,['cooler','cpu']);
    if(cooler.type==='air'&&B.ramKits.some(k=>k.heightMM>cooler.ramClearMM))add('warn',`Планки ${Math.max(...B.ramKits.map(k=>k.heightMM))} мм выше просвета кулера ${cooler.ramClearMM} мм — передний вентилятор придётся поднять`,['ram','cooler']);
  }
  // питание
  if(psu){
    if(c&&!c.psuForms.includes(psu.form))add('err',`${psu.form} не встаёт в ${c.name} (${c.psuForms.join('/')})`,['psu','case']);
    if(c&&psu.lenMM>c.maxPSUMM)add('err',`БП длиной ${psu.lenMM} мм > лимита ${c.maxPSUMM} мм`,['psu','case']);
    const stress=(cpu?.tdp||0)+B.gpus.reduce((a,g)=>a+g.tdp,0)+80;
    if(psu.watts<stress*1.02)add('err',`${psu.watts} Вт < пиковых ${stress} Вт — выключения под нагрузкой`,['psu']);
    else if(psu.watts<stress*1.28)add('warn',`Запас БП мал: рекомендуется ≥ ${Math.round(stress*1.28/50)*50} Вт (транзиенты GPU)`,['psu']);
    const need8=B.gpus.reduce((a,g)=>a+(g.vhpwr?0:Math.ceil(g.tdp/150)),0);
    const needV=B.gpus.filter(g=>g.tdp>300&&!g.passive).length;
    const have8=psu.pcie8, haveV=psu.vhpwr+ (psu.id==='ax1600i'?2:0);
    if(haveV<needV&&have8<needV*3+need8)add('err',`Не хватает кабелей питания GPU: нужно ${needV}×12VHPWR / ${need8}×8-pin`,['psu']);
    else if(haveV<needV)add('warn','12VHPWR через адаптер 3×8-pin — следите за посадкой коннектора',['psu']);
  }
  // накопители и вентиляторы
  if(mb){
    const m2=B.ssds.filter(s=>s.iface==='m2').length, sata=B.ssds.filter(s=>s.iface==='sata').length;
    if(m2>mb.m2)add('err',`${m2} M.2-накопителей > ${mb.m2} слотов`,['ssd','mb']);
    if(sata>mb.sata)add('err',`${sata} SATA-дисков > ${mb.sata} портов`,['ssd','mb']);
    B.ssds.filter(s=>s.iface==='m2'&&s.gen===5).forEach(()=>{const g5=mb.pcie.some(s=>s.gen===5);if(!g5)add('info','Gen5 SSD работает на скорости Gen4 в этой плате',['ssd']);});
    const groups=B.fanGroups.filter(g=>g.count>0).length+(cooler?.type==='aio'?1:0);
    if(groups>mb.fanHeaders+(mb.pumpHeader?1:0))add('warn',`Групп вентиляторов (${groups}) больше разъёмов (${mb.fanHeaders}) — нужен хаб/сплиттер`,['fans','mb']);
  }
  if(!B.gpus.length&&cpu&&!cpu.igpu)add('err','Нет видеокарты и нет iGPU — нет видеовыхода',['cpu']);
  if(c&&B.fanGroups.every(g=>!g.count)&&!c.bench&&cooler?.type!=='aio')add('warn','Ни одного корпусного вентилятора: застой воздуха, температуры поползут вверх',['fans']);
  return iss;
}
export function quickFit(cat,it,B){
  const c=B.case,mb=B.mb,cpu=B.cpu;
  try{switch(cat){
    case 'gpus':return !c||it.lenMM<=c.maxGPUMM;
    case 'cpus':return !mb||mb.socket===it.socket;
    case 'motherboards':return (!cpu||cpu.socket===it.socket)&&(!c||c.supports.includes(it.form));
    case 'ram':return !mb||(it.type===mb.memType&&(!mb.rdimmOnly||it.rdimm)&&(mb.rdimmOnly||!it.rdimm));
    case 'psus':return !c||(c.psuForms.includes(it.form)&&it.lenMM<=c.maxPSUMM);
    case 'ssds':return !mb||(it.iface==='m2'?mb.m2>0:mb.sata>0);
    case 'fans':return !c||c.mounts.some(m=>m.sizes.includes(it.size));
    case 'cases':return !mb||it.supports.includes(mb.form);
    case 'coolers':return (!cpu||it.sockets.includes(cpu.socket))&&(!c||(it.type==='air'?it.heightMM<=c.maxCoolerMM:c.mounts.some(m=>m.rad.includes(it.radMM))));
  }}catch(e){}
  return true;
}
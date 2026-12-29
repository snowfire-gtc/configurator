// SPDX-License-Identifier: GPL-3.0-or-later
const S=(id,name,iface,gen,gb,read,write,price,weightG,extra={})=>({id,name,iface,gen,capGB:gb,readMBs:read,writeMBs:write,price,weightG,desc:'',...extra});
export const SSDS=[
S('870evo-1','Samsung 870 EVO 1 ТБ','sata',0,1000,560,530,8000,60,{desc:'SATA 2.5": надёжная классика под файлы и датасеты.'}),
S('mx500-2','Crucial MX500 2 ТБ','sata',0,2000,560,510,12000,65),
S('nv2-1','Kingston NV2 1 ТБ','m2',4,1000,3500,2100,5500,8,{desc:'Бюджетный NVMe Gen4 — система и модели.'}),
S('sn770-1','WD Black SN770 1 ТБ','m2',4,1000,5150,4900,7500,8,{desc:'DRAM-less, но быстрый: любимец ITX-сборок.'}),
S('970ep-1','Samsung 970 EVO Plus 1 ТБ','m2',3,1000,3500,3300,7000,8),
S('kc3000-2','Kingston KC3000 2 ТБ','m2',4,2000,7000,7000,12000,9,{desc:'Phison E18 + TLC: честные 7000/7000 МБ/с за разумные деньги.'}),
S('sn850x-2','WD Black SN850X 2 ТБ','m2',4,2000,7300,6600,15000,9,{desc:'Игровой флагман WD: DRAM-кэш, DirectStorage.'}),
S('990pro-2','Samsung 990 Pro 2 ТБ','m2',4,2000,7450,6900,16000,9,{desc:'Gen4-флагман: веса LLM грузятся со скоростью 7 ГБ/с.'}),
S('990pro-4','Samsung 990 Pro 4 ТБ','m2',4,4000,7450,6900,30000,9),
S('t700-2','Crucial T700 2 ТБ','m2',5,2000,12400,11800,22000,11,{desc:'PCIe 5.0: 12 ГБ/с и горячий радиатор — нужен обдув.'}),
S('t705-4','Crucial T705 4 ТБ','m2',5,4000,14500,12700,45000,12,{desc:'Самый быстрый потребительский SSD: 14.5 ГБ/с.'}),
S('t705-8','Crucial T705 8 ТБ','m2',5,8000,14500,12700,95000,14,{desc:'8 ТБ Gen5 — локальный датасет на одном накопителе.'}),
];
export const ssdById=id=>SSDS.find(s=>s.id===id);
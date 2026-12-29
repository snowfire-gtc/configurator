// SPDX-License-Identifier: GPL-3.0-or-later
// БП: SFX → ATX 1600 Вт. eff — пиковый КПД, vhpwr — число 12V-2x6, pcie8 — 8-pin.
const P=(id,name,w,form,lenMM,eff,rating,pcie8,vhpwr,price,weightG,extra={})=>({id,name,watts:w,form,lenMM,eff,rating,pcie8,vhpwr,price,weightG,modular:true,desc:'',...extra});
export const PSUS=[
P('sf750','Corsair SF750',750,'SFX',100,.92,'Platinum',4,0,16000,900,{desc:'Эталон SFX: 750 платиновых ватт в ладони.'}),
P('sf1000l','Corsair SF1000L',1000,'SFX-L',130,.90,'Gold',6,1,22000,1300,{desc:'SFX-L с 12V-2x6: киловатт для ITX-монстров.'}),
P('pf600','Deepcool PF600',600,'ATX',140,.85,'Bronze',4,0,4500,1600,{modular:false,desc:'Минимальный бюджетный киловатт… точнее, 600 Вт.'}),
P('pp12-850','be quiet! Pure Power 12 M 850',850,'ATX',160,.92,'Gold',4,1,11000,1800,{desc:'ATX 3.0, тихий 120-мм вентилятор, 12VHPWR из коробки.'}),
P('rm850x','Corsair RM850x',850,'ATX',160,.90,'Gold',6,1,13000,1900,{desc:'Народный золотой стандарт: тихий, полностью модульный.'}),
P('rm1000x','Corsair RM1000x',1000,'ATX',180,.90,'Gold',8,1,17000,2100,{desc:'Киловатт под 4090/5080-сборки с запасом.'}),
P('vertex-1000','Seasonic Vertex GX-1000',1000,'ATX',160,.90,'Gold',6,1,18000,2000,{desc:'Seasonic ATX 3.0: компактная платформа с 12VHPWR из коробки.'}),
P('ax1200i','Corsair AX1200i',1200,'ATX',200,.92,'Platinum',8,0,35000,2600,{desc:'Цифровой 1200-ваттник Corsair. Старая школа: 8×PCIe 8-pin, адаптеры под 12VHPWR в комплекте.'}),
P('tx1300','Seasonic Prime TX-1300',1300,'ATX',170,.94,'Titanium',10,2,32000,2400,{desc:'Титановый КПД и два 12V-2x6 — для NVLink-дуэтов.'}),
P('dpp13-1300','be quiet! Dark Power Pro 13 1300',1300,'ATX',200,.94,'Titanium',10,2,38000,2700,{desc:'1300 Вт титана: тихий 135-мм вентилятор, ATX 3.1.'}),
P('dpp13-1600','be quiet! Dark Power Pro 13 1600',1600,'ATX',200,.94,'Titanium',12,2,45000,2800,{desc:'1600 Вт почти бесшумно: оверклок и multi-GPU.'}),
P('hx1500i','Corsair HX1500i',1500,'ATX',200,.92,'Platinum',10,2,50000,2900,{desc:'1500 Вт цифровой платформы Corsair: 2×12VHPWR, мониторинг через iCUE.'}),
P('ax1600i','Corsair AX1600i',1600,'ATX',200,.94,'Titanium',10,0,55000,2600,{desc:'Цифровой GaN-легенда: 1600 Вт, 80+ Titanium, адаптеры 8-pin→12VHPWR в комплекте.'}),
];
export const psuById=id=>PSUS.find(p=>p.id===id);
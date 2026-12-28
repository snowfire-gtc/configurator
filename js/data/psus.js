// БП: SFX → ATX 1600 Вт. eff — пиковый КПД (80+), vhpwr — число 12V-2x6, pcie8 — 8-pin.
const P=(id,name,w,form,lenMM,eff,rating,pcie8,vhpwr,price,weightG,extra={})=>({id,name,watts:w,form,lenMM,eff,rating,pcie8,vhpwr,price,weightG,modular:true,desc:'',...extra});
export const PSUS=[
P('sf750','Corsair SF750',750,'SFX',100,.92,'Platinum',4,0,16000,900,{desc:'Эталон SFX: 750 платиновых ватт в ладони.'}),
P('sf1000l','Corsair SF1000L',1000,'SFX-L',130,.90,'Gold',6,1,22000,1300,{desc:'SFX-L с 12V-2x6: киловатт для ITX-монстров.'}),
P('pf600','Deepcool PF600',600,'ATX',140,.85,'Bronze',4,0,4500,1600,{modular:false,desc:'Минимальный бюджетный киловатт… точнее, 600 Вт.'}),
P('pp12-850','be quiet! Pure Power 12 M 850',850,'ATX',160,.92,'Gold',4,1,11000,1800,{desc:'ATX 3.0, тихий 120-мм вентилятор, 12VHPWR из коробки.'}),
P('rm850x','Corsair RM850x',850,'ATX',160,.90,'Gold',6,1,13000,1900,{desc:'Народный золотой стандарт: тихий, полностью модульный.'}),
P('rm1000x','Corsair RM1000x',1000,'ATX',180,.90,'Gold',8,1,17000,2100,{desc:'Киловатт под 4090/5080-сборки с запасом.'}),
P('tx1300','Seasonic Prime TX-1300',1300,'ATX',170,.94,'Titanium',10,2,32000,2400,{desc:'Титановый КПД и два 12V-2x6 — для NVLink-дуэтов.'}),
P('dpp13-1600','be quiet! Dark Power Pro 13 1600',1600,'ATX',200,.94,'Titanium',12,2,45000,2800,{desc:'1600 Вт почти бесшумно: оверклок и multi-GPU.'}),
P('ax1600i','Corsair AX1600i',1600,'ATX',200,.94,'Titanium',10,0,55000,2600,{desc:'Цифровой GaN-легенда: 1600 Вт, 80+ Titanium, адаптеры 8-pin→12VHPWR в комплекте.'}),
];
export const psuById=id=>PSUS.find(p=>p.id===id);
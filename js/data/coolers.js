// SPDX-License-Identifier: GPL-3.0-or-later
// Воздух и СЖО. heightMM — вылет от платы, ramClearMM — просвет над памятью, capW — теплопакет.
const A=(id,name,h,w,cap,sockets,ramClear,price,weightG,extra={})=>({id,name,type:'air',heightMM:h,widthMM:w,capW:cap,sockets,ramClearMM:ramClear,price,weightG,noiseMax:38,desc:'',...extra});
const W=(id,name,rad,thick,cap,sockets,price,weightG,extra={})=>({id,name,type:'aio',radMM:rad,radThickMM:thick,fanThickMM:25,capW:cap,sockets,price,weightG,pumpDba:21,gpuCooled:false,desc:'',...extra});
const AM=['AM4','AM5'],INT=['LGA1700','LGA1851'],OLD=['LGA2011-3','LGA2066'],SRV=['sTR5','SP5','LGA4677'];
export const COOLERS=[
A('nhl9','Noctua NH-L9i/a',37,95,65,[...AM,...INT],999,500,{noiseMax:33,desc:'37 мм низкопрофильный малыш: только 65-ваттные CPU.'}),
A('axp90','Thermalright AXP90-X47',47,95,110,[...AM,...INT],999,600,{noiseMax:40,desc:'47 мм и медные теплотрубки — максимум для Terra-класса.'}),
A('ak620','Deepcool AK620',160,125,260,[...AM,...INT,...OLD],43,5500,1300,{noiseMax:41,desc:'Двухбашенный народный флагман: 260 Вт за 5 тысяч.'}),
A('pspevo','Thermalright Phantom Spirit 120 EVO',162,125,270,[...AM,...INT,...OLD],40,4500,1150,{noiseMax:37,desc:'7 теплотрубок, 270 Вт за копейки. Новый стандарт цены/качества.'}),
A('nhd15','Noctua NH-D15',165,150,250,[...AM,...INT,...OLD],32,12000,1320,{noiseMax:36,desc:'Король воздуха. Передний вентилятор нависает над RAM — следите за высотой планок.'}),
A('nhd15g2','Noctua NH-D15 G2',168,150,260,[...AM,...INT,...OLD],43,14000,1450,{noiseMax:34,desc:'Второе поколение NH-D15: 8 теплотрубок, 43 мм RAM-просвет, тише оригинала.'}),
A('drp5','be quiet! Dark Rock Pro 5',163,136,270,[...AM,...INT],45,11000,1290,{noiseMax:34,desc:'Тихая двухбашня: 270 Вт при 34 дБА.'}),
A('xe04sp5','SilverStone XE04-SP5',125,120,300,[...SRV,'AM5'],999,1400,{noiseMax:55,desc:'Серверный активный кулер под SP5/sTR5: продувает 300 Вт, но воет.'}),
W('lf3-240','Arctic Liquid Freezer III 240',240,38,280,[...AM,...INT],9000,1600,{desc:'Толстый 38-мм радиатор и VRM-вентилятор на помпе. Эталон цена/ватт.'}),
W('lf3-280','Arctic Liquid Freezer III 280',280,38,300,[...AM,...INT],10000,1800,{desc:'2×140 мм: 300 Вт при минимальном шуме, но нужен широкий корпус.'}),
W('lf3-360','Arctic Liquid Freezer III 360',360,38,350,[...AM,...INT],11000,1900,{desc:'350 Вт почти бесшумно. Радиатор+вентиляторы = 63 мм толщины!'}),
W('lf3-420','Arctic Liquid Freezer III 420',420,38,400,[...AM,...INT],14000,2200,{desc:'3×140 мм: 400 Вт для 14900K/9950X без троттлинга.'}),
W('kraken360','NZXT Kraken Elite 360',360,30,330,[...AM,...INT],25000,1800,{desc:'LCD на помпе и премиум-вентиляторы. Дорого, красиво.'}),
W('h150i','Corsair iCUE H150i Elite',360,27,330,[...AM,...INT,...OLD],20000,1750,{desc:'Классика AIO с RGB-помпой.'}),
W('mystique360','Deepcool Mystique 360',360,27,350,[...AM,...INT],25000,1900,{desc:'360-мм с 2.8" LCD на помпе: анимация температуры прямо на крышке.'}),
W('eisbaer360','Alphacool Eisbaer Pro Aurora 360',360,30,400,[...SRV,...AM,...INT],22000,2100,{desc:'Полноразмерная водоблока-помпа под Threadripper/EPYC/Xeon.'}),
W('custom360','Кастомный контур 360 (CPU+GPU)',360,45,550,[...SRV,...AM,...INT,...OLD],60000,3200,{gpuCooled:true,pumpDba:18,desc:'Кастомная петля D5: водоблоки на CPU и GPU, толстый 45-мм радиатор. −20 °C на видеокарте.'}),
];
export const coolerById=id=>COOLERS.find(c=>c.id===id);
// Комплекты DDR4/DDR5, включая серверные ECC RDIMM. heightMM важен для воздушных кулеров.
const R=(id,name,type,sticks,gb,speed,cl,heightMM,price,extra={})=>({id,name,type,sticks,perStickGB:gb,speed,cl,heightMM,price,weightG:sticks*(type==='DDR5'?42:36),ecc:false,rdimm:false,rgb:false,desc:'',...extra});
export const RAM_KITS=[
R('d4-2x8-3200','Kingston Fury Beast 2×8 ГБ DDR4-3200','DDR4',2,8,3200,16,34,4500,{desc:'Базовый двухканал для бюджетных стендов.'}),
R('d4-2x16-3600','G.Skill Ripjaws V 2×16 ГБ DDR4-3600','DDR4',2,16,3600,18,42,8000,{desc:'Сладкая точка Zen 3: FCLK 1800, 32 ГБ.'}),
R('d4-2x32-3200','Corsair Vengeance LPX 2×32 ГБ DDR4-3200','DDR4',2,32,3200,16,34,13000,{desc:'64 ГБ низкопрофильной памяти — влезает под любой кулер.'}),
R('d4-rdimm-4x32','Samsung 4×32 ГБ DDR4-2666 ECC RDIMM','DDR4',4,32,2666,19,31,18000,{ecc:true,rdimm:true,desc:'Серверная ECC для X99/Xeon: 4 канала за вменяемые деньги.'}),
R('d5-2x16-6000','G.Skill Flare X5 2×16 ГБ DDR5-6000','DDR5',2,16,6000,30,33,11000,{desc:'EXPO-комплект под AM5: 6000 CL30 — эталон Zen 4/5.'}),
R('d5-2x24-6400','Kingston Fury Renegade 2×24 ГБ DDR5-6400','DDR5',2,24,6400,32,44,16000,{rgb:true,desc:'48 ГБ нестандартного объёма и RGB-гребень 44 мм.'}),
R('d5-2x32-6000','Corsair Vengeance 2×32 ГБ DDR5-6000','DDR5',2,32,6000,30,35,19000,{desc:'64 ГБ для offload-схем: LLM, не влезшие в VRAM, живут здесь.'}),
R('d5-2x48-6400','G.Skill Trident Z5 2×48 ГБ DDR5-6400','DDR5',2,48,6400,32,44,32000,{rgb:true,desc:'96 ГБ в двух модулях — максимум для потребительского двухканала.'}),
R('d5-4x32-5600','Kingston Fury Beast 4×32 ГБ DDR5-5600','DDR5',4,32,5600,36,35,38000,{desc:'128 ГБ. Внимание: 4 модуля DDR5 часто снижают частоту.'}),
R('d5-2x64-5600','Crucial 2×64 ГБ DDR5-5600','DDR5',2,64,5600,40,31,42000,{desc:'128 ГБ в 2 DIMM — редкие 64-гигабитные модули.'}),
R('d5-rdimm-8x64','Micron 8×64 ГБ DDR5-5600 ECC RDIMM','DDR5',8,64,5600,46,31,160000,{ecc:true,rdimm:true,weightG:8*55,desc:'512 ГБ восьмиканальной ECC для W790/TRX50.'}),
R('d5-rdimm-12x64','Samsung 12×64 ГБ DDR5-5600 ECC RDIMM','DDR5',12,64,5600,46,31,240000,{ecc:true,rdimm:true,weightG:12*55,desc:'768 ГБ на 12 каналов EPYC: DeepSeek-R1 671B Q4 целиком в RAM.'}),
];
export const ramById=id=>RAM_KITS.find(r=>r.id===id);
export const kitGB=k=>k.sticks*k.perStickGB;
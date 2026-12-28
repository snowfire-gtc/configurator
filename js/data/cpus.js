// Процессоры: настольные и серверные, Intel и AMD. flopsPerCycle — FP32 FLOP/такт/ядро (AVX2=32, AVX512=64).
const C=(id,name,brand,year,socket,cores,threads,boost,tdp,idleW,memTypes,channels,maxRamGB,pcieGen,pcieLanes,igpu,ecc,price,extra={})=>({id,name,brand,year,socket,cores,threads,boostGHz:boost,tdp,idleW,memTypes,channels,maxRamGB,pcieGen,pcieLanes,igpu,ecc,fpc:32,price,weightG:55,desc:'',...extra});
export const CPUS=[
C('12400f','Core i5-12400F','Intel',2022,'LGA1700',6,12,4.4,117,12,['DDR4','DDR5'],2,128,5,20,false,false,11000,{desc:'Народный Alder Lake: 6P-ядер, холодный и дешёвый.'}),
C('13600k','Core i5-13600K','Intel',2022,'LGA1700',14,20,5.1,181,16,['DDR4','DDR5'],2,192,5,20,true,false,22000,{desc:'Raptor Lake 6P+8E — лучший баланс цены и多线程 в 2022.'}),
C('14700k','Core i7-14700K','Intel',2023,'LGA1700',20,28,5.6,253,20,['DDR4','DDR5'],2,192,5,20,true,false,33000,{desc:'8P+12E: горячий, требует 280-мм СЖО и выше.'}),
C('14900k','Core i9-14900K','Intel',2023,'LGA1700',24,32,6.0,253,25,['DDR4','DDR5'],2,192,5,20,true,false,44000,{desc:'6 ГГц из коробки. Пиковое потребление уходит за 300 Вт.'}),
C('285k','Core Ultra 9 285K','Intel',2024,'LGA1851',24,24,5.7,250,22,['DDR5'],2,256,5,24,true,false,52000,{fpc:64,desc:'Arrow Lake на LGA1851: AVX-512 вернулся, HT убран, нрав стал холоднее.'}),
C('e5-2699v4','Xeon E5-2699 v4','Intel',2016,'LGA2011-3',22,44,3.6,145,25,['DDR4'],4,1536,3,40,false,true,9000,{weightG:90,desc:'Broadwell-EP с барахолок: 4 канала DDR4 ECC за копейки.'}),
C('w9-3495x','Xeon w9-3495X','Intel',2023,'LGA4677',56,112,4.8,350,45,['DDR5'],8,4096,5,112,false,true,480000,{fpc:64,weightG:110,desc:'Sapphire Rapids WS: 8 каналов DDR5 RDIMM и 112 линий PCIe 5.0.'}),
C('5600','Ryzen 5 5600','AMD',2022,'AM4',6,12,4.4,65,10,['DDR4'],2,128,4,24,false,false,9000,{desc:'Zen 3 за минимум денег: 65 Вт и дешёвые платы B550.'}),
C('5800x3d','Ryzen 7 5800X3D','AMD',2022,'AM4',8,16,4.5,120,14,['DDR4'],2,128,4,24,false,false,26000,{desc:'Первый 3D V-Cache: игровой магия на AM4.'}),
C('5950x','Ryzen 9 5950X','AMD',2020,'AM4',16,32,4.9,142,18,['DDR4'],2,128,4,24,false,false,30000,{desc:'16 ядер Zen 3 — вершина AM4 для работы.'}),
C('7600','Ryzen 5 7600','AMD',2023,'AM5',6,12,5.1,65,12,['DDR5'],2,192,5,28,true,false,15000,{desc:'Zen 4 non-X: 65 Вт, есть iGPU — стенд живёт даже без видеокарты.'}),
C('7800x3d','Ryzen 7 7800X3D','AMD',2023,'AM5',8,16,5.0,120,12,['DDR5'],2,192,5,28,true,false,33000,{desc:'Лучший игровой CPU своей эпохи при смешных 120 Вт.'}),
C('7950x','Ryzen 9 7950X','AMD',2022,'AM5',16,32,5.7,170,20,['DDR5'],2,192,5,28,true,false,42000,{desc:'16 ядер Zen 4, буст до 5.7 ГГц — рендер и компиляция без компромиссов.'}),
C('9950x','Ryzen 9 9950X','AMD',2024,'AM5',16,32,5.7,170,20,['DDR5'],2,256,5,28,true,false,52000,{fpc:64,desc:'Zen 5: полноценный AVX-512, +15% IPC. Флагман AM5 для рабочих станций.'}),
C('9950x3d','Ryzen 9 9950X3D','AMD',2025,'AM5',16,32,5.7,170,20,['DDR5'],2,256,5,28,true,false,62000,{fpc:64,desc:'Zen 5 + 3D V-Cache: и игры, и 16-ядерная работа в одном чипе.'}),
C('tr7970x','Threadripper 7970X','AMD',2023,'sTR5',32,64,5.3,350,45,['DDR5'],4,1024,5,48,false,true,250000,{fpc:64,weightG:120,desc:'Storm Peak: 4 канала RDIMM, 48 линий PCIe 5.0 — фундамент multi-GPU станции.'}),
C('epyc9654','EPYC 9654 (Genoa)','AMD',2022,'SP5',96,192,3.7,360,60,['DDR5'],12,6144,5,128,false,true,850000,{fpc:64,weightG:150,desc:'96 ядер Zen 4, 12 каналов DDR5 (≈537 ГБ/с!) — CPU-инференс гигантов и 128 линий PCIe.'}),
];
export const cpuById=id=>CPUS.find(c=>c.id===id);
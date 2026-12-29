// SPDX-License-Identifier: GPL-3.0-or-later
// Каталог LLM, клиентов, бэкендов, CUDA-движков, форматов, KV-квантов, draft и облачных тарифов.
const L=(id,name,arch,params,active,layers,hidden,kvHeads,headDim,kvScale,ctxMax,star=false,note='',tableGB=0)=>({id,name,arch,paramsB:params,activeB:active,layers,hidden,kvHeads,headDim,kvScale,ctxMax,star,note,tableGB,moe:active<params});
export const LLMS=[
L('ds1412','DeepSeek 1412','Dense·GQA',14.12,14.12,48,5120,8,128,1,131072,true,'плотная 14.1B — Strata не поддерживает dense'),
L('qwen38','Qwen3.8 Flash Next','MoE·hybrid',125,3.8,48,4096,4,128,.22,262144,true,'125B total / 3.8B active · 24 576 экспертов · Engram 28.8 ГБ',28.8),
L('qwen435','Qwen4-35B-A3B','MoE·A3B',35,3,48,5120,8,128,1,131072,true,'35B total / 3B active — MoE, не dense'),
L('llama8','Llama-3.1-8B','Dense·GQA',8,8,32,4096,8,128,1,131072,false),
L('r1671','DeepSeek-R1 671B','MoE·MLA',671,37,61,7168,128,128,.08,131072,false,'MLA сжимает KV ×12'),
L('ds1214','DeepSeek-V4.1-Flash-1214','MoE·MLA',550,21,61,7168,128,128,.08,131072,false,'GSQ-RCO · Engram 103 ГБ · drafter DSpark-3',103),
];
export const REQUIRED_IDS=['ds1412','qwen38','qwen435'];
export const QUANTS={q4:{bpp:.58,label:'Q4'},q8:{bpp:1.05,label:'Q8'},fp16:{bpp:2,label:'FP16'}};
export const KV_QUANTS={fp16:{bpe:2,label:'KV FP16'},q8:{bpe:1,label:'KV Q8'},q4:{bpe:.5,label:'KV Q4'}};

export const BACKENDS={
  cuda:{label:'CUDA',full:'CUDA (NVIDIA)',color:'#76b900'},
  rocm:{label:'ROCm/HIP',full:'ROCm / HIP (AMD)',color:'#ff4444'},
  vulkan:{label:'Vulkan/Arc',full:'Vulkan / Intel Arc',color:'#a05cff'},
  metal:{label:'Metal',full:'Metal (Apple)',color:'#38bdf8'},
  cpu:{label:'CPU',full:'CPU (llama.cpp)',color:'#8b5cf6'},
};
export function gpuBackends(g){
  if(!g)return ['cpu'];
  if(/Radeon|RX |MI\d/i.test(g.name))return ['rocm','vulkan'];
  if(/Arc|Intel/i.test(g.name))return ['vulkan'];
  return ['cuda','vulkan'];
}
// Движки Strata: CUDA 13 — Turing+ (RTX 20xx+), драйвер 580+; CUDA 12 — старые карты (Pascal/Volta), experimental.
export const CUDA_ENGINES={
  cuda12:{id:'cuda12',label:'CUDA 12',archs:'Maxwell–Blackwell (GTX 9xx–RTX 50xx)',driver:'≥576.02',minYear:0,oldOk:true},
  cuda13:{id:'cuda13',label:'CUDA 13',archs:'Turing+ (RTX 20xx–50xx)',driver:'≥580',minYear:2018,oldOk:false},
};
export const FORMATS={
  gguf:{label:'GGUF',desc:'llama.cpp: все бэкенды.',backends:['cuda','rocm','vulkan','metal','cpu'],eff:{cuda:.92,rocm:.82,vulkan:.80,metal:.88,cpu:1},prefillMul:1},
  gsq:{label:'GSQ / Strata pack',desc:'Собственный движок Strata: горячие эксперты в VRAM, CPU overlap, SSD-стрим, MTP.',backends:['cuda','rocm','vulkan','metal','cpu'],eff:{cuda:1.15,rocm:1.0,vulkan:.9,metal:1.0,cpu:.8},prefillMul:1.6},
  exl2:{label:'EXL2',desc:'ExLlamaV2: только CUDA.',backends:['cuda'],eff:{cuda:1.18,rocm:0,vulkan:0,metal:0,cpu:0},prefillMul:1.1},
  awq:{label:'AWQ',desc:'Activation-aware 4-bit: CUDA/ROCm.',backends:['cuda','rocm'],eff:{cuda:1.05,rocm:.95,vulkan:0,metal:.7,cpu:0},prefillMul:1.05},
  gptq:{label:'GPTQ',desc:'Классический 4-bit, CUDA.',backends:['cuda'],eff:{cuda:1,rocm:0,vulkan:0,metal:0,cpu:0},prefillMul:1},
  fp16:{label:'FP16',desc:'Полная точность.',backends:['cuda','rocm','vulkan','metal','cpu'],eff:{cuda:.7,rocm:.65,vulkan:.6,metal:.55,cpu:.3},prefillMul:.9},
};
export const CLIENTS=[
 {id:'strata',name:'Strata',desc:'Собственный C++ движок (без llama.cpp) для гигантских MoE: Windows/Linux + macOS 15+. Движки CUDA 12/13, HIP для AMD, Metal, Intel Arc. Горячие эксперты в VRAM, CPU считает холодные из RAM параллельно с GPU, при нехватке RAM — стрим с NVMe. MTP spec-dec по умолчанию. Dense не поддерживает.',
  platforms:['win','linux','mac'],backends:['cuda','rocm','vulkan','metal','cpu'],formats:['gsq','gguf'],
  engines:['cuda12','cuda13'],moeOnly:true,nvmeStream:true,autoSpec:true,specDec:true,multiGpu:true,expertSkip:true,
  note:'MIT · Niko1221 · CUDA 13: RTX 20+, драйвер 580+; CUDA 12: GTX 10/P40/V100 (experimental)'},
 {id:'basalt',name:'Basalt',desc:'Форк Strata, заточенный под RTX 50 (Blackwell): те же MoE-движки, GSQ, MTP, SSD-стрим.',
  platforms:['win','linux'],backends:['cuda'],formats:['gsq','gguf'],
  engines:['cuda12','cuda13'],moeOnly:true,nvmeStream:true,autoSpec:true,specDec:true,multiGpu:true,expertSkip:true,
  note:'community fork Strata · оптимизации под GB20x'},
 {id:'atomic',name:'Atomic Chat',desc:'Нативный macOS-клиент: Metal + MLX + llama.cpp + встроенный Strata как выбираемый движок.',
  platforms:['mac'],backends:['metal'],formats:['gguf','gsq'],specDec:true,multiGpu:false,note:'S-бейдж = модель на движке Strata'},
 {id:'lmstudio',name:'LM Studio',desc:'Популярный GUI: CUDA/Vulkan/Metal/llama.cpp, GGUF/EXL2/AWQ.',
  platforms:['win','mac','linux'],backends:['cuda','vulkan','metal','cpu'],formats:['gguf','exl2','awq'],specDec:true,multiGpu:true},
 {id:'gpt4all',name:'GPT4All',desc:'CPU-first, приватность, работает без GPU.',
  platforms:['win','mac','linux'],backends:['cpu','cuda','vulkan','metal'],formats:['gguf'],specDec:false,multiGpu:false},
 {id:'ollama',name:'Ollama',desc:'CLI + REST API, стандарт для агентов; llama.cpp под капотом.',
  platforms:['win','mac','linux'],backends:['cuda','rocm','vulkan','metal','cpu'],formats:['gguf'],specDec:false,multiGpu:true},
 {id:'jan',name:'Jan',desc:'Опенсорсный desktop: Electron + llama.cpp.',
  platforms:['win','mac','linux'],backends:['cuda','vulkan','metal','cpu'],formats:['gguf'],specDec:false,multiGpu:false},
 {id:'msty',name:'Msty',desc:'Локальные + облачные модели в одном UI.',
  platforms:['win','mac','linux'],backends:['cuda','rocm','vulkan','metal','cpu'],formats:['gguf','exl2'],specDec:true,multiGpu:true},
 {id:'koboldcpp',name:'KoboldCpp',desc:'llama.cpp с ручной настройкой offload-слоёв.',
  platforms:['win','mac','linux'],backends:['cuda','rocm','vulkan','cpu'],formats:['gguf'],specDec:false,multiGpu:false},
 {id:'tgwui',name:'Text Generation WebUI',desc:'ExLlamaV2 / Transformers / AWQ / GPTQ — всё в одном.',
  platforms:['win','linux'],backends:['cuda','rocm'],formats:['gguf','exl2','awq','gptq','fp16'],specDec:true,multiGpu:true},
];
export const clientById=id=>CLIENTS.find(c=>c.id===id);
export const DRAFTS=[
 {id:'none',name:'без draft',paramsB:0},
 {id:'mtp',name:'MTP-голова (0.5B)',paramsB:.5},
 {id:'d1',name:'1B draft',paramsB:1},
 {id:'d3',name:'3B draft',paramsB:3},
 {id:'d7',name:'7B draft',paramsB:7},
];
export const CLOUD_APIS=[
 {id:'gpt4o',name:'GPT-4o',inPerM:230,outPerM:920},
 {id:'claude',name:'Claude Sonnet',inPerM:280,outPerM:1400},
 {id:'gemini',name:'Gemini Flash',inPerM:30,outPerM:120},
 {id:'deepseek',name:'DeepSeek API',inPerM:25,outPerM:100},
 {id:'groq',name:'Groq Llama-70B',inPerM:55,outPerM:75},
];
export const APPLE_CHIPS=[
 {id:'m1max',name:'Apple M1 Max',year:2021,gpuCores:32,memBWs:400,maxMemGB:64,desc:'400 ГБ/с unified.'},
 {id:'m2ultra',name:'Apple M2 Ultra',year:2023,gpuCores:76,memBWs:800,maxMemGB:192,desc:'UltraFusion, 800 ГБ/с.'},
 {id:'m4max',name:'Apple M4 Max',year:2024,gpuCores:40,memBWs:546,maxMemGB:128,desc:'546 ГБ/с.'},
 {id:'m4ultra',name:'Apple M4 Ultra',year:2025,gpuCores:80,memBWs:819,maxMemGB:512,desc:'512 ГБ unified — Qwen3.8 125B без SSD.'},
];
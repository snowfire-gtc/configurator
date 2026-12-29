// SPDX-License-Identifier: GPL-3.0-or-later
// Каталог LLM, клиентов, бэкендов, форматов, KV-квантов, draft-моделей и облачных тарифов.
const L=(id,name,arch,params,active,layers,hidden,kvHeads,headDim,kvScale,ctxMax,star=false,note='')=>({id,name,arch,paramsB:params,activeB:active,layers,hidden,kvHeads,headDim,kvScale,ctxMax,star,note,moe:active<params});
export const LLMS=[
L('ds1412','DeepSeek 1412','Dense·GQA',14.12,14.12,48,5120,8,128,1,131072,true,'плотная 14.1B'),
L('qwen38','Qwen3.8 Flash Next','MoE·hybrid',80,3.8,48,4096,4,128,.22,262144,true,'80B total / 3.8B active'),
L('qwen435','Qwen4-35B','Dense·GQA',35,35,64,6144,8,128,1,131072,true,'плотная 35B флагман'),
L('llama8','Llama-3.1-8B','Dense·GQA',8,8,32,4096,8,128,1,131072,false),
L('r1671','DeepSeek-R1 671B','MoE·MLA',671,37,61,7168,128,128,.08,131072,false,'MLA сжимает KV ×12'),
];
export const REQUIRED_IDS=['ds1412','qwen38','qwen435'];
export const QUANTS={q4:{bpp:.58,label:'Q4'},q8:{bpp:1.05,label:'Q8'},fp16:{bpp:2,label:'FP16'}};
export const KV_QUANTS={fp16:{bpe:2,label:'KV FP16'},q8:{bpe:1,label:'KV Q8'},q4:{bpe:.5,label:'KV Q4'}};

export const BACKENDS={
  cuda:{label:'CUDA',full:'CUDA (NVIDIA)',color:'#76b900'},
  rocm:{label:'ROCm',full:'ROCm (AMD)',color:'#ff4444'},
  vulkan:{label:'Vulkan',full:'Vulkan (кросс-вендор)',color:'#a05cff'},
  metal:{label:'Metal',full:'Metal (Apple)',color:'#38bdf8'},
  cpu:{label:'CPU',full:'CPU (llama.cpp)',color:'#8b5cf6'},
};
// какой бэкенд реально доступен на конкретном железе
export function gpuBackends(g){
  if(!g)return ['cpu'];
  if(/Radeon|RX |MI\d/i.test(g.name))return ['rocm','vulkan'];
  if(/Arc|Intel/i.test(g.name))return ['vulkan'];
  return ['cuda','vulkan'];
}
export const FORMATS={
  gguf:{label:'GGUF',desc:'llama.cpp: работает на всех бэкендах.',backends:['cuda','rocm','vulkan','metal','cpu'],eff:{cuda:.92,rocm:.82,vulkan:.80,metal:.88,cpu:1},prefillMul:1},
  exl2:{label:'EXL2',desc:'ExLlamaV2: только CUDA, максимум скорости.',backends:['cuda'],eff:{cuda:1.18,rocm:0,vulkan:0,metal:0,cpu:0},prefillMul:1.1},
  awq:{label:'AWQ',desc:'Activation-aware 4-bit: CUDA/ROCm.',backends:['cuda','rocm'],eff:{cuda:1.05,rocm:.95,vulkan:0,metal:.7,cpu:0},prefillMul:1.05},
  gptq:{label:'GPTQ',desc:'Классический 4-bit, CUDA.',backends:['cuda'],eff:{cuda:1,rocm:0,vulkan:0,metal:0,cpu:0},prefillMul:1},
  fp16:{label:'FP16',desc:'Полная точность, максимум VRAM.',backends:['cuda','rocm','vulkan','metal','cpu'],eff:{cuda:.7,rocm:.65,vulkan:.6,metal:.55,cpu:.3},prefillMul:.9},
};
export const CLIENTS=[
 {id:'strata',name:'Strata',desc:'Apple Silicon: Metal + ANE, unified memory.',backends:['metal'],formats:['gguf','fp16'],specDec:true,multiGpu:false},
 {id:'atomic',name:'Atomic Chat',desc:'Нативный macOS: Metal + ANE.',backends:['metal'],formats:['gguf'],specDec:false,multiGpu:false},
 {id:'basalt',name:'Basalt',desc:'Vulkan-first кроссплатформенный клиент: GGUF/EXL2/AWQ, spec-dec, мульти-GPU.',backends:['vulkan','cuda','rocm','metal','cpu'],formats:['gguf','exl2','awq'],specDec:true,multiGpu:true},
 {id:'lmstudio',name:'LM Studio',desc:'Популярный GUI: CUDA/Vulkan/Metal/llama.cpp.',backends:['cuda','vulkan','metal','cpu'],formats:['gguf','exl2','awq'],specDec:true,multiGpu:true},
 {id:'gpt4all',name:'GPT4All',desc:'CPU-first, приватность, работает без GPU.',backends:['cpu','cuda','vulkan','metal'],formats:['gguf'],specDec:false,multiGpu:false},
 {id:'ollama',name:'Ollama',desc:'CLI + REST API, стандарт для агентов.',backends:['cuda','rocm','vulkan','metal','cpu'],formats:['gguf'],specDec:false,multiGpu:true},
 {id:'jan',name:'Jan',desc:'Опенсорсный desktop: Electron + llama.cpp.',backends:['cuda','vulkan','metal','cpu'],formats:['gguf'],specDec:false,multiGpu:false},
 {id:'msty',name:'Msty',desc:'Локальные + облачные модели в одном UI.',backends:['cuda','rocm','vulkan','metal','cpu'],formats:['gguf','exl2'],specDec:true,multiGpu:true},
 {id:'koboldcpp',name:'KoboldCpp',desc:'llama.cpp с ручной настройкой offload-слоёв.',backends:['cuda','rocm','vulkan','cpu'],formats:['gguf'],specDec:false,multiGpu:false},
 {id:'tgwui',name:'Text Generation WebUI',desc:'ExLlamaV2 / Transformers / AWQ / GPTQ — всё в одном.',backends:['cuda','rocm'],formats:['gguf','exl2','awq','gptq','fp16'],specDec:true,multiGpu:true},
];
export const clientById=id=>CLIENTS.find(c=>c.id===id);
export const DRAFTS=[
 {id:'none',name:'без draft',paramsB:0},
 {id:'d05',name:'0.5B draft',paramsB:.5},
 {id:'d1',name:'1B draft',paramsB:1},
 {id:'d3',name:'3B draft',paramsB:3},
 {id:'d7',name:'7B draft',paramsB:7},
];
// ₽ за 1 млн токенов (ввод/вывод), ориентир рынка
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
 {id:'m4max',name:'Apple M4 Max',year:2024,gpuCores:40,memBWs:546,maxMemGB:128,desc:'546 ГБ/с, идеален для Strata.'},
 {id:'m4ultra',name:'Apple M4 Ultra',year:2025,gpuCores:80,memBWs:819,maxMemGB:512,desc:'512 ГБ unified — R1-671B Q4 целиком.'},
];
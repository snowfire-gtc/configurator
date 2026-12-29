// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 snowfire-gtc — RIG//LAB
// Каталог LLM, клиентов, платформ и форматов моделей.
const L=(id,name,arch,params,active,layers,hidden,kvHeads,headDim,kvScale,ctxMax,star=false,note='')=>({id,name,arch,paramsB:params,activeB:active,layers,hidden,kvHeads,headDim,kvScale,ctxMax,star,note});
export const LLMS=[
L('ds1412','DeepSeek 1412','Dense·GQA',14.12,14.12,48,5120,8,128,1,131072,true,'плотная 14.1B, релиз 14/12'),
L('qwen38','Qwen3.8 Flash Next','MoE·hybrid',80,3.8,48,4096,4,128,.22,262144,true,'80B total / 3.8B active, линейное внимание'),
L('qwen435','Qwen4-35B','Dense·GQA',35,35,64,6144,8,128,1,131072,true,'плотная 35B флагман'),
L('llama8','Llama-3.1-8B','Dense·GQA',8,8,32,4096,8,128,1,131072,false),
L('r1671','DeepSeek-R1 671B','MoE·MLA',671,37,61,7168,128,128,.08,131072,false,'MLA сжимает KV-кэш ×12'),
];
export const REQUIRED_IDS=['ds1412','qwen38','qwen435'];
export const QUANTS={q4:{bpp:.58,label:'Q4'},q8:{bpp:1.05,label:'Q8'},fp16:{bpp:2,label:'FP16'}};

/* ── Форматы моделей ── */
// Эффективность: множитель к "сырой" полосе памяти для скорости генерации токенов.
// cuda: NVIDIA, rocm: AMD, metal: Apple Silicon, cpu: универсальный CPU-бэкенд (llama.cpp / MLX).
export const FORMATS={
  gguf: {label:'GGUF',desc:'Универсальный квант llama.cpp/MLX. Работает везде: CUDA, ROCm, Metal, CPU.',backends:['cuda','rocm','metal','cpu'],eff:{cuda:0.92,rocm:0.82,metal:0.88,cpu:1.0},prefillMul:1.0},
  exl2: {label:'EXL2',desc:'ExLlamaV2: бит-per-weight квант, лучший на NVIDIA. Не работает на Mac/AMD.',backends:['cuda'],eff:{cuda:1.18,rocm:0,metal:0,cpu:0},prefillMul:1.1},
  awq:  {label:'AWQ',desc:'Activation-aware 4-bit. Быстро на CUDA/ROCm, медленнее на Metal.',backends:['cuda','rocm','metal'],eff:{cuda:1.05,rocm:0.95,metal:0.7,cpu:0},prefillMul:1.05},
  gptq: {label:'GPTQ',desc:'Классический 4-bit. Хорош на CUDA, не поддерживается ROCm/Metal во всех клиентах.',backends:['cuda'],eff:{cuda:1.0,rocm:0,metal:0,cpu:0},prefillMul:1.0},
  fp16: {label:'FP16/BF16',desc:'Полная точность — максимум VRAM, максимум качества. Для H100/A100.',backends:['cuda','rocm','metal','cpu'],eff:{cuda:0.7,rocm:0.65,metal:0.55,cpu:0.3},prefillMul:0.9},
};

/* ── Платформы исполнения (определяются железом) ── */
export const BACKENDS={
  cuda: {label:'CUDA (NVIDIA)',color:'#76b900'},
  rocm: {label:'ROCm (AMD)',color:'#ff4444'},
  metal:{label:'Metal (Apple Silicon)',color:'#0066cc'},
  cpu:  {label:'CPU (llama.cpp/MLX)',color:'#8b5cf6'},
};

/* ── Десктопные LLM-клиенты ──
   backends — список поддерживаемых платформ, в порядке предпочтения.
   quantPref — предпочитаемые кванты; offloadStyle — как клиент стримит VRAM↔RAM.
   minRamGB — минимум системной RAM для самого приложения + offload-буфера.
   unifiedOK — умеет ли использовать unified memory (Apple Silicon) как VRAM.
   specDec — поддержка speculative decoding (ускоряет генерацию через draft-модель).
*/
export const CLIENTS=[
  {id:'strata',name:'Strata',desc:'Премиум-клиент для Apple Silicon: Metal-ускорение, ANE, unified memory.',
   platforms:['mac'],backends:['metal'],formats:['gguf','fp16'],quantPref:['q4','q8'],offloadStyle:'unified',
   minRamGB:8,unifiedOK:true,specDec:true,multiGpu:false,
   note:'Лучший выбор для Mac. На M4 Ultra 512 ГБ тянет R1-671B Q4 в unified memory.'},
  {id:'atomic',name:'Atomic Chat',desc:'Нативное macOS-приложение: Metal + ANE, красивый интерфейс, чат с файлами.',
   platforms:['mac'],backends:['metal'],formats:['gguf'],quantPref:['q4','q5'],offloadStyle:'unified',
   minRamGB:8,unifiedOK:true,specDec:false,multiGpu:false,
   note:'Apple Neural Engine даёт +10–15% к генерации на M-серии по сравнению с чистым Metal.'},
  {id:'lmstudio',name:'LM Studio',desc:'Самый популярный GUI-клиент: CUDA/ROCm/Metal/llama.cpp, GGUF/EXL2/AWQ.',
   platforms:['win','mac','linux'],backends:['cuda','rocm','metal','cpu'],formats:['gguf','exl2','awq'],quantPref:['q4','q5','q8'],offloadStyle:'auto',
   minRamGB:8,unifiedOK:true,specDec:true,multiGpu:true,
   note:'Автоподбор GPU/CPU split. На RTX 4090 + 128 ГБ RAM легко крутит 70B Q4.'},
  {id:'gpt4all',name:'GPT4All',desc:'Бесплатный Nomic-клиент: акцент на приватность, CPU-first, работает без GPU.',
   platforms:['win','mac','linux'],backends:['cpu','cuda','metal'],formats:['gguf'],quantPref:['q4'],offloadStyle:'cpu-bias',
   minRamGB:8,unifiedOK:true,specDec:false,multiGpu:false,
   note:'Оптимизирован для CPU: AVX2/AVX-512 критичны. Ryzen 9 9950X даёт +40% к генерации.'},
  {id:'ollama',name:'Ollama',desc:'CLI-сервис с REST API. De-facto стандарт для локальных LLM-агентов.',
   platforms:['win','mac','linux'],backends:['cuda','rocm','metal','cpu'],formats:['gguf'],quantPref:['q4','q8'],offloadStyle:'auto',
   minRamGB:4,unifiedOK:true,specDec:false,multiGpu:true,
   note:'Лучший бэкенд для агентов и IDE-плагинов (Continue, Cursor, Aider).'},
  {id:'jan',name:'Jan',desc:'Опенсорсный альтернатив ChatGPT Desktop: Electron + llama.cpp.',
   platforms:['win','mac','linux'],backends:['cuda','metal','cpu'],formats:['gguf'],quantPref:['q4','q8'],offloadStyle:'auto',
   minRamGB:8,unifiedOK:true,specDec:false,multiGpu:false,
   note:'Лёгкий, красивый, без телеметрии. Идеален для одиночных чатов.'},
  {id:'msty',name:'Msty',desc:'Мультиплатформенный клиент с поддержкой кучи провайдеров: локальные + облачные.',
   platforms:['win','mac','linux'],backends:['cuda','rocm','metal','cpu'],formats:['gguf','exl2'],quantPref:['q4','q5'],offloadStyle:'auto',
   minRamGB:8,unifiedOK:true,specDec:true,multiGpu:true,
   note:'Можно держать одновременно локальную и облачную модель и переключаться.'},
  {id:'chatbox',name:'ChatBox',desc:'Минималистичный чат-клиент, нативный UI, подключается к Ollama/LM Studio.',
   platforms:['win','mac','linux'],backends:['cuda','metal','cpu'],formats:['gguf'],quantPref:['q4'],offloadStyle:'auto',
   minRamGB:4,unifiedOK:true,specDec:false,multiGpu:false,
   note:'Сам по себе не крутит модели — нужен бэкенд (Ollama/LM Studio).'},
  {id:'koboldcpp',name:'KoboldCpp',desc:'Для ролевых игр и длинного контекста: llama.cpp с кучей твиков.',
   platforms:['win','mac','linux'],backends:['cuda','rocm','cpu'],formats:['gguf'],quantPref:['q4','q5','q8'],offloadStyle:'manual',
   minRamGB:8,unifiedOK:false,specDec:false,multiGpu:false,
   note:'Ручная настройка offload-слоёв — максимум контроля для энтузиастов.'},
  {id:'tgwui',name:'Text Generation WebUI (oobabooga)',desc:'Самый гибкий UI: ExLlamaV2, Transformers, AutoGPTQ, AWQ, GGUF — всё в одном.',
   platforms:['win','linux'],backends:['cuda','rocm'],formats:['gguf','exl2','awq','gptq','fp16'],quantPref:['q4','exl2'],offloadStyle:'manual',
   minRamGB:16,unifiedOK:false,specDec:true,multiGpu:true,
   note:'De-facto стандарт для энтузиастов NVIDIA. Поддерживает LoRA и адаптеры.'},
];
export const clientById=id=>CLIENTS.find(c=>c.id===id);

/* ── Apple Silicon — unified memory ── */
export const APPLE_CHIPS=[
  {id:'m1max',name:'Apple M1 Max',year:2021,gpuCores:32,memBWs:400,maxMemGB:64,desc:'Первый унифицированный 10-ядерник: 400 ГБ/с на общей памяти.'},
  {id:'m2ultra',name:'Apple M2 Ultra',year:2023,gpuCores:76,memBWs:800,maxMemGB:192,desc:'UltraFusion склеивает 2 чипа: 76 GPU-ядер и 800 ГБ/с — 70B в unified.'},
  {id:'m4max',name:'Apple M4 Max',year:2024,gpuCores:40,memBWs:546,maxMemGB:128,desc:'16-ядерный CPU + 40 GPU + 546 ГБ/с. Страта + R1 70B = реальность.'},
  {id:'m4ultra',name:'Apple M4 Ultra',year:2025,gpuCores:80,memBWs:819,maxMemGB:512,desc:'Вершина: 512 ГБ unified memory. R1-671B Q4 полностью в памяти — без offload.'},
];
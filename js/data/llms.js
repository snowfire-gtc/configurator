// Каталог моделей. Обязательные: DeepSeek 1412, Qwen3.8 Flash Next, Qwen4-35B.
// Спецификации будущих моделей — редактируемые допущения (см. README): params/active в млрд, kvScale учитывает MLA/гибридное внимание.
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
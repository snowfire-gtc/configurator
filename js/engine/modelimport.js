// SPDX-License-Identifier: GPL-3.0-or-later
// Импорт модели: GGUF (метаданные), HF config.json, ручной ввод.
const ARCH_PARAMS={llama:1,qwen:1,qwen2:1,qwen3:1,mistral:1,gemma:1,gemma2:1,phi:1,deepseek:1,deepseek2:1,gpt2:1,falcon:1,command:1};
function guessParams(layers,hidden,vocab,heads){
  const attn=4*hidden*hidden, ffn=3*hidden*Math.round(hidden*8/3/256)*256;
  return (layers*(attn+ffn)+2*vocab*hidden)/1e9;
}
export function fromManual(o){
  const layers=Math.max(1,o.layers|0),hidden=Math.max(64,o.hidden|0);
  const kvHeads=Math.max(1,o.kvHeads|0),headDim=Math.max(32,o.headDim|0);
  const paramsB=Math.max(.05,+o.paramsB||guessParams(layers,hidden,32000,hidden/headDim));
  const activeB=Math.min(paramsB,Math.max(.05,+o.activeB||paramsB));
  return {id:'custom',name:o.name||'Импортированная модель',arch:activeB<paramsB?'MoE·custom':'Dense·custom',
    paramsB,activeB,layers,hidden,kvHeads,headDim,kvScale:+o.kvScale||1,ctxMax:Math.max(2048,o.ctxMax|0||131072),
    star:false,note:'импорт пользователя',moe:activeB<paramsB,custom:true};
}
export function parseHFConfig(json){
  const c=typeof json==='string'?JSON.parse(json):json;
  const layers=c.num_hidden_layers??c.n_layer??c.n_layers??32;
  const hidden=c.hidden_size??c.n_embd??4096;
  const heads=c.num_attention_heads??c.n_head??32;
  const kvHeads=c.num_key_value_heads??heads;
  const vocab=c.vocab_size??32000;
  const moe=c.num_local_experts??c.num_experts??0;
  const active=moe?(c.num_experts_per_tok??2)/moe:1;
  const paramsB=+c.num_parameters/1e9||guessParams(layers,hidden,vocab,heads)*(moe?moe/2:1);
  return fromManual({name:c.model_type?`${c.model_type} (импорт)`:'HF config',layers,hidden,kvHeads,
    headDim:Math.round(hidden/heads),paramsB,activeB:paramsB*active,ctxMax:c.max_position_embeddings??131072,
    kvScale:c.attention_sliding_window?.25:1});
}
// GGUF: читаем только метаданные (тензоры не трогаем)
export function parseGGUF(buf){
  const dv=new DataView(buf),u8=new Uint8Array(buf);let p=0;
  const magic=dv.getUint32(0,true);
  if(magic!==0x46554747)throw new Error('Не GGUF (magic)');
  p=4;const ver=dv.getUint32(p,true);p+=4;
  if(ver<2||ver>3)throw new Error('GGUF v'+ver+' не поддержан');
  p+=8; // tensor_count u64
  const kvCount=Number(dv.getBigUint64(p,true));p+=8;
  const rdStr=()=>{const n=Number(dv.getBigUint64(p,true));p+=8;
    const s=new TextDecoder().decode(u8.subarray(p,p+n));p+=n;return s;};
  const skip=(t)=>{
    switch(t){
      case 0:case 1:case 7:p+=1;break;
      case 2:case 3:p+=2;break;
      case 4:case 5:case 6:p+=4;break;
      case 8:rdStr();break;
      case 9:{const et=dv.getUint32(p,true);p+=4;const n=Number(dv.getBigUint64(p,true));p+=8;
        if(et===8){for(let i=0;i<n;i++)rdStr();}else{const sz={0:1,1:1,2:2,3:2,4:4,5:4,6:4,7:1,10:8,11:8,12:8}[et]||4;p+=n*sz;}break;}
      case 10:case 11:case 12:p+=8;break;
      default:throw new Error('тип '+t);
    }};
  const rdVal=(t)=>{
    switch(t){
      case 0:return dv.getUint8(p);case 1:return dv.getInt8(p);
      case 2:return dv.getUint16(p,true);case 3:return dv.getInt16(p,true);
      case 4:return dv.getUint32(p,true);case 5:return dv.getInt32(p,true);
      case 6:return dv.getFloat32(p,true);case 7:return !!dv.getUint8(p);
      case 8:return rdStr();
      case 10:return Number(dv.getBigUint64(p,true));case 11:return Number(dv.getBigInt64(p,true));
      case 12:return dv.getFloat64(p,true);
      default:{const s=p;skip(t);return null;}
    }};
  const meta={};
  for(let i=0;i<kvCount&&p<u8.length;i++){
    const key=rdStr(),t=dv.getUint32(p,true);p+=4;
    const want=/^(general\.(architecture|name)|.*\.(block_count|embedding_length|context_length|attention\.head_count|attention\.head_count_kv|expert_count|expert_used_count|vocab_size))$/.test(key);
    if(want&&t!==9){const before=p;const v=rdVal(t);if(t!==9)p=before+({0:1,1:1,2:2,3:2,4:4,5:4,6:4,7:1,10:8,11:8,12:8}[t]||(t===8?p-before:4));meta[key]=v;}
    else skip(t);
  }
  const arch=meta['general.architecture']||'llama';
  const g=k=>meta[`${arch}.${k}`];
  const layers=g('block_count')??32,hidden=g('embedding_length')??4096;
  const heads=g('attention.head_count')??32,kvHeads=g('attention.head_count_kv')??heads;
  const experts=g('expert_count')??0,used=g('expert_used_count')??0;
  const vocab=meta[`${arch}.vocab_size`]??32000;
  const paramsB=guessParams(layers,hidden,vocab,heads)*(experts?Math.max(1,experts/2):1);
  return fromManual({name:(meta['general.name']||arch)+' (GGUF)',layers,hidden,kvHeads,
    headDim:Math.round(hidden/heads),paramsB,activeB:experts?paramsB*(used||2)/experts:paramsB,
    ctxMax:g('context_length')??131072,kvScale:/deepseek2/.test(arch)?.08:1});
}
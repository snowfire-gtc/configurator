// Игровые метрики. P = 10·gen^0.55·FP32^0.3·(1+RT/100)^0.15 (gen — среднее по ★-моделям).
import { REQUIRED_IDS } from '../data/llms.js';
export const CATS=[
 {key:'power',icon:'⚡',title:'Абсолютная мощь',desc:'Чистая вычислительная сила: LLM-генерация × FP32 × RT.',unit:'балл',fmt:r=>r.scores.power},
 {key:'compact',icon:'◱',title:'Компактная мощь',desc:'Мощь на литр корпуса. Открытые стенды вне зачёта.',unit:'балл/л',fmt:r=>r.scores.compact},
 {key:'budget',icon:'₽',title:'Бюджетный монстр',desc:'Мощь на каждую 1000 ₽ суммы комплектующих.',unit:'балл/1000₽',fmt:r=>r.scores.budget},
 {key:'quiet',icon:'🌙',title:'Тихая мощь',desc:'Мощь со штрафом за каждый дБ сверх 20 дБА. Стенды вне зачёта.',unit:'балл',fmt:r=>r.scores.quiet},
 {key:'quietbudget',icon:'🎯',title:'Тихий бюджетный монстр',desc:'Тройной зачёт: мощь × тишина × дешевизна.',unit:'балл',fmt:r=>r.scores.quietbudget},
 {key:'eco',icon:'♻',title:'Энергоэффективность',desc:'Токенов в секунду на киловатт из розетки.',unit:'t/s·кВт',fmt:r=>r.scores.eco},
];
export function computeScores(B,pw,perf,compat){
  const req=perf.rows.filter(r=>REQUIRED_IDS.includes(r.m.id));
  const avgGen=req.reduce((a,r)=>a+(r.fit==='no'?0.3:r.gen),0)/req.length;
  const P=10*Math.pow(Math.max(0.1,avgGen),0.55)*Math.pow(Math.max(0.1,perf.totals.fp32),0.3)*Math.pow(1+perf.totals.rt/100,0.15);
  const liters=B.case.liters,price=B.price,dba=pw.noise.total;
  const qf=Math.pow(10,-(Math.max(18,dba)-20)/15);
  const bench=B.case.bench;
  return {scores:{power:P,compact:bench?0:P/liters,budget:P/(price/1000),quiet:bench?0:P*qf,quietbudget:bench?0:P*qf/(price/100000),eco:avgGen/(pw.wall/1000)},
    metrics:{price,weightKg:B.weightG/1000,liters,noise:dba,gen:avgGen,fp32:perf.totals.fp32,rt:perf.totals.rt,wall:pw.wall},
    eligible:!compat.some(i=>i.sev==='err'),bench};
}
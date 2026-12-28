// Рекорды: localStorage + опциональная LAN-синхронизация через server.js (zero-dep Node).
import { $, esc } from './ui.js';
const LS='riglab.records',LSN='riglab.nick',LSU='riglab.srv';
export class Records{
  constructor(hooks){this.hooks=hooks;this.local=[];this.lan=[];this.seeds=[];this.online=false;this.pending=[];this.cat='power';this.listeners=[];
    try{this.local=JSON.parse(localStorage.getItem(LS)||'[]');}catch(e){this.local=[];}
    this.mineIds=new Set(this.local.map(r=>r.id));
    this.url=(localStorage.getItem(LSU)||'').trim();
    this.detect();this._timer=setInterval(()=>this.detect(),30000);
  }
  onChange(fn){this.listeners.push(fn);}
  _emit(){this.listeners.forEach(f=>f());}
  save(){try{localStorage.setItem(LS,JSON.stringify(this.local));}catch(e){}}
  base(){return this.url||'';}
  async fetchT(path,opt={},ms=1600){const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),ms);
    try{const r=await fetch(this.base()+path,{...opt,signal:ctl.signal});clearTimeout(t);return r;}catch(e){clearTimeout(t);return null;}}
  async detect(){
    if(location.protocol==='file:'){this.setOnline(false);return;}
    const r=await this.fetchT('/api/health');
    if(r&&r.ok){try{const j=await r.json();if(j.service==='riglab-records'){this.setOnline(true);await this.pull();this.flush();return;}}catch(e){}}
    this.setOnline(false);
  }
  setOnline(on){if(this.online!==on){this.online=on;this._emit();}}
  async pull(){const r=await this.fetchT('/api/records',{},4000);if(!r||!r.ok)return;
    try{const j=await r.json();this.lan=(j.records||[]).map(x=>({...x,origin:'lan'}));this._emit();}catch(e){}}
  async flush(){for(const rec of [...this.pending]){const ok=await this.push(rec);if(ok)this.pending=this.pending.filter(x=>x.id!==rec.id);}}
  async push(rec){const r=await this.fetchT('/api/records',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(rec)},4000);return !!(r&&r.ok);}
  setUrl(u){this.url=u.trim();try{localStorage.setItem(LSU,this.url);}catch(e){};this.detect();}
  all(){const map=new Map();
    for(const r of this.seeds)map.set(r.id,{...r,origin:'seed'});
    for(const r of this.lan)map.set(r.id,{...r,origin:'lan',mine:this.mineIds.has(r.id)});
    for(const r of this.local)map.set(r.id,{...r,origin:this.online&&this.lan.some(x=>x.id===r.id)?'lan':'local',mine:true});
    return [...map.values()];}
  top(cat){const bench=cat==='compact'||cat==='quiet';
    return this.all().filter(r=>!(bench&&r.metrics?.bench)&&Number.isFinite(r.scores?.[cat]))
      .sort((a,b)=>b.scores[cat]-a.scores[cat]).slice(0,12);}
  async submit(rec){
    rec.mine=true;this.mineIds.add(rec.id);
    this.local=this.local.filter(r=>r.id!==rec.id);this.local.push(rec);this.save();
    if(this.online){const ok=await this.push(rec);if(!ok)this.pending.push(rec);else await this.pull();}
    this._emit();return this.online;
  }
  async remove(id){
    const rec=this.local.find(r=>r.id===id)||this.lan.find(r=>r.id===id);
    this.local=this.local.filter(r=>r.id!==id);this.save();this._emit();
    if(this.online&&this.lan.some(r=>r.id===id)){await this.fetchT('/api/records/'+encodeURIComponent(id),{method:'DELETE'},3000);await this.pull();}
    return rec;
  }
  async restore(rec){if(!rec)return;this.local.push(rec);this.mineIds.add(rec.id);this.save();
    if(this.online)await this.push(rec);this._emit();}
  nick(){return localStorage.getItem(LSN)||'Инженер';}
  setNick(n){try{localStorage.setItem(LSN,n);}catch(e){}}
}
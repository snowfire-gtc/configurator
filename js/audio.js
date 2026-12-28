// Звук стенда: шум вентиляторов следует за оборотами, гул помпы, UI-щелчки. Старт после первого жеста (политика браузера).
export const AudioBus={
  ctx:null,master:null,fanGain:null,fanFilter:null,pumpGain:null,enabled:true,
  init(){if(this.ctx)return;try{
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
    this.ctx=new C();this.master=this.ctx.createGain();this.master.gain.value=this.enabled?1:0;this.master.connect(this.ctx.destination);
    const len=2*this.ctx.sampleRate,buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate),d=buf.getChannelData(0);
    for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
    const src=this.ctx.createBufferSource();src.buffer=buf;src.loop=true;
    this.fanFilter=this.ctx.createBiquadFilter();this.fanFilter.type='lowpass';this.fanFilter.frequency.value=500;this.fanFilter.Q.value=0.6;
    this.fanGain=this.ctx.createGain();this.fanGain.gain.value=0;
    src.connect(this.fanFilter);this.fanFilter.connect(this.fanGain);this.fanGain.connect(this.master);src.start();
    const osc=this.ctx.createOscillator();osc.type='triangle';osc.frequency.value=84;
    this.pumpGain=this.ctx.createGain();this.pumpGain.gain.value=0;osc.connect(this.pumpGain);this.pumpGain.connect(this.master);osc.start();
  }catch(e){}},
  resume(){this.init();this.ctx?.resume?.();},
  setEnabled(on){this.enabled=on;if(this.master)this.master.gain.linearRampToValueAtTime(on?1:0,this.ctx.currentTime+0.15);},
  setLevels(rpm,fanCount,pump){if(!this.ctx)return;const t=this.ctx.currentTime;
    const g=Math.min(0.16,0.05*Math.sqrt(Math.max(0,fanCount))*rpm*rpm+(pump?0.004:0));
    this.fanGain.gain.linearRampToValueAtTime(g,t+0.25);
    this.fanFilter.frequency.linearRampToValueAtTime(240+rpm*1100,t+0.25);
    this.pumpGain.gain.linearRampToValueAtTime(pump?0.007:0,t+0.4);},
  blip(f=1300,dur=0.045,g=0.05,type='square'){if(!this.ctx||!this.enabled)return;const t=this.ctx.currentTime;
    const o=this.ctx.createOscillator(),gn=this.ctx.createGain();o.type=type;o.frequency.value=f;
    gn.gain.setValueAtTime(g,t);gn.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(gn);gn.connect(this.master);o.start(t);o.stop(t+dur+0.02);},
  tick(){this.blip(1400,0.04,0.035);},
  ok(){this.blip(660,0.09,0.06,'sine');setTimeout(()=>this.blip(880,0.14,0.06,'sine'),90);},
  err(){this.blip(170,0.16,0.07,'sawtooth');},
};
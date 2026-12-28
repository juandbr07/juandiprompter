/* Smart Retake: no external dependencies. Also exercised in Node. */
(function(root){
  const delays=Object.freeze([0,3,5,10]);
  function delay(value){return delays.includes(value)?value:3;}
  function blockAt(offsets,y){
    if(!offsets.length||!Number.isFinite(y))return -1;
    let low=0,high=offsets.length;
    while(low<high){const mid=(low+high)>>1;if(offsets[mid]<=y+0.75)low=mid+1;else high=mid;}
    return Math.max(0,low-1);
  }
  function setting(command){
    if(command==='set:retake:0'||command==='set:retake:1')return ['retake',Number(command.slice(-1))];
    const m=/^set:retakeDelay:(0|3|5|10)$/.exec(command);
    return m?['retakeDelay',Number(m[1])]:null;
  }
  class Countdown {
    constructor({now=()=>performance.now(),schedule=(fn,ms)=>setTimeout(fn,ms),unschedule=id=>clearTimeout(id)}={}){
      this.now=now;this.schedule=schedule;this.unschedule=unschedule;this.generation=0;this.timer=null;this.active=false;this.remaining=0;
    }
    cancel(){this.generation++;if(this.timer!==null)this.unschedule(this.timer);this.timer=null;this.active=false;this.remaining=0;}
    start(seconds,show,done){
      this.cancel();const token=this.generation,deadline=this.now()+delay(seconds)*1000;
      this.active=true;
      const step=()=>{
        if(token!==this.generation)return;
        const left=Math.max(0,Math.ceil((deadline-this.now())/1000));this.remaining=left;
        if(!left){this.timer=null;this.active=false;done();return;}
        show(left);this.timer=this.schedule(step,Math.max(1,deadline-this.now()-(left-1)*1000));
      };
      step();
    }
  }
  const api={delays,delay,blockAt,setting,Countdown};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.JPRetake=api;
})(typeof globalThis!=='undefined'?globalThis:this);

// SPDX-License-Identifier: GPL-3.0-or-later
class FrameInterpolation {
  constructor(source,log) {
    this.source=source;this.log=log;this.enabled=false;this.stats={fps:0,generated:0};
    this.canvas=document.createElement('canvas');this.canvas.id='eden-interpolated-canvas';
    source.after(this.canvas);
    this.observer=new MutationObserver(()=>this.syncStyle());
    this.observer.observe(source,{attributes:true,attributeFilter:['style']});this.syncStyle();
    addEventListener('pagehide',()=>{this.worker?.terminate();this.observer.disconnect();},{once:true});
  }
  syncStyle() {
    this.canvas.style.cssText=this.source.style.cssText;
    this.canvas.style.opacity='1';
    if(!this.enabled||!this.ready||!this.hasFrame)this.canvas.style.display='none';
  }
  setEnabled(enabled) {
    this.enabled=enabled;
    if(enabled&&!this.worker) {
      this.worker=new Worker('interpolation-worker.js',{type:'module',name:'Eden frame interpolation'});
      this.worker.onmessage=event=>{
        const message=event.data;
        if(message.type==='ready') {this.ready=true;this.syncStyle();}
        if(message.type==='ack') {this.busy=false;this.hasFrame=true;this.syncStyle();}
        if(message.type==='stats')this.stats=message;
        if(message.type==='error') {
          this.log('Frame interpolation failed: '+message.message);this.setEnabled(false);
        }
      };
      this.worker.onerror=event=>{this.log('Frame interpolation failed: '+event.message);this.setEnabled(false);};
      const offscreen=this.canvas.transferControlToOffscreen();
      this.worker.postMessage({type:'init',canvas:offscreen},[offscreen]);
    }
    this.worker?.postMessage({type:'enabled',enabled});
    // Keep the genuine canvas available for capture and restore it immediately on failure.
    this.source.style.opacity=enabled&&this.hasFrame?'0':'1';this.syncStyle();
    this.log('Frame interpolation '+(enabled?'enabled (one guest frame of latency)':'disabled'));
  }
  onGuestFrame() {
    if(!this.enabled||!this.ready||this.busy)return;
    this.busy=true;const timestamp=performance.now();
    requestAnimationFrame(async()=>{
      try {
        const image=await createImageBitmap(this.source);
        if(!this.enabled){image.close();this.busy=false;return;}
        this.worker.postMessage({type:'frame',image,timestamp},[image]);
        this.source.style.opacity=this.hasFrame?'0':'1';
      } catch(error) {this.busy=false;this.log('Frame capture failed: '+error);this.setEnabled(false);}
    });
  }
}
window.FrameInterpolation=FrameInterpolation;

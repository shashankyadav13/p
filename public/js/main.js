(() => {
  'use strict';
  const c=window.FILM_CONFIG,$=s=>document.querySelector(s);
  const opening=$('#opening'),cue=$('#film-cue'),cueText=$('#cue-text'),screenReader=$('#screen-reader-cue');
  const portrait=$('#portrait'),detail=$('#portrait-detail'),flow=$('#portrait-flow'),portraitScene=$('#portrait-scene'),frame=$('#portrait-frame'),loading=$('#portrait-message');
  const atmosphere=$('#atmosphere'),point=$('#point'),bouquet=$('#bouquet-scene'),bouquetFrame=$('#bouquet-frame');
  const song=$('#background-music'),musicToggle=$('#music-toggle'),video=$('#film-video'),videoScene=$('#video-scene'),videoPrompt=$('#video-prompt'),videoMute=$('#video-mute'),videoContinue=$('#video-continue');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let time=0,playing=false,started=false,wasPlaying=false,last=0,raf=0,portraitState='idle',portraitData=null,lastCue='',lightActive=null,bouquetLoaded=false;
  let musicWanted=true,audioContext=null,gain=null,fadeTimer=0,videoActive=false,preloaded=false,videoWasPlaying=false,finishFaded=false;
  let replayUntil=null,burstWords=null;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
  const envelope=(t,a,b,fade=1.5)=>Math.min(ease((t-a)/fade),ease((b-t)/fade));
  // Each complete sentence gets one uninterrupted cue; line wrapping is visual only.
  function chunks(text){
    return text.trim().split(/\n\s*\n/).flatMap(paragraph=>paragraph.trim().split(/(?<=[.!?])\s+/).map(sentence=>sentence.trim()).filter(Boolean));
  }
  const cues=[];let cursor=1.5;
  function addCue(text,kind){const duration=Math.max(4.6,2.2+text.split(/\s+/).length*.30);cues.push({a:cursor,b:cursor+duration,text:()=>text,kind});cursor+=duration+.3}
  chunks(c.beforeLetter).forEach(line=>addCue(line));addCue(c.beforePortrait);
  const PORTRAIT_START=cursor+1.2, PORTRAIT_END=PORTRAIT_START+55;
  cursor=PORTRAIT_END+1.2;chunks(c.afterLetter).forEach(line=>addCue(line));addCue(c.greeting,'greeting');addCue(c.signature,'signature');
  const BOUQUET_START=cursor+1.2, BOUQUET_END=BOUQUET_START+35;
  cursor=BOUQUET_END+1.2;addCue(c.question);const END=cursor+1.4;
  const VIDEO_SECONDS=57.562268, TOTAL=END+VIDEO_SECONDS;
  const timeline=$('#film-timeline'),timelineTrack=$('#timeline-progress'),timelineFill=$('#timeline-fill');
  const markers=[{dot:$('#checkpoint-portrait'),time:PORTRAIT_START},{dot:$('#checkpoint-bouquet'),time:BOUQUET_START},{dot:$('#checkpoint-video'),time:END}];
  markers.forEach(marker=>marker.dot.style.left=`${marker.time/TOTAL*100}%`);
  let lastPercent=-1;
  function updateProgress(value){const p=clamp(value/TOTAL),percent=Math.round(p*100);timelineFill.style.width=`${p*100}%`;if(percent!==lastPercent){lastPercent=percent;timelineTrack.setAttribute('aria-valuenow',String(percent))}markers.forEach(marker=>marker.dot.classList.toggle('passed',value>=marker.time-.5))}

  const scatter=Array.from({length:innerWidth<600?420:1000},(_,i)=>{
    const random=n=>{const x=Math.sin((i+1)*n)*43758.5453;return x-Math.floor(x)};
    return {sx:random(32.231),sy:random(47.719),tx:.02+random(77.171)*.96,ty:.02+random(41.353)*.96,j:random(18.31),seed:random(9.741)};
  });
  function lightfall(running){if(lightActive!==running){lightActive=running;window.dispatchEvent(new CustomEvent('film-lightfall',{detail:{running}}))}}
  async function prepare(){portraitState='loading';try{portraitData=await window.createPortrait(portrait,c.photo,c.portrait);frame.style.aspectRatio=`${portraitData.width}/${portraitData.height}`;portraitState='ready';loading.hidden=true}catch(e){portraitState='error';loading.textContent='The portrait could not be loaded. The film will continue.';console.error(e)}}
  function setCue(t){const selected=cues.find(x=>t>=x.a&&t<x.b),text=selected?selected.text():'';if(text!==lastCue){cueText.textContent=text;screenReader.textContent=text;lastCue=text;window.dispatchEvent(new CustomEvent('film-cue-change',{detail:{text}}))}cue.className='film-cue'+(selected?.kind?' '+selected.kind:'');cue.style.opacity=selected?envelope(t,selected.a,selected.b,1.2):0;}
  // Seed departing words from the visible zoomed portrait, then accelerate outward.
  function makeBurst(){
    if(!portraitData)return [];
    const d=portraitData,rect=frame.getBoundingClientRect(),scale=Math.max(1,Math.min(30,Number(c.portrait.zoom)||19)),eyeX=c.eye.x/100,eyeY=c.eye.y/100;
    const tx=(-(scale-1)*eyeX+(.5-eyeX))*rect.width;
    const ty=(-(scale-1)*eyeY+(.5-eyeY))*rect.height;
    const unit=rect.width/d.width*scale, out=[];
    const ys=Math.max(0,Math.floor(-ty/unit/d.row)-1),ye=Math.min(d.rows,Math.ceil((rect.height-ty)/unit/d.row)+1);
    const phrase='I LOVE YOU ';
    for(let row=ys;row<ye;row++){
      const offset=-(row%4)*d.advance*.25;
      const first=Math.max(0,Math.floor(((-tx/unit)-offset)/d.advance)-phrase.length);
      const last=Math.min(d.columns,Math.ceil(((rect.width-tx)/unit-offset)/d.advance)+1);
      for(let col=Math.ceil(first/phrase.length)*phrase.length;col<last;col+=phrase.length){
        const x=rect.left+tx+(offset+col*d.advance)*unit,y=rect.top+ty+row*d.row*unit;
        const seed=Math.abs(Math.sin(row*25.91+col*17.23)*43758.5453)%1;
        const dx=x-innerWidth/2,dy=y-innerHeight/2,mag=Math.max(40,Math.hypot(dx,dy));
        out.push({x,y,row,col,unit,seed,vx:(dx/mag)*(.6+seed)*innerWidth*.5,vy:(dy/mag)*(.6+seed)*innerHeight*.5});
      }
    }
    return out;
  }
  function drawBurst(elapsed){
    if(!burstWords)burstWords=makeBurst();
    const rect=flow.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,1.25),w=rect.width,h=rect.height;
    if(flow.width!==Math.round(w*dpr)||flow.height!==Math.round(h*dpr)){flow.width=Math.round(w*dpr);flow.height=Math.round(h*dpr)}
    const ctx=flow.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);flow.style.opacity='1';
    const phase=clamp((elapsed-45)/9),move=ease(phase),fade=1-ease((phase-.65)/.35),phrase='I LOVE YOU ',data=portraitData;
    for(const word of burstWords){
      ctx.font=`bold ${data.fontSize*word.unit}px monospace`;ctx.textBaseline='top';
      const x=word.x+word.vx*move-rect.left,y=word.y+word.vy*move-rect.top;
      for(let i=0;i<phrase.length && word.col+i<data.columns;i++){
        if(phrase[i]===' ')continue;const cell=word.row*data.columns+word.col+i;
        ctx.globalAlpha=(data.levels[cell]/63)*fade;ctx.fillStyle=data.inkFor(data.colors[cell]);
        ctx.fillText(phrase[i],x+i*data.advance*word.unit,y);
      }
    }
    ctx.globalAlpha=1;
  }
  // Thousands of the same words begin scattered across the entire screen.
  // Their destinations correspond to luminance samples in the real word portrait.
  function drawFlow(t){
    const elapsed=t-PORTRAIT_START;
    if(elapsed<44)burstWords=null;
    if(elapsed>=45&&elapsed<54&&!reduced.matches&&portraitData){drawBurst(elapsed);return}
    const dispersing=false;
    const p=clamp(elapsed/12);
    if(p<=0||p>=1||reduced.matches||!portraitData){flow.style.opacity='0';return}
    const rect=flow.getBoundingClientRect(),target=frame.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,1.5),w=rect.width,h=rect.height;
    if(flow.width!==Math.round(w*d)||flow.height!==Math.round(h*d)){flow.width=Math.round(w*d);flow.height=Math.round(h*d)}
    const ctx=flow.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);flow.style.opacity='1';
    const convergence=ease((p-.12)/.74),fadeOut=1-ease((p-.72)/.28),warmup=ease(p/.12);
    const size=Math.max(4.4,Math.min(7.5,w*.016));ctx.font=`italic ${size}px Georgia,serif`;ctx.fillStyle='#e9dfce';
    for(const part of scatter){
      const row=Math.min(portraitData.rows-1,Math.floor(part.ty*portraitData.height/portraitData.row));
      const col=Math.min(portraitData.columns-1,Math.floor(part.tx*portraitData.width/portraitData.advance));
      const cell=row*portraitData.columns+col,value=portraitData.levels[cell]/63;
      const packed=portraitData.colors[cell];
      const blend=convergence*.85, mix=(base,channel)=>Math.round(base+(channel-base)*blend);
      ctx.fillStyle=`rgb(${mix(233,(packed>>>16)&255)},${mix(223,(packed>>>8)&255)},${mix(206,packed&255)})`;
      const dx=dispersing?part.tx*w:(target.left-rect.left)+part.tx*target.width,dy=dispersing?part.ty*h:(target.top-rect.top)+part.ty*target.height;
      const drift=(1-convergence)*Math.sin(p*4+part.seed*6)*w*.008;
      const x=part.sx*w+(dx-part.sx*w)*convergence+drift,y=part.sy*h+(dy-part.sy*h)*convergence;
      ctx.globalAlpha=(.10+.35*Math.max(value,.18))*fadeOut*warmup;ctx.save();ctx.translate(x,y);ctx.rotate((part.seed-.5)*.35*(1-convergence));ctx.fillText('I LOVE YOU',0,0);ctx.restore();
    }
    ctx.globalAlpha=1;
  }
  let lastDetailDraw=0,detailSnapshot=null;
  function draw(t){
    updateProgress(t);setCue(t);point.style.opacity=(t<20?envelope(t,.4,19,2.3)*.75:0);
    let bg=t<2?0:t<PORTRAIT_START-4?.7:t<PORTRAIT_START?.7*(1-ease((t-(PORTRAIT_START-4))/4)):t<PORTRAIT_END?0:t<PORTRAIT_END+5?ease((t-PORTRAIT_END)/5)*.7:t<BOUQUET_START?.7:t<BOUQUET_END?0:.65;
    atmosphere.style.opacity=bg;lightfall(playing&&!document.hidden&&bg>.02);
    const pending=t>=PORTRAIT_START-1&&t<PORTRAIT_START&&portraitState==='loading';
    const inPortrait=t>=PORTRAIT_START&&t<PORTRAIT_END;
    const z=t-PORTRAIT_START;
    let pa=pending?.7:inPortrait?Math.min(ease(z/2),ease((PORTRAIT_END-t)/4)):0;
    if(!reduced.matches && z>=45)pa*=1-ease((z-45)/.65);portraitScene.style.opacity=pa;
    const assemble=reduced.matches?1:ease((t-PORTRAIT_START)/12);
    portrait.style.maskImage='radial-gradient(ellipse at center, #000 62%, transparent 100%)';portrait.style.webkitMaskImage=portrait.style.maskImage;portrait.style.opacity=String(ease((assemble-.55)/.45));
    musicToggle.hidden=!started||inPortrait;drawFlow(t);
    let p=z<16?0:z<37?ease((z-16)/21):z<54?1:0;if(reduced.matches)p=0;
    const zoom=1+(Math.max(1,Math.min(30,Number(c.portrait.zoom)||19))-1)*p,eyeX=Math.max(0,Math.min(1,c.eye.x/100)),eyeY=Math.max(0,Math.min(1,c.eye.y/100));
    const tx=(-(zoom-1)*eyeX+(.5-eyeX)*p)*100,ty=(-(zoom-1)*eyeY+(.5-eyeY)*p)*100;portrait.style.transform=`translate(${tx}%, ${ty}%) scale(${zoom})`;
    const detailOpacity=portraitData&&pa>0?ease((zoom-3)/3):0;detail.style.opacity=detailOpacity;
    if(detailOpacity>0){
      const now=performance.now();
      if(!detailSnapshot||now-lastDetailDraw>100){
        detail.style.transform='none';window.drawPortraitDetail(detail,portraitData,zoom,tx,ty);
        const r=frame.getBoundingClientRect();detailSnapshot={zoom,tx,ty,w:r.width,h:r.height};lastDetailDraw=now;
      }
      const ratio=zoom/detailSnapshot.zoom;
      const dx=(tx-detailSnapshot.tx*ratio)*detailSnapshot.w/100,dy=(ty-detailSnapshot.ty*ratio)*detailSnapshot.h/100;
      detail.style.transform=`translate(${dx}px,${dy}px) scale(${ratio})`;
    }else{detailSnapshot=null;detail.style.transform='none'}
    const inBouquet=t>=BOUQUET_START&&t<BOUQUET_END;if(inBouquet&&!bouquetLoaded){bouquetLoaded=true;if(reduced.matches)bouquet.classList.add('still');else bouquetFrame.src='assets/bouquet.html'}
    bouquet.style.opacity=inBouquet?Math.min(ease((t-BOUQUET_START)/2),ease((BOUQUET_END-t)/2)):0;
    if(!inBouquet&&bouquetLoaded){bouquetFrame.removeAttribute('src');bouquetLoaded=false;bouquet.classList.remove('still')}
    if(t>=END-15&&!preloaded){preloaded=true;video.preload='auto';video.load()}
    if(t>=END-2&&!finishFaded){finishFaded=true;fadeMusic(0,1.15,true)}
  }
  function setupMusic(){try{const AC=window.AudioContext||window.webkitAudioContext;if(AC){audioContext=new AC();const source=audioContext.createMediaElementSource(song);gain=audioContext.createGain();gain.gain.value=.22;source.connect(gain);gain.connect(audioContext.destination)}else song.volume=.22}catch{gain=null;song.volume=.22}}
  function fadeMusic(target,seconds,pauseAtEnd=false){clearTimeout(fadeTimer);if(gain&&audioContext){const now=audioContext.currentTime;gain.gain.cancelScheduledValues(now);gain.gain.setValueAtTime(gain.gain.value,now);gain.gain.linearRampToValueAtTime(target,now+seconds)}else{song.volume=target}if(pauseAtEnd)fadeTimer=setTimeout(()=>song.pause(),seconds*1000+80)}
  async function resumeMusic(fromGesture=false){if(!musicWanted||videoActive||document.hidden)return;clearTimeout(fadeTimer);try{if(gain)gain.gain.value=0;const soundStart=song.play();const contextStart=audioContext&&audioContext.state!=='running'?audioContext.resume():Promise.resolve();await Promise.all([soundStart,contextStart]);fadeMusic(.22,.9);musicToggle.textContent='♪  MUSIC ON';musicToggle.setAttribute('aria-label','Mute background music')}catch{musicToggle.textContent='♪  TAP FOR MUSIC';musicToggle.setAttribute('aria-label','Play background music')}}
  musicToggle.addEventListener('click',()=>{if(song.paused){musicWanted=true;resumeMusic(true)}else{musicWanted=false;clearTimeout(fadeTimer);song.pause();musicToggle.textContent='♪  MUSIC OFF';musicToggle.setAttribute('aria-label','Play background music')}});
  async function attemptVideo(){videoPrompt.hidden=true;videoContinue.hidden=true;try{video.muted=false;await video.play();videoMute.hidden=false;videoMute.textContent='SOUND ON';videoMute.setAttribute('aria-label','Mute video sound')}catch{try{video.muted=true;await video.play();videoPrompt.textContent='TAP FOR SOUND';videoPrompt.hidden=false;videoMute.hidden=true}catch{videoPrompt.textContent='TAP TO PLAY VIDEO';videoPrompt.hidden=false;videoMute.hidden=true}}}
  videoPrompt.addEventListener('click',async()=>{try{video.muted=false;await video.play();videoPrompt.hidden=true;videoMute.hidden=false;videoMute.textContent='SOUND ON';videoMute.setAttribute('aria-label','Mute video sound')}catch{videoPrompt.textContent='TAP TO TRY AGAIN';videoContinue.hidden=false}});
  videoMute.addEventListener('click',()=>{video.muted=!video.muted;videoMute.textContent=video.muted?'SOUND OFF':'SOUND ON';videoMute.setAttribute('aria-label',video.muted?'Unmute video sound':'Mute video sound')});
  function showWords(){replayUntil=null;playing=false;cancelAnimationFrame(raf);portraitScene.style.opacity='0';flow.style.opacity='0';cue.style.opacity='0';bouquet.style.opacity='0';if(bouquetLoaded){bouquetFrame.removeAttribute('src');bouquetLoaded=false}updateProgress(TOTAL);videoActive=false;video.pause();videoScene.hidden=true;videoPrompt.hidden=true;videoMute.hidden=true;videoContinue.hidden=true;atmosphere.style.opacity='.65';lightfall(true);$('#wish-scene').hidden=false;musicToggle.hidden=false;screenReader.textContent='If there is something on your mind.';resumeMusic()}
  video.addEventListener('ended',showWords);video.addEventListener('error',()=>{if(videoActive){videoPrompt.textContent='TAP TO RETRY VIDEO';videoPrompt.hidden=false;videoContinue.hidden=false}},true);videoContinue.addEventListener('click',showWords);
  function finish(){updateProgress(END);playing=false;cancelAnimationFrame(raf);portraitScene.style.opacity='0';flow.style.opacity='0';cue.style.opacity='0';bouquet.style.opacity='0';if(bouquetLoaded){bouquetFrame.removeAttribute('src');bouquetLoaded=false}atmosphere.style.opacity='0';point.style.opacity='0';lightfall(false);fadeMusic(0,.2,true);videoActive=true;musicToggle.hidden=true;videoScene.hidden=false;attemptVideo()}
  function tick(now){if(!playing)return;if(!last)last=now;const dt=Math.min((now-last)/1000,.15);last=now;const rate=time>=BOUQUET_START&&time<BOUQUET_END?1:1.12;if(!(time>=PORTRAIT_START-1&&time<PORTRAIT_START&&portraitState==='loading'))time=Math.min(END,time+dt*rate);draw(time);if(replayUntil!==null&&time>=replayUntil){showWords();return}if(time>=END){finish();return}raf=requestAnimationFrame(tick)}
  function play(){playing=true;last=0;cancelAnimationFrame(raf);raf=requestAnimationFrame(tick)}
  $('#begin').addEventListener('click',()=>{if(started)return;started=true;timeline.hidden=false;setupMusic();musicToggle.hidden=false;resumeMusic(true);opening.classList.add('is-gone');prepare();play()});
  $('#replay').addEventListener('click',()=>{replayUntil=null;burstWords=null;video.pause();try{video.currentTime=0}catch{}$('#wish-scene').hidden=true;$('#wish-status').textContent='';$('#message-status').textContent='';time=0;lastCue='';finishFaded=false;draw(time);resumeMusic(true);play()});
  function replayMoment(start,end){
    $('#wish-scene').hidden=true;videoActive=false;video.pause();videoScene.hidden=true;burstWords=null;
    time=start;lastCue='';replayUntil=end;finishFaded=false;resumeMusic(true);play();
  }
  $('#replay-portrait').addEventListener('click',()=>replayMoment(PORTRAIT_START,PORTRAIT_END));
  $('#replay-bouquet').addEventListener('click',()=>replayMoment(BOUQUET_START,BOUQUET_END));
  $('#replay-video').addEventListener('click',()=>{
    replayUntil=null;$('#wish-scene').hidden=true;try{video.currentTime=0}catch{}finish();
  });
  video.addEventListener('timeupdate',()=>{if(videoActive)updateProgress(END+Math.min(VIDEO_SECONDS,video.currentTime||0))});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){wasPlaying=playing;if(playing){playing=false;cancelAnimationFrame(raf);last=0}videoWasPlaying=videoActive&&!video.paused;if(videoWasPlaying)video.pause();if(!song.paused)song.pause();lightfall(false)}else{if(wasPlaying){wasPlaying=false;play()}else if(!$('#wish-scene').hidden)lightfall(true);if(videoWasPlaying){videoWasPlaying=false;attemptVideo()}else if(!videoActive)resumeMusic()}});
  draw(0);
 function wireForm(formId, inputId, statusId, buttonId, trapId, label, prefix) {
  $(formId).addEventListener('submit', async e => {
    e.preventDefault();

    const input = $(inputId);
    const status = $(statusId);
    const button = $(buttonId);
    const text = input.value.trim();

    if (!text) {
      status.textContent = 'Please write something before sending.';
      return;
    }

    if (!window.WEB3FORMS_KEY) {
      status.textContent = 'Sending is not configured yet.';
      return;
    }

    button.disabled = true;
    button.textContent = 'SENDING…';
    status.textContent = 'Sending…';

    try {
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          access_key: window.WEB3FORMS_KEY,
          subject: label === 'WISH' ? 'A wish for 2027' : 'A message for you',
          message: prefix + '\n\n' + text,
          botcheck: $(trapId).value
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Could not send. Please try again.');
      }

      status.textContent = label === 'WISH'
        ? 'Some wishes deserve to be kept.'
        : 'Your message has found its way. ✦';
      input.value = '';
    } catch (error) {
      status.textContent = error.message || 'Could not send. Please try again.';
    } finally {
      button.disabled = false;
      button.innerHTML = `SEND MY ${label} <span>✦</span>`;
    }
  });
}
  wireForm('#wish-form','#wish','#wish-status','#send','#website','WISH','A wish for 2027:');
  wireForm('#message-form','#message','#message-status','#send-message','#message-website','MESSAGE','A message for you:');
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('./sw.js').catch(() => {});
})();

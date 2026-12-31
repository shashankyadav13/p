import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import LightTunnel from './LightTunnel.jsx';
import SplitFlapText from './SplitFlapText.jsx';

function Background(){
  const [paused,setPaused]=useState(true);
  useEffect(()=>{const handler=e=>setPaused(!e.detail.running);window.addEventListener('film-lightfall',handler);return()=>window.removeEventListener('film-lightfall',handler)},[]);
  return paused ? null : <LightTunnel cableColor="#d5b66b" pulseColor="#b9a6c9" tunnelColor="#101b35" tunnelOpacity={0.2} speed={0.09} flowDirection="outward" pulseSpeed={1.2} pulseLength={0.45} pulseDensity={0.62} cableCount={56} thickness={0.5} rimWidth={0.3} sway={0.3} glow={1.2} size={1.2} fadeFar={2.4} brightness={1.7} opacity={0.84} mouseInteraction={false} clickSurge={false} intro dpr={window.innerWidth < 600 ? 0.55 : 0.7}/>;
}
function linesFor(text){
  const lines=[];let line='';
  for(const word of String(text||'').split(/\s+/)){
    if(!word)continue;
    if(line && (line+' '+word).length>19){lines.push(line);line=word;}else line=line?line+' '+word:word;
  }
  if(line)lines.push(line);return lines;
}
function Flap(){
  const [cue,setCue]=useState({text:'',serial:0});
  useEffect(()=>{const handler=e=>setCue(prev=>({text:e.detail.text||'',serial:prev.serial+1}));window.addEventListener('film-cue-change',handler);return()=>window.removeEventListener('film-cue-change',handler)},[]);
  const hands=cue.text.includes('🫶🏻'), lines=linesFor(cue.text.replace('🫶🏻','').trim());
  if(cue.text.length > 75) return <div className="flap-lines" aria-hidden="true">{lines.map((line,i)=><div className="flap-row quiet-line" key={`${cue.serial}-${i}`}>{line}{hands && i===lines.length-1 && <span className="hands-emoji">🫶🏻</span>}</div>)}</div>;
  return <div className="flap-lines" aria-hidden="true">{lines.map((line,i)=><div className="flap-row" key={`${cue.serial}-${i}`}><SplitFlapText text={line} padTo={0} align="center" tileStyle="minimal" textColor="#f2e9dc" flipDuration={0.08} flipsPerChar={4} stagger={0.012} intro loop={false} gap=".005em" fontSize="clamp(16px, 3.6vw, 33px)" depth={0.15}/>{hands && i===lines.length-1 && <span className="hands-emoji">🫶🏻</span>}</div>)}</div>;
}
createRoot(document.getElementById('lightfall-root')).render(<Background/>);
createRoot(document.getElementById('flap-root')).render(<Flap/>);

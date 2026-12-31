import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import Lightfall from './Lightfall.jsx';
import SplitFlapText from './SplitFlapText.jsx';

function Background(){
  const [paused,setPaused]=useState(true);
  useEffect(()=>{const handler=e=>setPaused(!e.detail.running);window.addEventListener('film-lightfall',handler);return()=>window.removeEventListener('film-lightfall',handler)},[]);
  return <Lightfall colors={['#f6e8d0','#d9d7ff','#fff7df']} backgroundColor="#596b9c" speed={0.27} streakCount={2} streakWidth={0.8} streakLength={1.05} density={0.6} twinkle={0.3} backgroundGlow={0.12} headGlow={0.6} bloom={0.25} glow={0.9} opacity={0.85} mouseInteraction holdToWarp intro paused={paused} dpr={0.72}/>;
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

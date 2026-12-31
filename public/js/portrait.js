// Local-only typographic reconstruction. The image itself is never drawn to the visible canvas.
window.createPortrait = async function createPortrait(canvas, src, settings) {
  const image = new Image(); image.decoding = 'async'; image.src = src;
  await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(new Error('The photograph could not be loaded.')); });
  const width = Math.max(800, Math.min(2200, Number(settings.width) || 1800));
  const height = Math.round(width * image.naturalHeight / image.naturalWidth);
  const source = document.createElement('canvas'); source.width = width; source.height = height;
  const sourceContext = source.getContext('2d', {willReadFrequently:true});
  sourceContext.drawImage(image, 0, 0, width, height);
  const pixels = sourceContext.getImageData(0, 0, width, height).data;
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d'); context.fillStyle = '#000000'; context.fillRect(0, 0, width, height);
  const fontSize = Math.max(4, Math.min(10, Number(settings.fontSize) || 5));
  const brightness = Math.max(-80, Math.min(80, Number(settings.brightness) || 0));
  const contrast = Math.max(.5, Math.min(2, Number(settings.contrast) || 1.2));
  context.font = `bold ${fontSize}px monospace`; context.textBaseline = 'top';
  const phrase = 'I LOVE YOU ', advance = context.measureText('M').width, row = fontSize * .98;
  const columns=Math.ceil(width/advance)+6, rows=Math.ceil(height/row)+1;
  const levels=new Uint8Array(columns*rows), colors=new Uint32Array(columns*rows);
  const inks=new Map();
  function inkFor(packed){let ink=inks.get(packed);if(!ink){ink=`rgb(${(packed>>>16)&255},${(packed>>>8)&255},${packed&255})`;inks.set(packed,ink)}return ink}
  // Repeat the exact phrase across every row; each character samples its own image area.
  // Work in batches so that the loading state and controls remain responsive.
  let y = 0, line = 0;
  await new Promise((resolve) => {
    function batch() {
      const stop = Math.min(height, y + row * (innerWidth < 600 ? 3 : 8));
      for (; y < stop; y += row, line++) {
        for (let x = -(line%4)*advance*.25, column = 0; x < width; x += advance, column++) {
          const char = phrase[column % phrase.length]; if (char === ' ') continue;
          const sx = Math.max(0, Math.min(width-1, Math.floor(x + advance*.5))), sy = Math.min(height-1, Math.floor(y + row*.5));
          const i = (sy * width + sx) * 4;
          let l = .2126*pixels[i] + .7152*pixels[i+1] + .0722*pixels[i+2];
          l = Math.max(0, Math.min(255, (l-128)*contrast+128+brightness));
          // Color is sampled from the original pixel, not from an image overlay.
          // Brightness varies the ink opacity so highlights and shadows remain legible.
          const alpha = .20 + Math.pow(l/255,.65)*.80;
          const level = Math.min(63, Math.round(alpha*63));
          const packed=((pixels[i]&252)<<16)|((pixels[i+1]&252)<<8)|(pixels[i+2]&252);
          const cell=line*columns+column;levels[cell]=level;colors[cell]=packed;
          context.globalAlpha=level/63;context.fillStyle=inkFor(packed);
          context.fillText(char,x,y);context.fillText(char,x+advance*.34,y);context.fillText(char,x+advance*.68,y);
        }
      }
      if (y < height) setTimeout(batch,12); else resolve();
    }
    batch();
  });
  context.globalAlpha=1;
  return {width,height,fontSize,advance,row,columns,rows,levels,colors,inkFor};
};

// Re-rasterise the same sampled words at screen resolution during the close-up.
// This is still the exact same word portrait, not an overlay of the photograph.
window.drawPortraitDetail = function(canvas, data, scale, tx, ty) {
  const rect=canvas.getBoundingClientRect(), dpr=Math.min(window.devicePixelRatio||1,1.25);
  const width=Math.max(1,Math.round(rect.width*dpr)), height=Math.max(1,Math.round(rect.height*dpr));
  if(canvas.width!==width || canvas.height!==height){canvas.width=width;canvas.height=height}
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
  const w=rect.width,h=rect.height;ctx.clearRect(0,0,w,h);ctx.fillStyle='#000000';ctx.fillRect(0,0,w,h);
  const pixelScale=w/data.width*scale, px=tx*w/100, py=ty*h/100;
  const yStart=Math.max(0,Math.floor((-py/pixelScale)/data.row)-1);
  const yEnd=Math.min(data.rows,Math.ceil(((h-py)/pixelScale)/data.row)+1);
  const phrase='I LOVE YOU ';
  ctx.font=`bold ${data.fontSize*pixelScale}px monospace`;ctx.textBaseline='top';

  for(let line=yStart;line<yEnd;line++){
    const xOffset=-(line%4)*data.advance*.25;
    const start=Math.max(0,Math.floor(((-px/pixelScale)-xOffset)/data.advance)-1);
    const end=Math.min(data.columns,Math.ceil((((w-px)/pixelScale)-xOffset)/data.advance)+1);
    for(let column=start;column<end;column++){
      const char=phrase[column%phrase.length];if(char===' ')continue;
      const cell=line*data.columns+column,level=data.levels[cell];
      ctx.globalAlpha=level/63;ctx.fillStyle=data.inkFor(data.colors[cell]);
      ctx.fillText(char,px+(xOffset+column*data.advance)*pixelScale,py+line*data.row*pixelScale);
    }
  }
  ctx.globalAlpha=1;
};

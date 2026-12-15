export const byId = id => document.getElementById(id);
export function el(tag, props={}, ...children) {
  const node=document.createElement(tag);
  for(const [name,value] of Object.entries(props)){
    if(value===undefined||value===null||value===false)continue;
    if(name==='class')node.className=value;
    else if(name==='text')node.textContent=value;
    else if(name.startsWith('on')&&typeof value==='function')node.addEventListener(name.slice(2),value);
    else node.setAttribute(name,value===true?'':value);
  }
  node.append(...children.flat().filter(x=>x!=null));
  return node;
}
const responsive = new Set(['margherita','pizze1','calzone','farinata','kebab','tacos','combo','patatine','menu-tacos-m','menu-tacos-l','menu-tacos-xl']);
export function picture(src, alt, cls){
  if(!src)return null;
  const [width,height]=src.includes('menu-tacos-')?[1200,900]:[1200,600];
  const stem=src.slice(4,-5);
  const variants=responsive.has(stem) ? {
    srcset: 'img/'+stem+'-480.webp 480w, img/'+stem+'-768.webp 768w, '+src+' 1200w',
    sizes: (cls||'').includes('compact')?'(max-width: 348px) calc(100vw - 28px), 320px':
      stem.startsWith('menu-tacos-')?'(max-width: 649px) calc(100vw - 52px), 260px':'(max-width: 868px) calc(100vw - 28px), 840px'
  } : {};
  return el('img',{src,alt,class:cls,width,height,loading:'lazy',decoding:'async',...variants});
}
export function notice(node, text=''){
  node.textContent=text;node.hidden=!text;
}

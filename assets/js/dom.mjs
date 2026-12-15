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
export function picture(src, alt, cls){
  if(!src)return null;
  const [width,height]=src.includes('menu-tacos-')?[1200,900]:[1200,600];
  return el('img',{src,alt,class:cls,width,height,loading:'lazy',decoding:'async'});
}
export function notice(node, text=''){
  node.textContent=text;node.hidden=!text;
}

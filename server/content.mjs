function validateMetadataSelection(project,labels,type) {
  if(labels===undefined) return;
  if(project.type!==type || !Array.isArray(labels) || !labels.length || labels.length>4 ||
     new Set(labels).size!==labels.length ||
     !labels.every(label=>typeof label==='string' && label.trim() && !/keyword/i.test(label) &&
       project.details?.filter(detail=>Array.isArray(detail) && detail[0]===label && typeof detail[1]==='string' && detail[1].trim()).length===1)){
    throw new Error('Metadane do wyświetlenia muszą wskazywać od jednego do czterech istniejących pól projektu.');
  }
}
export function validateMetadataDisplay(project) {
  validateMetadataSelection(project,project.metadataDisplay,'long');
  validateMetadataSelection(project,project.showcaseMetadataDisplay,'showcase');
}
function validateInteractiveFigure(block) {
  const {width,height,features}=block;
  const text=(value,max)=>typeof value==='string' && value.trim() && value.length<=max;
  const point=(values,length)=>Array.isArray(values) && values.length===length &&
    values.every(value=>Number.isFinite(value) && value>=0);
  if(block.component!=='consultation-tour' || !Number.isInteger(width) || width<1 ||
     !Number.isInteger(height) || height<1 || !text(block.alt,500) || !text(block.caption,1000) ||
     !Array.isArray(features) || features.length<2 || features.length>12){
    throw Error('Nieprawidłowa konfiguracja interaktywnej ilustracji.');
  }
  for(const feature of features){
    if(!feature || !text(feature.title,120) || !text(feature.description,1000) ||
       !point(feature.rect,4) || !point(feature.point,2)){
      throw Error('Nieprawidłowy punkt interaktywnej ilustracji.');
    }
    const [x,y,w,h]=feature.rect,[px,py]=feature.point;
    if(!w || !h || x+w>width || y+h>height || px<x || px>x+w || py<y || py>y+h){
      throw Error('Punkt interaktywnej ilustracji leży poza przewidzianym obszarem.');
    }
  }
}
const publicSlugs = new Set(['buchfix','loyalty','niewidomi']);
export function validateContent(data) {
  if (!data || !Array.isArray(data.cards) || !data.cases || !data.img || typeof data.cases!=='object' || typeof data.img!=='object') throw new Error('Wymagane cards, cases i img.');
  if(data.order!==undefined){
    const order=data.order;
    if(!order || typeof order!=='object' || !Array.isArray(order.first) || !Array.isArray(order.last)) throw new Error('Kolejność wymaga list first i last.');
    const ids=[...order.first,...order.last];
    if(ids.length>200 || ids.some(id=>typeof id!=='string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) || new Set(ids).size!==ids.length) throw new Error('Nieprawidłowa lub powtórzona nazwa w kolejności.');
  }
  const privateImage = value => {
    if(typeof value!=='string' || !value.startsWith('private/') || !Object.hasOwn(data.img,value)) throw new Error('Każdy obraz musi należeć do prywatnego pakietu.');
  };
  const slugs=data.cards.map(c=>c.slug);
  if (new Set(slugs).size!==slugs.length || Object.keys(data.cases).length!==slugs.length) throw new Error('Każda karta musi mieć jeden odpowiadający projekt.');
  for (const c of data.cards) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c.slug) || publicSlugs.has(c.slug) || !Object.hasOwn(data.cases,c.slug)) throw new Error('Nieprawidłowa lub publiczna nazwa projektu.');
    const value=data.cases[c.slug];
    if(c.cover==='typographic'){if(c.thumb) throw new Error('Okładka tekstowa nie może zawierać grafiki.');}
    else privateImage(c.thumb);
    if(c.coverLabel!==undefined && (typeof c.coverLabel!=='string' || !c.coverLabel.trim() || c.coverLabel.length>120)) throw new Error('Nieprawidłowy napis okładki.');
    if(value.chapters!==undefined) {
      if(value.type!=='long' || !Array.isArray(value.chapters) || value.chapters.length>12 || value.chapters.some(ch=>!ch || !/^[a-z][a-z0-9-]*$/.test(ch.id||'') || typeof ch.label!=='string' || !ch.label.trim() || !value.blocks?.some(b=>b.t==='h' && b.id===ch.id))) throw new Error('Rozdziały muszą wskazywać istniejące nagłówki.');
      if(new Set(value.chapters.map(ch=>ch.id)).size!==value.chapters.length) throw new Error('Nazwy techniczne rozdziałów muszą być unikalne.');
    }
    if(value.hero) privateImage(value.hero);
    if(Array.isArray(value.gallery)) value.gallery.forEach(privateImage);
    for(const block of [...(value.blocks || []),...(value.description || [])]){
      if(block.t==='img'||block.t==='interactive-figure') privateImage(block.v);
      if(block.t==='interactive-figure') validateInteractiveFigure(block);
    }
    for(const block of [...(value.blocks||[]),...(value.description||[])])if(block.t==='prototype'){
      if(typeof block.v!=='string'||typeof block.title!=='string'||!block.title.trim()||(block.externalUrl!==undefined ? block.externalUrl!=='https://teleporady-rejestracja-wizyty-prototyp.lovable.app/' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(block.v) : !Object.hasOwn(data.prototypes||{},block.v)))throw Error('Brak prototypu lub jego tytułu.');
    }
    if (!c.title || !c.desc || !Array.isArray(c.tags) || !value.title || !Array.isArray(value.details) || !['long','showcase'].includes(value.type)) throw new Error('Niekompletna karta lub projekt.');
    validateMetadataDisplay(value);
    if (value.type==='long' && !Array.isArray(value.blocks)) throw new Error('Brak blocks.');
    if (value.type==='showcase' && (!value.hero || !Array.isArray(value.gallery) || !value.gallery.length || !Array.isArray(value.description))) throw new Error('Brak hero, gallery lub description.');
  }
  for (const [key,value] of Object.entries(data.img)) {
    if (!key.startsWith('private/') || !/^\/api\/private\/images\/[a-f0-9]{64}$/.test(value)) throw new Error('Grafiki muszą korzystać z chronionego API.');
  }
  if(data.prototypes!==undefined && (!data.prototypes || typeof data.prototypes!=='object' || Array.isArray(data.prototypes)))throw Error('Nieprawidłowe prototypy.');
  for(const [key,value] of Object.entries(data.prototypes||{}))if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key)||typeof value!=='string'||!/^\/api\/private\/prototypes\/[a-f0-9]{64}$/.test(value))throw Error('Prototypy muszą korzystać z chronionego API.');
  function walk(value) {
    if (Array.isArray(value)) value.forEach(walk);
    else if(value && typeof value==='object') Object.values(value).forEach(walk);
    else if(typeof value==='string') {
      if(value.startsWith('private/') && !Object.hasOwn(data.img,value)) throw new Error('Brak prywatnej grafiki.');
      // Legacy persona portraits may remain inline, but only at protected,
      // explicitly declared image URLs and with plain alt text.
      const checked=value.replace(/<img src="(\/api\/private\/images\/[a-f0-9]{64})" alt="[^"<>]*">/g,tag=>{
        const url=tag.match(/src="([^"]+)"/)[1];
        if(!Object.values(data.img).includes(url)) throw new Error('Brak prywatnej grafiki osadzonej.');
        return '';
      });
      if (/data:image|<img|<iframe|<script|<video|<audio|<source|<object|<embed|on\w+\s*=|url\s*\(/i.test(checked)) throw new Error('Użyj obrazów z img, bez osadzonego kodu lub mediów w HTML.');
    }
  }
  walk(data.cards); walk(data.cases);
  return data;
}
export function imageType(bytes) {
  if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'image/png';
  if(bytes[0]===255 && bytes[1]===216 && bytes[2]===255) return 'image/jpeg';
  if(bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP') return 'image/webp';
  throw new Error('Dozwolone obrazy PNG, JPEG i WebP.');
}

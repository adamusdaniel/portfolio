/* Coordinates are percentages of the original 1440 × 1024 screenshot.
 * Update the image and these regions together if the composition changes.
 * No image pixels are sent to any external service. No dependencies.
 */
(() => {
  'use strict';
  function render(block,source,escape){
    return '<figure class="ct'+(block.layout==='wide'?' case-wide':'')+'" data-consultation-tour>'+
      '<div class="ct__toolbar"><span>Select a numbered point to explore the workspace.</span>'+
      '<button class="ct__reset" type="button" data-ct-reset hidden>Reset view</button></div>'+
      '<div class="ct__layout"><div class="ct__stage"><img class="ct__image" src="'+escape(source)+
      '" alt="'+escape(block.alt)+'" width="'+Number(block.width)+'" height="'+Number(block.height)+'" draggable="false" loading="lazy">'+
      '<div class="ct__spotlight" aria-hidden="true" hidden></div><div class="ct__markers" aria-label="Workspace features"></div></div>'+
      '<div class="ct__feature-picker" role="group" aria-label="Choose a workspace feature"></div>'+
      '<section class="ct__panel" aria-label="Selected workspace feature" hidden>'+
      '<div class="ct__panel-head"><span class="ct__eyebrow" data-ct-count></span>'+
      '<button type="button" class="ct__close" data-ct-reset aria-label="Close feature description">×</button></div>'+
      '<div aria-live="polite" aria-atomic="true"><h2 data-ct-title></h2><p data-ct-description></p></div>'+
      '<div class="ct__controls"><button type="button" data-ct-prev aria-label="Previous feature">← Previous</button>'+
      '<button type="button" data-ct-next aria-label="Next feature">Next →</button></div></section></div>'+
      '<figcaption class="ct__caption">'+escape(block.caption)+'</figcaption></figure>';
  }
  let sequence = 0;
  function mount(root,config) {
    const features=config.features.map(feature=>({...feature,
      rect:feature.rect.map((value,i)=>value*100/(i%2===0?config.width:config.height)),
      point:feature.point.map((value,i)=>value*100/(i===0?config.width:config.height))
    }));
    if (root.__consultationTour) return root.__consultationTour;
    const stage = root.querySelector('.ct__stage');
    const spot = root.querySelector('.ct__spotlight');
    const markers = root.querySelector('.ct__markers');
    const panel = root.querySelector('.ct__panel');
    const title = root.querySelector('[data-ct-title]');
    const desc = root.querySelector('[data-ct-description]');
    const counter = root.querySelector('[data-ct-count]');
    const prev = root.querySelector('[data-ct-prev]');
    const next = root.querySelector('[data-ct-next]');
    const reset = root.querySelector('.ct__reset');
    panel.id = `ct-detail-${++sequence}`;
    let active = -1;
    const picker = root.querySelector('.ct__feature-picker');
    function makeButton(feature,i) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.ctIndex = i;
      button.setAttribute('aria-label', `${i+1}. ${feature.title}`);
      button.setAttribute('aria-controls',panel.id); button.setAttribute('aria-pressed','false');
      const number = document.createElement('span'); number.textContent = i+1; number.setAttribute('aria-hidden','true'); button.append(number);
      return button;
    }
    const buttons=features.map((feature,i)=>{
      const button=makeButton(feature,i);
      button.className='ct__marker';
      button.style.left=`${feature.point[0]}%`;
      button.style.top=`${feature.point[1]}%`;
      markers.append(button);
      return button;
    });
    const pickerButtons=features.map((feature,i)=>{
      const button=makeButton(feature,i);
      picker.append(button);
      return button;
    });
    const focusFeature=i=>(picker.offsetWidth?pickerButtons:buttons)[i].focus({preventScroll:true});
    // Overlay the description only if it fits entirely outside the selected region.
    // On smaller layouts (including the 720px reading column), default to an inline panel.
    function positionPanel() {
      panel.removeAttribute('data-overlay'); panel.style.left=''; panel.style.top='';
      if(active<0 || stage.clientWidth<680) return;
      const width=stage.clientWidth,height=stage.clientHeight,gap=12;
      const [x,y,w,h]=features[active].rect.map((v,i)=>v*(i%2===0?width:height)/100);
      panel.setAttribute('data-overlay','');
      const pw=panel.offsetWidth,ph=panel.offsetHeight;
      const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
      const candidates=[
        {x:x+w+gap,y:clamp(y,gap,height-ph-gap),room:width-(x+w)},
        {x:x-pw-gap,y:clamp(y,gap,height-ph-gap),room:x},
        {x:clamp(x,gap,width-pw-gap),y:y+h+gap,room:height-(y+h)},
        {x:clamp(x,gap,width-pw-gap),y:y-ph-gap,room:y}
      ].filter(p=>p.x>=gap && p.y>=gap && p.x+pw<=width-gap && p.y+ph<=height-gap);
      // Avoid covering other numbered points where possible.
      const score=p=>features.filter((f,i)=>i!==active&&f.point[0]*width/100>=p.x-22&&f.point[0]*width/100<=p.x+pw+22&&f.point[1]*height/100>=p.y-22&&f.point[1]*height/100<=p.y+ph+22).length;
      candidates.sort((a,b)=>score(a)-score(b)||b.room-a.room);
      if(!candidates.length || score(candidates[0])>0){panel.removeAttribute('data-overlay');return;}
      panel.style.left=`${candidates[0].x}px`;panel.style.top=`${candidates[0].y}px`;
    }
    function select(i,focus=false) {
      if(i<0||i>=features.length)return;
      active=i;root.dataset.active=String(i); const f=features[i];
      const [x,y,w,h]=f.rect;Object.assign(spot.style,{left:`${x}%`,top:`${y}%`,width:`${w}%`,height:`${h}%`});
      spot.hidden=false;panel.hidden=false;reset.hidden=false;
      [buttons,pickerButtons].forEach(group=>group.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j))));
      counter.textContent=`Feature ${String(i+1).padStart(2,'0')} / ${String(features.length).padStart(2,'0')}`;
      title.textContent=f.title;desc.textContent=f.description;prev.disabled=i===0;next.disabled=i===features.length-1;
      positionPanel();if(focus)focusFeature(i);
    }
    function clear(focus=false){const former=active;active=-1;delete root.dataset.active;spot.hidden=true;panel.hidden=true;reset.hidden=true;[...buttons,...pickerButtons].forEach(b=>b.setAttribute('aria-pressed','false'));if(focus&&former>=0)focusFeature(former);}
    function click(event){const button=event.target.closest('button');if(!button||!root.contains(button))return;
      if(button.hasAttribute('data-ct-index')){const i=Number(button.dataset.ctIndex);if(active===i)clear(true);else select(i);}
      else if(button.hasAttribute('data-ct-reset'))clear(true);
      else if(button===prev){select(active-1);if(prev.disabled)next.focus({preventScroll:true});}
      else if(button===next){select(active+1);if(next.disabled)prev.focus({preventScroll:true});}
    }
    function keydown(event){if(active<0)return;if(event.key==='Escape'){event.preventDefault();clear(true);}else if(event.target.closest('.ct__markers,.ct__feature-picker')&&(event.key==='ArrowRight'||event.key==='ArrowLeft')){event.preventDefault();select(Math.max(0,Math.min(features.length-1,active+(event.key==='ArrowRight'?1:-1))),true);}}
    root.addEventListener('click',click);root.addEventListener('keydown',keydown);
    const observer=new ResizeObserver(positionPanel);observer.observe(stage);
    const api={select,clear,destroy(){observer.disconnect();root.removeEventListener('click',click);root.removeEventListener('keydown',keydown);markers.replaceChildren();picker.replaceChildren();clear();delete root.__consultationTour;}};
    root.__consultationTour=api;return api;
  }
  // In the SPA, call mount after render and destroy before removing/replacing the root.
  window.ConsultationTour={render,mount};
})();

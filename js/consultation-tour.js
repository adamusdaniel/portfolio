/* Coordinates are percentages of the original 1440 × 1024 screenshot.
 * Update the image and these regions together if the composition changes.
 * No image pixels are sent to any external service. No dependencies.
 */
(() => {
  'use strict';
  const emptyDescription='Select a numbered point to explore the workspace.';
  function render(block,source,escape){
    return '<figure class="ct" data-consultation-tour>'+
      '<div class="ct__layout"><div class="ct__stage"><img class="ct__image" data-image-key="'+escape(block.v)+'" src="'+escape(source)+
      '" alt="'+escape(block.alt)+'" width="'+Number(block.width)+'" height="'+Number(block.height)+'" draggable="false" loading="lazy">'+
      '<div class="ct__spotlight" aria-hidden="true" hidden></div><div class="ct__markers" aria-label="Workspace sections"></div></div>'+
      '<section class="ct__panel" aria-label="Workspace section description">'+
      '<div class="ct__panel-head" hidden><span class="ct__eyebrow" data-ct-count></span>'+
      '<button type="button" class="ct__close" data-ct-close aria-label="Close section description">×</button></div>'+
      '<div aria-live="polite" aria-atomic="true"><h2 data-ct-title hidden></h2><p data-ct-description>'+emptyDescription+'</p></div>'+
      '</section></div>'+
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
    const panelHead = panel.querySelector('.ct__panel-head');
    panel.id = `ct-detail-${++sequence}`;
    let active = -1;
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
    const focusFeature=i=>buttons[i].focus({preventScroll:true});
    function positionPanel() {
      panel.removeAttribute('data-overlay'); panel.style.left=''; panel.style.top='';
      const width=stage.clientWidth,height=stage.clientHeight,gap=12;
      if(width<680 || !height) return;
      panel.setAttribute('data-overlay','');
      const pw=panel.offsetWidth,ph=panel.offsetHeight;
      if(active<0){
        panel.style.left=`${(width-pw)/2}px`;
        panel.style.top=`${height-ph-gap}px`;
        return;
      }
      const [x,y,w,h]=features[active].rect.map((v,i)=>v*(i%2===0?width:height)/100);
      const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
      const candidates=[
        {x:x+w+gap,y:clamp(y,gap,height-ph-gap),room:width-(x+w)},
        {x:x-pw-gap,y:clamp(y,gap,height-ph-gap),room:x},
        {x:clamp(x,gap,width-pw-gap),y:y+h+gap,room:height-(y+h)},
        {x:clamp(x,gap,width-pw-gap),y:y-ph-gap,room:y}
      ].filter(p=>p.x>=gap && p.y>=gap && p.x+pw<=width-gap && p.y+ph<=height-gap);
      // Large regions may leave no free side. Prefer the least overlap, keeping controls clear.
      for(const left of [gap,width-pw-gap]){
        for(const top of [gap,(height-ph)/2,height-ph-gap]){
          candidates.push({x:left,y:top,room:0});
        }
      }
      const score=p=>{
        const overlapX=Math.max(0,Math.min(p.x+pw,x+w)-Math.max(p.x,x));
        const overlapY=Math.max(0,Math.min(p.y+ph,y+h)-Math.max(p.y,y));
        let cost=overlapX*overlapY/(pw*ph);
        features.forEach(({point},i)=>{
          const mx=point[0]*width/100,my=point[1]*height/100;
          if(mx>=p.x-22 && mx<=p.x+pw+22 && my>=p.y-22 && my<=p.y+ph+22) cost+=i===active?20:2;
        });
        return cost;
      };
      candidates.sort((a,b)=>score(a)-score(b)||b.room-a.room);
      panel.style.left=`${candidates[0].x}px`;panel.style.top=`${candidates[0].y}px`;
    }
    function select(i,focus=false) {
      if(i<0||i>=features.length)return;
      active=i;root.dataset.active=String(i); const f=features[i];
      const [x,y,w,h]=f.rect;Object.assign(spot.style,{left:`${x}%`,top:`${y}%`,width:`${w}%`,height:`${h}%`});
      spot.hidden=false;panelHead.hidden=false;title.hidden=false;
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      counter.textContent=`Section ${String(i+1).padStart(2,'0')} / ${String(features.length).padStart(2,'0')}`;
      title.textContent=f.title;desc.textContent=f.description;
      positionPanel();if(focus)focusFeature(i);
    }
    function clear(focus=false){
      const former=active;
      active=-1;
      delete root.dataset.active;
      spot.hidden=true;
      panelHead.hidden=true;
      title.hidden=true;
      title.textContent='';
      counter.textContent='';
      desc.textContent=emptyDescription;
      buttons.forEach(button=>button.setAttribute('aria-pressed','false'));
      positionPanel();
      if(focus && former>=0) focusFeature(former);
    }
    function click(event){const button=event.target.closest('button');if(!button||!root.contains(button))return;
      if(button.hasAttribute('data-ct-index')){const i=Number(button.dataset.ctIndex);if(active===i)clear(true);else select(i);}
      else if(button.hasAttribute('data-ct-close'))clear(true);
    }
    function keydown(event){if(active<0)return;if(event.key==='Escape'){event.preventDefault();clear(true);}else if(event.target.closest('.ct__markers')&&(event.key==='ArrowRight'||event.key==='ArrowLeft')){event.preventDefault();select(Math.max(0,Math.min(features.length-1,active+(event.key==='ArrowRight'?1:-1))),true);}}
    root.addEventListener('click',click);root.addEventListener('keydown',keydown);
    const observer=new ResizeObserver(positionPanel);observer.observe(stage);observer.observe(panel);positionPanel();
    const api={select,clear,destroy(){observer.disconnect();root.removeEventListener('click',click);root.removeEventListener('keydown',keydown);markers.replaceChildren();clear();delete root.__consultationTour;}};
    root.__consultationTour=api;return api;
  }
  // In the SPA, call mount after render and destroy before removing/replacing the root.
  window.ConsultationTour={render,mount};
})();

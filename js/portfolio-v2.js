(function(){
  function jumpTop(){ var d=document.documentElement, prev=d.style.scrollBehavior; d.style.scrollBehavior='auto'; window.scrollTo(0,0); d.scrollTop=0; document.body.scrollTop=0; requestAnimationFrame(function(){ window.scrollTo(0,0); d.style.scrollBehavior=prev; }); }
  var views={home:document.getElementById('view-home'),all:document.getElementById('view-all'),more:document.getElementById('view-more'),case:document.getElementById('view-case')};
  var nav=document.getElementById('nav'),hero=document.getElementById('home'),anchorJob=0;
  function cancelAnchorScroll(){anchorJob++;}
  ['wheel','touchstart','pointerdown','keydown'].forEach(function(event){window.addEventListener(event,cancelAnchorScroll,{passive:true});});
  function scrollToSection(el,smooth){
    var job=++anchorJob,heading=el.querySelector('.section-title')||el;
    smooth=smooth&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function finish(){
      if(job!==anchorJob||!el.closest('.view')?.classList.contains('is-on')) return;
      var delta=heading.getBoundingClientRect().top-nav.getBoundingClientRect().bottom-24;
      if(Math.abs(delta)>1) window.scrollTo({top:Math.max(0,window.scrollY+delta),behavior:'instant'});
    }
    requestAnimationFrame(function(){
      if(job!==anchorJob) return;
      var offset=0;for(var node=heading;node;node=node.offsetParent) offset+=node.offsetTop;
      window.scrollTo({top:Math.max(0,offset-nav.getBoundingClientRect().bottom-24),behavior:smooth?'smooth':'instant'});
      setTimeout(finish,550);setTimeout(finish,1050);
      if(document.fonts) document.fonts.ready.then(function(){setTimeout(finish,1100);});
    });
  }
  function show(name,hash){
    cancelAnchorScroll();
    if(name!=='case'){closeLb();closePrototypes();closeShowcaseGallery();}
    if(name!=='case') document.title=(name==='all'?'Projects':name==='more'?'All projects':'Product Designer')+' · Daniel Adamus';
    var atHomeTop=name==='home'&&!hash;
    if(atHomeTop && hero.classList.contains('is-entering') && window.scrollY>0){
      hero.classList.remove('is-entering');
      void hero.offsetWidth;
    }
    hero.classList.toggle('is-entering',atHomeTop);
    for(var k in views) views[k].classList.toggle('is-on',k===name);
    if(name==='all'||name==='more'){ jumpTop(); if(name==='all') popIn(); }
    if(name==='case'){ jumpTop(); setTimeout(jumpTop,60); }
    document.getElementById('backFab').classList.toggle('is-on',false);
    document.querySelectorAll('.menu a').forEach(function(a){a.classList.toggle('is-active',(name==='all'||name==='more'||name==='case')&&a.dataset.sec==='projects')});
    if(hash){var el=document.querySelector(hash);if(el) scrollToSection(el,name==='home'&&hash!=='#home');}
    observeAll();
  }
  function route(){
    var h=location.hash||'#home';
    if(h==='#all-projects'||h==='#more-projects'){ renderMore(); show('more'); }
    else if(h.indexOf('#private/')===0){ var ps=h.slice(9); if(VAULT.open && Object.hasOwn(CASES,ps)){ renderCase(ps); show('case'); } else { VAULT.after=h; renderMore(); show('more'); } }
    else if(h.indexOf('#project/')===0){ var slug=h.slice(9); if(Object.hasOwn(CASES,slug)&&!CASES[slug].private){renderCase(slug);show('case');}else{location.hash='#private/'+slug;} }
    else if(h==='#home'){ show('home'); jumpTop(); } else show('home',h);
  }
  function caseList(){
    var origin=history.state?.caseList;
    if(origin==='#projects'||origin==='#all-projects') return origin;
    return location.hash.startsWith('#private/')?'#all-projects':'#projects';
  }
  document.addEventListener('click',function(e){
    var a=e.target.closest('[data-go]');
    if(!a||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
    e.preventDefault();
    var target=a.getAttribute('href');
    if(location.hash!==target){
      var state=null;
      if(a.dataset.go==='case'){
        var origin=views.case.classList.contains('is-on')?caseList():
          views.more.classList.contains('is-on')?'#all-projects':'#projects';
        state={caseList:origin};
      }
      history.pushState(state,'',target);
    }
    route();
  });
  if('scrollRestoration' in history) history.scrollRestoration='manual';
  /* keep the page pinned to the top while it settles (no hash) */
  (function(){ var lock=true, off=function(){ lock=false; };
    ['touchstart','wheel','keydown','pointerdown','mousedown'].forEach(function(ev){ window.addEventListener(ev,off,{passive:true,once:true}); });
    setTimeout(off,1800);
    window.addEventListener('scroll',function(){ var h=location.hash; if(lock && (!h||h==='#home') && (window.pageYOffset||document.documentElement.scrollTop)) window.scrollTo(0,0); },{passive:true});
  })();
  window.addEventListener('load',function(){ var h=location.hash; if((!h||h==='#home') && (window.pageYOffset||document.documentElement.scrollTop)) jumpTop(); });
  window.addEventListener('pageshow',function(e){ if(e.persisted) return; var h=location.hash; if(!h||h==='#home') jumpTop(); });
  window.addEventListener('hashchange',route);
  window.addEventListener('load',function(){ var h=location.hash; if(h==='#all-projects'||h==='#more-projects'||h.indexOf('#project/')===0||h.indexOf('#private/')===0){ setTimeout(function(){ window.scrollTo({top:0,behavior:'auto'}); },0); } });

  /* case study renderer */
  var CASES=PORTFOLIO_PROJECTS.cases, IMG=PORTFOLIO_PROJECTS.images;
  var ORDER=PORTFOLIO_PROJECTS.cards.map(function(card){ return Object.assign({},card,{title:CASES[card.slug].title,tags:CASES[card.slug].tags}); });
  function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
  function im(p){ return IMG[p]||''; }
  function blocks(arr){
    /* the opening "Project Description" section gets a lead treatment until the next section heading */
    var html='', inIntro=false, i;
    for(i=0;i<arr.length;i++){
      var b=arr[i], isH=b.t==='h'&&b.lvl<=3;
      if(isH && /project description/i.test(b.v)){ inIntro=true; html+='<div class="intro">'+block(b); continue; }
      if(inIntro && (b.t==='h'||b.t==='label'||b.t==='img'||b.t==='html')){ inIntro=false; html+='</div>'; }
      html+=block(b);
    }
    if(inIntro) html+='</div>';
    return html;
  }
  var WIDE_CASE_IMAGES=new Set(["content/buchfix/image_5.webp", "content/buchfix/image_2.webp", "content/buchfix/image_1.webp", "content/buchfix/image_3.webp", "content/buchfix/image_6.webp", "content/buchfix/image_7.webp", "content/buchfix/image_4.webp", "content/loyalty/image_1.webp", "content/loyalty/image_3.webp", "content/loyalty/image_4.webp", "content/loyalty/image_5.webp", "content/loyalty/image_6.webp", "content/loyalty/image_7.webp", "content/newsletter/image_1.webp", "content/newsletter/image_2.webp", "content/newsletter/image_7.webp", "content/newsletter/image_8.webp", "content/niewidomi/image_3.webp", "content/niewidomi/image_4.webp", "content/ticketly/image_4.webp", "content/ticketly/image_5.webp", "content/ticketly/image_6.webp", "content/ticketly/image_7.webp", "content/traininfo/image_4.webp", "content/traininfo/image_6.webp", "content/traininfo/image_7.webp"]);
  function imageDimensions(meta){
    return Number.isInteger(meta?.width)&&meta.width>0&&Number.isInteger(meta.height)&&meta.height>0
      ? ' width="'+meta.width+'" height="'+meta.height+'"'
      : '';
  }
  function caseFigure(b,framed){
    var meta=Object.assign({},PORTFOLIO_PROJECTS.media[b.v]||{},b);
    var cls='case-figure'+(b.mobile?' tauron-mobile is-mobile':(b.layout==='wide'||WIDE_CASE_IMAGES.has(b.v.replace(/^private\/archive\//,''))?' is-wide':'')+(b.layout==='wide'?' case-wide':''));
    var img='<img src="'+esc(im(b.v))+'" alt="'+esc(meta.alt||'Project interface')+'"'+imageDimensions(meta)+' loading="lazy">';
    if(framed) img='<div class="case-figure-frame">'+img+'</div>';
    var caption=meta.caption?'<figcaption>'+(meta.title?'<strong>'+esc(meta.title)+'</strong>':'')+esc(meta.caption)+'</figcaption>':'';
    return '<figure class="'+cls+'" data-image-key="'+esc(b.v)+'">'+img+caption+'</figure>';
  }
  function block(b){
    return (function(){
      if(b.t==='h'){var anchor=/^[a-z][a-z0-9-]*$/.test(b.id||'')?' id="'+b.id+'"':'';return b.lvl<=3?'<h2'+anchor+'>'+b.v+'</h2>':'<h3 class="case-eyebrow"'+anchor+'>'+b.v+'</h3>';}
      if(b.t==='label') return '<div class="label">'+b.v+'</div>';
      if(b.t==='p') return '<p>'+b.v+'</p>';
      if(b.t==='ul') return '<ul>'+b.v.map(function(i){return '<li>'+i+'</li>'}).join('')+'</ul>';
      if(b.t==='ol') return '<ol'+(b.style==='steps'?' class="x-steps"':'')+'>'+b.v.map(function(i){return '<li>'+i+'</li>'}).join('')+'</ol>';
      if(b.t==='html') return '<div class="x">'+b.v+'</div>';
      if(b.t==='prototype') {
        var external=b.externalUrl==='https://teleporady-rejestracja-wizyty-prototyp.lovable.app/'?b.externalUrl:'';
        var frame='<iframe title="'+esc(b.title)+'" sandbox="allow-scripts'+(external?' allow-same-origin':'')+'" allow="fullscreen" referrerpolicy="no-referrer" hidden></iframe>';
        if(external)frame='<div class="prototype-external-stage"><div class="prototype-external-fit"><div class="prototype-external-device"><div class="prototype-phone-status" aria-hidden="true"><span>9:41</span><span class="prototype-phone-island"></span><span>▰ ▰</span></div>'+frame+'<div class="prototype-phone-home" aria-hidden="true"><span></span></div></div></div></div>';
        return '<section class="case-prototype case-wide"'+(/^[a-z][a-z0-9-]*$/.test(b.id||'')?' id="'+b.id+'"':'')+' data-prototype="'+esc(b.v)+'"'+(external?' data-external-prototype="'+esc(external)+'"':'')+'><h2>'+esc(b.title)+'</h2>'+(b.description?'<p>'+esc(b.description).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')+'</p>':'')+'<dialog open class="prototype-player" role="region" aria-label="'+esc(b.title)+'"><div class="prototype-actions"><strong>'+esc(b.title)+'</strong><button type="button" class="btn ghost" data-prototype-restart><span>Restart</span></button><button type="button" class="btn ghost" data-prototype-fullscreen aria-expanded="false"><span>Fullscreen</span></button><button type="button" class="btn ghost" data-prototype-exit hidden><span>Close fullscreen</span></button></div>'+frame+'</dialog>'+(external?'<p class="prototype-external-note">Hosted on Lovable. Use fictional details only. If the embedded prototype does not display, <a href="'+esc(external)+'" target="_blank" rel="noopener noreferrer">open the prototype in a new tab</a>.</p>':'')+'</section>';
      }
      if(b.t==='figure-grid') return '<div class="case-figure-grid">'+b.v.map(function(figure){return caseFigure(figure,true);}).join('')+'</div>';
      if(b.t==='img') return caseFigure(b);
      return '';
    })();
  }
  /* ---- global project card component: used on Home, Projects and inside every case study ---- */
  function projectCard(p){
    return '<a class="card" href="#'+(p.private?'private':'project')+'/'+p.slug+'" data-go="case" data-tags="'+esc(p.tags.join(', '))+'" data-category="'+projectCategory(p)+'">'+
      (p.cover==='typographic'?'<div class="card-img card-cover-type"><span>Product design</span><strong>'+esc(p.coverLabel||p.title)+'</strong><span>'+esc(p.tags.join(' · '))+'</span></div>':'<div class="card-img"><img src="'+im(p.thumb)+'" alt="'+esc(p.title)+'" loading="lazy"></div>')+
      '<div class="tags">'+p.tags.map(function(x){return '<span class="tag">'+esc(x)+'</span>'}).join('')+'</div>'+
      '<div class="card-text"><h3>'+esc(p.title)+'</h3><p>'+esc(p.desc)+'</p></div>'+

      '<span class="arrow" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M8 7h9v9"/></svg></span></a>';
  }
  function projectGrid(list){ return list.map(projectCard).join(''); }
  document.getElementById('featured').innerHTML=projectGrid(['loyalty','niewidomi','buchfix'].map(function(slug){return ORDER.find(function(card){return card.slug===slug;});}));


  function tile(x){ return '<div class="detail"><span>'+esc(x[0])+'</span><strong>'+x[1]+'</strong></div>'; }
  // Older published packages have no selection yet. Prefer common summary fields.
  const legacySummaryLabels=['Role','Team','Market','Company','Focus','Channel and platform','Platforms','Platform','Industry','Client'];
  function splitDetails(d,display,limit){
    var kw=null, rest=[];
    d.forEach(function(x){ if(/keyword/i.test(x[0])) kw=x[1]; else rest.push(x); });
    var pills=kw? '<div class="kw">'+kw.replace(/<[^>]+>/g,'').split(/,\s*/).map(function(k){return '<span class="tag">'+esc(k)+'</span>'}).join('')+'</div>' : '';
    if(limit){
      const fields=new Map(rest);
      const labels=display||[
        ...legacySummaryLabels.filter(label=>fields.has(label)).slice(0,2),
        'Status','Key outcome','Project highlights',
        ...legacySummaryLabels
      ];
      rest=[...new Set(labels)].filter(label=>fields.has(label)).slice(0,4)
        .map(label=>[label,fields.get(label)]);
    }
    return {pills:pills, tiles:rest.length?'<div class="details">'+rest.map(tile).join('')+'</div>':''};
  }
  var LB={list:[],i:0,trigger:null,descriptions:[]};
  function openLb(list,i,descriptions,trigger){
    LB.list=list; LB.i=i; LB.trigger=trigger||document.activeElement;
    LB.descriptions=descriptions || Array.from(document.querySelectorAll('#caseRoot .case-body figure img')).map(function(img){return img.alt;});
    showLb(); document.getElementById('lb').classList.add('is-on'); document.body.style.overflow='hidden';
    document.getElementById('lbX').focus();
  }
  function showLb(){ var img=document.getElementById('lbImg'); img.src=im(LB.list[LB.i]); img.alt=LB.descriptions[LB.i]||'Project interface'; document.getElementById('lbC').textContent=(LB.i+1)+' / '+LB.list.length; }
  function closeLb(){
    var wasOpen=document.getElementById('lb').classList.contains('is-on');
    document.getElementById('lb').classList.remove('is-on'); document.body.style.overflow='';
    if(wasOpen && LB.trigger && LB.trigger.isConnected) LB.trigger.focus({preventScroll:true});
    LB.trigger=null;
  }
  document.getElementById('lb').addEventListener('keydown',function(e){
    if(e.key!=='Tab') return;
    var buttons=Array.from(this.querySelectorAll('button')), first=buttons[0], last=buttons[buttons.length-1];
    if(e.shiftKey && document.activeElement===first){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey && document.activeElement===last){ e.preventDefault(); first.focus(); }
  });
  document.getElementById('lbX').addEventListener('click',closeLb);
  document.getElementById('lbP').addEventListener('click',function(){ LB.i=(LB.i-1+LB.list.length)%LB.list.length; showLb(); });
  document.getElementById('lbN').addEventListener('click',function(){ LB.i=(LB.i+1)%LB.list.length; showLb(); });
  document.getElementById('lb').addEventListener('click',function(e){ if(e.target===this) closeLb(); });
  document.addEventListener('keydown',function(e){ if(!document.getElementById('lb').classList.contains('is-on')) return; if(e.key==='Escape') closeLb(); if(e.key==='ArrowRight') document.getElementById('lbN').click(); if(e.key==='ArrowLeft') document.getElementById('lbP').click(); });
  function closePrototypes(){document.querySelectorAll('[data-prototype]').forEach(function(host){if(host.resetPrototype)host.resetPrototype();});}
  function showcaseImages(project){
    const paths=new Map();
    for(const key of [project.hero,...project.gallery]){
      const path=im(key);
      if(!path) continue;
      const media=PORTFOLIO_PROJECTS.media[key]||{};
      if(paths.has(path)){
        const first=paths.get(path);
        for(const [name,value] of Object.entries(media)){
          if(first[name]==null || first[name]==='') first[name]=value;
        }
      } else paths.set(path,{...media,key});
    }
    return [...paths.values()].map(item=>({...item,
      alt:item.alt||(item.key===project.hero?project.title+' — project overview':'Project interface')
    }));
  }
  function showcaseGallery(images){
    const thumb=(image,index,overview)=>'<button type="button" class="showcase-thumb" '+
      (overview?'data-gallery-open':'data-gallery-select')+'="'+index+'" aria-label="'+
      esc((overview?'Enlarge image ':'Show image ')+(index+1)+': '+image.alt)+'"'+
      (overview?'':' aria-pressed="false"')+'><img src="'+esc(im(image.key))+'" alt=""'+imageDimensions(image)+' loading="lazy"></button>';
    const captions=images.map((image,index)=>'<span data-gallery-caption="'+index+'">'+
      (image.title?'<strong>'+esc(image.title)+'</strong> ':'')+esc(image.caption||'')+'</span>').join('');
    return '<section class="showcase-gallery" aria-label="Project gallery">'+
      '<div class="showcase-viewport"><button type="button" class="showcase-main" aria-label="Enlarge current image"><img alt=""></button>'+
      '<button type="button" class="showcase-arrow showcase-previous" aria-label="Previous image">‹</button>'+
      '<button type="button" class="showcase-arrow showcase-next" aria-label="Next image">›</button></div>'+
      '<div class="showcase-caption-row"><div class="showcase-captions">'+captions+'</div>'+
      '<span class="showcase-counter" aria-live="polite"></span></div>'+
      '<div class="showcase-thumbs" aria-label="Choose an image">'+images.map((image,index)=>thumb(image,index,false)).join('')+'</div>'+
      '<div class="showcase-actions"><button type="button" class="btn ghost" data-gallery-overview>View all images</button>'+
      '<button type="button" class="btn ghost" data-gallery-expand>Expand image</button></div>'+
      '<dialog class="showcase-dialog" aria-labelledby="gallery-overview-title"><div class="showcase-dialog-head">'+
      '<h2 id="gallery-overview-title">All images</h2><button type="button" class="btn ghost" data-gallery-close autofocus>Close</button></div>'+
      '<div class="showcase-overview-grid">'+images.map((image,index)=>thumb(image,index,true)).join('')+'</div></dialog></section>';
  }

  let clearShowcaseGallery=null;
  function closeShowcaseGallery(){
    if(clearShowcaseGallery) clearShowcaseGallery();
    clearShowcaseGallery=null;
  }
  function bindShowcaseGallery(gallery,images){
    const viewport=gallery.querySelector('.showcase-viewport');
    const main=gallery.querySelector('.showcase-main');
    const image=main.querySelector('img');
    const dialog=gallery.querySelector('.showcase-dialog');
    const overview=gallery.querySelector('[data-gallery-overview]');
    const expand=gallery.querySelector('[data-gallery-expand]');
    const previous=gallery.querySelector('.showcase-previous');
    const next=gallery.querySelector('.showcase-next');
    const strip=gallery.querySelector('.showcase-thumbs');
    const thumbs=[...strip.children];
    const captions=[...gallery.querySelectorAll('[data-gallery-caption]')];
    const counter=gallery.querySelector('.showcase-counter');
    const keys=images.map(item=>item.key), descriptions=images.map(item=>item.alt);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let selected=-1, animation, gesture, swipedAt=-Infinity;

    function select(index){
      if(index===selected || index<0 || index>=images.length) return;
      const item=images[index];
      const animate=selected>=0 && !reduced.matches;
      selected=index;
      image.alt=item.alt;
      image.src=im(item.key);
      for(const size of ['width','height']){
        if(Number.isInteger(item[size]) && item[size]>0) image.setAttribute(size,item[size]);
        else image.removeAttribute(size);
      }
      animation?.cancel();
      if(animate) animation=image.animate([{opacity:.35},{opacity:1}],{duration:170,easing:'ease-out'});
      counter.textContent=String(index+1).padStart(2,'0')+' / '+String(images.length).padStart(2,'0');
      previous.setAttribute('aria-disabled',String(index===0));
      next.setAttribute('aria-disabled',String(index===images.length-1));
      thumbs.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
      captions.forEach((caption,i)=>{
        caption.classList.toggle('is-current',i===index);
        caption.setAttribute('aria-hidden',String(i!==index));
      });
      const thumb=thumbs[index].getBoundingClientRect(), row=strip.getBoundingClientRect();
      if(thumb.left<row.left) strip.scrollLeft+=thumb.left-row.left;
      if(thumb.right>row.right) strip.scrollLeft+=thumb.right-row.right;
    }
    function openImage(index,trigger){
      openLb(keys,index,descriptions,trigger);
    }
    previous.addEventListener('click',()=>select(selected-1));
    next.addEventListener('click',()=>select(selected+1));
    main.addEventListener('click',()=>{
      if(performance.now()-swipedAt>350) openImage(selected,main);
    });
    expand.addEventListener('click',()=>openImage(selected,expand));
    overview.addEventListener('click',()=>dialog.showModal());
    dialog.querySelector('[data-gallery-close]').addEventListener('click',()=>dialog.close());
    thumbs.forEach((button,index)=>button.addEventListener('click',()=>select(index)));
    dialog.querySelectorAll('[data-gallery-open]').forEach((button,index)=>button.addEventListener('click',()=>{
      dialog.close();
      openImage(index,overview);
    }));
    gallery.addEventListener('keydown',event=>{
      if(dialog.open || event.altKey || event.ctrlKey || event.metaKey || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      select(selected+(event.key==='ArrowRight'?1:-1));
      if(strip.contains(event.target)) thumbs[selected].focus({preventScroll:true});
    });
    viewport.addEventListener('pointerdown',event=>{
      if(event.pointerType==='touch' && event.isPrimary && main.contains(event.target)){
        gesture={id:event.pointerId,x:event.clientX,y:event.clientY};
      }
    });
    viewport.addEventListener('pointercancel',()=>{gesture=null;});
    viewport.addEventListener('pointerup',event=>{
      if(gesture?.id!==event.pointerId) return;
      const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
      gesture=null;
      if(Math.abs(dx)>=40 && Math.abs(dx)>Math.abs(dy)*1.4){
        swipedAt=performance.now();
        select(selected+(dx<0?1:-1));
      }
    });

    function fitSticky(){
      const top=Math.ceil(nav.getBoundingClientRect().height)+(parseFloat(getComputedStyle(nav).top)||0)+24;
      gallery.style.setProperty('--showcase-sticky-top',top+'px');
      gallery.classList.toggle('can-stick',top+gallery.offsetHeight+16<=innerHeight);
    }
    const observer=new ResizeObserver(fitSticky);
    observer.observe(nav);
    observer.observe(gallery);
    window.addEventListener('resize',fitSticky);
    clearShowcaseGallery=()=>{
      observer.disconnect();
      window.removeEventListener('resize',fitSticky);
      if(dialog.open) dialog.close();
      animation?.cancel();
    };
    select(0);
    fitSticky();
  }

  function renderCase(slug){
    closePrototypes();
    closeLb();
    closeShowcaseGallery();
    var c=CASES[slug], root=document.getElementById('caseRoot');
    var isLong=c?.type==='long';
    root.classList.toggle('tauron-case',slug==='tauron-search');
    root.classList.toggle('text-case',isLong);
    root.classList.toggle('showcase-case',!!c && c.type==='showcase');
    if(!c){ root.innerHTML='<p>Project not found.</p>'; return; }
    var i=Math.max(0,ORDER.map(function(o){return o.slug}).indexOf(slug));
    var prev=ORDER[(i-1+ORDER.length)%ORDER.length], next=ORDER[(i+1)%ORDER.length];
    const showcaseFields=c.showcaseMetadataDisplay||
      ['Role',c.details.some(([label])=>label==='Initiative')?'Initiative':'Client','Platform','Status'];
    var d=splitDetails(c.details,isLong?c.metadataDisplay:showcaseFields,true);
    if(c.tags) d.pills='<div class="kw">'+c.tags.map(function(t){return '<span class="tag">'+esc(t)+'</span>'}).join('')+'</div>';
    var isPriv=!!(c&&c.private); var back='<div class="case-top"><a class="back" href="'+caseList()+'" data-go="all" aria-label="Back to projects"><svg viewBox="0 0 24 24"><path d="M19 12H5M11 5l-7 7 7 7"/></svg></a></div>';
    var title='<div class="title-row"><h1 class="case-title">'+c.title+'</h1></div>'+(c.subtitle?'<p class="case-sub">'+c.subtitle+'</p>':'');
    var chapters=(c.chapters||[]).filter(function(chapter){return /^[a-z][a-z0-9-]*$/.test(chapter.id||'');});
    var chapterNav=chapters.length?'<nav class="case-chapters" aria-label="Case study chapters">'+chapters.map(function(chapter){return '<button type="button" data-case-anchor="'+chapter.id+'">'+esc(chapter.label)+'</button>';}).join('')+'</nav>':'';
    var heroMeta=PORTFOLIO_PROJECTS.media[c.hero];
    var heroSize=imageDimensions(heroMeta);
    if(isLong && heroSize) root.style.setProperty('--case-hero-natural-width',heroMeta.width+'px');
    else root.style.removeProperty('--case-hero-natural-width');
    var heroStyle=heroSize?' style="--hero-width:'+heroMeta.width+'px;--hero-ratio:'+heroMeta.width+'/'+heroMeta.height+'"':'';
    var hero=c.hero?'<div class="case-hero"'+heroStyle+'><img src="'+esc(im(c.hero))+'" alt="'+esc(c.title)+' — project overview"'+heroSize+' fetchpriority="high"></div>':'';
    var lead='<div class="case-lead">'+back+hero+d.pills+'</div>';
    function caseHead(intro){
      return '<div class="case-summary"><div class="case-head">'+title+
        '<div class="case-body intro-lead">'+blocks(intro)+'</div></div>'+
        (d.tiles?'<div class="roles">'+d.tiles+'</div>':'')+'</div>';
    }
    var body='',galleryImages;
    if(c.type==='long'){
      body=lead+(function(){
        var bl=c.blocks, pd=bl.findIndex(function(b){return b.t==='h'&&/project description/i.test(b.v)}), s0, e0;
        if(pd>=0){ s0=pd+1; } else { s0=0; }
        e0=s0; while(e0<bl.length && (bl[e0].t==='p'||bl[e0].t==='ul'||bl[e0].t==='ol')) e0++;
        var approvedOverview=bl[0]?.t==='h' && bl[0].v==='Project overview';
        if(approvedOverview){
          e0=1;
          while(e0<bl.length && bl[e0].t==='p') e0++;
        }
        var intro=bl.slice(approvedOverview?1:s0,e0), rest=bl.slice(0,pd>=0?pd:0).concat(bl.slice(e0));
        return caseHead(intro)+chapterNav+
          '<div class="case-body long-body">'+blocks(rest)+'</div>';
      })();
    } else {
      const description=c.description.filter(block=>block.t!=='h'||!/^(design )?gallery$/i.test(block.v.trim()));
      let split=description[0]?.t==='h' && /^project overview$/i.test(description[0].v.trim())?1:0;
      while(split<description.length && description[split].t!=='h') split++;
      galleryImages=showcaseImages(c);
      body='<header class="showcase-header">'+back+d.pills+title+'</header>'+
        '<div class="showcase-layout">'+showcaseGallery(galleryImages)+'<div class="showcase-text">'+
        '<div class="case-body">'+blocks(description.slice(0,split))+'</div>'+
        (d.tiles?'<div class="roles">'+d.tiles+'</div>':'')+
        '<div class="case-body">'+blocks(description.slice(split))+'</div></div></div>';
    }
    var pool=isPriv?orderedProjects(VAULT.cards):ORDER;
    var more=pool.filter(function(card){return card.slug!==slug;}).slice(0,3);
    var nav='<div class="case-more"><h2 class="section-title">More projects</h2><div class="grid">'+projectGrid(more)+'</div></div>';
    root.innerHTML=body+nav;
    root.querySelectorAll('[data-case-anchor]').forEach(function(button){button.addEventListener('click',function(){var heading=root.querySelector('#'+button.dataset.caseAnchor);if(heading)scrollToSection(heading,true);});});
    root.querySelectorAll('[data-prototype]').forEach(function(host){
      var player=host.querySelector('.prototype-player'),frame=host.querySelector('iframe'),restart=host.querySelector('[data-prototype-restart]'),serial=0;
      var external=host.dataset.externalPrototype,url=external||VAULT.prototypes[host.dataset.prototype],notice=document.createElement('p'),resizeObserver;notice.setAttribute('role','status');player.insertBefore(notice,player.querySelector('.prototype-actions').nextSibling);
      if(external){var stage=host.querySelector('.prototype-external-stage'),fit=host.querySelector('.prototype-external-fit'),device=host.querySelector('.prototype-external-device');var resize=function(){var scale=Math.min(1,Math.max(0.1,(stage.clientWidth-24)/371),(stage.clientHeight-24)/882);fit.style.width=371*scale+'px';fit.style.height=882*scale+'px';device.style.transform='scale('+scale+')';};resizeObserver=new ResizeObserver(resize);resizeObserver.observe(stage);resize();}
      async function start(){
        if(restart.disabled)return;var request=++serial,generation=VAULT.generation;restart.disabled=true;frame.hidden=true;notice.textContent='Loading prototype…';
        try{
          if(external){
            if(url!=='https://teleporady-rejestracja-wizyty-prototyp.lovable.app/'||!VAULT.open)throw Error('Prototype unavailable.');
            var remote=frame.cloneNode(false);remote.removeAttribute('srcdoc');remote.removeAttribute('src');remote.hidden=false;
            await new Promise(function(resolve,reject){var timer=setTimeout(function(){remote.onload=null;reject(Error('Prototype loading timed out. Try opening it in a new tab.'));},20000);remote.onload=function(){clearTimeout(timer);remote.onload=null;resolve();};remote.src=url;frame.replaceWith(remote);frame=remote;});
            if(request===serial&&generation===VAULT.generation&&VAULT.open&&host.isConnected)notice.textContent='';
            return;
          }
          if(!/^\/api\/private\/prototypes\/[a-f0-9]{64}$/.test(url||''))throw Error('Prototype unavailable.');
          var response=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(!response.ok)throw Error('Could not load the prototype. Check your access and try again.');
          var html=await response.text();if(request!==serial||generation!==VAULT.generation||!VAULT.open||!host.isConnected)return;
          var policy="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'";
          var next=frame.cloneNode(false);next.removeAttribute('srcdoc');next.removeAttribute('src');next.hidden=true;
          await new Promise(function(resolve,reject){var timer=setTimeout(function(){next.onload=null;reject(Error('Prototype loading timed out. Please try again.'));},15000);next.onload=function(){clearTimeout(timer);next.onload=null;resolve();};var navigationGuard='<script>addEventListener("click",function(event){if(event.composedPath().some(function(node){return node.tagName==="A"||node.tagName==="AREA";}))event.preventDefault();},true);addEventListener("submit",function(event){event.preventDefault();},true);addEventListener("keydown",function(event){if(event.key==="Escape")parent.postMessage({type:"portfolio-prototype-escape"},"*");});<\/script>';next.srcdoc=html.replace(/^\s*<!doctype html>/i,function(doctype){return doctype+'<meta http-equiv="Content-Security-Policy" content="'+policy+'">'+navigationGuard;});frame.replaceWith(next);frame=next;});
          if(request!==serial||generation!==VAULT.generation||!VAULT.open||!host.isConnected)return;frame.hidden=false;notice.textContent='';
        }catch(error){if(request===serial&&host.isConnected)notice.textContent=error.message;}
        finally{if(request===serial)restart.disabled=false;}
      }
      restart.addEventListener('click',start);
      var expandButton=host.querySelector('[data-prototype-fullscreen]'),exitButton=host.querySelector('[data-prototype-exit]'),expanded=false,modal=false,savedY=0,savedBodyTop='',inertSiblings=[];
      function fitExpandedViewport(){if(expanded&&window.visualViewport){player.style.setProperty('--prototype-viewport-height',window.visualViewport.height+'px');player.style.setProperty('--prototype-viewport-top',window.visualViewport.offsetTop+'px');}}
      function exitExpanded(restoreFocus){
        if(!expanded)return;expanded=false;
        if(modal){modal=false;player.close();}
        player.classList.remove('is-expanded');player.style.removeProperty('--prototype-viewport-height');player.style.removeProperty('--prototype-viewport-top');player.setAttribute('open','');player.setAttribute('role','region');player.removeAttribute('aria-modal');
        document.documentElement.classList.remove('prototype-expanded');document.body.style.top=savedBodyTop;
        inertSiblings.forEach(function(item){item.node.inert=item.previous;});inertSiblings=[];
        expandButton.hidden=false;expandButton.setAttribute('aria-expanded','false');exitButton.hidden=true;
        window.scrollTo({top:savedY,left:0,behavior:'instant'});
        if(restoreFocus&&host.isConnected)expandButton.focus({preventScroll:true});
      }
      expandButton.addEventListener('click',function(){
        if(expanded)return;expanded=true;savedY=window.scrollY;savedBodyTop=document.body.style.top;
        document.body.style.top=-savedY+'px';document.documentElement.classList.add('prototype-expanded');
        player.classList.add('is-expanded');player.setAttribute('role','dialog');player.setAttribute('aria-modal','true');
        expandButton.hidden=true;expandButton.setAttribute('aria-expanded','true');exitButton.hidden=false;
        // Promote the existing player to the top layer; do not move or recreate the iframe.
        // This also works on iPhone Safari without the Fullscreen API.
        if(typeof player.showModal==='function'){player.removeAttribute('open');try{player.showModal();modal=true;}catch(error){player.setAttribute('open','');}}
        for(var branch=player;branch.parentElement&&branch!==document.body;branch=branch.parentElement){Array.from(branch.parentElement.children).forEach(function(node){if(node!==branch){inertSiblings.push({node:node,previous:node.inert});node.inert=true;}});}
        fitExpandedViewport();exitButton.focus({preventScroll:true});
      });
      exitButton.addEventListener('click',function(){exitExpanded(true);});
      player.addEventListener('cancel',function(event){event.preventDefault();exitExpanded(true);});
      player.addEventListener('keydown',function(event){if(expanded&&event.key==='Escape'){event.preventDefault();exitExpanded(true);}});
      function onPrototypeMessage(event){if(expanded&&event.source===frame.contentWindow&&event.data?.type==='portfolio-prototype-escape'&&event.origin===(external?new URL(external).origin:'null'))exitExpanded(true);}
      window.addEventListener('message',onPrototypeMessage);
      if(window.visualViewport){window.visualViewport.addEventListener('resize',fitExpandedViewport);window.visualViewport.addEventListener('scroll',fitExpandedViewport);}
      host.resetPrototype=function(){exitExpanded(false);if(window.visualViewport){window.visualViewport.removeEventListener('resize',fitExpandedViewport);window.visualViewport.removeEventListener('scroll',fitExpandedViewport);}window.removeEventListener('message',onPrototypeMessage);if(resizeObserver)resizeObserver.disconnect();serial++;frame.removeAttribute('src');frame.removeAttribute('srcdoc');frame.hidden=true;restart.disabled=false;notice.textContent='';};
      start();
    });
    if(galleryImages?.length) bindShowcaseGallery(root.querySelector('.showcase-gallery'),galleryImages);
    var hero=root.querySelector('.case-hero');
    if(hero && c.hero){
      hero.tabIndex=0; hero.setAttribute('role','button'); hero.setAttribute('aria-label','Enlarge project overview');
      var enlargeHero=function(){openLb([c.hero],0,[c.title+' — project overview']);};
      hero.addEventListener('click',enlargeHero);
      hero.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();enlargeHero();}});
    }
    /* lightbox on hero + figures */
    var figures=Array.from(root.querySelectorAll('figure[data-image-key]'));
    var figureKeys=figures.map(function(el){return el.getAttribute('data-image-key');});
    var figureAlts=figures.map(function(el){return el.querySelector('img').alt;});
    figures.forEach(function(el,idx){
      var enlarge=function(){openLb(figureKeys,idx,figureAlts);};
      el.addEventListener('click',enlarge);el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label','Enlarge project image');
      el.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();enlarge();}});
    });
    document.title=c.title.replace(/<[^>]+>/g,'')+' · Daniel Adamus';
    setTimeout(checkReveal,50);
  }

  /* Server-authorized private projects. Passwords and keys never enter storage. */
  var VAULT={open:false, after:null, cards:[], images:[], media:[], order:{first:[],last:[]}, prototypes:{}, generation:0};
  try { sessionStorage.removeItem('adVault'); } catch (_) {}
  async function privateApi(path, data){
    var response=await fetch('/api/'+path,{method:data?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined});
    var value=await response.json().catch(function(){return {};});
    if(!response.ok){ var error=new Error(value.error||(response.status===429?'Too many attempts. Please wait a minute.':'Private access is temporarily unavailable.')); error.status=response.status; throw error; }
    return value;
  }
  async function openVault(){
    var generation=VAULT.generation;
    var data=await privateApi('private/content');
    if(generation!==VAULT.generation) return;
    Object.keys(data.img).forEach(function(k){ IMG[k]=data.img[k]; });
    Object.keys(data.cases).forEach(function(k){ data.cases[k].private=true; CASES[k]=data.cases[k]; });
    Object.entries(data.media||{}).forEach(function(entry){PORTFOLIO_PROJECTS.media[entry[0]]=entry[1];});
    VAULT.media=Object.keys(data.media||{});
    VAULT.images=Object.keys(data.img);
    VAULT.cards=data.cards.map(function(c){ c.private=true; return c; });
    VAULT.prototypes=data.prototypes||{};
    VAULT.order=data.order||{first:[],last:[]};
    VAULT.open=true;
    syncPortfolioActions();
  }
  function orderedProjects(cards){
    var first=VAULT.order.first||[],last=VAULT.order.last||[];
    function rank(slug){var head=first.indexOf(slug),tail=last.indexOf(slug);return head>=0?head:tail>=0?first.length+1+tail:first.length;}
    return cards.slice().sort(function(a,b){return rank(a.slug)-rank(b.slug);});
  }
  function projectCategory(card){
    var project=CASES[card.slug];
    if(project?.category==='ai' && card.private) return 'ai';
    return project?.type==='showcase'?'showcase':'product';
  }
  function filterButton(key,label,count,active){
    return '<button type="button" class="'+(active?'is-on':'')+'" data-f="'+key+'" aria-pressed="'+active+'">'+label+' <span>('+count+')</span></button>';
  }
  function syncPortfolioActions(){
    document.getElementById('portfolioAccessActions').hidden=VAULT.open;
    document.getElementById('portfolioUnlocked').hidden=!VAULT.open;
  }
  function renderMore(){
    syncPortfolioActions();
    document.getElementById('moreLocked').hidden=VAULT.open;
    document.getElementById('moreOpen').hidden=!VAULT.open;
    if(VAULT.open){
      var cards=orderedProjects(ORDER.concat(VAULT.cards));
      var counts={product:0,ai:0,showcase:0};
      cards.forEach(function(card){counts[projectCategory(card)]++;});
      var labels={'product':'Product Design','ai':'AI & Workflows','showcase':'Design Showcase'};
      document.getElementById('filtersMore').innerHTML=
        filterButton('all','All',cards.length,true)+Object.keys(labels).filter(function(key){
          return counts[key]>0;
        }).map(function(key){return filterButton(key,labels[key],counts[key],false);}).join('');
      document.getElementById('more-grid').innerHTML=projectGrid(cards);
      document.getElementById('catalogueStatus').textContent='';
    } else {
      document.getElementById('filtersMore').replaceChildren();
      document.getElementById('catalogueStatus').textContent='';
      setTimeout(function(){ var i=document.getElementById('lockPass'); if(i && innerWidth>640 && views.more.classList.contains('is-on')) i.focus(); },50);
    }
  }
  function clearVault(message){
    closePrototypes();closeShowcaseGallery();VAULT.generation++;
    Object.keys(CASES).forEach(function(k){ if(CASES[k].private) delete CASES[k]; });
    VAULT.images.forEach(function(k){ delete IMG[k]; });
    VAULT.media.forEach(function(k){ delete PORTFOLIO_PROJECTS.media[k]; });
    var wasPrivate=location.hash.indexOf('#private/')===0;
    closeLb(); LB.list=[]; LB.i=0;
    document.getElementById('lbImg').removeAttribute('src');
    document.getElementById('lbC').textContent='';
    document.getElementById('more-grid').replaceChildren();
    if(wasPrivate){ document.getElementById('caseRoot').replaceChildren(); }
    VAULT.open=false; VAULT.prototypes={}; VAULT.order={first:[],last:[]}; VAULT.cards=[]; VAULT.images=[]; VAULT.media=[]; VAULT.after=null;
    document.getElementById('lockPass').value='';
    document.getElementById('lockErr').textContent=message||'';
    if(wasPrivate) location.hash='#more-projects';
    renderMore();
  }
  document.getElementById('lockForm').addEventListener('submit',async function(e){
    e.preventDefault();
    var err=document.getElementById('lockErr'), btn=document.getElementById('lockBtn'), inp=document.getElementById('lockPass');
    btn.disabled=true; btn.querySelector('span').textContent='Checking…'; err.textContent='';
    try {
      await privateApi('access/login',{password:inp.value});
      inp.value=''; await openVault();
      var go=VAULT.after; VAULT.after=null;
      if(go){ if(go!==location.hash) location.hash=go; else route(); }
      else { renderMore(); popInGrid('#more-grid'); }
    } catch(ex){ err.textContent=ex.status===401 ? "That password doesn't seem to be correct. Please try again." : ex.message; inp.value=''; inp.focus(); }
    finally { btn.disabled=false; btn.querySelector('span').textContent='Unlock portfolio'; }
  });
  document.getElementById('lockAgain').addEventListener('click',async function(){
    clearVault();
    try { await privateApi('access/logout',{}); }
    catch(ex){ document.getElementById('lockErr').textContent='Could not end the server session. Please retry Unlock, then Lock again.'; }
  });
  function popInGrid(sel){ document.querySelectorAll(sel+' .card').forEach(function(c,i){ c.classList.remove('pop'); void c.offsetWidth; c.style.animationDelay=(i*60)+'ms'; c.classList.add('pop'); }); }
  async function checkPrivateSession(){
    if(!VAULT.open) return;
    try { await privateApi('access/session'); }
    catch(ex){ clearVault(ex.status===401?ex.message:'Unable to check access. Please unlock again.'); }
  }
  setInterval(checkPrivateSession,30000);
  window.addEventListener('focus',checkPrivateSession);
  document.addEventListener('visibilitychange',function(){ if(!document.hidden) checkPrivateSession(); });
  document.addEventListener('error',function(e){
    if(e.target.tagName==='IMG' && (e.target.getAttribute('src')||'').indexOf('/api/private/images/')===0) checkPrivateSession();
  },true);
  (async function(){
    try {
      await openVault();
      var h=location.hash; if(h==='#all-projects'||h==='#more-projects'||h.indexOf('#private/')===0) route();
    } catch(_) {}
  })();
  document.getElementById('filtersMore').addEventListener('click',function(e){
    var b=e.target.closest('button'); if(!b) return;
    this.querySelectorAll('button').forEach(function(x){x.classList.toggle('is-on',x===b); x.setAttribute('aria-pressed',String(x===b))});
    var f=b.dataset.f;
    var visible=0;
    document.querySelectorAll('#more-grid .card').forEach(function(c){
      var hide=f!=='all' && c.dataset.category!==f;
      c.classList.toggle('is-hidden',hide);
      if(!hide) visible++;
    });
    document.getElementById('catalogueStatus').textContent=visible?'':'No projects in this category.';
  });

  /* nav state */
  function onScroll(){ nav.classList.toggle('is-scrolled',window.scrollY>40); var fab=document.getElementById('backFab'); var onMore=views.more.classList.contains('is-on'); var onAll=views.all.classList.contains('is-on')||onMore; fab.setAttribute('href', onAll?'#projects':caseList()); fab.dataset.go=onAll?'home':'all'; fab.classList.toggle('is-on', (views.case.classList.contains('is-on')||onAll) && window.scrollY>(onAll?160:320)); }
  window.addEventListener('scroll',onScroll,{passive:true}); onScroll();

  /* section spy */
  var secs=['home','projects','about','skills','contact'];
  var spy=new IntersectionObserver(function(es){
    es.forEach(function(en){ if(en.isIntersecting){ document.querySelectorAll('.menu a').forEach(function(a){ a.classList.toggle('is-active',a.dataset.sec===en.target.id); }); } });
  },{rootMargin:'-40% 0px -55% 0px'});
  secs.forEach(function(id){ var el=document.getElementById(id); if(el) spy.observe(el); });

  /* reveal on scroll (elements are visible at rest; only pre-hide those below the fold) */
  function checkReveal(){
    var vh=window.innerHeight;
    document.querySelectorAll('.reveal.pre').forEach(function(el){
      var r=el.getBoundingClientRect();
      if(r.top<vh*0.92 && r.bottom>0) el.classList.remove('pre');
    });
    document.querySelectorAll('.btn:not(.seen)').forEach(function(el){
      var r=el.getBoundingClientRect();
      if(r.top<vh*0.85 && r.bottom>0) el.classList.add('seen');
    });
  }
  var ticking=false;
  window.addEventListener('scroll',function(){ if(!ticking){ ticking=true; requestAnimationFrame(function(){ checkReveal(); ticking=false; }); } },{passive:true});
  window.addEventListener('resize',checkReveal);
  function observeAll(){
    document.querySelectorAll('.view.is-on .reveal').forEach(function(el){
      var r=el.getBoundingClientRect();
      if(r.top>window.innerHeight*0.95) el.classList.add('pre');
    });
    setTimeout(checkReveal,50);
  }
  /* stagger cards */
  function popIn(){
    var cards=document.querySelectorAll('#all-grid .card:not(.is-hidden)');
    cards.forEach(function(c,i){ c.classList.remove('pop'); void c.offsetWidth; c.style.animationDelay=(i*60)+'ms'; c.classList.add('pop'); });
  }
  document.querySelectorAll('#featured .card').forEach(function(c,i){ c.style.animationDelay=(i*90)+'ms'; });
  route();

  /* Soft warm-grey folds with a fine, fabric-like grain. */
  (function(){
    const config={
      shadow:[43,40,40], graphite:[66,61,61], silver:[101,93,89],
      grainScale:1.55, grainAmount:5,
      wavePeriod:20, waveAmount:.50, pointerRadius:440, pointerBend:.47,
      smoothing:.085, desktopFPS:30, mobileFPS:15, cardOverlap:96
    };
    const canvas=hero.querySelector('.hero-atmosphere');
    const gl=canvas.getContext('webgl',{alpha:false,antialias:false});
    if(!gl) return; // The original page background and dust remain as a fallback.

    function compile(type,source){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(gl.getShaderParameter(shader,gl.COMPILE_STATUS)) return shader;
      gl.deleteShader(shader);
      return null;
    }
    const vertex=compile(gl.VERTEX_SHADER,`
      attribute vec2 aPosition;
      varying vec2 vUV;
      void main(){
        gl_Position=vec4(aPosition,0.0,1.0);
        vUV=vec2(aPosition.x+1.0,1.0-aPosition.y)*0.5;
      }
    `);
    const fragment=compile(gl.FRAGMENT_SHADER,`
      precision highp float;
      varying vec2 vUV;
      uniform sampler2D uNoise;
      uniform vec2 uSize,uPointer;
      uniform float uAlpha,uPointerRadius,uPointerBend,uGrainScale,uGrainAmount;
      uniform float uWaveAmount,uPhase;
      uniform vec3 uShadow,uGraphite,uSilver;

      void main(){
        vec2 pixel=vUV*uSize;
        vec2 p=vUV-0.5;
        float influence=1.0-smoothstep(0.0,uPointerRadius,length(pixel-uPointer));
        p+=(uPointer-pixel)/uSize*(influence*uAlpha*uPointerBend);

        // A shared warped surface makes the highlights bend with the folds.
        float t=uPhase;
        float drift=uWaveAmount;
        float turn=sin(p.y*3.8+0.7)+drift*sin(t+p.y*2.9);
        float fold=p.x*3.5+p.y*1.35+0.82*turn
          +0.34*sin(p.x*3.4-p.y*4.3+drift*cos(t));
        float ridges=0.5+0.5*sin(fold*3.05);
        float light=0.5+0.5*cos(p.y*4.8+p.x*2.05+drift*sin(t+1.4));
        float sheen=pow(ridges,7.0)*light;
        vec3 tone=mix(uShadow,uGraphite,smoothstep(0.08,0.83,ridges));
        tone=mix(tone,uSilver,sheen*0.82);

        vec2 grainUV=(pixel+vec2(fold*15.0,turn*10.0))*uGrainScale;
        float grain=texture2D(uNoise,(grainUV+0.5)/512.0).r*2.0-1.0;
        gl_FragColor=vec4((tone+vec3(grain*uGrainAmount))/255.0,1.0);
      }
    `);
    if(!vertex || !fragment) return;
    const program=gl.createProgram();
    gl.attachShader(program,vertex);
    gl.attachShader(program,fragment);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    gl.useProgram(program);

    const points=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,points);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const position=gl.getAttribLocation(program,'aPosition');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);

    const noise=new Uint8Array(512*512);
    let seed=0x5a79ab13;
    for(let i=0;i<noise.length;i++){
      seed^=seed<<13;
      seed^=seed>>>17;
      seed^=seed<<5;
      noise[i]=seed&255;
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,512,512,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,noise);
    // Mip levels soften subpixel grain as device resolution and swirl change.
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);

    const uniforms={};
    for(const name of ['Noise','Size','Pointer','Alpha','PointerRadius','PointerBend','GrainScale','GrainAmount','WaveAmount','Phase','Shadow','Graphite','Silver']){
      uniforms[name]=gl.getUniformLocation(program,'u'+name);
    }
    gl.uniform1i(uniforms.Noise,0);
    for(const [name,value] of Object.entries({
      PointerRadius:config.pointerRadius,PointerBend:config.pointerBend,
      GrainScale:config.grainScale,GrainAmount:config.grainAmount,WaveAmount:config.waveAmount
    })) gl.uniform1f(uniforms[name],value);
    gl.uniform3fv(uniforms.Shadow,config.shadow);
    gl.uniform3fv(uniforms.Graphite,config.graphite);
    gl.uniform3fv(uniforms.Silver,config.silver);

    const motion=window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const featured=document.getElementById('featured');
    const pointer={x:0,y:0,alpha:0};
    function documentTop(element){
      let y=0;
      for(let node=element;node;node=node.offsetParent) y+=node.offsetTop;
      return y;
    }
    function fitCanvas(){
      if(!hero.offsetHeight || !featured.offsetHeight) return;
      const top=documentTop(hero);
      const bottom=top+hero.offsetHeight;
      const end=documentTop(featured)+Math.min(config.cardOverlap,featured.offsetHeight/4);
      canvas.style.setProperty('--grain-extend-top',top+'px');
      canvas.style.setProperty('--grain-extend-bottom',Math.max(0,end-bottom)+'px');
      canvas.style.setProperty('--grain-fade-start',Math.max(0,bottom-64)+'px');
      schedule();
    }
    let target=null,frame=0,lastTime=0,phase=0,visible=false,lost=false;
    function schedule(){
      if(visible && !document.hidden && !lost && !frame) frame=requestAnimationFrame(draw);
    }
    function draw(time){
      frame=0;
      const wave=!reduced.matches && !navigator.connection?.saveData;
      const interval=1000/(motion.matches?config.desktopFPS:config.mobileFPS);
      if(lastTime && time-lastTime<interval-1){schedule();return;}
      const rect=canvas.getBoundingClientRect();
      if(!rect.width || !rect.height) return;
      const dpr=Math.min(window.devicePixelRatio||1,2);
      const width=Math.round(rect.width*dpr),height=Math.round(rect.height*dpr);
      if(canvas.width!==width || canvas.height!==height){
        canvas.width=width;
        canvas.height=height;
        gl.viewport(0,0,width,height);
      }

      const alpha=target?1:0;
      const x=target?target.x-rect.left:pointer.x;
      const y=target?target.y-rect.top:pointer.y;
      if(pointer.alpha===0 && target){pointer.x=x;pointer.y=y;}
      const deltaTime=lastTime?Math.min(time-lastTime,100):16.67;
      const k=1-Math.pow(1-config.smoothing,deltaTime/16.67);
      pointer.x+=(x-pointer.x)*k;
      pointer.y+=(y-pointer.y)*k;
      pointer.alpha+=(alpha-pointer.alpha)*k;
      const settled=Math.abs(pointer.alpha-alpha)<.002 &&
        Math.hypot(pointer.x-x,pointer.y-y)<.2;
      if(settled){pointer.x=x;pointer.y=y;pointer.alpha=alpha;}

      if(wave) phase=(phase+Math.PI*2*deltaTime/(config.wavePeriod*1000))%(Math.PI*2);
      gl.uniform1f(uniforms.Phase,phase);
      gl.uniform2f(uniforms.Size,rect.width,rect.height);
      gl.uniform2f(uniforms.Pointer,pointer.x,pointer.y);
      gl.uniform1f(uniforms.Alpha,pointer.alpha);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      canvas.classList.add('has-grain');
      lastTime=wave||!settled?time:0;
      if(wave||!settled) schedule();
    }
    function leave(){target=null;schedule();}
    function reset(){
      cancelAnimationFrame(frame);
      frame=0;
      lastTime=0;
      target=null;
      pointer.alpha=0;
    }
    hero.addEventListener('pointermove',event=>{
      if(!motion.matches || event.pointerType==='touch' || navigator.connection?.saveData) return;
      target={x:event.clientX,y:event.clientY};
      schedule();
    },{passive:true});
    hero.addEventListener('pointerleave',leave);
    hero.addEventListener('pointercancel',leave);
    window.addEventListener('scroll',schedule,{passive:true});
    const layoutObserver=new ResizeObserver(fitCanvas);
    layoutObserver.observe(hero);
    layoutObserver.observe(featured);
    reduced.addEventListener('change',()=>{reset();schedule();});
    motion.addEventListener('change',()=>{reset();schedule();});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden) reset();
      else schedule();
    });
    new IntersectionObserver(entries=>{
      visible=entries[0].isIntersecting;
      if(visible) schedule();
      else reset();
    },{rootMargin:'-64px 0px 0px'}).observe(canvas);
    canvas.addEventListener('webglcontextlost',()=>{
      lost=true;
      reset();
      canvas.classList.remove('has-grain');
    });
  })();

  /* contact form (prototype) */
  var form=document.getElementById('contactForm');
  form.addEventListener('submit',function(e){
    e.preventDefault();
    var ok=true;
    form.querySelectorAll('input[required],textarea[required]').forEach(function(i){ var v=i.value.trim(); var bad=!v||(i.type==='email'&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)); i.style.borderBottomColor=bad?'#e07a7a':''; if(bad) ok=false; });
    if(!ok) return;
    var btn=document.getElementById('f-send'); btn.innerHTML='<span class="spin" aria-hidden="true"></span><span>Sending…</span>'; btn.disabled=true;
    var old=form.querySelector('.sent-err'); if(old) old.remove();
    var data=new URLSearchParams(new FormData(form)).toString();
    var t0=Date.now();
    var after=function(fn){ var wait=Math.max(0,2000-(Date.now()-t0)); setTimeout(fn,wait); };
    var ok=function(){ after(function(){ form.innerHTML='<div class="sent" role="status">Thanks for getting in touch.</div>'; }); };
    var fail=function(){ after(function(){
        btn.innerHTML='<span>Send message</span>'; btn.disabled=false;
        var e=document.createElement('div'); e.className='sent sent-err'; e.setAttribute('role','alert');
        e.textContent="Your message couldn't be sent. Please try again.";
        form.appendChild(e); }); };
    var post=function(url){ return fetch(url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:data}); };
    post('/').then(function(r){ if(r.ok) ok(); else fail(); }).catch(fail);
  });
  document.getElementById('yr').textContent=new Date().getFullYear();
  window.addEventListener('hashchange',function(){ setTimeout(function(){ window.dispatchEvent(new Event('resize')); },60); });
  document.addEventListener('pointermove',function(e){
    if(e.pointerType==='touch') return;
    var button=e.target.closest('.btn');
    if(!button) return;
    var bounds=button.getBoundingClientRect();
    button.style.setProperty('--x',((e.clientX-bounds.left)/bounds.width*100)+'%');
    button.style.setProperty('--y',((e.clientY-bounds.top)/bounds.height*100)+'%');
  });

  /* recommendations: infinite strip — autoplay to the right, drag / swipe / wheel to browse */
  (function(){
    var track=document.getElementById('quotes'), wrap=document.getElementById('quotesWrap');
    var items=Array.prototype.slice.call(track.children), n=items.length;
    /* three copies: [clones][originals][clones] so the strip can move both ways without a visible jump */
    items.forEach(function(c){ var k=c.cloneNode(true); k.setAttribute('aria-hidden','true'); track.appendChild(k); });
    items.slice().reverse().forEach(function(c){ var k=c.cloneNode(true); k.setAttribute('aria-hidden','true'); track.insertBefore(k,track.firstChild); });
    var x=0, target=0, L=0, step=0, raf, timer, dragging=false, sx=0, sxv=0, moved=false, idle;
    function measure(){
      var width=wrap.clientWidth;
      if(!width) return;
      var index=step?Math.round(target/step):n;
      track.style.setProperty('--vw',width+'px');
      var gap=parseFloat(getComputedStyle(track).columnGap)||24;
      var nextStep=track.children[0].getBoundingClientRect().width+gap;
      if(nextStep===step) return;
      step=nextStep;
      L=step*n;
      x=target=index*step;
    }
    function wrapX(){ if(x>=2*L){x-=L;target-=L;} if(x<0){x+=L;target+=L;} }
    function tick(){
      x+= (target-x)*0.14; if(Math.abs(target-x)<0.3) x=target;
      wrapX();
      track.style.transform='translate3d('+(-x)+'px,0,0)';
      if(step) dots();
      raf=requestAnimationFrame(tick);
    }
    var dotsEl=document.getElementById('qDots'); dotsEl.innerHTML=items.map(function(){return '<i></i>'}).join('');
    function dots(){ var i=((Math.round(target/step)%n)+n)%n; dotsEl.querySelectorAll('i').forEach(function(d,k){d.classList.toggle('on',k===i)}); }
    function snap(){ if(step) target=Math.round(target/step)*step; }
    function next(){ if(step) target=Math.round(target/step)*step+step; }
    function play(){ clearInterval(timer); timer=setInterval(next,5000); }
    function pause(){ clearInterval(timer); }
    function resumeLater(){ clearTimeout(idle); idle=setTimeout(play,4000); }
    /* wheel / trackpad: horizontal intent only, vertical keeps scrolling the page */
    wrap.addEventListener('wheel',function(e){ if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){ e.preventDefault(); target+=e.deltaX; pause(); clearTimeout(idle); idle=setTimeout(function(){snap();play();},250); } },{passive:false});
    /* pointer drag (mouse + touch) */
    wrap.addEventListener('pointerdown',function(e){ dragging=true; moved=false; sx=e.clientX; sxv=target; pause(); wrap.setPointerCapture(e.pointerId); });
    wrap.addEventListener('pointermove',function(e){ if(!dragging) return; var d=e.clientX-sx; if(Math.abs(d)>4){ moved=true; wrap.classList.add('dragging'); } target=sxv-d; x=target; });
    function up(){ if(!dragging) return; dragging=false; wrap.classList.remove('dragging'); snap(); resumeLater(); }
    wrap.addEventListener('pointerup',up); wrap.addEventListener('pointercancel',up); wrap.addEventListener('lostpointercapture',up);
    wrap.addEventListener('click',function(e){ if(moved){ e.preventDefault(); e.stopPropagation(); } },true);
    wrap.addEventListener('mouseenter',pause); wrap.addEventListener('mouseleave',function(){ if(!dragging) play(); });
    document.addEventListener('visibilitychange',function(){ document.hidden?pause():play(); });
    // Direct links can start with the home view hidden. Measure again when it becomes visible.
    new ResizeObserver(measure).observe(wrap);
    measure();
    tick(); play();
  })();
})();

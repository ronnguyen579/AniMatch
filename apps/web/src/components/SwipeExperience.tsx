import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {AnimatePresence,animate,motion,useMotionValue,useTransform,type PanInfo} from 'motion/react';
import {BookmarkPlus,Check,ChevronDown,ExternalLink,Eye,Heart,Play,RotateCcw,Sparkles,Star,Tv,X} from 'lucide-react';
import {formatVisualStyleTag,getAnimeVisualStyles,isHentaiAnime,isNsfwAnime,type Anime,type AnimeMedia,type StreamingLink,type Action,type Recommendation} from '@animatch/shared';

export type VibeAxis={name:string;count:number;passes:number;score:number};
export type VibeData={genres:VibeAxis[];themes:VibeAxis[];visual:VibeAxis[];visualCoverage?:number;lastLikeGenres:string[];lastAction?:string|null;likes:number;passes:number;total:number};

const cleanTitle=(s:string,isVisual=false)=>isVisual?formatVisualStyleTag(s):s.replace(/_/g,' ').replace(/\s+/g,' ').trim();
const EASE_OUT_EXPO:[number,number,number,number]=[0.22,1,0.36,1];

export function VibeRadar({vibe}:{vibe:VibeData}){
 const [tab,setTab]=useState<'genres'|'themes'|'visual'>('genres');
 const axes=(tab==='genres'?vibe.genres:tab==='themes'?vibe.themes:vibe.visual).filter(a=>a.score>0.05).slice(0,10);
 const n=axes.length,cx=180,cy=168,r=98;
 const max=Math.max(1,...axes.map(a=>Math.abs(a.score)));
 const angle=(i:number)=>-Math.PI/2+2*Math.PI*i/Math.max(3,n);
 const xy=(i:number,rad:number)=>{const a=angle(i);return [cx+Math.cos(a)*rad,cy+Math.sin(a)*rad]};
 const points=axes.map((a,i)=>xy(i,(Math.max(0,a.score)/max)*r));
 const ring=(scale:number)=>Array.from({length:Math.max(3,n)},(_,i)=>xy(i,r*scale).join(',')).join(' ');
 const tabs:Array<['genres'|'themes'|'visual',string]>=[['genres','Genre Radar'],['themes','Theme Radar'],['visual','Visual Radar']];

 return <section className="vibe-card">
  <div className="vibe-header">
   <div><span className="eyebrow">LIVE TASTE DNA</span><h3>Vibe Radar <span className="vibe-live">● LIVE</span></h3></div>
   <span className="vibe-count">{n} {tab==='genres'?'GENRES':tab==='themes'?'THEMES':'VISUAL STYLES'}</span>
  </div>
  <div className="radar-tabs" role="tablist" aria-label="Loại biểu đồ Vibe Radar">
   {tabs.map(([key,label])=><button key={key} type="button" role="tab" aria-selected={tab===key} className={tab===key?'active':''} onClick={()=>setTab(key)}>
    {tab===key&&<motion.span layoutId="radar-tab-pill" className="radar-tab-pill" transition={{type:'spring',stiffness:460,damping:34}}/>}
    <span className="radar-tab-label">{label}</span>
   </button>)}
  </div>
  <AnimatePresence mode="wait" initial={false}>
   {n===0?(
    <motion.div key={`empty-${tab}`} className="vibe-empty" initial={{opacity:0,y:6}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-4}} transition={{duration:0.18,ease:EASE_OUT_EXPO}}>
     <div className="vibe-ghost">✧</div>
     <p>{tab==='visual'?`Chưa đủ metadata artstyle đáng tin cậy để vẽ Radar (${vibe.visualCoverage??0} anime có style tag). Hãy Like vài anime hoặc nạp lại DB nếu vừa trích xuất visual tags.`:tab==='themes'?'Theme Radar được học từ Like và Pass theo mô típ.':'Mỗi lượt Like hoặc Pass sẽ tác động đến những thể loại liên quan.'}</p>
    </motion.div>
   ):(
    <motion.div key={`chart-${tab}`} initial={{opacity:0,scale:0.96}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:0.98}} transition={{duration:0.22,ease:EASE_OUT_EXPO}}>
     <svg viewBox="0 0 360 336" className="vibe-svg" role="img" aria-label={`${tab} radar: ${axes.map(a=>a.name+': '+a.score.toFixed(1)).join(', ')}`}>
      <defs>
       <radialGradient id="vibe-poly-fill" cx="50%" cy="50%" r="60%">
        <stop offset="0%" stopColor="#c4adff" stopOpacity="0.52"/>
        <stop offset="100%" stopColor="#7c5cf2" stopOpacity="0.14"/>
       </radialGradient>
      </defs>
      {[.25,.5,.75,1].map(t=><polygon key={t} points={ring(t)} fill="none" stroke="#454058" strokeWidth="1" opacity={t===1?0.85:0.45}/>)}
      {axes.map((a,i)=>{const [x,y]=xy(i,r);return <line key={a.name} x1={cx} y1={cy} x2={x} y2={y} stroke="#4e4663" strokeDasharray={i%2===0?undefined:'2 2'}/>})}
      {n>=3?<motion.polygon key={axes.map(a=>`${a.name}:${a.score}`).join('|')} className="vibe-shape" initial={{opacity:0.4,scale:0.86}} animate={{opacity:1,scale:1}} transition={{type:'spring',stiffness:280,damping:24}} style={{transformOrigin:`${cx}px ${cy}px`}} points={points.map(x=>x.join(',')).join(' ')} stroke="#c5b0ff" strokeWidth="2.2" fill="url(#vibe-poly-fill)"/>:n===2?<line stroke="#c5b0ff" strokeWidth="3" x1={points[0][0]} y1={points[0][1]} x2={points[1][0]} y2={points[1][1]}/>:null}
      {axes.map((a,i)=>{const [x,y]=points[i],[lx,ly]=xy(i,r+14),cos=Math.cos(angle(i)),anchor=cos>0.25?'start':cos<-0.25?'end':'middle';return <g key={a.name}><circle className="vibe-dot" cx={x} cy={y} r="4.8" fill={a.score<0?'#ff8d9b':'#8ff5c6'} stroke="#131522" strokeWidth="1.5"/><text x={lx} y={ly} fill={a.score<0?'#ffa3af':'#e5dffc'} textAnchor={anchor} dominantBaseline="middle" fontSize="9.5" fontWeight="600">{cleanTitle(a.name,tab==='visual').slice(0,20)}</text></g>})}
     </svg>
     <div className="radar-bars">
      {axes.slice(0,5).map(a=>{
       const pct=Math.max(8,Math.min(100,Math.round((Math.max(0,a.score)/max)*100)));
       return <div className="radar-bar-row" key={a.name}>
        <span className="radar-bar-name">{cleanTitle(a.name,tab==='visual')}</span>
        <div className="radar-bar-track"><motion.div className={'radar-bar-fill '+(tab==='visual'?'visual':tab==='themes'?'theme':'genre')} initial={{width:0}} animate={{width:`${pct}%`}} transition={{duration:0.35,ease:EASE_OUT_EXPO}}/></div>
        <span className="radar-bar-val">+{a.score.toFixed(1)}</span>
       </div>;
      })}
     </div>
     <div className="vibe-foot"><span>♥ {vibe.likes} LIKES · ✕ {vibe.passes} PASSES</span><span>{vibe.lastAction==='pass'?'PASS UPDATED TASTE':vibe.lastAction==='like'?'LIKE UPDATED TASTE':'TASTE EVOLVING'}</span></div>
    </motion.div>
   )}
  </AnimatePresence>
 </section>;
}

export function Trailer({animeId,media:preloadedMedia,loading:preloadedLoading}:{animeId:number;media?:AnimeMedia|null;loading?:boolean}){
 const managed=preloadedMedia!==undefined||preloadedLoading!==undefined;
 const [fetchedMedia,setFetchedMedia]=useState<AnimeMedia|null>(null);const [fetchedLoading,setFetchedLoading]=useState(!managed);
 useEffect(()=>{
  if(managed)return;
  let live=true;setFetchedMedia(null);setFetchedLoading(true);
  fetch(`/api/anime/${animeId}/media`).then(r=>r.ok?r.json():null).then(d=>{if(live)setFetchedMedia(d)}).catch(()=>{}).finally(()=>{if(live)setFetchedLoading(false)});
  return()=>{live=false};
 },[animeId,managed]);
 const media=managed?(preloadedMedia??null):fetchedMedia;
 const loading=managed?Boolean(preloadedLoading):fetchedLoading;
 const id=media?.trailerYoutubeId;
 return <div className="trailer-section"><div className="trailer-title"><Play size={17}/><b>YOUTUBE TRAILER</b></div>{loading?<p className="muted">Đang tìm trailer…</p>:id?<><div className="trailer-frame"><iframe key={id} loading="lazy" src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0`} title={media?.trailerTitle||'Anime trailer'} allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/></div><p className="muted" style={{fontSize:11}}>Nguồn: {media?.trailerSource||'Jikan'} · Video phát ngay trên AniMatch (nhấn Play trong khung).</p></>:<div className="trailer-unavailable">Không tìm thấy trailer nhúng. Hãy cấu hình YOUTUBE_API_KEY ở backend để tìm video đầu tiên trên YouTube. <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent('anime '+animeId+' official trailer')}`} target="_blank" rel="noopener noreferrer">Tìm trên YouTube <ExternalLink size={13}/></a></div>}</div>;
}

function StreamingChannels({anime,links,loading}:{anime:Anime;links:StreamingLink[];loading:boolean}){
 const searchTitle=(anime.titleEnglish||anime.title).trim();
 const quickLinks=useMemo(()=>[
  {label:'Muse Vietnam',href:`https://www.youtube.com/results?search_query=${encodeURIComponent('Muse Vietnam '+searchTitle)}`},
  {label:'Ani-One Vietnam',href:`https://www.youtube.com/results?search_query=${encodeURIComponent('Ani-One Vietnam '+searchTitle)}`},
  {label:'Bilibili',href:`https://www.bilibili.tv/vi/search-result?q=${encodeURIComponent(searchTitle)}`},
  {label:'Netflix',href:`https://www.netflix.com/search?q=${encodeURIComponent(searchTitle)}`},
  {label:'Crunchyroll',href:`https://www.crunchyroll.com/search?q=${encodeURIComponent(searchTitle)}`},
 ],[searchTitle]);
 const badgeClass=(link:StreamingLink)=>{
  if(link.language==='vi'&&link.languageLabel==='Vietsub')return 'vi';
  if(link.language==='vi'&&link.vietsubLikely)return 'vi-multi';
  if(link.language==='en')return 'en';
  if(link.language==='ja')return 'ja';
  return 'other';
 };
 return <div className="streaming-section">
  {loading?<p className="muted">Đang tìm kênh phát sóng chính thống từ AniList &amp; MyAnimeList…</p>:links.length>0?<>
   <p className="streaming-note">Ưu tiên <strong>Vietsub</strong> → <strong>Tiếng Anh</strong> → <strong>Tiếng Nhật</strong> · Liên kết bản quyền từ AniList &amp; MyAnimeList.</p>
   <div className="streaming-grid">
    {links.map(link=><a key={`${link.url}-${link.language}`} className={'streaming-card lang-'+badgeClass(link)} href={link.url} target="_blank" rel="noopener noreferrer" title={`${link.name} · ${link.languageLabel} (Nguồn: ${link.source})`}>
     <span className="streaming-dot" style={link.color?{background:link.color}:undefined}/>
     <span className="streaming-main">
      <strong>{link.name}</strong>
      <small>{link.notes?`${link.notes} · ${link.source}`:link.source}</small>
     </span>
     <span className={'stream-lang '+badgeClass(link)}>{link.languageLabel}</span>
     <ExternalLink size={14} className="streaming-ext"/>
    </a>)}
   </div>
  </>:<div className="streaming-empty"><Tv size={16}/><span>Chưa có liên kết phát sóng chính thống được ghi nhận trên AniList / MyAnimeList cho bộ này.</span></div>}
  {!isNsfwAnime(anime)&&<div className="streaming-quick">
   <span>Tìm nhanh trên kênh bản quyền:</span>
   <div className="streaming-quick-links">
    {quickLinks.map(q=><a key={q.label} href={q.href} target="_blank" rel="noopener noreferrer">{q.label} <ExternalLink size={12}/></a>)}
   </div>
  </div>}
 </div>;
}

/** Full-viewport, vertically scrollable detail sheet with crisp Motion entrance/exit. */
export function AnimeDetailScreen({anime,explanation,onClose,onBookmark,franchise}:{anime:Anime;explanation?:string;onClose:()=>void;onBookmark?:()=>void;franchise?:React.ReactNode}){
 const [media,setMedia]=useState<AnimeMedia|null>(null);
 const [mediaLoading,setMediaLoading]=useState(true);
 useEffect(()=>{
  let live=true;setMedia(null);setMediaLoading(true);
  fetch(`/api/anime/${anime.id}/media`).then(r=>r.ok?r.json():null).then(d=>{if(live)setMedia(d)}).catch(()=>{}).finally(()=>{if(live)setMediaLoading(false)});
  return()=>{live=false};
 },[anime.id]);
 useEffect(()=>{const before=document.body.style.overflow;document.body.style.overflow='hidden';const handle=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};window.addEventListener('keydown',handle);return()=>{document.body.style.overflow=before;window.removeEventListener('keydown',handle)}},[onClose]);
 const visTags=useMemo(()=>getAnimeVisualStyles(anime),[anime]);
 return <motion.div className="anime-detail-backdrop" role="presentation" onClick={onClose} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:0.18}}>
  <motion.section className="anime-detail-screen" role="dialog" aria-modal="true" aria-label={`Chi tiết anime ${anime.title}`} onClick={e=>e.stopPropagation()} initial={{opacity:0,y:28,scale:0.985}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:20,scale:0.985}} transition={{duration:0.24,ease:EASE_OUT_EXPO}}>
   <header className="anime-detail-topbar"><span>ANIMATCH · ANIME DETAIL</span><button type="button" onClick={onClose} aria-label="Đóng chi tiết">✕ Đóng</button></header>
   <div className="anime-detail-hero">
    {anime.imageUrl&&<div className="detail-hero-glow" style={{backgroundImage:`url("${anime.imageUrl.replaceAll('"','%22')}")`}}/>}
    <div className="anime-detail-poster">{anime.imageUrl?<img src={anime.imageUrl} alt={`Poster ${anime.title}`}/>:<div className="no-poster">✦</div>}</div>
    <div className="anime-detail-head"><span className="eyebrow">FULL ANIME PROFILE</span><h1>{anime.title}</h1>{anime.titleEnglish&&anime.titleEnglish!==anime.title&&<p>{anime.titleEnglish}</p>}
     <div className="anime-detail-facts"><span className="fact-score">★ {anime.score?.toFixed(2)??'N/A'}</span><span>{anime.type||'Anime'}</span><span>{anime.episodes??'?'} tập</span><span>{anime.year??'—'}</span>{anime.demographics.map(d=><span key={d}>{d}</span>)}</div>
     <div className="genres">{anime.genres.map(g=><span className="tag" key={g}>{g}</span>)}{anime.themes.slice(0,6).map(t=><span className="tag tag-theme" key={t}>{t}</span>)}</div>
     {onBookmark&&<motion.button whileTap={{scale:0.97}} className="primary" type="button" onClick={onBookmark}><BookmarkPlus size={17}/> Add to Watchlist</motion.button>}
    </div>
   </div>
   <div className="anime-detail-sections">
    <section><div className="eyebrow">WHY THIS MATCH?</div><h2>Lý do được đề xuất</h2><p>{explanation||'Thông tin giải thích cá nhân hóa chưa có cho anime này.'}</p></section>
    <section><div className="eyebrow">STORY</div><h2>Full Synopsis</h2><p className="full-synopsis">{anime.synopsis?.trim()||'Chưa có synopsis cho anime này.'}</p></section>
    <section><div className="eyebrow">PRODUCTION</div><h2>Studio &amp; Release Details</h2><dl className="anime-detail-metadata"><div><dt>Studio</dt><dd>{anime.studios.length?anime.studios.join(', '):'Chưa có thông tin'}</dd></div><div><dt>Type</dt><dd>{anime.type||'—'}</dd></div><div><dt>Episodes</dt><dd>{anime.episodes??'Chưa xác định'}</dd></div><div><dt>Status</dt><dd>{anime.status||'—'}</dd></div><div><dt>Aired</dt><dd>{anime.airedFrom||'—'}</dd></div><div><dt>Demographics</dt><dd>{anime.demographics.length?anime.demographics.join(', '):'—'}</dd></div><div><dt>Genres</dt><dd>{anime.genres.length?anime.genres.join(', '):'—'}</dd></div><div><dt>Themes</dt><dd>{anime.themes.length?anime.themes.join(', '):'—'}</dd></div><div className="metadata-wide"><dt>Visual Style &amp; Palette (Radar Tags)</dt><dd>{visTags.length?<div className="genres">{visTags.map(v=><span className="tag tag-visual" key={v}>{formatVisualStyleTag(v)}</span>)}</div>:'Chưa có visual metadata'}</dd></div></dl></section>
    <section><div className="eyebrow">WHERE TO WATCH · OFFICIAL</div><h2>Kênh xem chính thống</h2><StreamingChannels anime={anime} links={media?.streamingLinks??[]} loading={mediaLoading}/></section>
    {!isHentaiAnime(anime)&&<section><div className="eyebrow">WATCH</div><h2>Official / Available Trailer</h2><Trailer animeId={anime.id} media={media} loading={mediaLoading}/></section>}
    {franchise&&<section>{franchise}</section>}
   </div>
  </motion.section>
 </motion.div>;
}

const upgradeMalImage=(url?:string|null)=>url?url.replace(/^https:\/\/(?:cdn\.)?myanimelist\.net(\/images\/anime\/\d+\/\d+)t?\.(jpg|webp)$/i,'https://cdn.myanimelist.net$1l.$2'):'';

export function SwipeExperience({deck,vibe,pivot,busy,onAction,onUndo,onBookmark,historyCount,renderFranchise}:{deck:Recommendation[];vibe:VibeData;pivot:{active:boolean;reason:string|null};busy:boolean;onAction:(id:number,action:Action)=>Promise<void>;onUndo:()=>Promise<void>;onBookmark:(id:number)=>Promise<void>;historyCount:number;renderFranchise?:(id:number)=>React.ReactNode}){
 const card=deck[0]?.anime;
 const nextCard=deck[1]?.anime;
 const upNext=deck.slice(1,4);
 const [betterImage,setBetterImage]=useState('');
 const [fallbackRaw,setFallbackRaw]=useState(false);
 const [imgSize,setImgSize]=useState<{w:number;h:number}|null>(null);
 const imgSizeRef=useRef<{w:number;h:number}|null>(null);
 const [detailsOpen,setDetailsOpen]=useState(false);
 const locked=useRef(false);

 const x=useMotionValue(0);
 const y=useMotionValue(0);
 const rotate=useTransform(x,[-280,0,280],[-17,0,17]);
 const cardOpacity=useTransform(x,[-460,-220,0,220,460],[0.2,1,1,1,0.2]);
 const likeOpacity=useTransform(x,[20,105],[0,1]);
 const passOpacity=useTransform(x,[-20,-105],[0,1]);
 const watchedOpacity=useTransform(y,[-24,-105],[0,1]);
 const detailsHintOpacity=useTransform(y,[28,100],[0,1]);
 const dragProgress=useTransform([x,y],([latestX,latestY]:number[])=>Math.min(1,Math.hypot(latestX,latestY)/160));
 const backCardScale=useTransform(dragProgress,[0,1],[0.94,0.99]);
 const backCardOpacity=useTransform(dragProgress,[0,1],[0.52,0.92]);
 const backCardRotate=useTransform(dragProgress,[0,1],[2.6,0.4]);

 const baseImage=card?.imageUrl?(fallbackRaw?card.imageUrl:upgradeMalImage(card.imageUrl)):'';
 const activeImage=betterImage||baseImage;
 const nextImage=nextCard?.imageUrl?upgradeMalImage(nextCard.imageUrl):'';
 const cardVisualTags=useMemo(()=>card?getAnimeVisualStyles(card).slice(0,2):[],[card]);
 const matchPct=deck[0]?Math.max(50,Math.min(99,Math.round(((deck[0].relevance+1)/2)*100))):0;

 useEffect(()=>{
  setBetterImage('');setFallbackRaw(false);setImgSize(null);imgSizeRef.current=null;
  if(!card)return;
  let active=true;
  const initialUrl=upgradeMalImage(card.imageUrl);
  fetch(`/api/anime/${card.id}/media`).then(r=>r.ok?r.json():null).then(d=>{
   if(!active||!d?.imageUrl)return;
   const candidate=upgradeMalImage(d.imageUrl);
   if(!candidate||candidate===initialUrl)return;
   const probe=new Image();
   probe.onload=()=>{
    if(!active)return;
    const cur=imgSizeRef.current;
    if(!cur||probe.naturalWidth*probe.naturalHeight>cur.w*cur.h)setBetterImage(candidate);
   };
   probe.src=candidate;
  }).catch(()=>{});
  return()=>{active=false};
 },[card?.id]);

 useEffect(()=>{
  if(!nextCard)return;
  let active=true;
  const nextUrl=upgradeMalImage(nextCard.imageUrl);
  if(nextUrl){const img=new Image();img.src=nextUrl}
  fetch(`/api/anime/${nextCard.id}/media`).then(r=>r.ok?r.json():null).then(d=>{
   if(active&&d?.imageUrl){const img=new Image();img.src=upgradeMalImage(d.imageUrl)}
  }).catch(()=>{});
  return()=>{active=false};
 },[nextCard?.id]);

 const cardStackStyle=useMemo<React.CSSProperties|undefined>(()=>{
  if(!imgSize)return undefined;
  const displayWidth=Math.max(290,Math.min(imgSize.w,440));
  return {width:`min(100%, ${displayWidth}px)`,aspectRatio:`${imgSize.w} / ${imgSize.h}`};
 },[imgSize]);

 useEffect(()=>{
  x.set(0);
  y.set(0);
  setDetailsOpen(false);
  locked.current=false;
 },[card?.id,x,y]);

 const snapBack=useCallback(()=>{
  animate(x,0,{type:'spring',stiffness:460,damping:30});
  animate(y,0,{type:'spring',stiffness:460,damping:30});
 },[x,y]);

 const commit=useCallback(async(direction:'left'|'right'|'up')=>{
  if(!card||busy||locked.current)return;
  locked.current=true;
  const tx=direction==='right'?480:direction==='left'?-480:0;
  const ty=direction==='up'?-440:32;
  await Promise.all([
   animate(x,tx,{duration:0.22,ease:EASE_OUT_EXPO}).finished,
   animate(y,ty,{duration:0.22,ease:EASE_OUT_EXPO}).finished,
  ]);
  try{
   await onAction(card.id,direction==='left'?'pass':direction==='right'?'like':'watched');
  }finally{
   locked.current=false;
   x.set(0);
   y.set(0);
  }
 },[card,busy,onAction,x,y]);

 const handleDragEnd=useCallback((_e:MouseEvent|TouchEvent|PointerEvent,info:PanInfo)=>{
  if(busy||locked.current||!card)return;
  const {offset,velocity}=info;
  const absX=Math.abs(offset.x),absY=Math.abs(offset.y);
  const swipeRight=(offset.x>95||velocity.x>520)&&absX>absY*0.95;
  const swipeLeft=(offset.x<-95||velocity.x<-520)&&absX>absY*0.95;
  const swipeUp=(offset.y<-105||velocity.y<-520)&&absY>absX;
  const swipeDown=(offset.y>95||velocity.y>520)&&absY>absX;
  if(swipeRight)void commit('right');
  else if(swipeLeft)void commit('left');
  else if(swipeUp)void commit('up');
  else if(swipeDown){snapBack();setDetailsOpen(true)}
  else snapBack();
 },[busy,card,commit,snapBack]);

 useEffect(()=>{
  const handler=(e:KeyboardEvent)=>{
   if(detailsOpen||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement||e.repeat)return;
   if(e.key==='ArrowLeft'){e.preventDefault();void commit('left')}
   if(e.key==='ArrowRight'){e.preventDefault();void commit('right')}
   if(e.key==='ArrowUp'){e.preventDefault();void commit('up')}
   if(e.key==='ArrowDown'&&card){e.preventDefault();setDetailsOpen(true)}
  };
  window.addEventListener('keydown',handler);
  return()=>window.removeEventListener('keydown',handler);
 },[card,commit,detailsOpen]);

 return <div className="swipe-experience">
  <div className="swipe-header">
   <div className="swipe-topline">
    <div>
     <span className="eyebrow">CINEMA SWIPE STAGE</span>
     <h2>Discover your next <em>obsession.</em></h2>
     <p>Quẹt hoặc bấm nút: <strong>Phải để Like</strong> · <strong>Trái để Pass</strong> · <strong>Lên để Watched</strong> · <strong>Xuống để xem chi tiết</strong></p>
    </div>
    <motion.button whileTap={{scale:0.95}} className="quiet" onClick={()=>void onUndo()} disabled={busy||historyCount===0}><RotateCcw size={15}/> Undo</motion.button>
   </div>
   <AnimatePresence>
    {pivot.active&&<motion.div className="pivot-banner" initial={{opacity:0,y:-8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}} transition={{duration:0.2,ease:EASE_OUT_EXPO}}>✦ AUTO-PIVOT ACTIVE · {pivot.reason} · MMR sẽ cân bằng sự mới lạ và phù hợp.</motion.div>}
   </AnimatePresence>
  </div>
  <div className="swipe-stage">
   {activeImage&&<div className="swipe-ambient-glow" style={{backgroundImage:`url("${activeImage.replaceAll('"','%22')}")`}} aria-hidden="true"/>}
   {card?<>
    <div className="card-stack" style={cardStackStyle}>
     <motion.div className="stack-card stack-back" style={{scale:backCardScale,opacity:backCardOpacity,rotate:backCardRotate}}>
      {nextImage&&<img src={nextImage} alt="" aria-hidden="true" draggable={false}/>}
     </motion.div>
     <motion.div
      key={card.id}
      className="gesture-card"
      role="group"
      aria-label={`Anime ${card.title}, kéo sang phải để Like, trái để Pass, lên để đã xem`}
      drag={!busy&&!detailsOpen}
      dragElastic={0.85}
      dragMomentum={false}
      onDragEnd={handleDragEnd}
      initial={{scale:0.96,opacity:0.65,y:10}}
      animate={{scale:1,opacity:1,y:0}}
      transition={{type:'spring',stiffness:360,damping:28}}
      style={{x,y,rotate,opacity:cardOpacity,touchAction:'none'}}
     >
      {activeImage?<img key={card.id} draggable={false} src={activeImage} alt={`Poster ${card.title}`} loading="eager" decoding="async" onLoad={e=>{const w=e.currentTarget.naturalWidth,h=e.currentTarget.naturalHeight;if(w>0&&h>0){imgSizeRef.current={w,h};setImgSize({w,h})}}} onError={()=>{if(betterImage)setBetterImage('');else if(!fallbackRaw&&card.imageUrl&&baseImage!==card.imageUrl)setFallbackRaw(true)}}/>:<div className="no-poster">✦</div>}
      <div className="card-top-badges">
       <span className="glass-badge score"><Star size={11} fill="currentColor"/> {card.score?.toFixed(2)??'N/A'}</span>
       <span className="glass-badge match"><Sparkles size={11}/> {matchPct}% MATCH</span>
       {isNsfwAnime(card)&&<span className="glass-badge nsfw">18+</span>}
      </div>
      <div className="gesture-gradient"/>
      <motion.span className="gesture-stamp stamp-like" style={{opacity:likeOpacity}}>LIKE ♥</motion.span>
      <motion.span className="gesture-stamp stamp-pass" style={{opacity:passOpacity}}>PASS ✕</motion.span>
      <motion.span className="gesture-stamp stamp-watched" style={{opacity:watchedOpacity}}>WATCHED ✓</motion.span>
      <motion.span className="gesture-stamp stamp-details" style={{opacity:detailsHintOpacity}}>DETAILS ↓</motion.span>
      <div className="gesture-caption">
       <span className="meta">{card.type} · {card.year||'N/A'} · {card.episodes?`${card.episodes} tập`:'—'}{card.studios[0]?` · ${card.studios[0]}`:''}</span>
       <h2>{card.title}</h2>
       <div className="genres">
        {card.genres.slice(0,3).map(g=><span className="tag" key={g}>{g}</span>)}
        {card.themes.slice(0,2).map(t=><span className="tag tag-theme" key={'t:'+t}>{t}</span>)}
        {cardVisualTags.map(v=><span className="tag tag-visual" key={'v:'+v}>{formatVisualStyleTag(v)}</span>)}
       </div>
      </div>
     </motion.div>
    </div>

    <div className="swipe-dock" role="group" aria-label="Hành động nhanh cho thẻ hiện tại">
     <motion.button whileHover={{y:-2}} whileTap={{scale:0.93}} type="button" className="dock-btn pass" disabled={busy} onClick={()=>void commit('left')} title="Pass (Phím ←)">
      <X size={20}/><span>Pass</span><kbd>←</kbd>
     </motion.button>
     <motion.button whileHover={{y:-2}} whileTap={{scale:0.93}} type="button" className="dock-btn watched" disabled={busy} onClick={()=>void commit('up')} title="Đã xem (Phím ↑)">
      <Check size={19}/><span>Watched</span><kbd>↑</kbd>
     </motion.button>
     <motion.button whileHover={{y:-2}} whileTap={{scale:0.93}} type="button" className="dock-btn details" disabled={busy} onClick={()=>setDetailsOpen(true)} title="Xem chi tiết (Phím ↓)">
      <ChevronDown size={19}/><span>Details</span><kbd>↓</kbd>
     </motion.button>
     <motion.button whileHover={{y:-2}} whileTap={{scale:0.93}} type="button" className="dock-btn like" disabled={busy} onClick={()=>void commit('right')} title="Like (Phím →)">
      <Heart size={19}/><span>Like</span><kbd>→</kbd>
     </motion.button>
    </div>

    <div className="card-subinfo">
     <span className="match-pill">RELEVANCE · <b>{deck[0].relevance.toFixed(3)}</b></span>
     <motion.button whileTap={{scale:0.96}} type="button" className="quiet open-details" onClick={()=>setDetailsOpen(true)}><Eye size={14}/> Xem chi tiết</motion.button>
     <motion.button whileTap={{scale:0.96}} onClick={()=>void onBookmark(card.id)} className="quiet" disabled={busy}><BookmarkPlus size={15}/> Watchlist</motion.button>
    </div>
   </>:<div className="vibe-empty">Không còn anime phù hợp. Hãy cập nhật sở thích hoặc thử lại.</div>}
  </div>
  <div className="swipe-insights">
   <VibeRadar vibe={vibe}/>
   {upNext.length>0&&<section className="up-next-card">
    <div className="up-next-head"><span className="eyebrow">DECK QUEUE</span><small>{deck.length} CARDS READY</small></div>
    <div className="up-next-list">
     {upNext.map((rec,idx)=><div className="up-next-row" key={rec.anime.id}>
      <span className="up-next-idx">0{idx+2}</span>
      {rec.anime.imageUrl?<img src={upgradeMalImage(rec.anime.imageUrl)} alt="" className="up-next-thumb"/>:<div className="up-next-thumb placeholder">✦</div>}
      <div className="up-next-copy">
       <strong>{rec.anime.title}</strong>
       <small>{rec.anime.genres.slice(0,2).join(' · ')}{rec.anime.year?` · ${rec.anime.year}`:''}</small>
      </div>
      <span className="up-next-score">★ {rec.anime.score?.toFixed(1)??'—'}</span>
     </div>)}
    </div>
   </section>}
  </div>
  <AnimatePresence>
   {card&&detailsOpen&&<AnimeDetailScreen key={card.id} anime={card} explanation={deck[0].explanation} onClose={()=>setDetailsOpen(false)} onBookmark={()=>void onBookmark(card.id)} franchise={renderFranchise?.(card.id)}/>}
  </AnimatePresence>
 </div>;
}

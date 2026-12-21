/** @jsxImportSource react */
import {useEffect,useMemo,useRef,useState} from 'react'
import {stegaClean} from '@sanity/client/stega'
import './backdrop-catalog.css'
export interface BackdropDesign {code:string;title:string;description:string;category:string;thumbnail:string;image:string;alt:string}
const CATEGORY_ORDER=[
 'Weddings & Ceremonies',
 'Florals & Greenery',
 'Birthdays & Parties',
 'Christmas & Winter',
 "Valentine's Day & Romance",
 'Landscapes & Beaches',
 'Kids & Fairytales',
 'Drapes & Stage',
 'Abstract, Geometric & Artistic Textures',
 'Wood, Brick & Rustic',
 'Halloween & Gothic',
 'Easter & Spring',
 'Graduation & School',
 'Festivals & Cultural Themes',
 'Glitter, Sequins & Lighting',
 'Architecture & Interiors',
 'Solid Colors & Minimalist',
 'Luxury, Vintage & Decorative',
 'Sports & Stadiums',
 'Casino & Entertainment',
 'Other Designs',
]
const CATEGORY_ALIASES:Record<string,string>={Floral:'Florals & Greenery',Texture:'Abstract, Geometric & Artistic Textures'}
export default function BackdropCatalog({designs:initialDesigns,total:initialTotal,categories:initialCategories,apiPath,contactPath}:{designs:BackdropDesign[];total:number;categories:string[];apiPath:string;contactPath:string}) {
 const [search,setSearch]=useState(''),[category,setCategory]=useState('All'),[designs,setDesigns]=useState(initialDesigns),[total,setTotal]=useState(initialTotal),[categories,setCategories]=useState(['All',...initialCategories]),[offset,setOffset]=useState(initialDesigns.length),[loading,setLoading]=useState(false),[active,setActive]=useState<BackdropDesign|null>(null),[status,setStatus]=useState('')
 const dialog=useRef<HTMLDialogElement>(null)
 const restoreRequest=useRef<AbortController|null>(null)
 const [linkNotice,setLinkNotice]=useState('')
 const clearDesignFromUrl=()=>{
   const url=new URL(location.href)
   if(!url.searchParams.has('design'))return
   url.searchParams.delete('design')
   history.replaceState(history.state,'',url)
 }
 const openPreview=(design:BackdropDesign)=>{
   restoreRequest.current?.abort()
   setLinkNotice('')
   setActive(design)
 }
 const closePreview=()=>{
   clearDesignFromUrl()
   setActive(null)
 }
 const cleanDesigns=useMemo(()=>stegaClean(designs),[designs])
 const filtered=cleanDesigns
 const quote=(d?:BackdropDesign)=>contactPath+'?'+new URLSearchParams({solution:'Photography & Film',...(d?{configuration:`Backdrop design: ${d.code} - ${d.title}`}:{})})
 // Resolve a shared design independently of the loaded or filtered list.
 useEffect(()=>{
   const code=new URLSearchParams(location.search).get('design')
   if(code===null)return
   const request=new AbortController()
   restoreRequest.current=request
   async function restore(){
     try{
       const response=await fetch(`${apiPath}?${new URLSearchParams({code:code!})}`,{signal:request.signal})
       if(!response.ok)throw Error()
       const {item}=await response.json() as {item:BackdropDesign|null}
       if(request.signal.aborted)return
       if(!item){
         clearDesignFromUrl()
         setLinkNotice('This design is no longer available. Browse the catalog to choose another.')
         return
       }
       setActive(stegaClean(item))
     }catch{
       if(!request.signal.aborted)setLinkNotice('Could not open the linked design. Refresh to try again or browse the catalog.')
     }
   }
   void restore()
   return()=>{request.abort();if(restoreRequest.current===request)restoreRequest.current=null}
 },[apiPath])
 useEffect(()=>{let cancelled=false;const timer=setTimeout(async()=>{setLoading(true);try{const params=new URLSearchParams({search,category,offset:'0',limit:'24'});const response=await fetch(`${apiPath}?${params}`);if(!response.ok)throw Error();const result=await response.json();if(!cancelled){setDesigns(result.items);setTotal(result.total);setCategories(['All',...result.categories]);setOffset(result.items.length)}}catch{if(!cancelled)setStatus('Could not load designs. Please try again.')}finally{if(!cancelled)setLoading(false)}},search?250:0);return()=>{cancelled=true;clearTimeout(timer)}},[search,category,apiPath])
 async function loadMore(){if(loading)return;setLoading(true);try{const params=new URLSearchParams({search,category,offset:String(offset),limit:'24'});const response=await fetch(`${apiPath}?${params}`);if(!response.ok)throw Error();const result=await response.json();setDesigns(prev=>[...prev,...result.items]);setOffset(prev=>prev+result.items.length)}catch{setStatus('Could not load more designs. Please try again.')}finally{setLoading(false)}}
 useEffect(()=>{
   setStatus('')
   const modal=dialog.current
   if(!active){if(modal?.open)modal.close();return}
   if(modal&&!modal.open)modal.showModal()
   const url=new URL(location.href)
   url.searchParams.set('design',active.code)
   url.hash='backdrop-catalog'
   history.replaceState(history.state,'',url)
 },[active])
 const move=(delta:number)=>{
   if(!active||!filtered.length)return
   const index=filtered.findIndex(d=>d.code===active.code)
   const next=index<0?(delta<0?filtered.length-1:0):(index+delta+filtered.length)%filtered.length
   setActive(filtered[next])
 }
 async function copy(){try{await navigator.clipboard.writeText(active!.code);setStatus('Design code copied.')}catch{setStatus(`Design code: ${active!.code}`)}}
 async function download(){if(!active)return;try{const d=active;const img=new Image();img.crossOrigin='anonymous';img.src=d.image;await img.decode();const canvas=document.createElement('canvas');canvas.width=1400;canvas.height=1120;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#f7f4ee';ctx.fillRect(0,0,1400,1120);const scale=Math.min(1340/img.width,900/img.height);ctx.drawImage(img,(1400-img.width*scale)/2,30+(900-img.height*scale)/2,img.width*scale,img.height*scale);ctx.fillStyle='#151b25';ctx.font='bold 36px sans-serif';ctx.fillText(`EASY SHOW | ${d.code}`,40,990);ctx.font='26px sans-serif';ctx.fillText(d.title.slice(0,80),40,1035);ctx.font='20px sans-serif';ctx.fillText('Reference design - size, material and printing confirmed in your quote.',40,1080);const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error();const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`${d.code}-EASY-SHOW.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setStatus('Selection image downloaded.')}catch{setStatus('Download unavailable. Please screenshot this preview with its design code.')}}
 return <section id="backdrop-catalog" className="section bd-catalog"><div className="container">
 <p className="eyebrow">Choose your backdrop</p><h2>Backdrop Design Catalog</h2><p>Choose a design you like. Send us its screenshot or design code, together with your preferred size and quantity.</p>
 <p className="bd-note">Designs are artwork options. Frame, fabric, finished size and single- or double-sided printing are confirmed separately in your quotation.</p>
 {linkNotice&&<p className="bd-note" role="status">{linkNotice}</p>}
 {!designs.length?<div className="bd-empty"><h3>Our design collection is being prepared</h3><p>Have a preferred look? Send us your own artwork or a reference image to discuss your backdrop project.</p><a className="btn btn-coral" href={quote()}>Discuss a custom backdrop</a></div>:<>
 <div className="bd-tools"><label>Search designs<input type="search" placeholder="Design code, name or style" value={search} onChange={e=>setSearch(e.target.value)}/></label><label>Category<select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><p role="status">{total} designs</p></div>
 <div className="bd-grid">{filtered.map(d=><button key={d.code} className="bd-card" onClick={()=>openPreview(d)} aria-label={`View ${d.code}: ${d.title}. ${d.description}`}><span className="bd-card__media"><img src={d.thumbnail} alt={d.alt} width="480" height="360" loading="lazy" decoding="async"/><span className="bd-card__description">{d.description}</span></span><strong>{d.code}</strong><span>{d.title}</span><small>{d.category}</small><small className="bd-card__hint">Tap for full design details</small></button>)}</div>
 {!filtered.length&&<p>No designs match. Try another search or category.</p>}{offset<total&&<button className="btn btn-outline" onClick={loadMore} disabled={loading}>{loading?'Loading…':'Load more designs'}</button>}
 </>}
 <dialog ref={dialog} className="bd-dialog" onCancel={e=>{e.preventDefault();closePreview()}} onClick={e=>{if(e.target===e.currentTarget)closePreview()}}>{active&&<div className="bd-preview"><button className="bd-close" aria-label="Close preview" onClick={closePreview}>Close ×</button><img src={active.image} alt={active.alt}/><h3>{active.code} · {active.title}</h3><p>{active.description}</p><p className="bd-note">Category: {active.category}</p><div className="bd-actions"><button onClick={()=>move(-1)} disabled={!filtered.length}>← Previous</button><button onClick={()=>move(1)} disabled={!filtered.length}>Next →</button><button onClick={copy}>Copy code</button><button onClick={download}>Download selection image</button><a className="btn btn-coral" href={quote(active)}>Ask about this design</a></div><p role="status" aria-live="polite">{status}</p><p className="bd-note">Screenshot this preview with its code, or download a selection image. Size, fabric and printing are confirmed in your quote.</p></div>}</dialog>
 </div></section>
}

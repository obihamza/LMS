import { ArrowsOut, ArrowDown, ArrowUp, Lightbulb, X } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../utils/i18n.js'
import { createTour } from './tourRenderer.js'
import './college-rooms.css'

const clamp = x => Math.max(0,Math.min(1,x))
const smooth = x => clamp(x)**2*(3-2*clamp(x))

export function College({ hero, labels, still }) {
  const {t}=useI18n()
  const stage=useRef(null)
  const controls=useRef(null)
  const drag=useRef(null)
  const [selected,select]=useState(null)
  const [expanded,expand]=useState(false)
  const [lit,light]=useState(true)
  const [unsupported,setUnsupported]=useState(false)

  useEffect(()=>{
    const root=hero.current, frame=root.firstElementChild
    const copy=root.querySelector('.hero-copy'), model=stage.current
    const canvas=model.querySelector('canvas'), buttons=model.querySelectorAll('.floor-pick')
    const captions=Array.from(buttons,button=>button.querySelector('span'))
    let sideSpace=0,desktop=false
    const renderer=createTour(canvas)
    if(!renderer){setUnsupported(true);return}
    let progress=0,open=0,zoom=0,turn=0,angle=0,focus=0,hover=-1,lit=true
    let start,range,dx,dy,raf,last=0,chosen=null
    let pitch=.48,elevation=.48,clock=0,visible=true,previous=-1,previousZoom=-1,wide=0,extra=0
    function draw(now){
      raf=0
      const rate=still?1:1-Math.exp(-Math.min(55,now-last)/105)
      if(!still&&open>.01)clock+=Math.min(70,now-last)/1000
      last=now
      function step(value,end){
        return Math.abs(value-end)<.001?end:value+(end-value)*rate
      }
      open=step(open,progress)
      zoom=step(zoom,chosen===null?0:1)
      turn=step(turn,angle)
      pitch=step(pitch,elevation)
      const moving=turn!==angle||pitch!==elevation||open!==progress||zoom!==(chosen===null?0:1)
      if(!moving&&open===0)clock=0
      const center=smooth(open*1.7)
      if(previous!==open){
        model.style.setProperty('--extra',extra*center+'px')
        model.style.transform='translate('+dx*center+'px,'+dy*center+'px)'
        copy.style.opacity=1-smooth(open*3)
        copy.style.transform='translateY('+(-30*center)+'px)'
        copy.inert=open>.31
      }
      if(previousZoom!==zoom)model.style.setProperty('--wide',wide*zoom+'px')
      const positions=renderer.draw({open,zoom,focus,turn,lit,hover,pitch,clock,desktop})
      if(desktop && (previous!==open||previousZoom!==zoom)){
        const shift=sideSpace*center*(1-zoom)/2
        model.style.setProperty('--stack-left',-shift+'px')
        model.style.setProperty('--stack-edge',positions?.edge+'px')
      }
      if(previous!==open||previousZoom!==zoom)positions?.forEach(([y,h],i)=>{
        buttons[i].style.top=y*100+'%'
        buttons[i].style.height=h*98+'%'
      })
      previous=open
      previousZoom=zoom
      if(moving||(!still&&visible&&open>.55))request()
    }
    function request(){ if(!raf)raf=requestAnimationFrame(draw) }
    function scroll(){
      if(still)return
      const next=smooth((window.scrollY-start)/range*1.65)
      if(next<.65&&chosen!==null)controls.current.pick(null)
      if(next!==progress){
        progress=next
        expand(progress>.65)
        request()
      }
    }
    function resize(){
      start=root.getBoundingClientRect().top+window.scrollY-(parseFloat(getComputedStyle(frame).top)||0)
      range=Math.max(1,root.offsetHeight-frame.offsetHeight)
      previous=previousZoom=-1
      desktop=window.matchMedia('(min-width:861px)').matches
      const connector=Math.min(88,window.innerWidth*.05)
      sideSpace=Math.max(...captions.map(label=>label.offsetWidth))+connector+18
      model.style.setProperty('--connector',connector+'px')
      wide=Math.max(0,frame.clientWidth-20-model.clientWidth)
      extra=Math.max(0,frame.clientHeight-24-model.clientHeight)
      dx=frame.clientWidth/2-model.offsetLeft-model.offsetWidth/2
      dy=frame.clientHeight/2-model.offsetTop-model.offsetHeight/2
      scroll()
      request()
    }
    controls.current={
      toggle(){
        if(still){progress=progress?0:1;expand(!!progress);request()}
        else window.scrollTo({top:progress>.65?start:start+range*.72,behavior:'instant'})
      },
      pick(i){
        chosen=i
        if(i!==null){
          focus=i
          if(!still&&(progress<1||window.scrollY>start+range))window.scrollTo({top:start+range*.76,behavior:"smooth"})
        }
        const portrait=i!==null&&frame.clientWidth<frame.clientHeight*.8
        angle=portrait?-.66:0
        turn-=Math.round(turn/(2*Math.PI))*2*Math.PI
        elevation=portrait?1.12:.48
        drag.current=null
        hover=-1
        select(i)
        request()
      },
      illuminate(){lit=!lit;light(lit);request()},
      aim(x){if(chosen===null){angle=x*.12;request()}},
      orbit(dx,dy){
        angle+=dx
        elevation=Math.min(1.35,Math.max(.14,elevation+dy))
        request()
      },
      highlight(i){hover=i;request()}
    }
    const observer=new ResizeObserver(resize)
    const visibility=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting
      if(visible)request()
    })
    visibility.observe(frame)
    observer.observe(frame)
    observer.observe(model)
    captions.forEach(label=>observer.observe(label))
    window.addEventListener('scroll',scroll,{passive:true})
    resize()
    return ()=>{
      cancelAnimationFrame(raf)
      observer.disconnect()
      visibility.disconnect()
      window.removeEventListener('scroll',scroll)
      renderer.dispose()
    }
  },[hero,still])

  const close=()=>{controls.current.pick(null);requestAnimationFrame(()=>stage.current?.querySelectorAll('.floor-pick')[selected]?.focus({preventScroll:true}))}
  const action=expanded?t('اجمع الطوابق','Close building'):t('استكشف الطوابق','Explore floors')
  return <div className="campus-model" ref={stage} data-expanded={expanded} data-zoom={selected!==null}
    onKeyDown={e=>{if(e.key==='Escape'&&selected!==null)close()}}
    onPointerMove={e=>{
      if(still||unsupported)return
      const r=e.currentTarget.getBoundingClientRect()
      controls.current.aim(clamp((e.clientX-r.left)/r.width)*2-1)
    }} onPointerLeave={()=>controls.current?.aim(0)}>
    <div className="stack-stage">
      <canvas aria-label={t('مجسّم جامعة فيلمونت','Velmont campus model')}/>
      {unsupported&&<p>{t('فعّل WebGL لعرض المبنى التفاعلي','Enable WebGL to view the interactive model')}</p>}
      {!expanded&&!unsupported&&<button className="building-open" aria-label={action} onClick={()=>controls.current.toggle()}/>}
      {labels.map((label,i)=><button className="floor-pick" key={i} disabled={!expanded||selected!==null}
        onPointerEnter={()=>controls.current.highlight(i)} onPointerLeave={()=>controls.current.highlight(-1)}
        onClick={()=>{controls.current.pick(i)}}>
        <span><b>0{i+1}</b>{label}<ArrowsOut size={15}/></span>
      </button>)}
      {selected!==null&&<button className="orbit-surface"
        aria-label={t('اسحب أو استخدم الأسهم لتدوير الطابق','Drag or use the arrow keys to rotate the floor')}
        onPointerDown={e=>{
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current=[e.clientX,e.clientY]
        }}
        onPointerMove={e=>{
          if(!drag.current)return
          const [x,y]=drag.current
          controls.current.orbit((e.clientX-x)*6.28/e.currentTarget.clientWidth,(e.clientY-y)*.005)
          drag.current=[e.clientX,e.clientY]
        }}
        onLostPointerCapture={()=>{drag.current=null}}
        onKeyDown={e=>{
          const delta={ArrowLeft:[-.18,0],ArrowRight:[.18,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]}[e.key]
          if(delta){e.preventDefault();controls.current.orbit(...delta)}
        }}>
        <span>{t('اسحب للتدوير','Drag to rotate')} · 360°</span>
      </button>}
    </div>
    {!unsupported&&<div className="stack-controls">
      {selected===null?<button className="college-action" onClick={()=>controls.current.toggle()}>{expanded?<ArrowUp size={18}/>:<ArrowDown size={18}/>}{action}</button>:
      <>
        <button className="college-action stack-close" autoFocus onClick={close}><X size={17}/>{t('كل الطوابق','All floors')}</button>
        <strong>{labels[selected]}</strong>
        <button className="college-action" aria-pressed={lit} aria-label={t('الإضاءة','Lighting')} onClick={()=>controls.current.illuminate()}><Lightbulb weight={lit?'fill':'regular'} size={20}/></button>
      </>}
    </div>}
  </div>
}

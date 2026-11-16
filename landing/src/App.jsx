import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ArrowDown, ArrowUpRight, Camera, Check, Pause, Play, Plus } from 'lucide-react';
import './styles.css';
import './furniture.css';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const APP_URL = '/app/index.html#sign-in';

function Product({ type, className = '', label }) {
  return <span className={`product product-${type} ${className}`} role="img" aria-label={label || ({jacket:'Olive chore jacket on a wooden hanger',knit:'Ecru cable-knit sweater on a wooden hanger',bag:'Cognac leather tote',shoes:'A pair of off-white sneakers'})[type]} />;
}

function Cabinet({ doors = false, children, className = '', filter = 'All', selected, onSelect }) {
  const targets=[{id:'jacket',category:'Clothes',label:'Chore jacket, olive'},{id:'knit',category:'Clothes',label:'Cable knit, ecru'},{id:'bag',category:'Accessories',label:'Leather tote, cognac'},{id:'shoes',category:'Shoes',label:'Everyday sneakers, off-white'}];
  return <div className={`scene-cabinet ${className}`} data-category={filter}>
    <img className="furniture-scene" src="/assets/wardrobe-interior-v2.webp" width="1280" height="1280" alt="A coral wooden wardrobe with two garments hanging on a brass rail, a leather tote in its upper cubby, and sneakers resting on the lower shelf" fetchPriority={doors?'high':'auto'} loading={doors?'eager':'lazy'}/>
    {onSelect && targets.filter(item=>filter==='All'||item.category===filter).map(item=><button type="button" key={item.id} className={`scene-target scene-target-${item.id}`} aria-label={item.label} aria-pressed={selected===item.id} onClick={()=>onSelect(item.id)}><span className="scene-piece-label">{item.label}</span></button>)}
    {doors && <div className="sliding-track" aria-hidden="true"><div className="door door-left"><span className="door-panel"/><span className="door-knob"/></div><div className="door door-right"><span className="door-panel"/><span className="door-knob"/></div></div>}
    {children}
  </div>;
}

function Hero({ motion }) {
  const scope = useRef(null);
  const doorTimeline = useRef(null);
  const [open, setOpen] = useState(false);
  const { contextSafe } = useGSAP(() => {
    if (!motion) {
      gsap.set('.door-left', { xPercent: -102 });
      gsap.set('.door-right', { xPercent: 102 });
      setOpen(true);
      return;
    }
    setOpen(false);
    const doors = gsap.timeline({paused:true,onComplete:()=>setOpen(true),onReverseComplete:()=>setOpen(false)})
      .to('.door-left',{xPercent:-102,duration:1.55,ease:'power3.inOut'},0)
      .to('.door-right',{xPercent:102,duration:1.55,ease:'power3.inOut'},0.06);
    doorTimeline.current = doors;
    gsap.timeline()
      .from('.headline-line > span',{yPercent:110,rotation:2,duration:1.15,stagger:.12,ease:'power4.out'})
      .from('.hero-description',{opacity:0,y:14,duration:.65,ease:'power2.out'},.45)
      .from('.hero-cabinet',{y:65,rotation:-2,scale:.93,duration:1.3,ease:'power3.out'},.35)
      .add(()=>doors.play(),.95)
      .from('.hero-caption',{opacity:0,y:10,duration:.65},1.4);
    gsap.to('.hero-figure',{y:55,rotationX:3,scale:1.025,ease:'none',scrollTrigger:{trigger:scope.current,start:'top top',end:'bottom top',scrub:1}});
  },{scope,dependencies:[motion],revertOnUpdate:true});
  const toggle = contextSafe(() => {
    if (motion && doorTimeline.current) {
      if (doorTimeline.current.progress() > .5) doorTimeline.current.reverse();
      else doorTimeline.current.play();
    } else {
      gsap.set('.door-left',{xPercent:open?0:-102});
      gsap.set('.door-right',{xPercent:open?0:102});
      setOpen(!open);
    }
  });
  return <section className="hero" ref={scope} aria-labelledby="hero-title">
    <div className="hero-stage"><div className="hero-heading"><h1 id="hero-title"><span className="headline-line"><span>Your whole wardrobe,</span></span><span className="headline-line"><span>finally in view.</span></span></h1><p className="hero-description">All the things you love wearing.<br className="mobile-break"/> A little space that's all yours.</p></div>
    <div className="hero-figure"><Cabinet doors className="hero-cabinet"/></div></div>
    <div className="hero-caption"><button className="door-control" type="button" onClick={toggle} aria-pressed={open}>{open?'Close the doors':'Look inside'}<Plus size={16} className={open?'turned':''}/></button><a className="scroll-cue" href="#how-it-works">Scroll to explore<ArrowDown size={16}/></a><span className="hero-side-note">Your clothes.<br/>Your space.</span></div>
  </section>;
}

const steps = [
  {title:'A quick photo.',description:'Photograph a few pieces in one go. Keep the camera open and the good things coming.'},
  {title:'A clean cutout.',description:'The background disappears. Categories and colors give each piece a little order.'},
  {title:'Right at home.',description:'Your pieces find their place. Easy to recognize. Easy to reach for again.'},
];

function PhotoStory({ motion }) {
  const scope = useRef(null);
  const trigger = useRef(null);
  const stepRef = useRef(0);
  const [step,setStep] = useState(0);
  const { contextSafe } = useGSAP(() => {
    if (!motion) {
      gsap.set('.photo-paper',{opacity:0});
      gsap.set('.finish-rail',{opacity:1,scale:1});
      gsap.set('.process-garment',{opacity:0});
      gsap.set('.auto-tag',{opacity:0});
      setStep(2);
      return;
    }
    stepRef.current=0;
    setStep(0);
    const mm=gsap.matchMedia();
    mm.add({desktop:'(min-width: 800px)',mobile:'(max-width: 799px)'},context=>{
      const desktop=context.conditions.desktop;
      const timeline=gsap.timeline({scrollTrigger:{trigger:scope.current,start:desktop?'top top':'top 65%',end:desktop?'+=115%':'bottom 30%',scrub:desktop?.8:.5,pin:desktop?scope.current.querySelector('.process-pin'):false,anticipatePin:1,invalidateOnRefresh:true,onUpdate:self=>{const next=Math.min(2,Math.floor(self.progress*3));if(stepRef.current!==next){stepRef.current=next;setStep(next);}}}});
      trigger.current=timeline.scrollTrigger;
      timeline.to('.photo-paper',{scale:.94,rotation:-9,opacity:0,duration:.85,ease:'power2.inOut'},.1)
        .to('.process-garment',{scale:1.08,xPercent:-3,rotation:0,duration:.85,ease:'power2.inOut'},.1)
        .to('.auto-tag',{opacity:1,y:-6,duration:.45},.75)
        .to('.process-garment',{scale:.65,xPercent:-20,yPercent:-6,rotation:0,duration:1,ease:'power2.inOut'},1.35)
        .to('.finish-rail',{opacity:1,scale:1,duration:1,ease:'power2.inOut'},1.35)
        .to('.process-garment',{opacity:0,duration:.35},1.95)
        .to('.auto-tag',{opacity:0,duration:.35},1.95)
        .to({}, {duration:.15});
    });
    return ()=>{trigger.current=null;mm.revert();};
  },{scope,dependencies:[motion],revertOnUpdate:true});
  const goToStep=contextSafe(index=>{
    if(!trigger.current)return;
    const position=trigger.current.start+(trigger.current.end-trigger.current.start)*((index+.5)/3);
    window.scrollTo({top:position,behavior:'smooth'});
  });
  return <section id="how-it-works" className="photo-story" ref={scope} aria-labelledby="story-title">
    <div className="process-pin"><div className="process-copy"><h2 id="story-title">From a photo.<br/>To a favorite.</h2><p className="process-intro">A little less effort.<br/>A much clearer wardrobe.</p><ol className="process-steps">{steps.map((item,index)=><li key={item.title} className={step===index?'active':''}><button type="button" onClick={()=>goToStep(index)} disabled={!motion} aria-current={step===index?'step':undefined}><span className="step-number">{index+1}</span><span><strong>{item.title}</strong><span className="step-description">{item.description}</span></span></button></li>)}</ol></div>
      <div className="process-visual" aria-label="A photo becomes a cutout and joins the wardrobe">
        <div className="finish-rail" aria-hidden="true"><img src="/assets/wardrobe-interior-v2.webp" width="1280" height="1280" alt="" loading="lazy"/></div>
        <div className="photo-paper"><span className="paper-camera"><Camera size={18}/><span>Your photo</span></span><div className="photo-fabric"/><span className="photo-time">One good piece.</span></div>
        <div className="process-garment"><Product type="jacket"/></div>
        <div className="auto-tag"><span><Check size={14}/>Outerwear</span><span><i/>Olive</span></div>
        <div className="process-stage-label" aria-live="polite">{steps[step].title}</div>
      </div>
    </div>
  </section>;
}

function ClosetPreview({ motion }) {
  const [selected,setSelected]=useState('jacket');
  const scope=useRef(null);
  useGSAP(()=>{
    if(!motion)return;
    gsap.from('.preview-object',{y:70,rotation:3,scale:.95,ease:'none',scrollTrigger:{trigger:scope.current,start:'top 90%',end:'top 20%',scrub:1}});
  },{scope,dependencies:[motion],revertOnUpdate:true});
  return <section id="your-closet" className="closet-preview" ref={scope} aria-labelledby="preview-title">
    <div className="preview-copy"><h2 id="preview-title">Oh, there<br/>you are.</h2><p>Your favorite jacket. Those everyday shoes.<br/>The bag you forgot you loved.</p><p>A familiar place for everything you own,<br className="desktop-break"/> wherever you happen to be.</p><a className="text-link" href={APP_URL}>Find your favorites<ArrowUpRight size={20}/></a></div>
    <div className="preview-object"><div className="preview-top"><h3>Your wardrobe.</h3><span>4 pieces</span></div><Cabinet className="preview-cabinet" selected={selected} onSelect={setSelected}/><div className="preview-selected" aria-live="polite">{{jacket:'Chore jacket · Olive',knit:'Cable knit · Ecru',bag:'Leather tote · Cognac',shoes:'Everyday sneakers · Off-white'}[selected]}</div></div>
  </section>;
}

function LastWord({ motion }) {
  const scope=useRef(null);
  useGSAP(()=>{
    if(!motion)return;
    gsap.from('.closing-bag',{y:70,rotation:-14,ease:'none',scrollTrigger:{trigger:scope.current,start:'top bottom',end:'top 15%',scrub:1}});
    gsap.from('.closing-knit',{y:-50,rotation:15,ease:'none',scrollTrigger:{trigger:scope.current,start:'top bottom',end:'top 15%',scrub:1}});
  },{scope,dependencies:[motion],revertOnUpdate:true});
  return <section className="closing" ref={scope} aria-labelledby="closing-title"><div className="closing-object closing-bag" aria-hidden="true"><Product type="bag"/></div><div className="closing-object closing-knit" aria-hidden="true"><Product type="knit"/></div><div className="closing-copy"><h2 id="closing-title">Good things.<br/>Already yours.</h2><p>Give them a place you’ll love opening.</p><a className="primary-button" href={APP_URL}>Step into your closet<ArrowUpRight size={19}/></a></div></section>;
}

export default function App(){
  const [motion,setMotion]=useState(()=>!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{const preference=window.matchMedia('(prefers-reduced-motion: reduce)');const update=event=>setMotion(!event.matches);preference.addEventListener('change',update);return()=>preference.removeEventListener('change',update);},[]);
  useEffect(()=>{document.fonts.ready.then(()=>ScrollTrigger.refresh());},[]);
  return <><a className="skip-link" href="#main-content">Skip to content</a><header className="site-header"><a href="#" className="brand" aria-label="My Closet home">My closet<span>.</span></a><nav aria-label="Main navigation"><a href="#how-it-works">How it works</a><a className="nav-closet" href={APP_URL}>Open the closet<ArrowUpRight size={17}/></a></nav></header><main id="main-content"><Hero motion={motion}/><PhotoStory motion={motion}/><ClosetPreview motion={motion}/><LastWord motion={motion}/></main><footer className="site-footer"><a className="brand" href="#">My closet<span>.</span></a><span>A home for your everyday favorites.</span><button type="button" className="motion-control" onClick={()=>setMotion(value=>!value)} aria-pressed={!motion}>{motion?<Pause size={14}/>:<Play size={14}/>}Motion {motion?'on':'off'}</button></footer></>;
}



// Adapted Animate UI ArrowRight default motion variant; see licenses/animate-ui.txt.
// The application triggers one transition by hover or focus, never a loop.
"use client";
import {motion,useReducedMotion} from "motion/react";
import {useState,type ReactNode} from "react";
export function AnimatedArrow({children}:{children:ReactNode}){
 const [active,setActive]=useState(false),reduced=useReducedMotion();
 return <span className="interactive-arrow" onPointerEnter={()=>setActive(true)} onPointerLeave={()=>setActive(false)}>{children}<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><motion.g initial={false} animate={{x:active&&!reduced?3:0}} transition={{ease:"easeInOut",duration:reduced?0:.3}}><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></motion.g></svg></span>
}

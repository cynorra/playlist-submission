// Adapted Cult UI ShiftCard hover scaling; all content stays visible for
// keyboard and touch. Removed fixed sizes and hover-only content.
"use client";
import {motion,useReducedMotion} from "motion/react";
import type {ReactNode} from "react";
export function ShiftCard({children}:{children:ReactNode}){
 const reduced=useReducedMotion();
 return <motion.div className="shift-role" initial={false} whileHover={reduced?undefined:{y:-3}} transition={{duration:reduced?0:.18,ease:"easeOut"}}>{children}</motion.div>
}

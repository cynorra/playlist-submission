"use client";
import {useState,useEffect} from "react";
import {Moon,Sun} from "lucide-react";
export default function ThemeControl(){const [theme,setTheme]=useState("dark");useEffect(()=>{setTheme(document.documentElement.dataset.theme||"dark")},[]);return <button className="icon theme-icon" aria-label={theme==="dark"?"Light mode":"Dark mode"} onClick={()=>{const t=theme==="dark"?"light":"dark";document.documentElement.dataset.theme=t;localStorage.setItem("pb-theme",t);setTheme(t)}}>{theme==="dark"?<Sun size={19}/>:<Moon size={19}/>}</button>}

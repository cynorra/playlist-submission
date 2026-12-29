"use client";
import useEmblaCarousel from "embla-carousel-react";
import {useCallback,useEffect,useState} from "react";
import {ArrowUpRight,ChevronLeft,ChevronRight} from "lucide-react";
import Artwork from "../artwork";
export default function GenreRail({genres}:{genres:string[]}){
 const [viewport,api]=useEmblaCarousel({align:"start",containScroll:"trimSnaps",dragFree:false,watchFocus:true});
 const [previous,setPrevious]=useState(false),[next,setNext]=useState(false);
 const update=useCallback(()=>{if(api){setPrevious(api.canScrollPrev());setNext(api.canScrollNext())}},[api]);
 useEffect(()=>{if(!api)return;update();api.on("select",update);api.on("reInit",update);return()=>{api.off("select",update);api.off("reInit",update)}},[api,update]);
 return <div className="genre-rail"><div className="rail-controls"><button className="icon" aria-label="Previous genres" disabled={!previous} onClick={()=>api?.scrollPrev()}><ChevronLeft size={18}/></button><button className="icon" aria-label="Next genres" disabled={!next} onClick={()=>api?.scrollNext()}><ChevronRight size={18}/></button></div><div className="genre-viewport" ref={viewport}><div className="genre-track">{genres.map((g,i)=><div className="genre-slide" key={g}><a href={"/playlists?genre="+encodeURIComponent(g)} className={"genre-tile genre-"+i%6}><span>{g}</span><ArrowUpRight size={17}/><Artwork genre={g}/></a></div>)}</div></div></div>
}

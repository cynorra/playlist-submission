"use client";
import {useEffect,useRef,useState} from "react";
import {Dialog} from "@base-ui/react/dialog";
import {Command} from "cmdk";
import {ArrowRight,Search,Compass,Radio,Music2,Disc3,Bookmark,Folder,MessageCircle,Bell,Headphones,UserRound,BookOpen,X} from "lucide-react";
const routes=[
 ["Explore playlists","/playlists",Compass,false],["Discover tracks","/discovery",Radio,false],["Artist Studio","/artist",Music2,false],["Curator Studio","/curator",Disc3,false],["Saved playlists","/saved",Bookmark,true],["Collections","/collections",Folder,true],["Messages","/messages",MessageCircle,true],["Notifications","/notifications",Bell,true],["Music tools","/tools",Headphones,false],["Profile","/profile",UserRound,true],["Field notes & guides","/guides",BookOpen,false]
] as const;
export default function CommandMenu({signedIn,blocked=false}:{signedIn:boolean;blocked?:boolean}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState("");
 const input=useRef<HTMLInputElement>(null);
 useEffect(()=>{const listener=(event:KeyboardEvent)=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k"&&!blocked){event.preventDefault();setOpen(v=>!v)}};window.addEventListener("keydown",listener);return()=>window.removeEventListener("keydown",listener)},[blocked]);
 const visibleRoutes=routes.filter(r=>(!r[3]||signedIn)&&(!query.trim()||r[0].toLowerCase().includes(query.trim().toLowerCase())));
 const navigate=(url:string)=>{setOpen(false);location.assign(url)};
 return <Dialog.Root open={open&&!blocked} onOpenChange={value=>{setOpen(value);if(!value)setQuery("")}}>
 <Dialog.Trigger className="top-search command-trigger" disabled={blocked} aria-label="Quick search" title="Quick search (Ctrl+K)"><Search size={18}/><span>Find playlists or curators</span><kbd>Ctrl K</kbd></Dialog.Trigger>
 <Dialog.Portal><Dialog.Backdrop className="command-backdrop"/><Dialog.Popup className="command-popup" initialFocus={input}><Dialog.Title className="sr-only">Quick search</Dialog.Title><Dialog.Description className="sr-only">Find playlists and tracks or jump to a section.</Dialog.Description>
 <Command label="Quick search query" loop shouldFilter={false}><div className="command-input"><Search size={21}/><Command.Input ref={input} value={query} onValueChange={setQuery} placeholder="Find music or jump to a page…"/><Dialog.Close className="icon" aria-label="Close quick search"><X size={18}/></Dialog.Close></div>
 <Command.List className="command-list"><Command.Empty>No matching pages.</Command.Empty>
 {query.trim()&&<Command.Group heading="Search directory"><Command.Item value="Search playlists" onSelect={()=>navigate("/playlists?q="+encodeURIComponent(query.trim()))}><Compass size={18}/><span>Search playlists for “{query}”</span><ArrowRight size={16}/></Command.Item><Command.Item value="Search tracks" onSelect={()=>navigate("/discovery?q="+encodeURIComponent(query.trim()))}><Radio size={18}/><span>Search tracks for “{query}”</span><ArrowRight size={16}/></Command.Item></Command.Group>}
 {visibleRoutes.length>0&&<Command.Group heading="Jump to">{visibleRoutes.map(([label,url,Icon])=><Command.Item key={url} value={label} onSelect={()=>navigate(url)}><Icon size={18}/><span>{label}</span><ArrowRight size={16}/></Command.Item>)}</Command.Group>}</Command.List>
 <div className="command-footer"><span><kbd>↑</kbd> <kbd>↓</kbd> Navigate</span><span><kbd>Enter</kbd> Open</span><span><kbd>Esc</kbd> Close</span></div></Command>
 </Dialog.Popup></Dialog.Portal></Dialog.Root>
}

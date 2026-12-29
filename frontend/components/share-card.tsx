"use client";

// A 1080x1920 story image drawn in the browser; nothing is uploaded.
export default function ShareCard({big,line,detail,path}:{big:string;line:string;detail:string;path:string}){
 async function make(){
  const canvas=document.createElement("canvas");canvas.width=1080;canvas.height=1920;
  const g=canvas.getContext("2d");if(!g)return;
  const back=g.createLinearGradient(0,0,1080,1920);back.addColorStop(0,"#2a1f33");back.addColorStop(1,"#121113");
  g.fillStyle=back;g.fillRect(0,0,1080,1920);g.textAlign="center";
  const text=(value:string,y:number,size:number,color:string)=>{let s=size;do{g.font="800 "+s+"px system-ui, sans-serif";s-=4}while(g.measureText(value).width>940&&s>24);g.fillStyle=color;g.fillText(value,540,y)};
  text("playlistsubmission",260,58,"#d5f779");
  text(big,900,360,"#ffffff");
  text(line,1060,74,"#ffffff");
  text(detail,1180,48,"#b9b2bd");
  text(location.host+path,1720,40,"#d5f779");
  const blob=await new Promise<Blob|null>(r=>canvas.toBlob(r,"image/png"));if(!blob)return;
  const file=new File([blob],"playlist-submission-card.png",{type:"image/png"});
  // Phones open the share sheet (Stories, TikTok); elsewhere the image is downloaded.
  if(navigator.canShare?.({files:[file]})&&matchMedia("(pointer: coarse)").matches){await navigator.share({files:[file]}).catch(()=>{});return}
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 return <button type="button" className="secondary compact" onClick={make}>Get share card</button>
}

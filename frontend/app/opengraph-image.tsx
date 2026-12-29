import {ImageResponse} from "next/og";
export const alt="Playlist Submission: independent artists meet playlist curators";
export const size={width:1200,height:630};
export const contentType="image/png";
export default function Image(){return new ImageResponse(<div style={{width:"100%",height:"100%",display:"flex",flexDirection:"column",justifyContent:"space-between",padding:80,background:"#111013",color:"#f6f3ed"}}><div style={{display:"flex",alignItems:"flex-end",gap:12,height:120}}>{[30,70,120,84,30].map((h,i)=><div key={i} style={{display:"flex",width:22,height:h,borderRadius:11,background:"#d5f779"}}/>)}</div><div style={{display:"flex",flexDirection:"column"}}><div style={{display:"flex",fontSize:100}}>playlist submission</div><div style={{display:"flex",fontSize:38,color:"#a9a7af"}}>Independent artists meet playlist curators. No paid placement.</div></div></div>,size)}

const styles:Record<string,number>={"Hip-Hop":0,"Indie":1,"Electronic":2,"R&B":3,"Pop":4,"Phonk":5,"Rock":6,"Jazz":7,"Lo-fi":8,"Latin":4,"Afrobeats":0,"Country":1,"Classical":7,"Metal":5};
export default function Artwork({genre,title,compact=false}:{genre:string;title?:string;compact?:boolean}){
 const style=styles[genre]??8;
 return <div className={"art artwork artwork-"+style+(compact?" artwork-compact":"")} aria-hidden="true">
  <span className="art-grain"/><span className="art-shape art-shape-a"/><span className="art-shape art-shape-b"/><span className="art-shape art-shape-c"/>
  <span className="art-type">{genre.toUpperCase()}</span>{title&&!compact&&<span className="art-caption">{title}</span>}
 </div>
}

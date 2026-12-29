import "server-only";
import {Marked,type Tokens} from "marked";
import {guideSources} from "./content.generated";

// Guide bodies are repository files written by the operator, never user input.
export async function renderGuide(slug:string,live:Set<string>){
 const source=guideSources[slug];
 if(source===undefined)throw new Error("Missing guide text: "+slug);
 const marked=new Marked({gfm:true});
 marked.use({renderer:{
  link({href,tokens}){
   const text=this.parser.parseInline(tokens);
   // A link to a guide that is not public yet stays plain text until its release day.
   if(href.startsWith("/guides/")&&!live.has(href.slice("/guides/".length)))return text;
   return '<a href="'+href.replaceAll('"',"%22")+'"'+(href.startsWith("http")?' rel="noopener"':"")+">"+text+"</a>";
  },
  table(token){
   const cell=(c:Tokens.TableCell,tag:string)=>"<"+tag+">"+this.parser.parseInline(c.tokens)+"</"+tag+">";
   return '<div class="table-scroll" tabindex="0" role="region" aria-label="Table"><table><thead><tr>'+token.header.map(c=>cell(c,"th")).join("")+"</tr></thead><tbody>"+token.rows.map(r=>"<tr>"+r.map(c=>cell(c,"td")).join("")+"</tr>").join("")+"</tbody></table></div>";
  }
 }});
 const [before,after]=source.split("{{worksheet}}");
 return {
  before:await marked.parse(before),
  after:after===undefined?null:await marked.parse(after),
  citations:[...new Set([...source.matchAll(/\]\((https:\/\/[^)\s]+)\)/g)].map(m=>m[1]))],
  words:source.split(/\s+/).filter(w=>/[A-Za-z0-9]/.test(w)).length,
 };
}

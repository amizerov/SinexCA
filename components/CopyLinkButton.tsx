"use client";
import {useEffect,useState} from "react";
import {Check,Link2} from "lucide-react";
export function CopyLinkButton({path,label,className,iconOnly=false,disabled=false}:{path:string;label:string;className?:string;iconOnly?:boolean;disabled?:boolean}){
  const [copied,setCopied]=useState(false);
  useEffect(()=>{if(!copied)return;const timer=setTimeout(()=>setCopied(false),1800);return()=>clearTimeout(timer);},[copied]);
  async function copy(){
    const url=new URL(path,location.origin).href;
    try{await navigator.clipboard.writeText(url);setCopied(true);}catch{window.prompt("Скопируйте ссылку",url);}
  }
  const text=copied?"Ссылка скопирована":label,Icon=copied?Check:Link2;
  return <button type="button" className={className} disabled={disabled} onClick={()=>void copy()} aria-label={text} title={text}><Icon size={16}/>{!iconOnly&&<span aria-live="polite">{text}</span>}</button>;
}

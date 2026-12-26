"use client";
import {useEffect} from "react";
import {usePathname} from "next/navigation";
let lastPath="",landed=false;
function landingSource(){
  if(landed)return "";landed=true;
  const campaign=new URLSearchParams(location.search).get("utm_source");
  let host="";try{host=new URL(document.referrer).hostname;}catch{/* Direct visits have no referrer. */}
  return (campaign||(host===location.hostname?"":host)).replace(/[^\w.-]/g,"").slice(0,80);
}
export function VisitCounter(){
  const path=usePathname();
  useEffect(()=>{
    if(lastPath===path)return;lastPath=path;
    try{
      const visitor=localStorage.getItem("sinex:visitor")||crypto.randomUUID();localStorage.setItem("sinex:visitor",visitor);
      void fetch("/api/visit",{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({visitor,path,source:landingSource()})}).catch(()=>{});
    }catch{/* Without browser storage the visit is not counted. */}
  },[path]);
  return null;
}

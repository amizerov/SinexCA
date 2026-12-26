import {ImageResponse} from "next/og";
import {percent,price} from "@/lib/market/format";
import {sharedPrediction} from "@/lib/server/predictions";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const HEADLINE={open:"Мой прогноз на сутки",won:"Угадал!",lost:"В этот раз мимо",draw:"BTC остался на месте"};
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
  const shared=await sharedPrediction((await params).id);if(!shared)return new Response(null,{status:404});
  const {prediction:{direction,startPrice,endPrice,status},streak}=shared,up=direction==="up",tone=up?"#b4ed8b":"#ec8581";
  const accent=status==="lost"?"#ec8581":status==="open"?tone:"#b4ed8b";
  const fact=(label:string,value:string,color="#e5ebe5")=><div style={{display:"flex",flexDirection:"column",marginRight:64}}><div style={{fontSize:26,color:"#87958b"}}>{label}</div><div style={{fontSize:44,color,marginTop:8}}>{value}</div></div>;
  return new ImageResponse(<div style={{width:"100%",height:"100%",display:"flex",flexDirection:"column",justifyContent:"space-between",padding:"60px 72px",background:"#0b100e",color:"#e5ebe5"}}>
    <div style={{display:"flex",justifyContent:"space-between",fontSize:30}}><div style={{color:"#b4ed8b"}}>Sinex</div><div style={{color:"#87958b"}}>Угадай BTC</div></div>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
      <div style={{display:"flex",flexDirection:"column"}}><div style={{fontSize:42,color:accent}}>{HEADLINE[status]}</div><div style={{fontSize:112,lineHeight:1.1,marginTop:10}}>{`BTC ${up?"выше":"ниже"}`}</div></div>
      <div style={{display:"flex",padding:42,borderRadius:48,background:up?"#1c281c":"#2c1c1b",border:`3px solid ${tone}`}}><svg width="170" height="170" viewBox="0 0 24 24" fill="none" stroke={tone} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={up?"M12 20V4M5 11l7-7 7 7":"M12 4v16M5 13l7 7 7-7"}/></svg></div>
    </div>
    <div style={{display:"flex"}}>
      {fact("Цена в момент прогноза",`$${price(startPrice)}`)}
      {endPrice!==null&&fact("Через 24 часа",`$${price(endPrice)} (${percent((endPrice-startPrice)/startPrice*100)})`,accent)}
      {streak>1&&fact("Серия",String(streak),"#e29a4b")}
    </div>
  </div>,{width:1200,height:630,headers:{"Cache-Control":status==="open"?"public, max-age=300":"public, max-age=86400"}});
}

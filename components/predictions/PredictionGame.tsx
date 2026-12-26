"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import {ArrowDown,ArrowUp,Clock3,Download,Flame,Send,Target,Trophy} from "lucide-react";
import {useAccount} from "@/components/Account";
import {CopyLinkButton} from "@/components/CopyLinkButton";
import {percent,price} from "@/lib/market/format";
import {accuracy,directionLabel,sharePath,shareText,type Direction,type LeaderboardEntry,type Prediction,type PredictionView} from "@/lib/predictions/model";
import {PredictionHeader} from "./PredictionHeader";
import "./predictions.css";

const RESULT={open:"Ждём результат",won:"Угадали",lost:"Не угадали",draw:"Без изменений"};
const date=(time:number)=>new Date(time).toLocaleString("ru-RU",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
function countdown(ms:number){
  const seconds=Math.max(0,Math.floor(ms/1000));
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(value=>String(value).padStart(2,"0")).join(":");
}
function Sparkline({values}:{values:number[]}){
  if(values.length<2)return <div className="game-spark"/>;
  const low=Math.min(...values),range=Math.max(...values)-low||1,rising=values.at(-1)!>=values[0];
  const line=values.map((value,index)=>`${(index/(values.length-1)*600).toFixed(1)},${(110-(value-low)/range*100).toFixed(1)}`).join(" ");
  return <svg className={`game-spark ${rising?"up":"down"}`} viewBox="0 0 600 120" preserveAspectRatio="none" role="img" aria-label={`Цена BTC за сутки ${rising?"выросла":"снизилась"}`}>
    <defs><linearGradient id="game-spark-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".28"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></linearGradient></defs>
    <polygon points={`0,120 ${line} 600,120`} fill="url(#game-spark-fill)"/><polyline points={line} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
  </svg>;
}
function DirectionMark({direction}:{direction:Direction}){const Icon=direction==="up"?ArrowUp:ArrowDown;return <span className={`game-mark ${direction}`} aria-hidden="true"><Icon size={16}/></span>;}
function Share({prediction,streak}:{prediction:Prediction;streak:number}){
  const path=sharePath(prediction),text=shareText(prediction,streak);
  return <div className="game-share">
    <button type="button" className="game-action primary" onClick={()=>window.open(`https://t.me/share/url?${new URLSearchParams({url:new URL(path,location.origin).href,text})}`,"_blank","noopener,noreferrer")}><Send size={16}/>В Telegram</button>
    <CopyLinkButton className="game-action" path={path} label="Скопировать ссылку"/>
    <a className="game-action" href={`/btc/${prediction.id}/image?r=${prediction.status}`} download={`sinex-btc-${prediction.day}.png`}><Download size={16}/>Картинка</a>
  </div>;
}
function Today({prediction,current,now,crowd,streak}:{prediction:Prediction;current:number|null;now:number;crowd:PredictionView["crowd"];streak:number}){
  const delta=current===null?null:(current-prediction.startPrice)/prediction.startPrice*100,winning=delta?delta>0===(prediction.direction==="up"):null;
  const total=(crowd?.up??0)+(crowd?.down??0),up=total?Math.round(crowd!.up/total*100):0;
  return <div className="game-today">
    <div className="game-pick"><DirectionMark direction={prediction.direction}/><div><strong>Ваш прогноз: {directionLabel(prediction.direction)} ${price(prediction.startPrice)}</strong><span className={winning===null?"muted":winning?"positive":"negative"}>{delta===null?"Ждём цену":winning===null?"Цена на месте":`${percent(delta)} · ${winning?"пока угадываете":"пока мимо"}`}</span></div></div>
    <div className="game-timer"><Clock3 size={15}/><span>{now>=prediction.targetAt?"Подводим итог…":"Результат через"}</span>{now<prediction.targetAt&&<strong>{countdown(prediction.targetAt-now)}</strong>}</div>
    {total>1&&<div className="game-crowd"><div><span className="positive">Выше {up}%</span><span>Сегодня играют: {total}</span><span className="negative">Ниже {100-up}%</span></div><div className="game-crowd-bar"><i style={{width:`${up}%`}}/></div></div>}
    <Share prediction={prediction} streak={streak}/>
  </div>;
}
function Player({entry}:{entry:LeaderboardEntry}){
  return <li className={entry.me?"me":""}><span className={`game-rank rank-${entry.rank}`}>{entry.rank}</span><span className="game-name">{entry.name}{entry.me&&<small>вы</small>}</span><span className="game-streak" title="Текущая серия">{entry.streak>1&&<><Flame size={13}/>{entry.streak}</>}</span><span className="muted">{accuracy(entry)}%</span><strong>{entry.wins}</strong></li>;
}
export function PredictionGame(){
  const {session}=useAccount(),ownerId=session?.ownerId;
  const [view,setView]=useState<PredictionView>(),[error,setError]=useState(""),[busy,setBusy]=useState<Direction>(),[now,setNow]=useState(0);
  const revision=useRef(0);
  const request=useCallback(async(init?:RequestInit)=>{
    const current=++revision.current;
    try{
      const response=await fetch("/api/predictions",{cache:"no-store",signal:AbortSignal.timeout(20000),...init}),json=await response.json();
      if(!response.ok)throw new Error(json.error?.message);
      if(current===revision.current){setView(json.data);setNow(Date.now());setError("");}
    }catch(cause){if(current===revision.current)setError(cause instanceof Error&&/[а-я]/i.test(cause.message)?cause.message:"Нет связи с сервером. Повторяем…");}
  },[]);
  useEffect(()=>{
    const load=()=>{if(!document.hidden)void request();};
    void Promise.resolve().then(load);
    const poll=setInterval(load,10000),clock=setInterval(()=>setNow(Date.now()),1000);
    document.addEventListener("visibilitychange",load);
    return()=>{clearInterval(poll);clearInterval(clock);document.removeEventListener("visibilitychange",load);};
  },[request,ownerId]);
  async function choose(direction:Direction){
    if(!ownerId)return;setBusy(direction);
    await request({method:"POST",headers:{"Content-Type":"application/json","X-Workspace-Id":ownerId},body:JSON.stringify({direction})});
    setBusy(undefined);
  }
  const stats=view?.stats,rate=stats?accuracy(stats):null,outside=view?.me&&!view.leaderboard.some(entry=>entry.me)?view.me:null;
  const past=view?.history.filter(item=>item.id!==view.today?.id)??[];
  return <div className="game-page"><PredictionHeader/><main className="game-main">
    <section className="game-hero">
      <div className="game-heading"><span className="game-eyebrow">Прогноз дня</span><h1>Куда пойдёт BTC?</h1><p>Один клик в день. Через 24 часа узнаем, кто угадал.</p></div>
      <div className="game-price"><div><span>BTC / USDT · Binance</span><strong>${price(view?.price)}</strong></div>{view?.change!=null&&<span className={`game-change ${view.change<0?"negative":"positive"}`}>{percent(view.change)}<small>за 24 часа</small></span>}</div>
      <Sparkline values={view?.spark??[]}/>
      {view?.today?<Today prediction={view.today} current={view.price} now={now} crowd={view.crowd} streak={view.stats.streak}/>:<div className="game-buttons">
        <button type="button" className="up" disabled={!view?.price||!ownerId||!!busy} onClick={()=>void choose("up")}><ArrowUp size={26}/><span><strong>Выше</strong><small>{busy==="up"?"Записываем…":"BTC вырастет"}</small></span></button>
        <button type="button" className="down" disabled={!view?.price||!ownerId||!!busy} onClick={()=>void choose("down")}><ArrowDown size={26}/><span><strong>Ниже</strong><small>{busy==="down"?"Записываем…":"BTC упадёт"}</small></span></button>
      </div>}
      {error&&<p className="game-error" role="alert">{error}</p>}
      <p className="game-note">{view?.today&&now?`Следующий прогноз через ${countdown(view.nextAt-now)}. `:""}Игра без ставок и денег. Не инвестиционная рекомендация. <Link href="/help/guess-btc">Правила игры</Link></p>
    </section>
    <aside className="game-side">
      <section className="game-stats" aria-label="Ваши результаты"><div title="Сколько прогнозов подряд вы угадали. Пропущенный день серию не прерывает"><Flame size={18}/><strong>{stats?.streak??0}</strong><span>Серия</span></div><div title="Самая длинная серия"><Trophy size={18}/><strong>{stats?.best??0}</strong><span>Рекорд</span></div><div title="Доля угаданных среди завершённых прогнозов"><Target size={18}/><strong>{rate===null?"—":`${rate}%`}</strong><span>Точность</span></div></section>
      <section className="game-card"><header><h2>Лучшие за 30 дней</h2><span>угадано</span></header>
        {view?.leaderboard.length?<ol className="game-board">{view.leaderboard.map(entry=><Player key={entry.rank} entry={entry}/>)}{outside&&<Player entry={outside}/>}</ol>:<p className="game-empty">{view?"Рейтинг пока пуст. Первые результаты появятся через сутки после прогноза.":"Загружаем рейтинг…"}</p>}
        {view&&!view.signedIn&&<p className="game-signin">{view.today?"Войдите в течение часа после прогноза, чтобы он попал в рейтинг.":"Чтобы попасть в рейтинг, войдите в аккаунт. Играть можно и без входа."}</p>}
      </section>
      {past.length>0&&<section className="game-card"><header><h2>Ваши прогнозы</h2></header><ul className="game-history">{past.map(item=><li key={item.id}><DirectionMark direction={item.direction}/><div><strong>${price(item.startPrice)}{item.endPrice!==null&&` → $${price(item.endPrice)}`}</strong><small>{date(item.createdAt)}</small></div><a className={`game-result ${item.status}`} href={sharePath(item)}>{RESULT[item.status]}</a></li>)}</ul></section>}
    </aside>
  </main></div>;
}

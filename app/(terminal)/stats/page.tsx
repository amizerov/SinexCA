import {cookies} from "next/headers";
import {OWNER_EMAIL} from "@/lib/server/account-store";
import {SESSION_COOKIE,getAccountStore} from "@/lib/server/accounts";
import {VisitStore} from "@/lib/server/visit-store";
import {PredictionHeader} from "@/components/predictions/PredictionHeader";
import {StatsGate} from "@/components/predictions/StatsGate";
import "@/components/predictions/predictions.css";
export const metadata={title:"Посещения",robots:{index:false,follow:false}};
export default async function StatsPage(){
  const store=getAccountStore(),session=store.session((await cookies()).get(SESSION_COOKIE)?.value);
  if(session?.user?.email!==OWNER_EMAIL)return <div className="game-page"><PredictionHeader/><main className="stats-main"><StatsGate serverEmail={session?.user?.email??null}/></main></div>;
  const {days,sources,paths}=new VisitStore(store.db).report(),today=days.at(-1)!,peak=Math.max(1,...days.map(day=>day.visitors));
  const list=(title:string,rows:{name:string;visitors:number}[])=><section className="game-card"><header><h2>{title}</h2><span>человек</span></header>{rows.length?<ul>{rows.map(row=><li key={row.name}><span>{row.name}</span><strong>{row.visitors}</strong></li>)}</ul>:<p className="game-empty">Пока нет данных.</p>}</section>;
  return <div className="game-page"><PredictionHeader/><main className="stats-main">
    <h1>Посещения</h1>
    <section className="game-stats" aria-label="Сегодня"><div><strong>{today.visitors}</strong><span>Людей сегодня</span></div><div><strong>{today.returning}</strong><span>Вернулись</span></div><div><strong>{today.views}</strong><span>Просмотров</span></div></section>
    <section className="game-card"><header><h2>Люди за 30 дней</h2><span>максимум за день: {Math.max(...days.map(day=>day.visitors))}</span></header><div className="stats-bars">{days.map(day=><i key={day.day} style={{height:`${day.visitors/peak*100}%`}} title={`${day.day}: ${day.visitors} чел., вернулись ${day.returning}, просмотров ${day.views}`}/>)}</div></section>
    <div className="stats-lists">{list("Откуда пришли",sources)}{list("Что смотрели",paths)}</div>
  </main></div>;
}

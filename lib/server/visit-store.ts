import type {DatabaseSync} from "node:sqlite";
import {predictionDay as moscowDay} from "@/lib/predictions/model";
const SECTIONS=new Set(["","prices","btc","help","learn","developers","blog","about","account"]);
export function initializeVisitTables(db:DatabaseSync){
  db.exec(`CREATE TABLE IF NOT EXISTS site_visits(day TEXT NOT NULL,visitor TEXT NOT NULL,path TEXT NOT NULL,source TEXT NOT NULL DEFAULT '',views INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(day,visitor,path));
    CREATE INDEX IF NOT EXISTS site_visits_visitor ON site_visits(visitor,day);`);
}
/** Unknown addresses are ignored; shared prediction pages are counted together. */
export function visitPath(path:string){
  const parts=path.split("/").filter(Boolean);
  return !SECTIONS.has(parts[0]??"")||parts.length>2||!/^\/[\w/-]*$/.test(path)?null:parts[0]==="btc"&&parts[1]?"/btc/…":`/${parts.join("/")}`;
}
export class VisitStore {
  constructor(private db:DatabaseSync){}
  record(visitor:string,path:string,source:string,now=Date.now()){
    this.db.prepare("INSERT INTO site_visits(day,visitor,path,source) VALUES(?,?,?,?) ON CONFLICT(day,visitor,path) DO UPDATE SET views=views+1,source=CASE WHEN source='' THEN excluded.source ELSE source END").run(moscowDay(now),visitor,path,source);
  }
  report(days=30,now=Date.now()){
    const since=moscowDay(now-(days-1)*86_400_000);
    const rows=new Map(this.db.prepare(`SELECT day,COUNT(DISTINCT visitor) AS visitors,SUM(views) AS views,
      COUNT(DISTINCT CASE WHEN EXISTS(SELECT 1 FROM site_visits old WHERE old.visitor=v.visitor AND old.day<v.day) THEN visitor END) AS returned
      FROM site_visits v WHERE day>=? GROUP BY day`).all(since).map(row=>[String(row.day),row]));
    const count=(column:"source"|"path")=>this.db.prepare(`SELECT ${column} AS name,COUNT(DISTINCT visitor) AS visitors FROM site_visits WHERE day>=? AND ${column}<>'' GROUP BY ${column} ORDER BY visitors DESC,name LIMIT 10`).all(since).map(row=>({name:String(row.name),visitors:Number(row.visitors)}));
    return {
      days:Array.from({length:days},(_,index)=>{const day=moscowDay(now-(days-1-index)*86_400_000),row=rows.get(day);return {day,visitors:Number(row?.visitors??0),views:Number(row?.views??0),returning:Number(row?.returned??0)};}),
      sources:count("source"),paths:count("path"),
    };
  }
}

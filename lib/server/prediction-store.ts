import type {DatabaseSync} from "node:sqlite";
import {randomUUID} from "node:crypto";
import {tokenHash} from "@/lib/auth/password";
import {PREDICTION_WINDOW,playerStats,accuracy,predictionDay,verdict,type Direction,type LeaderboardEntry,type Prediction,type PredictionStatus} from "@/lib/predictions/model";
/** A guest prediction counts for the leaderboard only if claimed soon after it was made. */
const CLAIM_WINDOW=3_600_000;
export const SETTLE_DELAY=75_000;
export function initializePredictionTables(db:DatabaseSync){
  db.exec(`
    CREATE TABLE IF NOT EXISTS btc_predictions(
      id TEXT PRIMARY KEY,owner_id TEXT NOT NULL REFERENCES workspace_owners(id),day TEXT NOT NULL,
      direction TEXT NOT NULL CHECK(direction IN('up','down')),start_price REAL NOT NULL CHECK(start_price>0),end_price REAL,
      created_at INTEGER NOT NULL,target_at INTEGER NOT NULL,ranked INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN('open','won','lost','draw')),UNIQUE(owner_id,day)
    );
    CREATE INDEX IF NOT EXISTS btc_predictions_status_target ON btc_predictions(status,target_at);
    CREATE INDEX IF NOT EXISTS btc_predictions_day ON btc_predictions(day);
  `);
}
type Row=Record<string,unknown>;
const prediction=(row:Row):Prediction=>({id:String(row.id),day:String(row.day),direction:row.direction as Direction,startPrice:Number(row.start_price),endPrice:row.end_price===null?null:Number(row.end_price),createdAt:Number(row.created_at),targetAt:Number(row.target_at),status:row.status as PredictionStatus});
export class PredictionStore {
  constructor(private db:DatabaseSync){}
  /** Returns false when this owner already has a prediction for the current day. */
  create(ownerId:string,direction:Direction,startPrice:number,ranked:boolean,now=Date.now()){
    return !!this.db.prepare("INSERT INTO btc_predictions(id,owner_id,day,direction,start_price,created_at,target_at,ranked) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(owner_id,day) DO NOTHING").run(randomUUID(),ownerId,predictionDay(now),direction,startPrice,now,now+PREDICTION_WINDOW,ranked?1:0).changes;
  }
  today(ownerId:string,now=Date.now()){const row=this.db.prepare("SELECT * FROM btc_predictions WHERE owner_id=? AND day=?").get(ownerId,predictionDay(now));return row?prediction(row):null;}
  history(ownerId:string,limit=10){return this.db.prepare("SELECT * FROM btc_predictions WHERE owner_id=? ORDER BY target_at DESC LIMIT ?").all(ownerId,limit).map(prediction);}
  stats(ownerId:string,until=Number.MAX_SAFE_INTEGER){return playerStats(this.db.prepare("SELECT status FROM btc_predictions WHERE owner_id=? AND target_at<=? ORDER BY target_at").all(ownerId,until).map(row=>row.status as PredictionStatus));}
  shared(id:string){
    const row=this.db.prepare("SELECT * FROM btc_predictions WHERE id=?").get(id);if(!row)return null;
    const value=prediction(row);return {prediction:value,streak:this.stats(String(row.owner_id),value.targetAt).streak};
  }
  crowd(now=Date.now()){const row=this.db.prepare("SELECT COALESCE(SUM(direction='up'),0) AS up,COALESCE(SUM(direction='down'),0) AS down FROM btc_predictions WHERE day=?").get(predictionDay(now))!;return {up:Number(row.up),down:Number(row.down)};}
  due(now=Date.now()){return this.db.prepare("SELECT * FROM btc_predictions WHERE status='open' AND target_at<=? ORDER BY target_at LIMIT 5000").all(now-SETTLE_DELAY).map(prediction);}
  settle({id,direction,startPrice}:Prediction,endPrice:number|null){this.db.prepare("UPDATE btc_predictions SET status=?,end_price=? WHERE id=? AND status='open'").run(verdict(direction,startPrice,endPrice),endPrice,id);}
  leaderboard(ownerId:string|null,since:number,size=20):{top:LeaderboardEntry[];me:LeaderboardEntry|null}{
    const players=new Map<string,{name:string;results:PredictionStatus[]}>();
    for(const row of this.db.prepare(`SELECT p.owner_id,p.status,u.id AS user_id,u.display_name,u.profile_name_custom FROM btc_predictions p
      JOIN workspace_owners o ON o.id=p.owner_id JOIN account_users u ON u.id=o.user_id
      WHERE p.ranked=1 AND p.status IN('won','lost') AND p.target_at>=? ORDER BY p.target_at`).all(since)){
      const key=String(row.owner_id);
      // Names imported from Google/Yandex are private; only a name typed in the profile is public.
      if(!players.has(key))players.set(key,{name:row.profile_name_custom&&row.display_name?String(row.display_name):`Игрок ${tokenHash(String(row.user_id)).slice(0,4).toUpperCase()}`,results:[]});
      players.get(key)!.results.push(row.status as PredictionStatus);
    }
    const all=[...players].map(([id,{name,results}])=>({name,me:id===ownerId,...playerStats(results)}))
      .sort((a,b)=>b.wins-a.wins||accuracy(b)!-accuracy(a)!||b.streak-a.streak||a.name.localeCompare(b.name)).map((entry,index)=>({rank:index+1,...entry}));
    return {top:all.slice(0,size),me:all.find(entry=>entry.me)??null};
  }
  /** Called inside AccountStore's login/registration transaction. */
  transferGuest(guestOwnerId:string,targetOwnerId:string,now=Date.now()){
    this.db.prepare("UPDATE OR IGNORE btc_predictions SET owner_id=?,ranked=(status='open' AND created_at>=?) WHERE owner_id=?").run(targetOwnerId,now-CLAIM_WINDOW,guestOwnerId);
    this.db.prepare("DELETE FROM btc_predictions WHERE owner_id=?").run(guestOwnerId);
  }
}

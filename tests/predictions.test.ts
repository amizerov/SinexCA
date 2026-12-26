import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {AccountStore} from "../lib/server/account-store";
import {PredictionStore,SETTLE_DELAY} from "../lib/server/prediction-store";
import {VisitStore,visitPath} from "../lib/server/visit-store";
import {nextPredictionAt,playerStats,predictionDay,verdict,PREDICTION_WINDOW} from "../lib/predictions/model";
import {pairLink,parsePairLink} from "../lib/market/pair-link";
const DAY=86_400_000;
function withStore(run:(accounts:AccountStore,predictions:PredictionStore)=>void){
  const directory=mkdtempSync(join(tmpdir(),"sinex-predictions-")),accounts=new AccountStore(join(directory,"test.sqlite"),false);
  try{run(accounts,new PredictionStore(accounts.db));}finally{accounts.close();rmSync(directory,{recursive:true,force:true});}
}
test("game day changes at Moscow midnight",()=>{
  const before=Date.parse("2026-12-26T20:59:59Z"),after=Date.parse("2026-12-26T21:00:00Z");
  assert.equal(predictionDay(before),"2026-12-26");assert.equal(predictionDay(after),"2026-12-27");
  assert.equal(nextPredictionAt(before),after);assert.equal(nextPredictionAt(after),after+DAY);
});
test("verdicts and streaks treat equal or missing prices as a draw",()=>{
  assert.equal(verdict("up",100,101),"won");assert.equal(verdict("down",100,101),"lost");assert.equal(verdict("down",100,99),"won");
  assert.equal(verdict("up",100,100),"draw");assert.equal(verdict("up",100,null),"draw");
  assert.deepEqual(playerStats(["won","won","draw","won","lost","won","open"]),{wins:4,losses:1,streak:1,best:3});
});
test("one prediction per day, settled once and only after the target minute",()=>withStore((accounts,predictions)=>{
  const owner=accounts.createGuest().session.ownerId,now=Date.parse("2026-12-26T12:00:00Z");
  assert.equal(predictions.create(owner,"up",100,false,now),true);assert.equal(predictions.create(owner,"down",100,false,now+1000),false);
  assert.equal(predictions.today(owner,now)!.direction,"up");assert.deepEqual(predictions.crowd(now),{up:1,down:0});
  assert.equal(predictions.due(now+PREDICTION_WINDOW).length,0);
  const [due]=predictions.due(now+PREDICTION_WINDOW+SETTLE_DELAY);predictions.settle(due,120);predictions.settle(due,80);
  assert.deepEqual(predictions.shared(due.id),{prediction:{...due,status:"won",endPrice:120},streak:1});
}));
test("leaderboard ranks registered players and never exposes private names",()=>withStore((accounts,predictions)=>{
  const now=Date.now()-10*DAY;
  const a=accounts.register("alice@example.com","hash",accounts.createGuest().session).session,b=accounts.register("bob@example.com","hash",accounts.createGuest().session).session,guest=accounts.createGuest().session;
  accounts.updateDisplayName(a.user!.id,"Алиса");accounts.db.prepare("UPDATE account_users SET display_name='Robert Private' WHERE id=?").run(b.user!.id);
  for(let day=0;day<3;day++){predictions.create(a.ownerId,"up",100,true,now+day*DAY);predictions.create(b.ownerId,day?"up":"down",100,true,now+day*DAY);predictions.create(guest.ownerId,"up",100,false,now+day*DAY);}
  for(const item of predictions.due())predictions.settle(item,110);
  const {top,me}=predictions.leaderboard(b.ownerId,now);
  assert.deepEqual(top.map(entry=>[entry.rank,entry.wins,entry.streak]),[[1,3,3],[2,2,2]]);
  assert.equal(top[0].name,"Алиса");assert.match(top[1].name,/^Игрок [0-9A-F]{4}$/);assert.equal(me?.rank,2);
}));
test("login moves guest predictions but does not rank old ones or replace today's",()=>withStore((accounts,predictions)=>{
  const now=Date.now(),guest=accounts.createGuest().session;
  predictions.create(guest.ownerId,"up",100,false,now-2*DAY);predictions.create(guest.ownerId,"up",100,false,now);
  const account=accounts.register("a@example.com","hash",guest).session;
  assert.equal(predictions.history(account.ownerId).length,2);
  assert.deepEqual(accounts.db.prepare("SELECT ranked FROM btc_predictions ORDER BY created_at").all().map(row=>row.ranked),[0,1]);
  const second=accounts.createGuest().session;predictions.create(second.ownerId,"down",100,false,now);
  accounts.login(account.user!.id,second);
  assert.equal(predictions.today(account.ownerId,now)!.direction,"up");assert.equal(predictions.history(second.ownerId).length,0);
}));
test("visits count unique and returning people, sources and known pages",()=>withStore(accounts=>{
  const visits=new VisitStore(accounts.db),now=Date.now();
  visits.record("a","/","",now-DAY);visits.record("a","/","t.me",now);visits.record("a","/","",now);visits.record("a","/btc","",now);visits.record("b","/","ya.ru",now);
  const report=visits.report(30,now);
  assert.equal(report.days.length,30);assert.deepEqual(report.days.at(-1),{day:predictionDay(now),visitors:2,views:4,returning:1});
  assert.deepEqual(report.sources,[{name:"t.me",visitors:1},{name:"ya.ru",visitors:1}]);assert.deepEqual(report.paths[0],{name:"/",visitors:2});
  assert.equal(visitPath("/btc/123"),"/btc/…");assert.equal(visitPath("/help/charts"),"/help/charts");assert.equal(visitPath("/wp-admin"),null);
}));
test("pair links round-trip and reject invalid markets",()=>{
  const link=pairLink({exchange:"okx",marketType:"futures",baseAsset:"ETH",quoteAsset:"USDT"},"1h","?utm_source=x&pair=OLD-USD");
  assert.equal(new URLSearchParams(link.slice(2)).get("utm_source"),"x");
  assert.deepEqual(parsePairLink(new URLSearchParams(link.slice(2))),{exchange:"okx",marketType:"futures",selected:"ETH",selectedQuote:"USDT",quote:"USDT",timeframe:"1h"});
  assert.equal(parsePairLink(new URLSearchParams("pair=BTC-USDT"))?.exchange,"binance");
  assert.equal(parsePairLink(new URLSearchParams("pair=BTC-USDT&exchange=unknown")),null);assert.equal(parsePairLink(new URLSearchParams("exchange=okx")),null);
});

import "server-only";
import {getExchange} from "@/lib/market/service";
import type {AccountSession} from "@/lib/auth/types";
import {nextPredictionAt,type Direction,type PredictionView} from "@/lib/predictions/model";
import {AccountError} from "./account-store";
import {getAccountStore} from "./accounts";
import {PredictionStore} from "./prediction-store";
const SYMBOL="BTCUSDT",PAGE=1000,LEADERBOARD_PERIOD=30*86_400_000;
const minute=(time:number)=>Math.floor(time/60_000)*60;
const store=()=>new PredictionStore(getAccountStore().db);
let settling:Promise<void>|undefined;
/** Results use the historical minute candle, so a late visit or a restart cannot change them. */
async function settleDue(){
  const predictions=store();
  for(let page=0;page<5;page++){
    const due=predictions.due();if(!due.length)return;
    const end=minute(due[0].targetAt)+(PAGE-1)*60;
    const candles=await getExchange("binance").getCandles({symbol:SYMBOL,timeframe:"1m",limit:PAGE,endTime:end});
    const closes=new Map(candles.map(candle=>[candle.time,candle.close])),last=candles.at(-1)?.time??0;
    for(const item of due){
      const time=minute(item.targetAt);if(time>end)break;
      if(time>last)return;
      predictions.settle(item,closes.get(time)??null);
    }
  }
}
export function settlePredictions(){return settling??=settleDue().catch(error=>console.error("BTC predictions were not settled",error)).finally(()=>{settling=undefined;});}
async function ticker(){return (await getExchange("binance").getTickers([SYMBOL])).find(item=>item.symbol===SYMBOL);}
export async function predictionView(session:AccountSession|null):Promise<PredictionView>{
  const [tick,candles]=await Promise.all([ticker().catch(()=>undefined),getExchange("binance").getCandles({symbol:SYMBOL,timeframe:"15m",limit:96}).catch(()=>[]),settlePredictions()]);
  const now=Date.now(),predictions=store(),ownerId=session?.ownerId??null,today=ownerId?predictions.today(ownerId,now):null,{top,me}=predictions.leaderboard(ownerId,now-LEADERBOARD_PERIOD);
  return {ownerId,signedIn:!!session?.user,price:tick?.lastPrice??null,change:tick?.priceChangePercent24h??null,spark:candles.map(candle=>candle.close),nextAt:nextPredictionAt(now),
    today,history:ownerId?predictions.history(ownerId):[],stats:ownerId?predictions.stats(ownerId):{wins:0,losses:0,streak:0,best:0},crowd:today?predictions.crowd(now):null,leaderboard:top,me};
}
export async function makePrediction(session:AccountSession,direction:Direction){
  const tick=await ticker().catch(()=>undefined);
  if(!tick||Date.now()-tick.receivedAt>15_000)throw new AccountError("Нет свежей цены BTC. Попробуйте через несколько секунд.",503);
  if(!store().create(session.ownerId,direction,tick.lastPrice,!!session.user))throw new AccountError("Сегодня вы уже сделали прогноз. Новый — после полуночи по Москве.",409,"ALREADY_PREDICTED");
}
export async function sharedPrediction(id:string){
  if(!/^[0-9a-f-]{36}$/.test(id))return null;
  await settlePredictions();return store().shared(id);
}

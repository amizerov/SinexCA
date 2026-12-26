import {price} from "@/lib/market/format";
export const PREDICTION_WINDOW=86_400_000;
const MOSCOW_OFFSET=3*3_600_000;
export type Direction="up"|"down";
export type PredictionStatus="open"|"won"|"lost"|"draw";
export interface Prediction {id:string;day:string;direction:Direction;startPrice:number;endPrice:number|null;createdAt:number;targetAt:number;status:PredictionStatus}
export interface PlayerStats {wins:number;losses:number;streak:number;best:number}
export interface LeaderboardEntry extends PlayerStats {rank:number;name:string;me:boolean}
export interface PredictionView {
  ownerId:string|null;signedIn:boolean;price:number|null;change:number|null;spark:number[];nextAt:number;
  today:Prediction|null;history:Prediction[];stats:PlayerStats;crowd:{up:number;down:number}|null;leaderboard:LeaderboardEntry[];me:LeaderboardEntry|null;
}
export const predictionDay=(now:number)=>new Date(now+MOSCOW_OFFSET).toISOString().slice(0,10);
export const nextPredictionAt=(now:number)=>(Math.floor((now+MOSCOW_OFFSET)/86_400_000)+1)*86_400_000-MOSCOW_OFFSET;
export function verdict(direction:Direction,start:number,end:number|null):PredictionStatus{
  return end===null||end===start?"draw":(end>start)===(direction==="up")?"won":"lost";
}
/** Results must be in settlement order. Draws neither extend nor break a streak. */
export function playerStats(results:PredictionStatus[]):PlayerStats{
  const stats={wins:0,losses:0,streak:0,best:0};
  for(const result of results){
    if(result==="won"){stats.wins++;stats.streak++;stats.best=Math.max(stats.best,stats.streak);}
    else if(result==="lost"){stats.losses++;stats.streak=0;}
  }
  return stats;
}
export const accuracy=({wins,losses}:PlayerStats)=>wins+losses?Math.round(wins/(wins+losses)*100):null;
export const directionLabel=(direction:Direction)=>direction==="up"?"выше":"ниже";
export const sharePath=({id,status}:Prediction)=>`/btc/${id}?r=${status}`;
export function shareText({direction,startPrice,status}:Prediction,streak:number){
  if(status==="won")return `Я угадал курс BTC${streak>1?`, серия: ${streak}`:""}. Попробуй повторить!`;
  if(status==="lost")return "BTC меня переиграл. А ты угадаешь?";
  if(status==="draw")return "BTC остался на месте. А ты угадаешь, куда он пойдёт?";
  return `Мой прогноз: через сутки BTC будет ${directionLabel(direction)} $${price(startPrice)}. А ты как думаешь?`;
}

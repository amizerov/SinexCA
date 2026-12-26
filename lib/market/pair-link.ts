import {EXCHANGES,EXCHANGE_IDS} from "./exchange-config";
import {marketTimeframe} from "./market-type";
import {TIMEFRAMES,type ExchangeId,type MarketType,type Timeframe,type TradingPair} from "./types";
export interface PairLink {exchange:ExchangeId;marketType:MarketType;selected:string;selectedQuote:string;quote:string;timeframe?:Timeframe}
const KEYS=["exchange","pair","type","tf"];
export function pairLink(pair:Pick<TradingPair,"exchange"|"marketType"|"baseAsset"|"quoteAsset">,timeframe:Timeframe,current=""){
  const query=new URLSearchParams(current);KEYS.forEach(key=>query.delete(key));
  query.set("exchange",pair.exchange);query.set("pair",`${pair.baseAsset}-${pair.quoteAsset}`);
  if(pair.marketType==="futures")query.set("type","futures");
  query.set("tf",timeframe);return `/?${query}`;
}
export function parsePairLink(query:URLSearchParams):PairLink|null{
  const match=/^(\S{1,80})-([A-Z0-9]{1,30})$/.exec(query.get("pair")??""),exchange=EXCHANGE_IDS.find(id=>id===(query.get("exchange")??"binance"));
  if(!match||!exchange)return null;
  const marketType=query.get("type")==="futures"?"futures":"spot",timeframe=TIMEFRAMES.find(value=>value===query.get("tf"));
  return {exchange,marketType,selected:match[1],selectedQuote:match[2],quote:match[2],...timeframe&&{timeframe:marketTimeframe(exchange,marketType,timeframe)}};
}
export const pairLinkTitle=(link:PairLink)=>`${link.selected}/${link.selectedQuote} на ${EXCHANGES[link.exchange].name}${link.marketType==="futures"?" · фьючерсы":""}`;

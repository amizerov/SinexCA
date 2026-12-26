import Link from "next/link";
import {BrandMark} from "@/components/market/BrandMark";
import {ThemeToggle} from "@/components/ThemeToggle";
import {AccountButton} from "@/components/Account";
export function PredictionHeader(){
  return <header className="topbar game-topbar"><Link className="brand" href="/"><span className="brand-mark"><BrandMark size={24}/></span><span className="brand-name">Sinex<small>game</small></span></Link><nav aria-label="Разделы"><Link href="/">Терминал</Link><Link href="/btc" aria-current="page">Угадай BTC</Link><Link href="/prices">Цены на биржах</Link></nav><ThemeToggle/><AccountButton/></header>;
}

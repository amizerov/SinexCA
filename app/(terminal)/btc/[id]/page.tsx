import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {PredictionHeader} from "@/components/predictions/PredictionHeader";
import {pageMetadata} from "@/lib/content/seo";
import {absoluteUrl} from "@/lib/content/site";
import {shareText,sharePath} from "@/lib/predictions/model";
import {sharedPrediction} from "@/lib/server/predictions";
import "@/components/predictions/predictions.css";
export async function generateMetadata({params}:PageProps<"/btc/[id]">):Promise<Metadata>{
  const shared=await sharedPrediction((await params).id);if(!shared)return {};
  const {prediction,streak}=shared,title=shareText(prediction,streak),metadata=pageMetadata(title,"Один прогноз в день: BTC выше или ниже через 24 часа? Без ставок и денег.",sharePath(prediction));
  const images=[{url:absoluteUrl(`/btc/${prediction.id}/image?r=${prediction.status}`),width:1200,height:630,alt:title}];
  return {...metadata,robots:{index:false,follow:true},openGraph:{...metadata.openGraph,images},twitter:{...metadata.twitter,card:"summary_large_image",images}};
}
export default async function SharedPredictionPage({params}:PageProps<"/btc/[id]">){
  const shared=await sharedPrediction((await params).id);if(!shared)notFound();
  const {prediction,streak}=shared;
  return <div className="game-page"><PredictionHeader/><main className="game-shared">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={`/btc/${prediction.id}/image?r=${prediction.status}`} width={1200} height={630} alt={shareText(prediction,streak)}/>
    <h1>А что думаете вы?</h1><p>Один клик, без ставок и регистрации. Результат через 24 часа.</p>
    <Link className="game-action primary" href="/btc">Сделать свой прогноз</Link>
  </main></div>;
}

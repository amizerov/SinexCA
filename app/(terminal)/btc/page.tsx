import {PredictionGame} from "@/components/predictions/PredictionGame";
import {pageMetadata} from "@/lib/content/seo";
export const metadata=pageMetadata("Угадай BTC: ежедневный прогноз курса биткоина — Sinex","Куда пойдёт биткоин за сутки: выше или ниже? Один бесплатный прогноз в день, серии побед и рейтинг игроков. Без ставок и денег.","/btc");
export default function PredictionPage(){return <PredictionGame/>;}

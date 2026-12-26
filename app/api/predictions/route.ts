import {NextResponse} from "next/server";
import {cookies} from "next/headers";
import {z} from "zod";
import {SESSION_COOKIE,authBody,authFailure,authHeaders,getAccountStore} from "@/lib/server/accounts";
import {AccountError} from "@/lib/server/account-store";
import {makePrediction,predictionView} from "@/lib/server/predictions";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const input=z.object({direction:z.enum(["up","down"])}).strict();
const currentSession=async()=>getAccountStore().session((await cookies()).get(SESSION_COOKIE)?.value);
const failure=(error:unknown)=>authFailure(error instanceof AccountError?error:error instanceof z.ZodError||error instanceof SyntaxError?new AccountError("Выберите «Выше» или «Ниже».",400,"INVALID_PARAMS"):new AccountError("Прогнозы временно недоступны. Попробуйте ещё раз.",500));
export async function GET(){
  try{return NextResponse.json({data:await predictionView(await currentSession())},{headers:authHeaders});}catch(error){return failure(error);}
}
export async function POST(request:Request){
  try{
    const {direction}=input.parse(await authBody(request)),session=await currentSession();
    if(!session||request.headers.get("X-Workspace-Id")!==session.ownerId)throw new AccountError("Аккаунт изменился. Обновите страницу и повторите.",409);
    await makePrediction(session,direction);
    return NextResponse.json({data:await predictionView(session)},{headers:authHeaders});
  }catch(error){return failure(error);}
}

import {z} from "zod";
import {authBody,authFailure,getAccountStore} from "@/lib/server/accounts";
import {VisitStore,visitPath} from "@/lib/server/visit-store";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const input=z.object({visitor:z.uuid(),path:z.string().max(200),source:z.string().max(80).regex(/^[\w.-]*$/)}).strict();
export async function POST(request:Request){
  try{
    const {visitor,path,source}=input.parse(await authBody(request)),page=visitPath(path);
    if(page&&!/bot|crawl|spider|headless/i.test(request.headers.get("user-agent")??""))new VisitStore(getAccountStore().db).record(visitor,page,source.toLowerCase());
    return new Response(null,{status:204});
  }catch(error){return authFailure(error);}
}

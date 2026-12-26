import {NextResponse} from "next/server";
import {appOrigin} from "@/lib/auth/app-origin";

export function authRedirect(request:Request,params:Record<string,string>={}) {
  const query=new URLSearchParams(params).toString(),path=query?`/?${query}`:"/";
  try {return NextResponse.redirect(new URL(path,appOrigin(request)));}
  catch {
    // A malformed deployment URL must still return to the browser's current host.
    return new NextResponse(null,{status:307,headers:{Location:path}});
  }
}

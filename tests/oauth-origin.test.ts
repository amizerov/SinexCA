import {test} from "node:test";
import assert from "node:assert/strict";
import {appOrigin} from "../lib/auth/app-origin";
import {googleConfig} from "../lib/auth/google";
import {yandexConfig} from "../lib/auth/yandex";
import {authRedirect} from "../lib/server/auth-redirect";

test("both providers and return redirects use the public HTTPS origin behind a localhost proxy",()=>{
  const keys=["SINEX_APP_URL","GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET","YANDEX_CLIENT_ID","YANDEX_CLIENT_SECRET"];
  const previous=keys.map(key=>process.env[key]);
  const request=new Request("http://localhost:3000/api/auth/google",{headers:{host:"sinex.argoai.ru"}});
  try {
    for(const key of keys.slice(1))process.env[key]="test-credential";
    for(const value of ["http://sinex.argoai.ru","http\\://sinex.argoai.ru","https://sinex.argoai.ru"," https\\://sinex.argoai.ru/ "]) {
      process.env.SINEX_APP_URL=value;
      assert.equal(appOrigin(request),"https://sinex.argoai.ru");
      for(const [provider,config] of [["google",googleConfig(request)],["yandex",yandexConfig(request)]] as const) {
        assert.equal(config.origin,"https://sinex.argoai.ru");
        assert.equal(config.redirectUri,`https://sinex.argoai.ru/api/auth/${provider}/callback`);
      }
      assert.equal(authRedirect(request).headers.get("location"),"https://sinex.argoai.ru/");
      for(const auth_error of ["GOOGLE_UNAVAILABLE","YANDEX_UNAVAILABLE","GOOGLE_FAILED","YANDEX_FAILED"]) {
        assert.equal(authRedirect(request,{auth_error}).headers.get("location"),`https://sinex.argoai.ru/?auth_error=${auth_error}`);
      }
      const linked=new URL(authRedirect(request,{auth_error:"LINK_REQUIRED",auth_provider:"yandex"}).headers.get("location")!);
      assert.equal(linked.searchParams.get("auth_provider"),"yandex");
    }
    for(const local of ["localhost","127.0.0.1","[::1]"]) {
      process.env.SINEX_APP_URL=`http://${local}:3002`;
      assert.equal(googleConfig(request).origin,`http://${local}:3002`);
      assert.equal(yandexConfig(request).origin,`http://${local}:3002`);
    }
    for(const invalid of ["invalid-url","ftp://sinex.argoai.ru","https://user:password@sinex.argoai.ru"]) {
      process.env.SINEX_APP_URL=invalid;
      assert.throws(()=>googleConfig(request));
      assert.throws(()=>yandexConfig(request));
      const response=authRedirect(request,{auth_error:"GOOGLE_UNAVAILABLE"});
      assert.equal(response.status,307);
      assert.equal(response.headers.get("location"),"/?auth_error=GOOGLE_UNAVAILABLE");
    }
    delete process.env.SINEX_APP_URL;
    assert.equal(googleConfig(request).origin,"http://localhost:3000");
    assert.equal(yandexConfig(request).origin,"http://localhost:3000");
    const publicRequest=new Request("https://untrusted.example/api/auth/google");
    assert.throws(()=>googleConfig(publicRequest));
    assert.throws(()=>yandexConfig(publicRequest));
  }finally {
    keys.forEach((key,index)=>{if(previous[index]===undefined)delete process.env[key];else process.env[key]=previous[index];});
  }
});

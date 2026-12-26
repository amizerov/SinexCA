import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {setTimeout as delay} from "node:timers/promises";

const directory=await mkdtemp(join(tmpdir(),"sinex-oauth-redirects-"));
const port=process.env.OAUTH_TEST_PORT||"3119",base=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","--hostname","127.0.0.1","--port",port],{
  env:{...process.env,SINEX_APP_URL:"http\\://sinex.argoai.ru",SINEX_DB_PATH:join(directory,"test.sqlite"),GOOGLE_CLIENT_ID:"test-client",GOOGLE_CLIENT_SECRET:"test-secret",YANDEX_CLIENT_ID:"test-client",YANDEX_CLIENT_SECRET:"test-secret"},
  stdio:["ignore","pipe","pipe"],windowsHide:true,
});
let output="";
server.stdout.on("data",data=>{output+=data;});server.stderr.on("data",data=>{output+=data;});
try {
  let ready=false;
  for(let attempt=0;attempt<90;attempt++) {
    if(server.exitCode!==null)throw new Error(`Next exited: ${output}`);
    try {const response=await fetch(`${base}/api/auth/session`,{signal:AbortSignal.timeout(2000)});if(response.ok){ready=true;break;}}catch{}
    await delay(500);
  }
  assert.ok(ready,`Next did not start: ${output}`);
  for(const [provider,host,cookieName] of [["google","accounts.google.com","sinex_oauth"],["yandex","oauth.yandex.ru","sinex_yandex_oauth"]]) {
    const response=await fetch(`${base}/api/auth/${provider}`,{redirect:"manual"});
    assert.equal(response.status,307);
    const location=new URL(response.headers.get("location"));
    assert.equal(location.hostname,host);
    assert.equal(location.searchParams.get("redirect_uri"),`https://sinex.argoai.ru/api/auth/${provider}/callback`);
    const cookies=response.headers.getSetCookie();
    for(const name of [cookieName,"sinex_session"]) {
      const cookie=cookies.find(value=>value.startsWith(`${name}=`));
      assert.ok(cookie,`${provider}: missing ${name}`);
      assert.match(cookie,/; Secure/i);assert.match(cookie,/; HttpOnly/i);assert.match(cookie,/; SameSite=lax/i);
    }
    // Missing state must fail locally without contacting either OAuth provider.
    const callback=await fetch(`${base}/api/auth/${provider}/callback`,{redirect:"manual"});
    assert.equal(callback.status,307);
    const destination=new URL(callback.headers.get("location"));
    assert.equal(destination.origin,"https://sinex.argoai.ru");
    assert.ok(destination.searchParams.get("auth_error")?.startsWith(provider.toUpperCase()));
    assert.match(callback.headers.getSetCookie().find(value=>value.startsWith(`${cookieName}=`)),/Max-Age=0/i);
  }
  console.log("PASS: Google and Yandex routes use public HTTPS callbacks, Secure session/state cookies and public error redirects behind a localhost proxy.");
}finally {
  server.kill();
  if(server.exitCode===null)await new Promise(resolve=>server.once("exit",resolve));
  await rm(directory,{recursive:true,force:true});
}

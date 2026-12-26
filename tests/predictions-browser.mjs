// Uses its own guests and writes data: run only against a server with a temporary SINEX_DB_PATH, passed here as well.
import {chromium} from "playwright-core";
import {DatabaseSync} from "node:sqlite";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
const base=process.env.BASE_URL||"http://127.0.0.1:3012",path=process.env.SINEX_DB_PATH;
assert.ok(path,"Set SINEX_DB_PATH to the temporary database of the tested server");
await mkdir(".qa",{recursive:true});
const browser=await chromium.launch({channel:"chrome",headless:true}),db=new DatabaseSync(path);db.exec("PRAGMA busy_timeout=5000");
const userAgent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36";
try{
  const context=await browser.newContext({viewport:{width:1440,height:1000},userAgent,colorScheme:"dark"});
  await context.grantPermissions(["clipboard-read","clipboard-write"],{origin:base});
  const page=await context.newPage(),errors=[];page.on("pageerror",error=>errors.push(error.message));
  await page.goto(`${base}/btc?utm_source=qa`);
  const up=page.getByRole("button",{name:/Выше/});await up.waitFor();await page.waitForFunction(()=>!document.querySelector(".game-buttons .up")?.disabled);
  await page.screenshot({path:".qa/btc-start.png"});
  await up.click();await page.getByText(/Ваш прогноз: выше/).waitFor();
  const ownerId=(await (await page.request.get(`${base}/api/auth/session`)).json()).data.ownerId;
  const repeat=await page.request.post(`${base}/api/predictions`,{headers:{"X-Workspace-Id":ownerId},data:{direction:"down"}});assert.equal(repeat.status(),409);
  const day=86400000,now=Date.now(),insert=db.prepare("INSERT INTO btc_predictions(id,owner_id,day,direction,start_price,created_at,target_at,ranked) VALUES(?,?,?,?,?,?,?,0)");
  // Real historical candles settle these: an extreme start price makes the outcome certain.
  for(const [age,start] of [[4,1e9],[3,1],[2,1]])insert.run(randomUUID(),ownerId,new Date(now-age*day+10800000).toISOString().slice(0,10),"up",start,now-age*day,now-(age-1)*day);
  await page.reload();await page.getByText("Ваш прогноз: выше").waitFor();
  assert.deepEqual(await page.locator(".game-history .game-result").allInnerTexts(),["Угадали","Угадали","Не угадали"]);
  assert.deepEqual(await page.locator(".game-stats strong").allInnerTexts(),["2","2","67%"]);
  await page.screenshot({path:".qa/btc-played.png"});
  await page.getByRole("button",{name:"Скопировать ссылку"}).click();
  const link=await page.evaluate(()=>navigator.clipboard.readText());assert.match(link,/\/btc\/[0-9a-f-]{36}\?r=open$/);
  const won=await page.locator(".game-result.won").first().getAttribute("href");
  for(const [name,url] of [["open",link],["won",new URL(won,base).href]]){
    const image=await page.request.get(url.replace("?","/image?"));assert.equal(image.headers()["content-type"],"image/png");
    await (await import("node:fs/promises")).writeFile(`.qa/btc-share-${name}.png`,await image.body());
  }
  await page.goto(link);await page.getByRole("link",{name:"Сделать свой прогноз"}).waitFor();
  assert.match(await page.locator('meta[property="og:image"]').getAttribute("content"),/\/image\?r=open$/);
  assert.equal((await page.request.get(`${base}/btc/${randomUUID()}`)).status(),404);const gate=await (await page.request.get(`${base}/stats`)).text();assert.match(gate,/только владельцу сайта/);assert.doesNotMatch(gate,/Откуда пришли/);
  await page.goto(`${base}/?exchange=okx&pair=ETH-USDT&tf=4h`);
  await page.waitForFunction(()=>document.querySelector(".asset-name h1")?.textContent==="ETH/USDT"&&document.querySelector(".asset-identity p")?.textContent.startsWith("OKX"));
  assert.match(await page.locator('meta[property="og:title"]').getAttribute("content"),/ETH\/USDT на OKX/);
  await page.locator(".exchange-tabs button,.exchange-select").first().waitFor({state:"attached"});
  await page.locator(".pair-list button").filter({hasText:"SOL"}).first().click();await page.waitForURL(/pair=SOL-USDT/);assert.match(page.url(),/exchange=okx.*tf=4h/);
  await page.getByRole("button",{name:"Скопировать ссылку на пару"}).click();assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/pair=SOL-USDT/);
  await page.screenshot({path:".qa/pair-link.png"});
  const visits=db.prepare("SELECT path,source FROM site_visits ORDER BY path").all().map(row=>`${row.path}|${row.source}`);assert.deepEqual(visits,["/|","/btc|qa","/btc/…|"]);
  await page.goto(`${base}/help/guess-btc`);await page.getByRole("heading",{level:1}).waitFor();
  const mobile=await browser.newContext({viewport:{width:375,height:812},userAgent,colorScheme:"light"}),phone=await mobile.newPage();
  await phone.goto(`${base}/btc`);await phone.waitForFunction(()=>!document.querySelector(".game-buttons .up")?.disabled&&document.querySelector(".game-price strong")?.textContent!=="$—");
  assert.ok(await phone.evaluate(()=>document.querySelector(".game-page").scrollWidth<=innerWidth));await phone.screenshot({path:".qa/btc-mobile.png"});
  assert.deepEqual(errors,[]);console.log("BTC predictions, sharing, pair links and visits: OK");
}finally{db.close();await browser.close();}

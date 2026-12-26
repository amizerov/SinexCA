export function appOrigin(request:Request) {
  // Some deployment env editors escape the colon in a URL.
  const configured=process.env.SINEX_APP_URL?.trim().replace(/^(https?)\\:/i,"$1:");
  const url=new URL(configured||request.url);
  if(!["http:","https:"].includes(url.protocol)||url.username||url.password)throw new Error("Invalid SINEX_APP_URL");
  const local=["localhost","127.0.0.1","[::1]"].includes(url.hostname);
  // Public OAuth callbacks require HTTPS, even when Next runs behind an HTTP proxy.
  if(!local&&url.protocol==="http:")url.protocol="https:";
  return url.origin;
}

export function oauthOrigin(request:Request) {
  const origin=appOrigin(request);
  if(!process.env.SINEX_APP_URL?.trim()&&!["localhost","127.0.0.1","[::1]"].includes(new URL(origin).hostname))throw new Error("Set SINEX_APP_URL for a public deployment");
  return origin;
}

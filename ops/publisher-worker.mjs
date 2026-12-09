// Hugo owns the pages. Only the new publisher host and this narrow first-party form endpoint run here.
const MEDIA = "https://media.glezper.com";
const CORP = "https://glezper.com";
const ASSET_ROOT = "/publisher-dist";
const TOPICS = {
  consultancy: ["business","agency","strategy","copy","mba","inventory","regional","quote","proposal","concepta","other"],
  publisher: ["publisher","valor","agaynda","sponsorship","other"]
};
const validOrigins = new Set([MEDIA,CORP,"https://www.glezper.com"]);
const noStore = {"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
function receipt(status, lang, publisher, ok, code="") {
  const es=lang==="es", brand=publisher?"Glezper Media":"Glezper 360°", back=(publisher?MEDIA:CORP)+(es?"/es/contact/":"/contact/");
  const heading=ok?(es?"Recibimos tu consulta.":"We received your inquiry."):(es?"No se envió tu consulta.":"Your inquiry was not sent.");
  const detail=ok?(es?"Christian puede revisar tu mensaje y responder al correo que indicaste.":"Christian can review your message and reply to the email you provided."):
    code==="limit"?(es?"Has enviado varias consultas. Intenta de nuevo más tarde.":"Several inquiries have been sent. Please try again later."):
    status===503?(es?"El formulario no está disponible en este momento. Puedes escribirnos directamente.":"The form is temporarily unavailable. You can email us directly."):
    (es?"Regresa al formulario y revisa los campos obligatorios.":"Return to the form and check the required fields.");
  return new Response(`<!doctype html><html lang="${es?"es":"en"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${heading} · ${brand}</title><style>body{font:1.1rem/1.6 system-ui;margin:clamp(2rem,8vw,7rem) auto;max-width:42rem;padding:1rem;background:#faf8f3;color:#272820}strong,a{color:#76541a}h1{line-height:1.13;letter-spacing:-.04em}a{overflow-wrap:anywhere}</style><main><strong>${brand}</strong><h1>${heading}</h1><p>${detail}</p><p><a href="${back}">${es?"Volver a contacto":"Back to contact"}</a> · <a href="mailto:christianglezper@gmail.com">christianglezper@gmail.com</a></p></main></html>`,{status,headers:{...noStore,"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}});
}
async function readForm(req){
  if(!req.body || !/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers.get("content-type")||""))return null;
  const limit=22000, reader=req.body.getReader(), chunks=[]; let bytes=0;
  while(true){const n=await reader.read();if(n.done)break;bytes+=n.value.length;if(bytes>limit){await reader.cancel();return null}chunks.push(n.value)}
  return new URLSearchParams(await new Blob(chunks).text());
}
async function receive(req,env){
  if(req.method!=="POST")return new Response(null,{status:405,headers:{...noStore,Allow:"POST"}});
  const origin=req.headers.get("Origin");
  if(!validOrigins.has(origin))return new Response("Invalid origin",{status:403,headers:noStore});
  const f=await readForm(req); if(!f)return receipt(400,"en",origin===MEDIA,false);
  const get=k=>(f.get(k)||"").trim(), site=get("site"), lang=get("lang"), m=site==="publisher";
  if(!Object.hasOwn(TOPICS,site)||((origin===MEDIA)!==m)||!["en","es"].includes(lang))return receipt(400,lang,origin===MEDIA,false);
  if(get("website_check"))return receipt(400,lang,m,false);
  const fields=["name","email","organization","message"].map(get),[name,email,org,message]=fields,topic=get("topic");
  if(!name||name.length>100||email.length>180||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||org.length>140||message.length<5||message.length>2000||!TOPICS[site].includes(topic)||get("consent")!=="yes")return receipt(422,lang,m,false);
  try{
    const quota=await env.FORM_LIMIT.limit({key:req.headers.get("CF-Connecting-IP")||"unknown"});
    if(!quota.success)return receipt(429,lang,m,false,"limit");
    const saved=await env.INQUIRIES.prepare("INSERT INTO inquiries(id,site,lang,topic,name,email,organization,message,consent) VALUES(?,?,?,?,?,?,?,?,1)").bind(crypto.randomUUID(),site,lang,topic,...fields).run();
    if(!saved.success)throw Error("write failed");
    return receipt(201,lang,m,true);
  }catch{console.error(JSON.stringify({event:"inquiry_unavailable"}));return receipt(503,lang,m,false)}
}
export default {async fetch(req,env){
  const u=new URL(req.url);
  if(u.pathname==="/api/inquiries")return receive(req,env);
  if(!["GET","HEAD"].includes(req.method))return new Response(null,{status:405,headers:{Allow:"GET, HEAD"}});
  // Only serve known public Hugo paths, never arbitrary repository files or user-provided origins.
  let path;try{path=decodeURIComponent(u.pathname)}catch{return new Response("Not found",{status:404})}
  if(!/^\/(?:[\w.-]+\/)*[\w.-]*$/.test(path)||path.split("/").some(x=>x.startsWith(".")))return new Response("Not found",{status:404});
  if(!path.endsWith("/")&&!path.split("/").at(-1).includes(".")){u.pathname+="/";return Response.redirect(u.href,308)}
  const file=path.endsWith("/")?path+"index.html":path;
  if(!PUBLIC_FILES.has(file))return new Response(await errorBody(req.method,path),{status:404,headers:{"Content-Type":"text/html; charset=utf-8","X-Content-Type-Options":"nosniff"}});
  try {
    const headers=new Headers(); if(req.headers.has("If-None-Match"))headers.set("If-None-Match",req.headers.get("If-None-Match"));
    const upstream=await fetch(CORP+ASSET_ROOT+file,{method:req.method,headers,redirect:"manual"});
    // GitHub Pages may permanently canonicalize index.html to the directory.
    let res=upstream;
    if([301,302,307,308].includes(res.status)&&file.endsWith("/index.html"))res=await fetch(CORP+ASSET_ROOT+file.slice(0,-10),{method:req.method,headers,redirect:"manual"});
    if(!(res.ok||res.status===304))return new Response("Publication temporarily unavailable",{status:503,headers:noStore});
    const out=new Headers();for(const h of ["Content-Type","ETag","Last-Modified"])if(res.headers.has(h))out.set(h,res.headers.get(h));
    out.set("Cache-Control",/\.min\.[0-9a-f]{20,}\./.test(file)?"public,max-age=31536000,immutable":"public,max-age=120");out.set("X-Content-Type-Options","nosniff");
    return new Response(res.body,{status:res.status,headers:out});
  }catch{return new Response("Publication temporarily unavailable",{status:503,headers:noStore})}
}};
async function errorBody(method,path){if(method==="HEAD")return null;const es=path.startsWith("/es/");return '<!doctype html><html lang="'+(es?'es':'en')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>404 · Glezper Media</title><main><h1>'+(es?'Página no encontrada':'Page not found')+'</h1><a href="'+(es?'/es/':'/')+'">Glezper Media</a></main></html>'}
// Release helper injects the generated public allowlist as a separate ES module.
import publicPaths from "./public-files.mjs";
const PUBLIC_FILES = new Set(publicPaths);

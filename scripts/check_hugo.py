"""Check both released Hugo trees, with no external dependencies or email traffic."""
import sys, json, re, os, subprocess, tempfile
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, urljoin, unquote
from xml.etree import ElementTree as ET

class Page(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.tags=[];self.feed(text)
    def handle_starttag(self,t,a): self.tags.append((t,dict(a)))
    def select(self,t,**kw): return [v for tag,v in self.tags if tag==t and all(v.get(k)==x for k,x in kw.items())]

if len(sys.argv)==2:  # Existing GitHub review workflow passes only its corporate output.
    with tempfile.TemporaryDirectory(prefix="glezper-publisher-review-") as out:
        subprocess.run([os.environ.get("HUGO","hugo"),"--source",str(Path(__file__).resolve().parents[1]/"hugo"),"--config","publisher.toml","--minify","--destination",out],check=True)
        subprocess.run([sys.executable,__file__,sys.argv[1],out],check=True)
    raise SystemExit
corp,press=map(Path,sys.argv[1:3])
sites={"glezper.com":corp,"media.glezper.com":press}
routes=[["","services","services/strategy","services/copywriting","services/media-planning","services/advertising","concepta","business","agencies","about","contact","thanks","referrals"],["","publications","valor","agaynda","advertise","about","contact","thanks"]]
checks=0
def assert_link(url,base):
    u=urlsplit(urljoin(base,url))
    if u.hostname not in sites: return
    if u.path=="/api/inquiries": return
    root=sites[u.hostname]
    path=root/unquote(u.path).lstrip("/")
    if path.is_dir():path=path/"index.html"
    assert path.is_file(),(base,url,"not built")
    if u.fragment and path.suffix==".html":
        doc=Page(path.read_text());assert any(v.get("id")==unquote(u.fragment) for t,v in doc.tags),(base,url,"missing fragment")
for idx,(host,root) in enumerate(sites.items()):
    for lang in ("","es/"):
        for route in routes[idx]:
            rel=lang+(route+"/" if route else "")
            s=(root/rel/"index.html").read_text(); p=Page(s)
            base="https://"+host+"/"+rel
            assert len(p.select("h1"))==1,base
            assert [v["href"] for v in p.select("link",rel="canonical")]==[base],base
            for locale,prefix in (("en-US",""),("es-PR","es/")):
                assert p.select("link",hreflang=locale)[0]["href"]=="https://"+host+"/"+prefix+(route+"/" if route else ""),base
            assert p.select("meta",property="og:url")[0]["content"]==base,base
            for k in ("title","description","image"):
                assert p.select("meta",property="og:"+k)[0]["content"],base
                assert p.select("meta",name="twitter:"+k)[0]["content"],base
            assert len(p.select("meta",name="description")[0]["content"])>25,base
            for t,v in p.tags:
                if t in ("link","a") and v.get("href"): assert_link(v["href"],base)
                if t in ("script","img") and v.get("src"): assert_link(v["src"],base)
                if t=="img": assert "alt" in v,base
            if route=="contact":
                form=p.select("form",method="post"); assert len(form)==1 and form[0]["action"]=="https://media.glezper.com/api/inquiries",base
                assert not p.select("button",type="submit")[0].get("disabled"),base
                assert p.select("textarea",name="message") and p.select("input",name="consent"),base
            if not(idx==0 and route=="about"):
                copy=s
                if idx==0 and route=="concepta":
                    # A named academic degree is not an advertised practice.
                    copy=copy.replace("Public Relations and Integrated Communications","").replace("Relaciones Públicas y Comunicaciones Integradas","")
                assert not re.search(r'public relations|relaciones p[uú]blicas',copy,re.I),base
            assert not re.search(r'mediavision|1,750|1.750|1750 consulting|three practices|tres pr[aá]cticas',s,re.I),base
            checks+=1
        index=json.loads((root/lang/"index.json").read_text())
        assert index and not any("Mediavision" in str(r) for r in index)
        assert not any(r.get("permalink","").startswith("/publisher-dist/") for r in index)
    for f in root.rglob("*.xml"):ET.parse(f)
    assert not list(root.rglob("*.pdf"))
assert (corp/"CNAME").read_text().strip()=="glezper.com"
for legacy,target in {"360/":"https://glezper.com/services/","es/360/":"https://glezper.com/es/services/","media/":"https://media.glezper.com/","es/media/":"https://media.glezper.com/es/","glezper-360deg.html":"https://glezper.com/services/","glezper-media.html":"https://media.glezper.com/","glezper-business.html":"https://glezper.com/business/","hecho-para-quienes-hacen-negocios.html":"https://glezper.com/es/"}.items():
    f=corp/(legacy+"index.html" if legacy.endswith("/") else legacy)
    p=Page(f.read_text());assert p.select("link",rel="canonical")[0]["href"]==target,(legacy,target)
print(f"PASS: {checks} English/Spanish destinations, metadata, alternates, forms, internal links/assets, anchors, XML, aliases and public-content guardrails.")

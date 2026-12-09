"""Build and validate both sites. Pass --publish-tree to stage the existing Pages root."""
import argparse,json,os,shutil,subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(); parser.add_argument("--publish-tree",action="store_true"); args=parser.parse_args()
exe=os.environ.get("HUGO","hugo")
with TemporaryDirectory(prefix="glezper-build-") as td:
    out=Path(td); sites=[]
    for name,conf in (("corp","hugo.toml"),("press","publisher.toml")):
        dest=out/name
        subprocess.run([exe,"--source",str(root/"hugo"),"--config",conf,"--minify","--destination",str(dest)],check=True)
        if name=="corp":
            # Keep the two public Publii feed addresses useful to existing subscribers.
            shutil.copyfile(dest/"index.xml",dest/"feed.xml")
            from xml.etree import ElementTree as ET
            items=ET.parse(dest/"index.xml").findall("./channel/item")
            feed={"version":"https://jsonfeed.org/version/1.1","title":"Glezper 360°",
                  "home_page_url":"https://glezper.com/","feed_url":"https://glezper.com/feed.json",
                  "description":"Independent communications and media consulting in Puerto Rico.",
                  "items":[{"id":i.findtext("link"),"url":i.findtext("link"),"title":i.findtext("title"),"content_html":i.findtext("description") or ""} for i in items]}
            (dest/"feed.json").write_text(json.dumps(feed,ensure_ascii=False,indent=2)+"\n")
        sites.append(dest)
    subprocess.run(["python3",str(root/"scripts/check_hugo.py"),*map(str,sites)],check=True)
    if args.publish_tree:
        # Overlay only generated files. Never recursively delete the repo root or its source directories.
        for build,dest in zip(sites,(root,root/"publisher-dist")):
            shutil.copytree(build,dest,dirs_exist_ok=True)
        allowed=sorted("/"+p.relative_to(sites[1]).as_posix() for p in sites[1].rglob("*") if p.is_file())
        (root/"ops/public-files.mjs").write_text("export default "+json.dumps(allowed,indent=2)+";\n")

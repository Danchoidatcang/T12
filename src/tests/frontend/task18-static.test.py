"""Static checks. Run with standard Python 3 (no dependencies)."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import re

root=Path(__file__).resolve().parents[2]/"public"

class Parser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids=set()
        self.refs=[]
        self.labels=[]
        self.duplicates=[]
        self.scripts=[]
        self.inputs=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if a.get("id"):
            if a["id"] in self.ids: self.duplicates.append(a["id"])
            self.ids.add(a["id"])
        for key in ("href","src","aria-describedby"):
            if a.get(key):
                self.refs.append((key,a[key]))
        if tag=="label" and a.get("for"):
            self.labels.append(a["for"])
        if tag=="script": self.scripts.append(a.get("src"))
        if tag in ("input","textarea"): self.inputs.append(a.get("id"))

def main():
    pages=list(root.rglob("*.html"))
    assert len(pages)==17
    for f in pages:
        parser=Parser(); text=f.read_text(encoding="utf-8"); parser.feed(text)
        assert not parser.duplicates,(f,parser.duplicates)
        assert all(x in parser.ids for x in parser.labels),(f,"label")
        assert all(x in parser.labels for x in parser.inputs if x),(f,"input missing label")
        assert parser.scripts==["/js/app.js"],f
        assert "preview.js" not in text and "data-demo-form" not in text and "TEST-MEMBER-" not in text and "Design Workshop" not in text,f
        for kind,ref in parser.refs:
            if kind=="aria-describedby":
                assert all(x in parser.ids for x in ref.split()),(f,ref)
                continue
            if ref.startswith("#"):
                assert ref in ("#logout",) or ref[1:] in parser.ids,(f,ref)
                continue
            u=urlsplit(ref)
            assert not u.netloc and ref.startswith("/"),(f,ref)
            assert (root/u.path.lstrip("/")).is_file(),(f,ref)
    css=root/"css/clubhub.css"
    for ref in re.findall(r'url\(["\']?([^"\')]+)',css.read_text()):
        assert (css.parent/ref).resolve().is_file(), ref
    assert not (root/"js/preview.js").exists()
    assert not list(root.glob("member-*.html"))
    assert not list(root.glob("board-*.html"))
    print("PASS: 17 production pages, links, assets, script references, input labels and ID references.")

if __name__=="__main__":
    main()

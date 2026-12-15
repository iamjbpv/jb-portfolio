"""Shorten very long file names in an exported demo (Windows and git reject paths over 260 characters).

Usage: python scripts/shorten_names.py <demo_dir>
"""
import os
import re
import sys
from pathlib import Path
from urllib.parse import quote
out = Path(sys.argv[1])
ren = {}
for f in sorted(out.rglob("*")):
    if f.is_file() and len(f.name)>90:
        m=re.search(r"(-\d+x\d+)?(\.\w+)$",f.name); new=f.name[:48].rstrip("-_")+"-"+format(sum(map(ord,f.name[:m.start()])),"x")+(m[1] or "")+m[2]
        assert new not in ren.values() and not (f.parent/new).exists(),new
        ren[f.name]=new
        p="\\\\?\\"+str(f.resolve()); os.rename(p,"\\\\?\\"+str((f.parent/new).resolve()))
n=0
for f in out.rglob("*"):
    if f.suffix in (".html",".css",".js"):
        t=f.read_bytes().decode("utf-8","surrogateescape"); u=t
        for a,b in ren.items(): u=u.replace(a,b).replace(quote(a),b)
        if u!=t: f.write_bytes(u.encode("utf-8","surrogateescape")); n+=1
print(len(ren),"renamed;",n,"pages updated"); [print(" ",b) for b in ren.values()]

# Replace pieces by id across collection batch files: python3 tools/replace-pieces.py <collection dir> <replacements.json>
import json,glob,sys
d,rep=sys.argv[1],sys.argv[2]
R={p['id']:p for p in json.load(open(rep))}
done=set()
for F in sorted(glob.glob(d+'/batch-*.json')):
  a=json.load(open(F)); ch=False
  for i,p in enumerate(a):
    if p['id'] in R: a[i]=R[p['id']]; ch=True; done.add(p['id'])
  if ch: json.dump(a,open(F,'w'),indent=1,ensure_ascii=False)
print('replaced',len(done),'missing',sorted(set(R)-done))

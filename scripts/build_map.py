import osmium,sys,json,math,collections
D={'trunk','primary','secondary','tertiary','residential','unclassified','living_street','tertiary_link','secondary_link','primary_link','trunk_link'}
X={'motorway','motorway_link'}
WANT=['Union Square','Civic Center Plaza','Yerba Buena Gardens','Victoria Manalo Draves Park','San Francisco City Hall','San Francisco Museum of Modern Art','Asian Art Museum','San Francisco Public Library','Moscone Center','Chinatown Gate','Grace Cathedral','Powell Street']
ways=[];fw=[];parks=[];spots=[];use=collections.Counter()
def pts(w): return [(n.ref,n.lon,n.lat) for n in w.nodes if n.location.valid()]
class H(osmium.SimpleHandler):
    def node(s,n):
        nm=n.tags.get('name','')
        if any(k.lower() in nm.lower() for k in WANT): spots.append(('n',nm,n.location.lon,n.location.lat))
    def way(s,w):
        t=w.tags;h=t.get('highway');p=pts(w)
        if len(p)<2:return
        nm=t.get('name','')
        if not h and any(k.lower() in nm.lower() for k in WANT): spots.append(('w',nm,sum(q[1] for q in p)/len(p),sum(q[2] for q in p)/len(p)))
        if t.get('leisure') in('park','garden') and len(p)>3: parks.append([(q[1],q[2]) for q in p])
        if h in D:
            o=t.get('oneway'); 
            if t.get('junction')=='roundabout':o='yes'
            if o=='-1':p=p[::-1];o='yes'
            ways.append((h,nm,o in('yes','1','true'),p))
            for q in p: use[q[0]]+=1
            use[p[0][0]]+=1;use[p[-1][0]]+=1
        elif h in X: fw.append([(q[1],q[2]) for q in p])
H().apply_file(sys.argv[1],locations=True)
def dist(a,b):
    k=math.cos(math.radians(37.78));return 111320*math.hypot((a[0]-b[0])*k,a[1]-b[1])
E=[];pos={}
for h,nm,one,p in ways:
    cur=[p[0]]
    for q in p[1:]:
        cur.append(q)
        if use[q[0]]>1:
            E.append([cur[0][0],cur[-1][0],one,h,nm,[(c[1],c[2]) for c in cur]]);cur=[q]
for a,b,o,h,n,g in E: pos[a]=g[0];pos[b]=g[-1]
f=collections.defaultdict(list);r=collections.defaultdict(list)
for a,b,o,*_ in E:
    f[a].append(b);r[b].append(a)
    if not o:f[b].append(a);r[a].append(b)
def reach(g,s):
    S={s};st=[s]
    while st:
        for v in g[st.pop()]:
            if v not in S:S.add(v);st.append(v)
    return S
best=set();left=set(pos)
while left:
    s=next(iter(left));c=reach(f,s)&reach(r,s);left-=c
    if len(c)>len(best):best=c
ids={n:i for i,n in enumerate(sorted(best))}
R=lambda p:[round(p[0],5),round(p[1],5)]
rank={'trunk':3,'primary':3,'secondary':2,'tertiary':2}
out={'nodes':[R(pos[n]) for n in sorted(best)],
 'edges':[{'a':ids[a],'b':ids[b],'one':int(o),'m':round(sum(dist(g[i],g[i+1]) for i in range(len(g)-1)),1),'w':rank.get(h,1),'n':n,'g':[R(p) for p in g]} for a,b,o,h,n,g in E if a in best and b in best],
 'extra':[[R(p) for p in e[5]] for e in E if not(e[0] in best and e[1] in best)],
 'freeway':[[R(p) for p in g] for g in fw],'parks':[[R(p) for p in g] for g in parks]}
json.dump(out,open(sys.argv[2],'w'),separators=(',',':'))
print(len(pos),len(best),len(out['edges']),len(out['extra']))
for s in spots:print(s)

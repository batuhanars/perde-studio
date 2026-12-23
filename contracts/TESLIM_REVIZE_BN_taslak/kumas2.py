import math
src=open('opts.py',encoding='utf-8').read(); exec(src[:src.index("A=[('Jaluzi'")])
FE='#3E4A8A'
def quad(a,b,c,t): return (1-t)**2*a+2*t*(1-t)*b+t*t*c
def inner(w,h,tied):
    "yukseklik orani -> dis kenardan ic kenara uzaklik"
    if not tied: return [(0,w),(h,w)]
    wa,bo=tied; g=.62; o=[]
    for i in range(21): t=i/20; o.append((quad(0,h*.35,h*g,t),quad(w,w,wa,t)))
    for i in range(1,21): t=i/20; o.append((quad(h*g,h*.8,h,t),quad(wa,wa,bo,t)))
    return o
def edge(x,y,w,side,pts,f): return [((x+d*f) if side=='left' else (x+w-d*f),y+yy) for yy,d in pts]
def pg(p,**k): return '<polygon points="'+' '.join(f'{a:.2f},{b:.2f}' for a,b in p)+'" '+' '.join(f'{a.replace("_","-")}="{v}"' for a,v in k.items())+'/>'
WT=[1,.82,1.14,.92,1.08,.86]
def cloth(x,y,w,h,side,tied,c,folds,alpha=1,deep=1.0,band=False):
    pts=inner(w,h,tied); ws=[WT[i%6] for i in range(folds)]; tot=sum(ws); f=0; o=''; dark=lum(c)<.25; K=8
    for wt in ws:
        for k in range(K):
            a=f+wt/tot*k/K; b=f+wt/tot*(k+1)/K+.004; s=math.sin((k+.5)/K*math.pi*2+.5)
            col=mix(c,'#FFFFFF',(.30 if dark else .42)*s*deep) if s>0 else mix(c,'#000000',(.45 if dark else .26)*-s*deep)
            o+=pg(edge(x,y,w,side,pts,a)+edge(x,y,w,side,pts,min(b,1))[::-1],fill=col)
        f+=wt/tot
    if band and tied:
        q=x if side=='left' else x+w-tied[0]-1; o+=f'<rect x="{q-1}" y="{y+h*.62-4}" width="{tied[0]+3}" height="8" rx="3" fill="{mix(c,"#000000",.35)}"/>'
    out=edge(x,y,w,side,pts,0)+edge(x,y,w,side,pts,1)[::-1]
    return f'<g opacity="{alpha}">{o}</g>'+pg(out,fill='none',stroke=mix(c,'#000000',.45),stroke_width=.9,opacity=.8)
def oldcloth(x,y,w,h,side,tied,c,folds,op,st,fo):
    pts=inner(w,h,tied); o=pg(edge(x,y,w,side,pts,0)+edge(x,y,w,side,pts,1)[::-1],fill=c)
    for i in range(folds): o+=poly(edge(x,y,w,side,pts,(i+1)/(folds+1)),st,1).replace('<polyline',f'<polyline opacity="{fo}"')
    return f'<g opacity="{op}">{o}'+pg(edge(x,y,w,side,pts,0)+edge(x,y,w,side,pts,1)[::-1],fill='none',stroke=st,stroke_width=1.5)+'</g>'
W0,H0=196,196
OLDG=False
def win(x,y): 
    o=R(x,y,W0,H0,'#FFFFFF')
    if OLDG:
        o=R(x,y,W0,H0,'#FFFFFF')
        for q in (18,102): o+=R(x+q,y+16,76,H0-34,'#F1F4F4',stroke='#101E1A',stroke_width=1.6)
    else:
        for q,k in ((0,16),(92,12),(180,16)): o+=R(x+q,y,k,H0,'#E6EBEB')
    for q in (16,92,104,180): o+=L(x+q,y,x+q,y+7,'#101E1A',2.2)
    return o
def fr(x,y): return R(x,y,W0,H0,'none',stroke='#101E1A',stroke_width=2.2)
def scene(k,new,x,y,fc,gc):
    global OLDG; OLDG=not new
    o=win(x,y); fw=W0*.25; FC=fc or '#EEF0F9'; GC=gc or '#E2E9E9'
    if k==1:
        for q in (22,106): o+=((stor(x+q,y+26,68,120) if new else other('Stor',x+q,y+26,68,120))+frame(x+q,y+26,68,120))
    if k==2: o+=cloth(x,y,W0,H0,'left',None,GC,7,1,.45) if new else R(x,y,W0,H0,GC)
    if k in(0,1,2):
        o+=cloth(x,y,W0,H0,'left',None,'#FFFFFF',15,.5,.75) if new else R(x,y,W0,H0,'#F6F8F8',opacity=.5)+''.join(L(x+i*16,y,x+i*16,y+H0,'#C6D0D1',1,.6) for i in range(1,13))
    if k==3:
        for s in('left','right'):
            q=x if s=='left' else x+W0/2; t=(W0*.3*.5+14,W0*.42*.5+14)
            o+=cloth(q,y,W0/2,H0,s,t,'#FFFFFF',9,.72,.8,True) if new else oldcloth(q,y,W0/2,H0,s,t,'#F6F8F8',6,1,'#7C8B8D',.6)
    if k in(0,1):
        for s in('left','right'):
            q=x if s=='left' else x+W0-fw; t=(fw*.34,fw*.72) if k==1 else None
            o+=cloth(q,y,fw,H0,s,t,FC,4 if not t else 4,1,1,True) if new else oldcloth(q,y,fw,H0,s,t,FC,4,.75,FE,.45)
    return o+fr(x,y)
def lb(cx,cy,t): return R(cx-24,cy-9,48,15,'#FFFFFF',rx=3,opacity=.86)+f'<text x="{cx}" y="{cy+2.5}" font-size="9.5" letter-spacing="1" text-anchor="middle" fill="#3E5250" font-weight="700">{t}</text>'
cols=[('Tül + düz fon','' ),('Tül + bağlı fon + stor',''),('Tül + güneşlik',''),('Bağlı tül','')]
s=T(24,32,'Kumaş perdeler: bugünkü PDF ve cam kutusuz yeni hali',20,700)
for r,(n,new,fc,gc) in enumerate((('Bugün (PDF)',0,None,None),('Yeni, renksiz',1,None,None),('Yeni, renkli',1,'#7A3E48','#D8C3A0'))):
    y=84+r*224; s+=T(24,y+100,n,15,700)
    for i,(t,_) in enumerate(cols):
        x=150+i*222
        if r==0: s+=T(x+98,66,t,14,700,'#101E1A','middle')
        s+=scene(i,new,x,y,fc,gc)
        if i<2: s+=lb(x+98,y+12 if i==1 else y+98,'TÜL')+lb(x+25,y+34,'FON')+lb(x+171,y+34,'FON')
        elif i==2: s+=lb(x+98,y+98,'TÜL')+lb(x+98,y+118,'GÜNEŞ')
        else: s+=lb(x+98,y+34,'TÜL')
page('kumas2',1050,770,s)

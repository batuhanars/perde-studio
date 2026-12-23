exec(open('make.py',encoding='utf-8').read().split("rows=[('now'")[0])
def G(stops,vert=True):
    uid[0]+=1; g=f'k{uid[0]}'
    return g,f'<linearGradient id="{g}" x1="0" y1="0" x2="{0 if vert else 1}" y2="{1 if vert else 0}">'+''.join(f'<stop offset="{a}" stop-color="{c}" stop-opacity="{o}"/>' for a,c,o in stops)+'</linearGradient>'
def gr(x,y,w,h,stops,vert=True):
    g,d=G(stops,vert); return d+R(x,y,w,h,f'url(#{g})')
def tones(c):
    dark=lum(c)<.25
    return dark, mix(c,'#FFFFFF',.35 if dark else .75), mix(c,'#000000',.5 if dark else .3)
def bar(x,y,w,h,c): return gr(x,y,w,h,[(0,mix(c,'#FFFFFF',.4),1),(1,mix(c,'#000000',.35),1)])
def under(x,y,w,h=9,o=.32): return gr(x,y,w,h,[(0,'#000000',o),(1,'#000000',0)])
def draw(t,x,y,w,h,col=None):
    c=col or BASE; dark,hi,lo=tones(c)
    if t=='jaluzi':
        n=max(4,round((h-14)/PITCH)); p=(h-14)/n; o=R(x,y,w,h,'#DCE8EF')
        for i in range(n):
            a=y+8+i*p; o+=gr(x,a,w,p*.8,[(0,hi,1),(.35,c,1),(1,lo,1)])+L(x,a+p*.8,x+w,a+p*.8,mix(c,'#000000',.55),.5,.8)
        for q in cords(w):
            for d in(-1.5,1.5): o+=L(x+w*q+d,y+8,x+w*q+d,y+h-6,mix(c,'#FFFFFF' if dark else '#000000',.45),.6,.9)
        return o+under(x,y+8,w,7)+bar(x,y,w,8,c)+bar(x,y+h-6,w,6,c)
    if t=='stor':
        o=R(x,y,w,h,c)+gr(x,y,w,h,[(0,'#FFFFFF',.10 if dark else .5),(.5,'#FFFFFF',0),(1,'#000000',.07)],False)
        o+=under(x,y+11,w,14)+gr(x,y,w,11,[(0,lo,1),(.35,hi,1),(.6,c,1),(1,lo,1)])+under(x,y+h-9,w,3,.25)+bar(x,y+h-6,w,6,c)
        return o
    if t=='zebra':
        o=R(x,y,w,h,mix(c,'#FFFFFF',.72) if not dark else mix(c,'#FFFFFF',.55)); n=6; p=(h-17)/n
        solid=mix(c,NAVY,.38) if not col else c; _,sh,sl=tones(solid)
        for i in range(n):
            a=y+11+i*p
            for k in range(1,int(p*.45/2)+1): o+=L(x,a+k*2,x+w,a+k*2,solid,.5,.28)
            o+=gr(x,a+p*.46,w,p*.54,[(0,mix(solid,'#FFFFFF',.14),1),(.5,solid,1),(1,mix(solid,'#000000',.16),1)])
        return o+under(x,y+11,w,8)+bar(x,y,w,11,c)+bar(x,y+h-6,w,6,c)
    if t=='plise':
        n=max(6,round((h-8)/7)); p=(h-8)/n; o=''
        for i in range(n):
            a=y+4+i*p; o+=gr(x,a,w,p,[(0,mix(c,'#000000',.45 if dark else .2),1),(.5,mix(c,'#FFFFFF',.22 if dark else .65),1),(.52,c,1),(1,mix(c,'#000000',.45 if dark else .2),1)])
        for q in ((.5,) if w<60 else (.22,.78)): o+=L(x+w*q,y+4,x+w*q,y+h-4,mix(c,'#FFFFFF' if dark else '#000000',.4),.6,.7)
        prof='#9AA7A9'
        return o+bar(x,y,w,4,prof)+bar(x,y+h-4,w,4,prof)
    if t=='katlama':
        o=''; hs=[h*.21]*4+[h*.16/3]*3; a=y
        for i,k in enumerate(hs):
            o+=gr(x,a,w,k,[(0,hi if i else c,1),(.18,c,1),(.6,c,1),(1,lo,1)])
            a+=k
            if i<6: o+=L(x,a,x+w,a,mix(c,'#FFFFFF' if dark else '#000000',.5),.8,.8)
        return o
OLD={'stor':'Stor','zebra':'Zebra','katlama':'Katlama'}
src=open('make.py',encoding='utf-8').read(); exec(src[src.index('def other'):src.index("s=T(24,32,'Etiketi")])
def today(t,x,y,w,h):
    if t=='jaluzi': return slats('now',x,y,w,h,None)+frame(x,y,w,h)
    if t=='plise':
        o=f'<clipPath id="pc"><rect x="{x}" y="{y}" width="{w}" height="{h}"/></clipPath>'+R(x,y,w,h,'#F4F7F7')+'<g clip-path="url(#pc)">'
        q=-h
        while q<w+h: o+=L(x+q,y,x+q+h,y+h,'#E2E9E9',5); q+=14
        return o+'</g>'+R(x,y,w,h,'none',stroke='#8A9A9B',stroke_width=2)
    return other(OLD[t],x,y,w,h)
frame=lambda x,y,w,h:R(x,y,w,h,'none',stroke=NAVY,stroke_width=2)
T=lambda x,y,s,z=13,wt=500,f='#101E1A',a='start':f'<text x="{x}" y="{y}" font-size="{z}" font-weight="{wt}" fill="{f}" text-anchor="{a}">{s}</text>'
types=[('jaluzi','Jaluzi'),('stor','Stor'),('zebra','Zebra'),('plise','Plise'),('katlama','Katlama')]
s=T(24,32,'Gerçekçi tarz: beş mekanik perde yan yana',20,700)
for i,(t,n) in enumerate(types): s+=T(230+i*150,66,n,14,700,'#101E1A','middle')
for r,(n,c) in enumerate((('Bugün',0),('Yeni, renksiz',None),('Yeni, bej','#D8C3A0'),('Yeni, siyah','#1B1D20'))):
    y=82+r*184; s+=T(24,y+82,n,15,700)
    for i,(t,_) in enumerate(types): s+=(today(t,170+i*150,y,120,160) if c==0 else draw(t,170+i*150,y,120,160,c)+frame(170+i*150,y,120,160))
page=lambda name,W,H,s:open(f'{name}.html','w',encoding='utf-8').write(f'<meta charset=utf-8><style>body{{margin:0;background:#F7F9F9}}svg{{display:block;font-family:Barlow,"Segoe UI",sans-serif}}</style><svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}">{s}</svg>')
page('set',930,830,s)

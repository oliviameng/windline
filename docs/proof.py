"""Optional editorial proof. Feed the default replay on stdin."""
import json
import sys
from datetime import datetime
import matplotlib.pyplot as plt

rows = [json.loads(line) for line in sys.stdin]
bg, paper, cyan, amber, muted = '#10181d','#f2f0e7','#70dcdf','#ffb16a','#9caeb5'
fig = plt.figure(figsize=(14,8),facecolor=bg)
def label(x,y,t,size=11,color=paper,font='DejaVu Sans Mono',**kwargs):
    fig.text(x,y,t,fontsize=size,color=color,fontfamily=font,**kwargs)

label(.055,.925,'W I N D L I N E',14,weight='bold')
label(.945,.925,'REPLAY    /    27–30 DEC 2026    /    UTC',11,cyan,ha='right')
label(.05,.782,'The wind at the water’s edge',49,paper,'DejaVu Serif')
label(.055,.716,'Three days of observations off San Francisco and at the airport.',17,muted,'DejaVu Sans')
start = datetime.fromisoformat('2026-12-27T02:30:00Z')
for y,station,source,title,note in [(.43,'46026','NDBC','Pacific Ocean','46026  /  4.1 m sensor'),(.165,'KSFO','AWC','San Francisco Intl.','KSFO  /  height unknown')]:
    ax = fig.add_axes([.28,y,.665,.205],facecolor=bg)
    label(.055,y+.13,title,18,paper,'DejaVu Serif')
    label(.055,y+.085,note,10,muted)
    part = [r for r in rows if r['stationId']==station and r['provider']==source]
    for key,color in [('windSpeedMps',cyan),('gustMps',amber)]:
        points = [((datetime.fromisoformat(r['observedAt'])-start).total_seconds()/3600,r[key])
                  for r in part if r[key] is not None]
        x,v = zip(*points)
        if key=='windSpeedMps':
            ax.vlines(x,0,v,color=color,lw=.65,alpha=.65)
        ax.scatter(x,v,s=6 if station=='46026' else 15,color=color,linewidths=0,zorder=3)
    ax.set(xlim=(0,72),ylim=(0,30),yticks=[0,10,20,30],xticks=[0,24,48,72])
    ax.set_xticklabels(['27 Dec   02:30','28 Dec','29 Dec','30 Dec   02:30'] if station=='KSFO' else [])
    ax.tick_params(colors=muted,length=0,pad=8,labelsize=10)
    ax.grid(color='#304047',linewidth=.65)
    ax.spines[:].set_visible(False)
label(.055,.065,'●  Wind speed',12,cyan,'DejaVu Sans')
label(.19,.065,'●  Gust',12,amber,'DejaVu Sans')
label(.28,.065,'m/s',11,muted)
label(.945,.065,'NOAA NDBC  +  AWC     /     Gaps left open     /     Sensor exposures differ',10,muted,ha='right')
fig.savefig('docs/editorial.png',dpi=135)

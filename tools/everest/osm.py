import xml.etree.ElementTree as ET
from rasterio.warp import transform
r=ET.parse('data/osm.xml').getroot()
N={n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in r.iter('node')}
import json
for n in r.iter('node'):
    t={x.get('k'):x.get('v') for x in n.findall('tag')}
    nm=t.get('name:en') or t.get('name')
    if nm: 
        x,y=transform('EPSG:4326','EPSG:32645',[N[n.get('id')][0]],[N[n.get('id')][1]]); print('N',nm,t.get('ele'),t.get('natural') or t.get('tourism') or t.get('place'),int(x[0]),int(y[0]))
W={}
for w in r.iter('way'):
    t={x.get('k'):x.get('v') for x in w.findall('tag')}
    if 'highway' in t or 'climbing' in str(t) or 'route' in t or 'piste:type' in t:
        p=[N[k.get('ref')] for k in w.findall('nd') if k.get('ref') in N]
        x,y=transform('EPSG:4326','EPSG:32645',[a[0] for a in p],[a[1] for a in p])
        W[w.get('id')]=dict(t=t,p=[[round(a),round(b)] for a,b in zip(x,y)])
        print('W',w.get('id'),t.get('name'),t.get('highway'),t.get('sac_scale'),len(p),[int(x[0]),int(y[0])],[int(x[-1]),int(y[-1])])
json.dump(W,open('data/ways.json','w'))

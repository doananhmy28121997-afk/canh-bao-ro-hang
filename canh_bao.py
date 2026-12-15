#!/usr/bin/env python3
"""Canh rổ hàng batdongsanphanthiet.vn: quét nhẹ (chỉ ô bản đồ), so với lần trước, có biến động thì nhắn Telegram.
Biến môi trường: TELEGRAM_TOKEN, TELEGRAM_CHAT_ID (thiếu thì chỉ in ra)."""
import json,re,os,urllib.request,urllib.parse,datetime,concurrent.futures as cf,mercantile,mapbox_vector_tile as mvt
B='https://batdongsanphanthiet.vn';UA={'User-Agent':'Mozilla/5.0'}
STATE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'trang_thai.json')
def get(u):
  for i in range(3):
    try:return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60).read()
    except Exception as e:
      if getattr(e,'code',0)==404:return None
      err=e
  raise err
h=get(B+'/cms/my').decode()
P=json.loads(re.search(r'data-page="app"\s+type="application/json">(.*?)</script>',h,re.S).group(1))['props']
ST={s['id']:s['name'] for s in P['styles']};src=P['sources'][0]
def feats(t):
  d=get(f"{B}/api/v1/public/map/tiles/{src['id']}/{src['version']}/{t.z}/{t.x}/{t.y}.mvt")
  o={}
  if d:
    for L in mvt.decode(d).values():
      for f in L['features']:o[str(f['properties']['feature_id'])]=f['properties']
  return t,o
with cf.ThreadPoolExecutor(16) as ex:
  z12=[t for t,o in ex.map(feats,mercantile.tiles(107.4,10.4,108.8,11.5,12)) if o]
  F={}
  for t,o in ex.map(feats,[c for t in z12 for c in mercantile.children(t,zoom=14)]):F.update(o)
if not F:raise SystemExit('0 tin, bỏ qua')
moi={k:{'ma':f.get('property_code') or k,'tt':ST.get(f.get('style_id'),''),'mo':(f.get('description') or '').strip()} for k,f in F.items()}
cu=json.load(open(STATE)) if os.path.exists(STATE) else None
dong=[]
if cu is not None:
  for k,r in moi.items():
    o=cu.get(k)
    if not o:dong.append(f"🆕 {r['ma']} mới: {r['mo'][:80]}")
    elif o['tt']!=r['tt']:dong.append(f"🔁 {r['ma']}: {o['tt']} → {r['tt']}")
    elif o['mo']!=r['mo']:dong.append(f"✏️ {r['ma']}: {o['mo'][:60]} → {r['mo'][:60]}")
  for k in set(cu)-set(moi):dong.append(f"❌ {cu[k]['ma']} gỡ khỏi bản đồ")
json.dump(moi,open(STATE,'w'),ensure_ascii=False,indent=0,sort_keys=True)
print(len(moi),'tin |',len(dong) if cu is not None else 'lần đầu','biến động')
if dong:
  gio=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=7))).strftime('%H:%M %d/%m')
  msg=f"Rổ hàng {gio}: {len(dong)} biến động\n"+'\n'.join(dong[:40])+(f"\n… và {len(dong)-40} tin nữa" if len(dong)>40 else '')
  print(msg)
  tk,chat=os.environ.get('TELEGRAM_TOKEN'),os.environ.get('TELEGRAM_CHAT_ID')
  if tk and not chat:  # tự tìm: lấy người vừa nhắn bot gần nhất
    try:
      u=json.loads(urllib.request.urlopen(f"https://api.telegram.org/bot{tk}/getUpdates",timeout=30).read())['result']
      chat=str([x for x in u if x.get('message')][-1]['message']['chat']['id'])
    except Exception:chat=None
  if tk and chat:
    urllib.request.urlopen(f"https://api.telegram.org/bot{tk}/sendMessage",urllib.parse.urlencode({'chat_id':chat,'text':msg}).encode(),timeout=30)

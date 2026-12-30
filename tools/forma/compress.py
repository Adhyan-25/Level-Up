import json,struct,gzip,base64
from pathlib import Path
src=Path('forma.glb').read_bytes()
n=struct.unpack_from('<I',src,12)[0]
doc=json.loads(src[20:20+n])
buf=src[28+n:]
data=bytearray()
lookup={}
for view in doc['bufferViews']:
 a=view.get('byteOffset',0)
 row=buf[a:a+view['byteLength']]
 if row not in lookup:
  lookup[row]=len(data)
  data.extend(row)
  data.extend(bytes(-len(data)%4))
 view['byteOffset']=lookup[row]
doc['buffers'][0]['byteLength']=len(data)
j=json.dumps(doc,separators=(',',':')).encode()
j+=b' '*(-len(j)%4)
glb=struct.pack('<4sIII4s',b'glTF',2,28+len(j)+len(data),len(j),b'JSON')+j+struct.pack('<I4s',len(data),b'BIN\0')+data
print(len(glb),len(gzip.compress(glb)))
Path('packed.js').write_text("export default '"+base64.b64encode(gzip.compress(glb,mtime=0)).decode()+"'")
Path('optimized.glb').write_bytes(glb)

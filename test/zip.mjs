// A small zip writer for the tests, able to make every kind of zip the reader has to cope with.
import zlib from 'node:zlib';
const enc=new TextEncoder();
export function zip(files,{store=false,late=false,zip64=false,locked=false,comment=''}={}){
  const out=[],dir=[];let at=0;const push=b=>{out.push(b);at+=b.length};
  for(const [name,data] of Object.entries(files)){
    const raw=typeof data==='string'?enc.encode(data):data instanceof Uint8Array?data:enc.encode(JSON.stringify(data)), n=enc.encode(name), body=store?raw:zlib.deflateRawSync(raw), crc=zlib.crc32(raw), flags=(late?8:0)|(locked?1:0), start=at;
    const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(zip64?45:20,4);h.writeUInt16LE(flags,6);h.writeUInt16LE(store?0:8,8);if(!late){h.writeUInt32LE(crc,14);h.writeUInt32LE(body.length,18);h.writeUInt32LE(raw.length,22)}h.writeUInt16LE(n.length,26);push(h);push(n);push(body);
    if(late){const d=Buffer.alloc(16);d.writeUInt32LE(0x08074b50,0);d.writeUInt32LE(crc,4);d.writeUInt32LE(body.length,8);d.writeUInt32LE(raw.length,12);push(d)}
    const x=zip64?Buffer.alloc(28):Buffer.alloc(0);if(zip64){x.writeUInt16LE(1,0);x.writeUInt16LE(24,2);x.writeBigUInt64LE(BigInt(raw.length),4);x.writeBigUInt64LE(BigInt(body.length),12);x.writeBigUInt64LE(BigInt(start),20)}
    const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(45,4);c.writeUInt16LE(zip64?45:20,6);c.writeUInt16LE(flags,8);c.writeUInt16LE(store?0:8,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(zip64?0xffffffff:body.length,20);c.writeUInt32LE(zip64?0xffffffff:raw.length,24);c.writeUInt16LE(n.length,28);c.writeUInt16LE(x.length,30);c.writeUInt32LE(zip64?0xffffffff:start,42);dir.push(c,n,x)}
  const cd=Buffer.concat(dir), cdAt=at, count=Object.keys(files).length;push(cd);
  if(zip64){const e=Buffer.alloc(56),l=Buffer.alloc(20),eAt=at;e.writeUInt32LE(0x06064b50,0);e.writeBigUInt64LE(44n,4);e.writeUInt16LE(45,12);e.writeUInt16LE(45,14);e.writeBigUInt64LE(BigInt(count),24);e.writeBigUInt64LE(BigInt(count),32);e.writeBigUInt64LE(BigInt(cd.length),40);e.writeBigUInt64LE(BigInt(cdAt),48);push(e);l.writeUInt32LE(0x07064b50,0);l.writeBigUInt64LE(BigInt(eAt),8);l.writeUInt32LE(1,16);push(l)}
  const t=enc.encode(comment),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(zip64?0xffff:count,8);e.writeUInt16LE(zip64?0xffff:count,10);e.writeUInt32LE(zip64?0xffffffff:cd.length,12);e.writeUInt32LE(zip64?0xffffffff:cdAt,16);e.writeUInt16LE(t.length,20);push(e);push(t);
  return Buffer.concat(out)}

// iOS can preview a .scriptable JSON document as source. Send one JS file in
// a ZIP instead. Files can extract it into the user's Scriptable iCloud folder.
// Build locally so private sales totals never leave the browser during export.
function dalgomInstallZip(name,script){
  if(!/^[a-zA-Z0-9 -]{1,64}$/.test(name)||!script)throw new Error('Tên widget không hợp lệ');
  const encode=new TextEncoder();
  const file=encode.encode(name+'.js'),body=encode.encode(script);
  // PKZIP STORE, one file with no path, no extra fields and no data descriptor.
  const table=new Uint32Array(256);
  for(let i=0;i<256;i++){
    let c=i;
    for(let n=0;n<8;n++)c=c&1?0xedb88320^(c>>>1):c>>>1;
    table[i]=c;
  }
  let crc=0xffffffff;
  for(let i=0;i<body.length;i++)crc=table[(crc^body[i])&255]^(crc>>>8);
  crc=(crc^0xffffffff)>>>0;
  const date=new Date();
  const bytes=new Uint8Array(30+file.length+body.length+46+file.length+22);
  const view=new DataView(bytes.buffer);
  let at=0;
  function u16(value){view.setUint16(at,value,true);at+=2}
  function u32(value){view.setUint32(at,value,true);at+=4}
  function put(value){bytes.set(value,at);at+=value.length}
  function common(){
    u16(20);u16(0x800);u16(0);
    u16(date.getHours()<<11|date.getMinutes()<<5|date.getSeconds()>>1);
    u16((date.getFullYear()-1980)<<9|(date.getMonth()+1)<<5|date.getDate());
    u32(crc);u32(body.length);u32(body.length);u16(file.length);u16(0);
  }
  u32(0x04034b50);common();put(file);put(body);
  const directory=at;
  u32(0x02014b50);u16(20);common();u16(0);u16(0);u16(0);u32(0);u32(0);put(file);
  const length=at-directory;
  u32(0x06054b50);u16(0);u16(0);u16(1);u16(1);u32(length);u32(directory);u16(0);
  return bytes;
}
if(typeof module!=='undefined'&&module.exports)module.exports={dalgomInstallZip};

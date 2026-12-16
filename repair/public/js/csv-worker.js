'use strict';
let ackWaiters=new Map(),nextBatchId=1,cancelled=false;
self.onmessage=event=>{
 const msg=event.data||{};
 if(msg.type==='ack'){const done=ackWaiters.get(msg.id);if(done){ackWaiters.delete(msg.id);done();}return;}
 if(msg.type==='cancel'){cancelled=true;for(const done of ackWaiters.values())done();ackWaiters.clear();return;}
 if(msg.type==='start')run(msg).catch(error=>self.postMessage({type:'error',message:error?.message||String(error)}));
};
async function sendBatch(rows){
 if(!rows.length||cancelled)return;
 const id=nextBatchId++;
 const wait=new Promise(resolve=>ackWaiters.set(id,resolve));
 self.postMessage({type:'batch',id,rows});
 await wait;
}
async function run({file,delimiter,encoding}){
 const decoder=new TextDecoder(encoding||'utf-8');let offset=0,buffer='',row=[],cell='',quoted=false,skipLF=false,batch=[];
 const emit=async()=>{if(row.some(value=>String(value).trim())){batch.push(row);if(batch.length>=250){const current=batch;batch=[];await sendBatch(current);}}row=[];};
 const consume=async(final=false)=>{
  let i=0;
  while(i<buffer.length&&!cancelled){
   const ch=buffer[i],next=buffer[i+1];
   if(skipLF){skipLF=false;if(ch==='\n'){i++;continue;}}
   if(quoted){
    if(ch==='"'){if(i+1>=buffer.length&&!final)break;if(next==='"'){cell+='"';i+=2;continue;}quoted=false;}
    else cell+=ch;
   }else if(ch==='"')quoted=true;
   else if(ch===delimiter){row.push(cell);cell='';}
   else if(ch==='\r'||ch==='\n'){row.push(cell);cell='';await emit();if(ch==='\r')skipLF=true;}
   else cell+=ch;
   i++;
  }
  buffer=buffer.slice(i);
 };
 while(offset<file.size&&!cancelled){
  const chunk=await file.slice(offset,Math.min(offset+16*1024,file.size)).arrayBuffer();offset+=chunk.byteLength;
  buffer+=decoder.decode(chunk,{stream:offset<file.size});
  await consume(false);
  self.postMessage({type:'progress',bytes:offset});
 }
 if(!cancelled){
  buffer+=decoder.decode();await consume(true);row.push(cell);await emit();
  if(batch.length)await sendBatch(batch);
  if(!cancelled)self.postMessage({type:'done'});
 }
}
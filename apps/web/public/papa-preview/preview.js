// Load the prebuilt, self-contained preview without a custom host build command.
const files = Array.from({length:8}, (_,i)=>new URL('preview-'+String(i).padStart(2,'0')+'.txt',import.meta.url));
try {
 const chunks=await Promise.all(files.map(async url=>{
  const response=await fetch(url);
  if(!response.ok) throw new Error('Missing preview file: '+url.pathname);
  return response.arrayBuffer();
 }));
 const url=URL.createObjectURL(new Blob(chunks,{type:'text/javascript'}));
 try {await import(url);} finally {URL.revokeObjectURL(url);}
} catch(error) {
 const loading=document.querySelector('#loading');
 if(loading) loading.textContent='Unable to start the preview. '+error.message;
 throw error;
}

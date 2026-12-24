const nativeFetch = self.fetch.bind(self);
const localRoot = new URL('./runtime/',self.location.href).href;
const cdnRoot='https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
let runtimeRoot=localRoot,RUNNER,py,sns=false;
async function setupRuntime(){
 try{const r=await nativeFetch(localRoot+'pyodide-lock.json');if(!r.ok)throw Error('missing');await r.json();}
 catch{runtimeRoot=cdnRoot;}
 importScripts(runtimeRoot+'pyodide.asm.js',runtimeRoot+'pyodide.js');
}
self.fetch = async (input,params) => {
 const url = new URL(input.url||input,self.location.href);
 if(!url.href.startsWith(localRoot)&&!url.href.startsWith(runtimeRoot))throw Error("Внешние загрузки в Python отключены");
 const r = await nativeFetch(url,params);
 if(!r.ok)throw Error('Нет локального пакета '+url.pathname);
 if(url.pathname.endsWith('.wasm') && !r.headers.get('content-type')?.includes('application/wasm'))
    return new Response(r.body,{headers:{'Content-Type':'application/wasm'}});
 return r
};
const status=message=>self.postMessage({status:message});
async function packages(src){
 const mods=[];
 let seab=/\bseaborn\b/.test(src);
 if(src.includes('.plot(')||seab||/\bmatplotlib\b/.test(src))mods.push('matplotlib');
 if(seab||/\b(sklearn|scipy|joblib)\b/.test(src))mods.push('scikit-learn');
 if(/\bPIL\b/.test(src))mods.push('pillow');
 if(mods.length){
   status('Загрузка библиотек');
   await py.loadPackage(mods,{messageCallback:()=>{},errorCallback:m=>{throw Error(m)}});
 }
 if(seab&&!sns){
  py.unpackArchive(new Uint8Array(await (await self.fetch(localRoot+'seaborn.whl')).arrayBuffer()),'zip',{extractDir:py.runPython('import site; site.getsitepackages()[0]')});
  sns=true;
 }
}
self.onmessage=async({data:d})=>{
 try{
 if(d.init){
  RUNNER=await (await nativeFetch('./runner.py')).text();
  status('Запуск Python');
  await setupRuntime();
  py=await loadPyodide({indexURL:runtimeRoot,env:{MPLBACKEND:'Agg',OPENBLAS_NUM_THREADS:'1',LOKY_MAX_CPU_COUNT:'1'},stdout:()=>{},stderr:()=>{}});
  status('Загрузка Pandas');
  await py.loadPackage('pandas',{messageCallback:()=>{},errorCallback:m=>{throw Error(m)}});
  py.runPython(RUNNER);
  self.postMessage({ready:true});
 }else{
  await packages(d.code+' '+(d.ref||''));
  status('Выполнение');
  py.globals.set('_packet',JSON.stringify(d));
  const result=py.runPython('run_lab(_packet)');
  self.postMessage({result:JSON.parse(result)});
 }
 }catch(e){self.postMessage({error:String(e.message||e),init:!!d.init})}
};

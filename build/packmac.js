const {packager}=require('@electron/packager');
(async()=>{ for(const arch of ['arm64','x64']){ const out=await packager({dir:'app',name:'Line of Contact',executableName:'Line of Contact',platform:'darwin',arch,icon:'../icon/icon.icns',appBundleId:'io.github.jumpygem.lineofcontact',appCategoryType:'public.app-category.games',
  appVersion:process.argv[2]||'1.0.0',extendInfo:{NSMicrophoneUsageDescription:'Line of Contact uses the microphone for squad voice chat.'},
  electronVersion:require('./node_modules/electron/package.json').version,out:'dist',overwrite:true,asar:true,prune:false,quiet:true}); console.log(out); } })().catch(e=>{console.error('ERR',e.message);process.exit(1)});

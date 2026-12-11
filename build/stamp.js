// put the game icon and name into LineOfContact.exe (what Explorer, Task Manager and the taskbar show)
const ResEdit=require('resedit'), PE=require('pe-library'), fs=require('fs');
const [exe,ico,ver]=process.argv.slice(2);
const data=fs.readFileSync(exe), e=PE.NtExecutable.from(data,{ignoreCert:true}), r=PE.NtExecutableResource.from(e);
const icon=ResEdit.Data.IconFile.from(fs.readFileSync(ico));
const groups=ResEdit.Resource.IconGroupEntry.fromEntries(r.entries);
const gid=groups.length?groups[0].id:1, lang=groups.length?groups[0].lang:1033;
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(r.entries,gid,lang,icon.icons.map(i=>i.data));
const vi=ResEdit.Resource.VersionInfo.fromEntries(r.entries)[0];
const v=[1,0,+ver||0,0];
vi.setFileVersion(...v,1033); vi.setProductVersion(...v,1033);
vi.setStringValues({lang:1033,codepage:1200},{FileDescription:'Line of Contact',ProductName:'Line of Contact',InternalName:'LineOfContact',OriginalFilename:'LineOfContact.exe',CompanyName:'JumpyGem',LegalCopyright:''});
vi.outputToResourceEntries(r.entries);
r.outputResource(e); fs.writeFileSync(exe,Buffer.from(e.generate())); console.log('stamped',exe);

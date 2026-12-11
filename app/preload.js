const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('locApp',{
  info:()=>ipcRenderer.invoke('loc-info'),
  onState:cb=>ipcRenderer.on('loc-state',(e,s)=>cb(s)),
  onUpdate:cb=>ipcRenderer.on('loc-update',(e,v)=>cb(v)),
  play:()=>ipcRenderer.send('loc-play'),
  recheck:()=>ipcRenderer.send('loc-recheck'),
  restart:()=>ipcRenderer.send('loc-restart'),
  win:a=>ipcRenderer.send('loc-win',a)
});

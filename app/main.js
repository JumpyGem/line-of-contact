const {app,BrowserWindow,Menu,shell,ipcMain,net,systemPreferences}=require('electron');
const MAC=process.platform==='darwin';
const path=require('path'), fs=require('fs');
// Updates come from the GitHub repository: game/version.json (newest version number),
// game/index.html (the game) and game/notes.json (patch notes shown in the launcher).
const UPDATE_BASE=process.env.LOC_UPDATE_BASE||'https://raw.githubusercontent.com/JumpyGem/line-of-contact/main/game/';
const CHECK_EVERY=15*60*1000;

// keep the game (and the squad server it hosts) running at full speed when the window is in the background
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');
if(!app.requestSingleInstanceLock()) app.quit();

const BUNDLED=path.join(__dirname,'index.html');
const readJSON=f=>{ try{ return JSON.parse(fs.readFileSync(f,'utf8')); }catch(e){ return null; } };
const verOf=f=>{ const j=readJSON(f); return j&&Number.isInteger(j.version)?j.version:0; };
const bundledVer=verOf(path.join(__dirname,'version.json'));
let gameDir, launcher=null, game=null, running={ver:0,file:BUNDLED}, ready=0;
let state={phase:'checking',installed:0,latest:0,pct:0,notes:[]};

function installed(){ const dv=verOf(path.join(gameDir,'version.json')), df=path.join(gameDir,'index.html');
  return (dv>bundledVer&&fs.existsSync(df))?{ver:dv,file:df}:{ver:bundledVer,file:BUNDLED}; }
function push(p){ Object.assign(state,p); if(launcher&&!launcher.isDestroyed()) launcher.webContents.send('loc-state',state); }
function tellGame(){ if(game&&!game.isDestroyed()&&ready>running.ver) game.webContents.send('loc-update',ready); }

async function fetchT(url,ms){ const ac=new AbortController(); const t=setTimeout(()=>ac.abort(),ms);
  try{ return await net.fetch(url+'?t='+Date.now(),{cache:'no-store',signal:ac.signal}); } finally{ clearTimeout(t); } }

function loadNotes(){ const n=readJSON(path.join(gameDir,'notes.json'))||readJSON(path.join(__dirname,'notes.json'))||[]; return Array.isArray(n)?n.slice(0,12):[]; }
async function getNotes(){ try{ const r=await fetchT(UPDATE_BASE+'notes.json',8000); if(!r.ok) return; const j=await r.json(); if(!Array.isArray(j)) return;
  fs.mkdirSync(gameDir,{recursive:true}); fs.writeFileSync(path.join(gameDir,'notes.json'),JSON.stringify(j)); push({notes:j.slice(0,12)}); }catch(e){} }

let checking=false;
async function checkUpdate(){ if(checking) return; checking=true; const have=Math.max(installed().ver,ready);
  try{
    const r=await fetchT(UPDATE_BASE+'version.json',8000); if(!r.ok) throw 0;
    const v=(await r.json()).version; if(!Number.isInteger(v)) throw 0;
    push({latest:v});
    if(v<=have){ push({phase:'uptodate'}); return; }
    push({phase:'downloading',pct:0});
    const g=await fetchT(UPDATE_BASE+'index.html',120000); if(!g.ok) throw 0;
    const total=+g.headers.get('content-length')||1200000, rd=g.body.getReader(), parts=[]; let got=0;
    for(;;){ const {done,value}=await rd.read(); if(done) break; parts.push(Buffer.from(value)); got+=value.length; push({pct:Math.min(99,Math.round(got/total*100))}); }
    const html=Buffer.concat(parts).toString('utf8');
    // only accept a complete game file of exactly the advertised version
    if(html.length<300000||!html.includes('const GAME_VER='+v+';')||!/<\/html>\s*$/i.test(html)) throw 0;
    fs.mkdirSync(gameDir,{recursive:true});
    const tmp=path.join(gameDir,'index.html.part'); fs.writeFileSync(tmp,html); fs.renameSync(tmp,path.join(gameDir,'index.html'));
    fs.writeFileSync(path.join(gameDir,'version.json'),JSON.stringify({version:v}));
    ready=v; push({phase:'updated',installed:v,pct:100}); tellGame();
  }catch(e){ push({phase:state.phase==='downloading'?'failed':'offline'}); }
  finally{ checking=false; } }

function winOpts(extra){ return Object.assign({icon:path.join(__dirname,'icon.png'),backgroundColor:'#0b0f0c',autoHideMenuBar:true,title:'Line of Contact',
  webPreferences:{preload:path.join(__dirname,'preload.js'),backgroundThrottling:false,contextIsolation:true,nodeIntegration:false,spellcheck:false}},extra); }
function guard(w){ w.webContents.setWindowOpenHandler(({url})=>{ if(/^https:\/\//.test(url)) shell.openExternal(url); return {action:'deny'}; });
  w.webContents.on('will-navigate',(e,url)=>{ if(!url.startsWith('file:')) e.preventDefault(); }); }

function openLauncher(){
  launcher=new BrowserWindow(winOpts({width:980,height:600,resizable:false,maximizable:false,frame:false}));
  guard(launcher); launcher.loadFile(path.join(__dirname,'launcher.html'));
  launcher.on('closed',()=>{ launcher=null; if(!game) app.quit(); });
}
function openGame(){
  if(game){ game.focus(); return; }
  running=installed();
  game=new BrowserWindow(winOpts({width:1366,height:820,minWidth:960,minHeight:600,show:false}));
  guard(game);
  game.webContents.on('before-input-event',(e,i)=>{ if(i.type!=='keyDown') return;
    if(i.key==='F11'||(MAC&&i.meta&&i.control&&i.key.toLowerCase()==='f')){ game.setFullScreen(!game.isFullScreen()); e.preventDefault(); }
    if(i.key==='F5'||((i.control||(MAC&&i.meta))&&!i.shift&&i.key.toLowerCase()==='r')){ game.reload(); e.preventDefault(); }
    if(i.key==='F12'){ game.webContents.toggleDevTools(); e.preventDefault(); } });
  game.webContents.on('did-finish-load',()=>setTimeout(tellGame,1500));
  game.once('ready-to-show',()=>{ game.show(); if(launcher) launcher.close(); });
  game.on('closed',()=>{ game=null; app.quit(); });
  game.loadFile(running.file);
}

ipcMain.handle('loc-info',()=>({version:running.ver||installed().ver,bundled:bundledVer,state}));
ipcMain.on('loc-play',()=>{ if(state.phase!=='downloading') openGame(); });
ipcMain.on('loc-recheck',()=>{ push({phase:'checking'}); checkUpdate(); getNotes(); });
ipcMain.on('loc-restart',()=>{ if(game){ running=installed(); game.loadFile(running.file); } });
ipcMain.on('loc-win',(e,a)=>{ const w=BrowserWindow.fromWebContents(e.sender); if(!w) return; if(a==='min') w.minimize(); if(a==='close') w.close(); });

app.on('second-instance',()=>{ const w=game||launcher; if(w){ if(w.isMinimized()) w.restore(); w.focus(); } });
app.whenReady().then(()=>{
  // Mac apps need a menu bar for Cmd+Q, Cmd+H and copy/paste in text boxes; Windows runs without one
  Menu.setApplicationMenu(MAC?Menu.buildFromTemplate([{role:'appMenu'},{role:'editMenu'},{label:'View',submenu:[{role:'togglefullscreen'}]},{role:'windowMenu'}]):null);
  gameDir=path.join(app.getPath('userData'),'game');
  state.installed=installed().ver; state.notes=loadNotes();
  session_perms();
  openLauncher(); checkUpdate(); getNotes(); setInterval(checkUpdate,CHECK_EVERY);
});
function session_perms(){ require('electron').session.defaultSession.setPermissionRequestHandler((wc,perm,cb,det)=>{
  if(perm==='media'&&MAC&&systemPreferences.askForMediaAccess){ systemPreferences.askForMediaAccess('microphone').then(ok=>cb(!!ok)).catch(()=>cb(false)); return; }
  cb(['pointerLock','fullscreen','clipboard-sanitized-write','clipboard-read','media'].includes(perm)); }); }
app.on('window-all-closed',()=>app.quit());

const { app, BrowserWindow, dialog } = require('electron');
const path = require('node:path');
const serverConfig = require('./server-config.json');
function createWindow() {
  const target = process.env.NOVAMESSAGE_URL || serverConfig.serverUrl || 'http://localhost:3000';
  const win = new BrowserWindow({width:1440,height:920,minWidth:900,minHeight:620,backgroundColor:'#10121b',title:'NovaMessage',webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
  win.loadURL(target).catch(()=>dialog.showErrorBox('NovaMessage server unavailable','Set NOVAMESSAGE_URL to your deployed NovaMessage HTTPS address, or start the local server at http://localhost:3000.'));
}
app.whenReady().then(()=>{createWindow();app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow()})});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});

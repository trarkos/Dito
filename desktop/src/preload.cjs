// A única ponte entre as telas e o computador.
const { contextBridge, ipcRenderer } = require('electron');

const listen = (channel) => (action) => { ipcRenderer.on(channel, (_event, value) => action(value)); };
const memory = Number(process.argv.find((text) => text.startsWith('--memoria='))?.slice(10));
contextBridge.exposeInMainWorld('ditoPC', {
  memory,
  call: (name, value) => ipcRenderer.invoke('dito', name, value),
  onText: listen('text'),
  onArrive: listen('arrive'),
  onStatus: listen('status'),
});

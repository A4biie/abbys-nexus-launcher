'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const call = (ch, ...a) => ipcRenderer.invoke(ch, ...a).catch(() => ({ ok: false, error: 'Launcher ile iletişim kurulamadı.' }));
const on = ch => cb => {
  const fn = (_e, p) => cb(p);
  ipcRenderer.on(ch, fn);
  return () => ipcRenderer.removeListener(ch, fn);
};

const CHANNELS = ['app:init', 'updater:check', 'win:grow', 'win:minimize', 'win:close', 'sys:mem',
  'auth:login', 'auth:offline', 'auth:switch', 'auth:logout', 'auth:list', 'auth:skin',
  'server:status', 'feeds:news', 'feeds:friends', 'settings:set', 'java:info', 'java:pick', 'java:reset',
  'bg:get', 'bg:pick', 'bg:reset', 'game:play', 'game:stop', 'open:link', 'open:url', 'open:gameDir'];

contextBridge.exposeInMainWorld('nexus', {
  call: (ch, ...a) => (CHANNELS.includes(ch) ? call(ch, ...a) : Promise.resolve({ ok: false, error: 'Bilinmeyen istek.' })),
  onUpdater: on('updater:event'),
  onProgress: on('game:progress'),
  onGameState: on('game:state')
});

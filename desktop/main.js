// Learn Buddy para PC: janela própria que abre o site oficial.
// Segurança: sem Node no conteúdo web, isolamento de contexto, sandbox,
// e navegação restrita ao domínio oficial (links externos abrem no navegador).
const { app, BrowserWindow, shell, Menu } = require("electron");
const path = require("path");

const START_URL = "https://studdybuddy.com.br/";
const ALLOWED_HOSTS = new Set(["studdybuddy.com.br", "www.studdybuddy.com.br"]);
// Login com Google e pagamento abrem nas janelas próprias desses serviços.
const POPUP_HOSTS = [/(^|\.)accounts\.google\.com$/, /(^|\.)checkout\.stripe\.com$/, /(^|\.)billing\.stripe\.com$/, /\.supabase\.co$/];

const isAllowed = (url) => { try { return ALLOWED_HOSTS.has(new URL(url).hostname); } catch { return false; } };
const isPopupHost = (url) => { try { const h = new URL(url).hostname; return POPUP_HOSTS.some((r) => r.test(h)); } catch { return false; } };

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 380,
    minHeight: 600,
    backgroundColor: "#0a0f1c",
    title: "Learn Buddy",
    icon: path.join(__dirname, "build", "icon.png"),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });

  win.once("ready-to-show", () => win.show());

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowed(url) || isPopupHost(url)) return { action: "allow" };
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  win.webContents.on("will-navigate", (event, url) => {
    if (isAllowed(url) || isPopupHost(url)) return;
    event.preventDefault();
    if (/^https?:/i.test(url)) shell.openExternal(url);
  });

  win.webContents.on("did-fail-load", (_e, code, _desc, url, isMainFrame) => {
    if (isMainFrame && code !== -3) win.loadFile(path.join(__dirname, "offline.html"), { query: { retry: url || START_URL } });
  });

  win.loadURL(START_URL);
}

const single = app.requestSingleInstanceLock();
if (!single) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const [w] = BrowserWindow.getAllWindows();
    if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    createWindow();
    app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
}

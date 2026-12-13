// Learn Buddy para PC: janela própria que abre o site oficial.
// Segurança: sem Node no conteúdo web, isolamento de contexto, sandbox,
// e navegação restrita ao domínio oficial (links externos abrem no navegador).
const { app, BrowserWindow, shell, Menu } = require("electron");
const path = require("path");
const fs = require("fs");

// Tela preta: em algumas placas de vídeo o processo gráfico do Chromium cai durante as animações
// da geração de conteúdo. Se cair uma vez, o app passa a abrir sem aceleração por hardware.
const gpuFlag = () => path.join(app.getPath("userData"), "no-gpu");
try { if (fs.existsSync(gpuFlag())) app.disableHardwareAcceleration(); } catch { /* segue com GPU */ }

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

  // Página travou ou caiu (tela preta): recarrega sozinha em vez de ficar parada.
  win.webContents.on("render-process-gone", (_e, details) => {
    if (details.reason !== "clean-exit") setTimeout(() => { if (!win.isDestroyed()) win.reload(); }, 400);
  });
  win.on("unresponsive", () => setTimeout(() => { if (!win.isDestroyed()) win.webContents.reload(); }, 8000));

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
  app.on("child-process-gone", (_e, details) => {
    if (details.type !== "GPU" || details.reason === "clean-exit") return;
    try { fs.writeFileSync(gpuFlag(), "1"); } catch { /* sem gravação, tenta mesmo assim */ }
    app.relaunch();
    app.exit(0);
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    createWindow();
    app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
}

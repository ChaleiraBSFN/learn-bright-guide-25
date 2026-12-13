// Grava o ícone do Learn Buddy dentro do LearnBuddy.exe.
// O electron-builder pularia esse passo (signAndEditExecutable: false, porque o pacote de assinatura
// não extrai no Windows sem permissão de link simbólico), e o .exe ficava com o ícone padrão do Electron.
// Aqui usamos o rcedit que o próprio electron-builder já baixou no cache.
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

function findRcedit() {
  const cache = process.env.ELECTRON_BUILDER_CACHE || path.join(os.homedir(), "AppData", "Local", "electron-builder", "Cache");
  const dir = path.join(cache, "winCodeSign");
  if (!fs.existsSync(dir)) return null;
  for (const sub of fs.readdirSync(dir)) {
    const exe = path.join(dir, sub, "rcedit-x64.exe");
    if (fs.existsSync(exe)) return exe;
  }
  return null;
}

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== "win32") return;
  const exe = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`);
  const ico = path.join(__dirname, "build", "icon.ico");
  const rcedit = findRcedit();
  if (!rcedit) { console.warn("  • rcedit não encontrado: o .exe ficará sem o ícone do Learn Buddy"); return; }
  const v = context.packager.appInfo.version;
  execFileSync(rcedit, [
    exe,
    "--set-icon", ico,
    "--set-version-string", "ProductName", "Learn Buddy",
    "--set-version-string", "FileDescription", "Learn Buddy",
    "--set-version-string", "CompanyName", "Learn Buddy",
    "--set-file-version", v,
    "--set-product-version", v,
  ], { stdio: "inherit" });
  console.log("  • ícone do Learn Buddy gravado no .exe");
};

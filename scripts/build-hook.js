// Cross-platform native input/cursor helper builder for Windows, macOS, and Linux.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const binDir = path.join(projectRoot, 'native', 'bin');
fs.mkdirSync(binDir, { recursive: true });

const platform = process.platform;

if (platform === 'win32') {
  const psScript = path.join(__dirname, 'build-hook.ps1');
  execFileSync('powershell', ['-ExecutionPolicy', 'Bypass', '-File', psScript], {
    stdio: 'inherit'
  });
} else if (platform === 'darwin') {
  const src = path.join(projectRoot, 'native', 'mac-hook.m');
  const out = path.join(binDir, 'mac-hook');
  const frameworks = ['-framework', 'Cocoa', '-framework', 'CoreGraphics', '-framework', 'ApplicationServices'];

  // Build universal binary (arm64 + x86_64) when supported by Xcode Command Line Tools;
  // fall back to current host architecture if one slice fails.
  const wantUniversal = process.env.MEOW_MAC_UNIVERSAL !== '0';
  if (wantUniversal) {
    try {
      const armOut = out + '.arm64';
      const x64Out = out + '.x86_64';
      execFileSync('clang', ['-O2', '-fobjc-arc', '-arch', 'arm64', '-mmacosx-version-min=11.0', src, '-o', armOut, ...frameworks], { stdio: 'inherit' });
      execFileSync('clang', ['-O2', '-fobjc-arc', '-arch', 'x86_64', '-mmacosx-version-min=11.0', src, '-o', x64Out, ...frameworks], { stdio: 'inherit' });
      execFileSync('lipo', ['-create', armOut, x64Out, '-output', out], { stdio: 'inherit' });
      fs.unlinkSync(armOut);
      fs.unlinkSync(x64Out);
      fs.chmodSync(out, 0o755);
      console.log('Built universal macOS native hook helper:', out);
      process.exit(0);
    } catch (err) {
      console.warn('[build-hook] Universal build failed, falling back to native host arch:', err.message);
    }
  }

  execFileSync('clang', ['-O2', '-fobjc-arc', '-mmacosx-version-min=11.0', src, '-o', out, ...frameworks], {
    stdio: 'inherit'
  });
  fs.chmodSync(out, 0o755);
  console.log('Built macOS native hook helper:', out);
} else if (platform === 'linux') {
  const src = path.join(projectRoot, 'native', 'linux-hook.c');
  const out = path.join(binDir, 'linux-hook');
  execFileSync('gcc', ['-O2', '-Wall', '-Wextra', src, '-o', out, '-lX11', '-lXi', '-lXfixes'], {
    stdio: 'inherit'
  });
  fs.chmodSync(out, 0o755);
  console.log('Built Linux native hook helper:', out);
} else {
  console.warn(`[build-hook] Unsupported platform "${platform}" — runtime will use Electron cursor polling fallback.`);
}

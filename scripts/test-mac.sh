#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
# Exercise the packaged app with isolated preferences.
dist/MeowCursor.app/Contents/MacOS/MeowCursor --user-data-dir="$work" --remote-debugging-port=0 >"$work/log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; sleep 1; kill -KILL "$pid" 2>/dev/null || true; wait "$pid" || true; cat "$work/log"; rm -rf "$work"' EXIT
for i in {1..50}; do
  if [[ -s "$work/DevToolsActivePort" ]]; then break; fi
  sleep .2
done
sleep 3
node --input-type=module - "$(head -1 "$work/DevToolsActivePort")" <<'JS'
import assert from 'node:assert/strict'
const pages = await (await fetch('http://127.0.0.1:'+process.argv[2]+'/json/list')).json()
const panel = pages.find(x=>x.url.endsWith('/settings/index.html'))
const overlay = pages.find(x=>x.url.includes('/overlay/overlay.html'))
assert(panel && overlay)
async function run(page,expression) {
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  return new Promise((resolve,reject)=>{
    ws.onopen=()=>ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression,awaitPromise:true,returnByValue:true}}))
    ws.onerror=reject
    ws.onmessage=e=>{
      ws.close()
      const {result}=JSON.parse(e.data)
      if(result.exceptionDetails) reject(result.exceptionDetails)
      else resolve(result.result.value)
    }
  })
}
const drawn=id=>`(()=>{const c=document.getElementById('${id}');return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v>0)})()`
assert(await run(panel,drawn('stageCanvas')))
assert.equal(await run(panel,'window.MeowPets.BUILTIN_PETS.length'),16)
assert.equal(await run(panel,'window.meowAPI.getSettings().then(s=>s.pointerMode)'),'own')
const {execFileSync} = await import('node:child_process')
function cursorVisible() {
  const probe = 'import ctypes; print(ctypes.CDLL("/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics").CGCursorIsVisible())'
  return Number(execFileSync('python3',['-c',probe]).toString().trim())
}
assert.equal(cursorVisible(),1)
await run(panel,"window.meowAPI.updateSettings({pointerMode:'paw'})")
for(const enabled of [true,false,true]){
  await run(panel,`window.meowAPI.updateSettings({enabled:${enabled}})`)
  await new Promise(r=>setTimeout(r,500))
  assert.equal(await run(overlay,drawn('overlayCanvas')),enabled)
  console.log({enabled,visible:cursorVisible()})
  assert.equal(cursorVisible(),enabled ? 0 : 1)
}
await run(panel,"window.meowAPI.updateSettings({pointerMode:'own'})")
await new Promise(r=>setTimeout(r,400))
assert.equal(cursorVisible(),1)
console.log('PASS: settings, 16 pets, system pointer, overlay, pause and resume')
await run(panel,"setTimeout(()=>window.meowAPI.quitApp(),100); true")
await new Promise(r=>setTimeout(r,900))
JS

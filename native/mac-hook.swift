import AudioToolbox
import AppKit
import CoreAudio

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
setbuf(stdout, nil)
let parent = getppid()

// The foreground-only API can report success without hiding anything.
// Opt in only on this helper's WindowServer connection. Private symbols
// are optional so unsupported OS versions keep the native pointer.
func enableBackgroundCursor() -> Bool {
    guard let library = dlopen(nil, RTLD_NOW),
          let getID = dlsym(library, "CGSMainConnectionID"),
          let setProperty = dlsym(library, "CGSSetConnectionProperty") else { return false }
    typealias Connection = @convention(c) () -> Int32
    typealias SetProperty = @convention(c) (Int32, Int32, CFString, CFBoolean) -> Int32
    let id = unsafeBitCast(getID, to: Connection.self)()
    let set = unsafeBitCast(setProperty, to: SetProperty.self)
    return id != 0 && set(id, id, "SetsCursorInBackground" as CFString, kCFBooleanTrue) == 0
}
let canHide = enableBackgroundCursor()

// Each successful hide must be balanced by exactly one show.
var cursorHidden = false
func setHidden(_ hidden: Bool) {
    guard canHide, cursorHidden != hidden else { return }
    let status = hidden ? CGDisplayHideCursor(0) : CGDisplayShowCursor(0)
    if status == .success { cursorHidden = hidden }
    print("CURSOR \(cursorHidden) \(status.rawValue)")
}
// A click or foreground change can expose the cursor without changing
// our local hide count. Balance our previous request before reapplying.
typealias CursorVisible = @convention(c) () -> UInt32
let cursorVisible = dlsym(dlopen(nil, RTLD_NOW), "CGCursorIsVisible").map {
    unsafeBitCast($0, to: CursorVisible.self)
}
func reconcileCursor() {
    guard cursorHidden, cursorVisible?() == 1 else { return }
    guard CGDisplayShowCursor(0) == .success else { return }
    cursorHidden = CGDisplayHideCursor(0) == .success
}
Timer.scheduledTimer(withTimeInterval: 1.0 / 60, repeats: true) { _ in
    reconcileCursor()
}

func finish() -> Never {
    setHidden(false)
    exit(0)
}
DispatchQueue.global().async {
    while let line = readLine() {
        DispatchQueue.main.async {
            switch line {
            case "CURSOR_HIDE": setHidden(true)
            case "CURSOR_RESTORE": setHidden(false)
            case "QUIT": finish()
            default: break
            }
        }
    }
    DispatchQueue.main.async { finish() }
}

func point() -> String {
    let p = NSEvent.mouseLocation
    let h = NSScreen.screens.first?.frame.height ?? 0
    return "\(Int(p.x.rounded())) \(Int((h-p.y).rounded()))"
}

let monitor = NSEvent.addGlobalMonitorForEvents(matching: [
    .leftMouseDown, .leftMouseUp, .rightMouseDown, .rightMouseUp,
    .otherMouseDown, .otherMouseUp, .scrollWheel
]) { event in
    reconcileCursor()
    switch event.type {
    case .scrollWheel:
        let d = event.scrollingDeltaY
        if d != 0 { print("W \(d > 0 ? 120 : -120) \(point())") }
    case .leftMouseDown, .rightMouseDown, .otherMouseDown:
        print("D \(event.buttonNumber) \(point())")
    default:
        print("U \(event.buttonNumber) \(point())")
    }
}

// Read output changes without monitoring keyboard input.
func readAudio<T>(_ device: AudioObjectID, _ selector: AudioObjectPropertySelector,
                  _ scope: AudioObjectPropertyScope, _ initial: T) -> T? {
    var address = AudioObjectPropertyAddress(mSelector: selector, mScope: scope, mElement: 0)
    var size = UInt32(MemoryLayout<T>.size)
    var value = initial
    let status = withUnsafeMutableBytes(of: &value) {
        AudioObjectGetPropertyData(device, &address, 0, nil, &size, $0.baseAddress!)
    }
    return status == noErr ? value : nil
}
var previous: (UInt32, Float, UInt32)?
Timer.scheduledTimer(withTimeInterval: 0.2, repeats: true) { _ in
    if getppid() != parent { finish() }
    guard let id = readAudio(1, kAudioHardwarePropertyDefaultOutputDevice,
                             kAudioObjectPropertyScopeGlobal, UInt32(0)) else { return }
    let scope = kAudioDevicePropertyScopeOutput
    let level = readAudio(id, kAudioHardwareServiceDeviceProperty_VirtualMainVolume, scope, Float(0)) ?? 0
    let mute = readAudio(id, kAudioDevicePropertyMute, scope, UInt32(0)) ?? 0
    if let (device, old, muted) = previous, device == id {
        if muted != mute { print(mute == 1 ? "V mute" : "V up") }
        else if old != level { print(level > old ? "V up" : "V down") }
    }
    previous = (id, level, mute)
}
print("READY")
app.run()

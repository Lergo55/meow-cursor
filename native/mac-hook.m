// MeowCursor macOS native input & cursor helper
// Protocol (stdout -> Electron):
//   READY
//   PERMISSION_NEEDED accessibility
//   M <x> <y>                 (global Quartz DIP coordinates)
//   D <btn> <x> <y>           (0=left, 1=right, 2=middle)
//   U <btn> <x> <y>
//   W <delta> <x> <y>
//   V <up|down|mute>
//   C <arrow|ibeam|special>
// Protocol (stdin <- Electron):
//   CURSOR_HIDE | CURSOR_RESTORE | CURSOR_FORCE_RESTORE | OVERLAY_ACTIVE | OVERLAY_PAUSED | QUIT

#import <Cocoa/Cocoa.h>
#import <CoreGraphics/CoreGraphics.h>
#import <ApplicationServices/ApplicationServices.h>
#import <IOKit/hidsystem/ev_keymap.h>
#import <dispatch/dispatch.h>
#import <signal.h>
#import <stdio.h>
#import <stdlib.h>
#import <string.h>
#import <unistd.h>

#ifndef NX_KEYTYPE_SOUND_UP
#define NX_KEYTYPE_SOUND_UP 0
#endif
#ifndef NX_KEYTYPE_SOUND_DOWN
#define NX_KEYTYPE_SOUND_DOWN 1
#endif
#ifndef NX_KEYTYPE_MUTE
#define NX_KEYTYPE_MUTE 7
#endif

// Weakly imported CoreGraphics private helper allowing a background agent to hide/show the OS cursor.
typedef int CGSConnectionID;
extern CGSConnectionID _CGSDefaultConnection(void) __attribute__((weak_import));
extern CGError CGSSetConnectionProperty(CGSConnectionID cid, CGSConnectionID targetCID, CFStringRef key, CFTypeRef value) __attribute__((weak_import));

static pid_t gParentPid = 0;
static volatile sig_atomic_t gRunning = 1;
static BOOL gCursorHidden = NO;
static BOOL gBackgroundCursorEnabled = NO;
static CFMachPortRef gEventTap = NULL;
static char gLastCursorKind[16] = "arrow";
static double gLastMoveEmitMs = 0;

static void emitLine(const char *line) {
    if (!line) return;
    fputs(line, stdout);
    fputc('\n', stdout);
    fflush(stdout);
}

static void enableBackgroundCursorControl(void) {
    if (gBackgroundCursorEnabled) return;
    if (_CGSDefaultConnection != NULL && CGSSetConnectionProperty != NULL) {
        CGSConnectionID cid = _CGSDefaultConnection();
        CFStringRef key = CFSTR("SetsCursorInBackground");
        CGSSetConnectionProperty(cid, cid, key, kCFBooleanTrue);
        gBackgroundCursorEnabled = YES;
    }
}

static void hideSystemCursor(void) {
    if (gCursorHidden) return;
    enableBackgroundCursorControl();
    CGDisplayHideCursor(kCGNullDirectDisplay);
    gCursorHidden = YES;
}

static void restoreSystemCursor(BOOL force) {
    if (!gCursorHidden && !force) return;
    enableBackgroundCursorControl();
    int attempts = force ? 4 : 1;
    for (int i = 0; i < attempts; i++) {
        CGDisplayShowCursor(kCGNullDirectDisplay);
    }
    gCursorHidden = NO;
}

static void handleSignal(int sig) {
    (void)sig;
    gRunning = 0;
    restoreSystemCursor(YES);
    CFRunLoopStop(CFRunLoopGetMain());
}

static double nowMs(void) {
    return [[NSProcessInfo processInfo] systemUptime] * 1000.0;
}

static CGEventRef eventTapCallback(CGEventTapProxy proxy, CGEventType type, CGEventRef event, void *refcon) {
    (void)proxy;
    (void)refcon;

    if (type == kCGEventTapDisabledByTimeout || type == kCGEventTapDisabledByUserInput) {
        if (gEventTap) {
            CGEventTapEnable(gEventTap, true);
        }
        return event;
    }

    if (type == (CGEventType)14) { // NX_SYSDEFINED (media keys)
        @autoreleasepool {
            NSEvent *nsEv = [NSEvent eventWithCGEvent:event];
            if (nsEv && [nsEv subtype] == 8) {
                NSInteger data1 = [nsEv data1];
                int keyCode = (int)((data1 & 0xFFFF0000) >> 16);
                int keyFlags = (int)(data1 & 0x0000FFFF);
                int keyState = ((keyFlags & 0xFF00) >> 8);
                BOOL isKeyDown = (keyState == 0x0A);
                if (isKeyDown) {
                    if (keyCode == NX_KEYTYPE_SOUND_UP) {
                        emitLine("V up");
                    } else if (keyCode == NX_KEYTYPE_SOUND_DOWN) {
                        emitLine("V down");
                    } else if (keyCode == NX_KEYTYPE_MUTE) {
                        emitLine("V mute");
                    }
                }
            }
        }
        return event;
    }

    CGPoint loc = CGEventGetLocation(event);
    int ix = (int)llround(loc.x);
    int iy = (int)llround(loc.y);
    char buf[96];

    switch (type) {
        case kCGEventMouseMoved:
        case kCGEventLeftMouseDragged:
        case kCGEventRightMouseDragged:
        case kCGEventOtherMouseDragged: {
            double t = nowMs();
            if (t - gLastMoveEmitMs >= 5.0) {
                gLastMoveEmitMs = t;
                snprintf(buf, sizeof(buf), "M %d %d", ix, iy);
                emitLine(buf);
            }
            break;
        }
        case kCGEventLeftMouseDown:
            snprintf(buf, sizeof(buf), "D 0 %d %d", ix, iy);
            emitLine(buf);
            break;
        case kCGEventLeftMouseUp:
            snprintf(buf, sizeof(buf), "U 0 %d %d", ix, iy);
            emitLine(buf);
            break;
        case kCGEventRightMouseDown:
            snprintf(buf, sizeof(buf), "D 1 %d %d", ix, iy);
            emitLine(buf);
            break;
        case kCGEventRightMouseUp:
            snprintf(buf, sizeof(buf), "U 1 %d %d", ix, iy);
            emitLine(buf);
            break;
        case kCGEventOtherMouseDown:
            snprintf(buf, sizeof(buf), "D 2 %d %d", ix, iy);
            emitLine(buf);
            break;
        case kCGEventOtherMouseUp:
            snprintf(buf, sizeof(buf), "U 2 %d %d", ix, iy);
            emitLine(buf);
            break;
        case kCGEventScrollWheel: {
            int64_t delta = CGEventGetIntegerValueField(event, kCGScrollWheelEventDeltaAxis1);
            if (delta != 0) {
                snprintf(buf, sizeof(buf), "W %lld %d %d", (long long)(delta * 40), ix, iy);
                emitLine(buf);
            }
            break;
        }
        default:
            break;
    }

    return event;
}

static void checkCursorKind(void) {
    @autoreleasepool {
        NSCursor *cur = [NSCursor currentSystemCursor];
        const char *kind = "arrow";
        if (cur) {
            if ([cur isEqual:[NSCursor IBeamCursor]] || [cur isEqual:[NSCursor IBeamCursorForVerticalLayout]]) {
                kind = "ibeam";
            } else if ([cur isEqual:[NSCursor resizeLeftRightCursor]] ||
                       [cur isEqual:[NSCursor resizeUpDownCursor]] ||
                       [cur isEqual:[NSCursor crosshairCursor]]) {
                kind = "special";
            }
        }
        if (strcmp(kind, gLastCursorKind) != 0) {
            strncpy(gLastCursorKind, kind, sizeof(gLastCursorKind) - 1);
            gLastCursorKind[sizeof(gLastCursorKind) - 1] = '\0';
            char buf[32];
            snprintf(buf, sizeof(buf), "C %s", kind);
            emitLine(buf);
        }
    }
}

static void startStdinReader(void) {
    dispatch_async(dispatch_get_global_queue(DISPATCH_QUEUE_PRIORITY_DEFAULT, 0), ^{
        char line[256];
        while (gRunning && fgets(line, sizeof(line), stdin) != NULL) {
            size_t len = strlen(line);
            while (len > 0 && (line[len - 1] == '\n' || line[len - 1] == '\r')) {
                line[--len] = '\0';
            }
            if (len == 0) continue;

            NSString *cmd = [NSString stringWithUTF8String:line];
            dispatch_async(dispatch_get_main_queue(), ^{
                if ([cmd isEqualToString:@"CURSOR_HIDE"]) {
                    hideSystemCursor();
                } else if ([cmd isEqualToString:@"CURSOR_RESTORE"]) {
                    restoreSystemCursor(NO);
                } else if ([cmd isEqualToString:@"CURSOR_FORCE_RESTORE"]) {
                    restoreSystemCursor(YES);
                } else if ([cmd isEqualToString:@"QUIT"]) {
                    gRunning = 0;
                    restoreSystemCursor(YES);
                    CFRunLoopStop(CFRunLoopGetMain());
                }
            });
        }
        dispatch_async(dispatch_get_main_queue(), ^{
            gRunning = 0;
            restoreSystemCursor(YES);
            CFRunLoopStop(CFRunLoopGetMain());
        });
    });
}

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        if (argc >= 2) {
            gParentPid = (pid_t)atoi(argv[1]);
        }

        signal(SIGINT, handleSignal);
        signal(SIGTERM, handleSignal);
        signal(SIGPIPE, SIG_IGN);

        // Initialize NSApplication in prohibited/accessory mode so NSCursor & NSEvent work cleanly without a Dock icon
        [NSApplication sharedApplication];
        [NSApp setActivationPolicy:NSApplicationActivationPolicyProhibited];

        CGEventMask mask =
            CGEventMaskBit(kCGEventMouseMoved) |
            CGEventMaskBit(kCGEventLeftMouseDown) |
            CGEventMaskBit(kCGEventLeftMouseUp) |
            CGEventMaskBit(kCGEventRightMouseDown) |
            CGEventMaskBit(kCGEventRightMouseUp) |
            CGEventMaskBit(kCGEventOtherMouseDown) |
            CGEventMaskBit(kCGEventOtherMouseUp) |
            CGEventMaskBit(kCGEventLeftMouseDragged) |
            CGEventMaskBit(kCGEventRightMouseDragged) |
            CGEventMaskBit(kCGEventOtherMouseDragged) |
            CGEventMaskBit(kCGEventScrollWheel) |
            CGEventMaskBit(14); // NX_SYSDEFINED

        gEventTap = CGEventTapCreate(
            kCGSessionEventTap,
            kCGHeadInsertEventTap,
            kCGEventTapOptionListenOnly,
            mask,
            eventTapCallback,
            NULL
        );

        if (!gEventTap) {
            // Accessibility / Input Monitoring permission not yet granted
            emitLine("PERMISSION_NEEDED accessibility");
        } else {
            CFRunLoopSourceRef src = CFMachPortCreateRunLoopSource(kCFAllocatorDefault, gEventTap, 0);
            CFRunLoopAddSource(CFRunLoopGetMain(), src, kCFRunLoopCommonModes);
            CGEventTapEnable(gEventTap, true);
            CFRelease(src);
        }

        startStdinReader();

        // Watchdog + cursor shape timer (120ms)
        dispatch_source_t timer = dispatch_source_create(DISPATCH_SOURCE_TYPE_TIMER, 0, 0, dispatch_get_main_queue());
        dispatch_source_set_timer(timer, dispatch_time(DISPATCH_TIME_NOW, 120 * NSEC_PER_MSEC), 120 * NSEC_PER_MSEC, 30 * NSEC_PER_MSEC);
        dispatch_source_set_event_handler(timer, ^{
            if (!gRunning) {
                restoreSystemCursor(YES);
                CFRunLoopStop(CFRunLoopGetMain());
                return;
            }
            if (gParentPid > 1 && kill(gParentPid, 0) != 0) {
                gRunning = 0;
                restoreSystemCursor(YES);
                CFRunLoopStop(CFRunLoopGetMain());
                return;
            }
            checkCursorKind();
        });
        dispatch_resume(timer);

        emitLine("READY");
        CFRunLoopRun();

        restoreSystemCursor(YES);
        if (gEventTap) {
            CGEventTapEnable(gEventTap, false);
            CFRelease(gEventTap);
            gEventTap = NULL;
        }
    }
    return 0;
}

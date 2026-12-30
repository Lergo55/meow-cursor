// MeowCursor macOS native input & cursor helper
// Protocol (stdout -> Electron):
//   READY
//   PERMISSION_NEEDED accessibility
//   M <x> <y>                 (global Quartz DIP coordinates)
//   D <btn> <x> <y>           (0=left, 1=right, 2=middle)
//   U <btn> <x> <y>
//   W <delta> <x> <y>
//   V <up|down|mute>
//   C <arrow|ibeam|resize|cross>
// Protocol (stdin <- Electron):
//   CURSOR_HIDE | CURSOR_RESTORE | CURSOR_FORCE_RESTORE | OVERLAY_ACTIVE | OVERLAY_PAUSED | QUIT

#import <Cocoa/Cocoa.h>
#import <CoreGraphics/CoreGraphics.h>
#import <ApplicationServices/ApplicationServices.h>
#import <IOKit/hidsystem/ev_keymap.h>
#import <dispatch/dispatch.h>
#import <signal.h>
#import <dlfcn.h>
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
static BOOL gHideRequested = NO;
static boolean_t (*cursorVisible)(void) = NULL;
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
        gBackgroundCursorEnabled = CGSSetConnectionProperty(cid, cid, key, kCFBooleanTrue) == kCGErrorSuccess;
    }
}

// Only release the hide request made by this connection.
static void showSystemCursor(void) {
    if (gCursorHidden && CGDisplayShowCursor(kCGNullDirectDisplay) == kCGErrorSuccess)
        gCursorHidden = NO;
}

static void reconcileCursor(void) {
    // The overlay suppresses its marker for native text and precision cursors.
    if (!gHideRequested || strcmp(gLastCursorKind, "arrow") != 0) {
        showSystemCursor();
        return;
    }
    if (!gBackgroundCursorEnabled) return;
    if (gCursorHidden) {
        // Clicking or switching apps may expose the arrow. Balance the
        // previous request before hiding again to avoid nesting hides.
        if (!cursorVisible || !cursorVisible()) return;
        showSystemCursor();
        if (gCursorHidden) return;
    }
    gCursorHidden = CGDisplayHideCursor(kCGNullDirectDisplay) == kCGErrorSuccess;
}

static void hideSystemCursor(void) {
    enableBackgroundCursorControl();
    gHideRequested = YES;
    reconcileCursor();
}

static void restoreSystemCursor(void) {
    gHideRequested = NO;
    showSystemCursor();
}

static void handleSignal(int sig) {
    (void)sig;
    gRunning = 0;
    restoreSystemCursor();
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

// currentSystemCursor may return a different object with the same image.
// Compare the smallest bitmap representation, including on Retina displays.
static NSData *cursorPixels(NSCursor *cursor) {
    NSBitmapImageRep *smallest = nil;
    for (NSImageRep *rep in cursor.image.representations) {
        if ([rep isKindOfClass:NSBitmapImageRep.class] &&
            (!smallest || rep.pixelsWide < smallest.pixelsWide))
            smallest = (NSBitmapImageRep *)rep;
    }
    if (!smallest.bitmapData || smallest.isPlanar) return nil;
    return [NSData dataWithBytes:smallest.bitmapData length:smallest.bytesPerRow * smallest.pixelsHigh];
}

static void checkCursorKind(void) {
    @autoreleasepool {
        static NSMutableDictionary *kinds;
        if (!kinds) {
            kinds = [NSMutableDictionary dictionary];
            void (^add)(NSCursor *, NSString *) = ^(NSCursor *cursor, NSString *kind) {
                NSData *pixels = cursorPixels(cursor);
                if (pixels) kinds[pixels] = kind;
            };
            add(NSCursor.IBeamCursor, @"ibeam");
            add(NSCursor.IBeamCursorForVerticalLayout, @"ibeam");
            add(NSCursor.crosshairCursor, @"cross");
            add(NSCursor.resizeLeftRightCursor, @"resize");
            add(NSCursor.resizeUpDownCursor, @"resize");
            if (@available(macOS 15.0, *)) {
                add(NSCursor.columnResizeCursor, @"resize");
                add(NSCursor.rowResizeCursor, @"resize");
                NSCursorFrameResizePosition edges[] = {
                    NSCursorFrameResizePositionTop, NSCursorFrameResizePositionBottom,
                    NSCursorFrameResizePositionLeft, NSCursorFrameResizePositionRight,
                    NSCursorFrameResizePositionTopLeft, NSCursorFrameResizePositionTopRight,
                    NSCursorFrameResizePositionBottomLeft, NSCursorFrameResizePositionBottomRight
                };
                for (size_t i = 0; i < sizeof(edges) / sizeof(edges[0]); i++)
                    add([NSCursor frameResizeCursorFromPosition:edges[i]
                        inDirections:NSCursorFrameResizeDirectionsAll], @"resize");
            }
        }
        NSData *pixels = cursorPixels(NSCursor.currentSystemCursor);
        NSString *match = pixels ? kinds[pixels] : nil;
        const char *kind = match ? match.UTF8String : "arrow";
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
                    restoreSystemCursor();
                } else if ([cmd isEqualToString:@"CURSOR_FORCE_RESTORE"]) {
                    restoreSystemCursor();
                } else if ([cmd isEqualToString:@"QUIT"]) {
                    gRunning = 0;
                    restoreSystemCursor();
                    CFRunLoopStop(CFRunLoopGetMain());
                }
            });
        }
        dispatch_async(dispatch_get_main_queue(), ^{
            gRunning = 0;
            restoreSystemCursor();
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

        // Optional on newer systems. Without it, retain one-shot hiding.
        cursorVisible = dlsym(RTLD_DEFAULT, "CGCursorIsVisible");
        startStdinReader();

        // Watchdog and native cursor tracking
        dispatch_source_t timer = dispatch_source_create(DISPATCH_SOURCE_TYPE_TIMER, 0, 0, dispatch_get_main_queue());
        dispatch_source_set_timer(timer, dispatch_time(DISPATCH_TIME_NOW, 33 * NSEC_PER_MSEC), 33 * NSEC_PER_MSEC, 4 * NSEC_PER_MSEC);
        dispatch_source_set_event_handler(timer, ^{
            if (!gRunning) {
                restoreSystemCursor();
                CFRunLoopStop(CFRunLoopGetMain());
                return;
            }
            if (gParentPid > 1 && kill(gParentPid, 0) != 0) {
                gRunning = 0;
                restoreSystemCursor();
                CFRunLoopStop(CFRunLoopGetMain());
                return;
            }
            checkCursorKind();
            reconcileCursor();
        });
        dispatch_resume(timer);

        emitLine("READY");
        CFRunLoopRun();

        restoreSystemCursor();
        if (gEventTap) {
            CGEventTapEnable(gEventTap, false);
            CFRelease(gEventTap);
            gEventTap = NULL;
        }
    }
    return 0;
}

// MeowCursor Linux X11 native input & cursor helper (XInput2 + XFixes)
// Protocol (stdout -> Electron):
//   READY
//   M <x> <y>
//   D <btn> <x> <y>           (0=left, 1=right, 2=middle)
//   U <btn> <x> <y>
//   W <delta> <x> <y>
//   V <up|down|mute>
//   C <arrow|ibeam|special>
// Protocol (stdin <- Electron):
//   CURSOR_HIDE | CURSOR_RESTORE | CURSOR_FORCE_RESTORE | OVERLAY_ACTIVE | OVERLAY_PAUSED | QUIT

#define _GNU_SOURCE
#include <X11/Xlib.h>
#include <X11/keysym.h>
#include <X11/XF86keysym.h>
#include <X11/extensions/XInput2.h>
#include <X11/extensions/Xfixes.h>
#include <poll.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <sys/prctl.h>
#include <time.h>
#include <unistd.h>

static volatile sig_atomic_t gRunning = 1;
static int gCursorHidden = 0;
static Display *gDisplay = NULL;
static Window gRoot = None;
static pid_t gParentPid = 0;
static char gLastCursorKind[16] = "arrow";
static int gLastX = -99999;
static int gLastY = -99999;
static long long gLastMoveMs = 0;

static long long nowMs(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (long long)ts.tv_sec * 1000LL + ts.tv_nsec / 1000000LL;
}

static void emitLine(const char *line) {
    if (!line) return;
    fputs(line, stdout);
    fputc('\n', stdout);
    fflush(stdout);
}

static void hideCursor(void) {
    if (!gDisplay || gCursorHidden) return;
    XFixesHideCursor(gDisplay, gRoot);
    XFlush(gDisplay);
    gCursorHidden = 1;
}

static void restoreCursor(int force) {
    if (!gDisplay) return;
    if (!gCursorHidden && !force) return;
    XFixesShowCursor(gDisplay, gRoot);
    XFlush(gDisplay);
    gCursorHidden = 0;
}

static void handleSignal(int sig) {
    (void)sig;
    gRunning = 0;
}

static int queryPointerPos(int *outX, int *outY) {
    Window retRoot = None, retChild = None;
    int rx = 0, ry = 0, wx = 0, wy = 0;
    unsigned int mask = 0;
    if (XQueryPointer(gDisplay, gRoot, &retRoot, &retChild, &rx, &ry, &wx, &wy, &mask)) {
        *outX = rx;
        *outY = ry;
        return 1;
    }
    return 0;
}

static void checkCursorKind(void) {
    if (!gDisplay) return;
    XFixesCursorImage *img = XFixesGetCursorImage(gDisplay);
    const char *kind = "arrow";
    if (img) {
        if (img->name) {
            if (strcasestr(img->name, "xterm") ||
                strcasestr(img->name, "text") ||
                strcasestr(img->name, "ibeam") ||
                strcasestr(img->name, "beam")) {
                kind = "ibeam";
            } else if (strcasestr(img->name, "resize") ||
                       strcasestr(img->name, "sb_") ||
                       strcasestr(img->name, "cross") ||
                       strcasestr(img->name, "move") ||
                       strcasestr(img->name, "fleur")) {
                kind = "special";
            }
        }
        XFree(img);
    }
    if (strcmp(kind, gLastCursorKind) != 0) {
        strncpy(gLastCursorKind, kind, sizeof(gLastCursorKind) - 1);
        gLastCursorKind[sizeof(gLastCursorKind) - 1] = '\0';
        char buf[32];
        snprintf(buf, sizeof(buf), "C %s", kind);
        emitLine(buf);
    }
}

static void processStdinCommand(const char *cmd) {
    if (strcmp(cmd, "CURSOR_HIDE") == 0) {
        hideCursor();
    } else if (strcmp(cmd, "CURSOR_RESTORE") == 0) {
        restoreCursor(0);
    } else if (strcmp(cmd, "CURSOR_FORCE_RESTORE") == 0) {
        restoreCursor(1);
    } else if (strcmp(cmd, "QUIT") == 0) {
        gRunning = 0;
    }
}

int main(int argc, char **argv) {
    if (argc >= 2) {
        gParentPid = (pid_t)atoi(argv[1]);
    }

    // Automatically terminate (and let X11 restore cursor via XFixes) if parent Electron dies unexpectedly
    prctl(PR_SET_PDEATHSIG, SIGTERM);
    signal(SIGINT, handleSignal);
    signal(SIGTERM, handleSignal);
    signal(SIGPIPE, SIG_IGN);

    gDisplay = XOpenDisplay(NULL);
    if (!gDisplay) {
        fprintf(stderr, "[linux-hook] Cannot open X11 display\n");
        return 2;
    }
    gRoot = DefaultRootWindow(gDisplay);

    int xiOpcode = 0, xiEvent = 0, xiError = 0;
    if (!XQueryExtension(gDisplay, "XInputExtension", &xiOpcode, &xiEvent, &xiError)) {
        fprintf(stderr, "[linux-hook] XInput2 extension not available\n");
        XCloseDisplay(gDisplay);
        return 3;
    }
    int major = 2, minor = 0;
    if (XIQueryVersion(gDisplay, &major, &minor) != Success) {
        fprintf(stderr, "[linux-hook] XInput2 version query failed\n");
        XCloseDisplay(gDisplay);
        return 4;
    }

    // Subscribe to global raw mouse motion, buttons, scroll & media keys on root window
    unsigned char maskBytes[XIMaskLen(XI_LASTEVENT)] = {0};
    XISetMask(maskBytes, XI_RawMotion);
    XISetMask(maskBytes, XI_RawButtonPress);
    XISetMask(maskBytes, XI_RawButtonRelease);
    XISetMask(maskBytes, XI_RawKeyPress);

    XIEventMask evMask;
    evMask.deviceid = XIAllMasterDevices;
    evMask.mask_len = sizeof(maskBytes);
    evMask.mask = maskBytes;
    XISelectEvents(gDisplay, gRoot, &evMask, 1);
    XSync(gDisplay, False);

    KeyCode kcVolUp = XKeysymToKeycode(gDisplay, XF86XK_AudioRaiseVolume);
    KeyCode kcVolDown = XKeysymToKeycode(gDisplay, XF86XK_AudioLowerVolume);
    KeyCode kcVolMute = XKeysymToKeycode(gDisplay, XF86XK_AudioMute);

    emitLine("READY");

    int xfd = ConnectionNumber(gDisplay);
    struct pollfd pfds[2];
    pfds[0].fd = xfd;
    pfds[0].events = POLLIN;
    pfds[1].fd = STDIN_FILENO;
    pfds[1].events = POLLIN;

    char stdinBuf[512];
    size_t stdinLen = 0;
    long long lastCursorCheckMs = 0;

    while (gRunning) {
        // Drain any already-queued X11 events before sleeping in poll()
        while (XPending(gDisplay) > 0 && gRunning) {
            XEvent ev;
            XNextEvent(gDisplay, &ev);
            if (ev.xcookie.type == GenericEvent && ev.xcookie.extension == xiOpcode &&
                XGetEventData(gDisplay, &ev.xcookie)) {
                XIRawEvent *raw = (XIRawEvent *)ev.xcookie.data;
                int evType = ev.xcookie.evtype;
                char line[96];

                if (evType == XI_RawMotion) {
                    long long t = nowMs();
                    if (t - gLastMoveMs >= 5) {
                        int px = 0, py = 0;
                        if (queryPointerPos(&px, &py) && (px != gLastX || py != gLastY)) {
                            gLastX = px;
                            gLastY = py;
                            gLastMoveMs = t;
                            snprintf(line, sizeof(line), "M %d %d", px, py);
                            emitLine(line);
                        }
                    }
                } else if (evType == XI_RawButtonPress || evType == XI_RawButtonRelease) {
                    int px = 0, py = 0;
                    queryPointerPos(&px, &py);
                    int detail = raw ? raw->detail : 0;
                    if (evType == XI_RawButtonPress && (detail == 4 || detail == 5)) {
                        snprintf(line, sizeof(line), "W %d %d %d", detail == 4 ? 120 : -120, px, py);
                        emitLine(line);
                    } else if (detail == 1 || detail == 2 || detail == 3) {
                        int btn = (detail == 1) ? 0 : (detail == 3 ? 1 : 2);
                        snprintf(line, sizeof(line), "%c %d %d %d",
                                 evType == XI_RawButtonPress ? 'D' : 'U', btn, px, py);
                        emitLine(line);
                    }
                } else if (evType == XI_RawKeyPress && raw) {
                    KeyCode kc = (KeyCode)raw->detail;
                    if (kcVolUp && kc == kcVolUp) {
                        emitLine("V up");
                    } else if (kcVolDown && kc == kcVolDown) {
                        emitLine("V down");
                    } else if (kcVolMute && kc == kcVolMute) {
                        emitLine("V mute");
                    }
                }
                XFreeEventData(gDisplay, &ev.xcookie);
            }
        }

        if (!gRunning) break;

        int rc = poll(pfds, 2, 80);
        if (rc < 0) {
            if (!gRunning) break;
            continue;
        }

        // Check stdin commands from Electron
        if (pfds[1].revents & (POLLIN | POLLHUP | POLLERR)) {
            ssize_t n = read(STDIN_FILENO, stdinBuf + stdinLen, sizeof(stdinBuf) - stdinLen - 1);
            if (n <= 0) {
                gRunning = 0;
                break;
            }
            stdinLen += (size_t)n;
            stdinBuf[stdinLen] = '\0';
            char *nl;
            while ((nl = strchr(stdinBuf, '\n')) != NULL) {
                *nl = '\0';
                size_t lineLen = strlen(stdinBuf);
                if (lineLen > 0 && stdinBuf[lineLen - 1] == '\r') stdinBuf[lineLen - 1] = '\0';
                if (stdinBuf[0] != '\0') processStdinCommand(stdinBuf);
                size_t rem = stdinLen - (size_t)((nl - stdinBuf) + 1);
                memmove(stdinBuf, nl + 1, rem);
                stdinLen = rem;
                stdinBuf[stdinLen] = '\0';
            }
        }

        if (pfds[0].revents & (POLLHUP | POLLERR)) {
            gRunning = 0;
            break;
        }

        long long t = nowMs();
        if (t - lastCursorCheckMs >= 140) {
            lastCursorCheckMs = t;
            if (gParentPid > 1 && kill(gParentPid, 0) != 0) {
                gRunning = 0;
                break;
            }
            checkCursorKind();
        }
    }

    restoreCursor(1);
    XCloseDisplay(gDisplay);
    gDisplay = NULL;
    return 0;
}

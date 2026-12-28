using System;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;

namespace MeowCursorHook
{
    internal static class Program
    {
        private const int WH_KEYBOARD_LL = 13;
        private const int WH_MOUSE_LL = 14;

        private const int WM_MOUSEMOVE = 0x0200;
        private const int WM_LBUTTONDOWN = 0x0201;
        private const int WM_LBUTTONUP = 0x0202;
        private const int WM_RBUTTONDOWN = 0x0204;
        private const int WM_RBUTTONUP = 0x0205;
        private const int WM_MBUTTONDOWN = 0x0207;
        private const int WM_MBUTTONUP = 0x0208;
        private const int WM_MOUSEWHEEL = 0x020A;
        private const int WM_MOUSEHWHEEL = 0x020E;

        private const int WM_KEYDOWN = 0x0100;
        private const int WM_SYSKEYDOWN = 0x0104;
        private const int WM_QUIT = 0x0012;

        private const int VK_VOLUME_MUTE = 0xAD;
        private const int VK_VOLUME_DOWN = 0xAE;
        private const int VK_VOLUME_UP = 0xAF;

        private const uint SPI_SETCURSORS = 0x0057;
        private const uint OCR_NORMAL = 32512;
        private const uint OCR_IBEAM = 32513;
        private const uint OCR_CROSS = 32515;
        private const uint OCR_SIZENWSE = 32642;
        private const uint OCR_SIZENESW = 32643;
        private const uint OCR_SIZEWE = 32644;
        private const uint OCR_SIZENS = 32645;
        private const uint OCR_SIZEALL = 32646;
        private const uint OCR_HAND = 32649;
        private const uint OCR_APPSTARTING = 32650;

        private const uint CURSOR_SHOWING = 0x00000001;

        private static readonly IntPtr DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = new IntPtr(-4);

        private delegate IntPtr LowLevelHookProc(int nCode, IntPtr wParam, IntPtr lParam);
        private delegate bool ConsoleCtrlHandlerDelegate(int ctrlType);

        [StructLayout(LayoutKind.Sequential)]
        private struct POINT
        {
            public int x;
            public int y;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct MSLLHOOKSTRUCT
        {
            public POINT pt;
            public uint mouseData;
            public uint flags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct KBDLLHOOKSTRUCT
        {
            public uint vkCode;
            public uint scanCode;
            public uint flags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct CURSORINFO
        {
            public int cbSize;
            public uint flags;
            public IntPtr hCursor;
            public POINT ptScreenPos;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct MSG
        {
            public IntPtr hwnd;
            public uint message;
            public IntPtr wParam;
            public IntPtr lParam;
            public uint time;
            public POINT pt;
        }

        [DllImport("user32.dll", SetLastError = true)]
        private static extern IntPtr SetWindowsHookEx(int idHook, LowLevelHookProc lpfn, IntPtr hMod, uint dwThreadId);

        [DllImport("user32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool UnhookWindowsHookEx(IntPtr hhk);

        [DllImport("user32.dll")]
        private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

        [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern IntPtr GetModuleHandle(string lpModuleName);

        [DllImport("kernel32.dll")]
        private static extern uint GetCurrentThreadId();

        [DllImport("user32.dll")]
        private static extern int GetMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);

        [DllImport("user32.dll")]
        private static extern bool TranslateMessage(ref MSG lpMsg);

        [DllImport("user32.dll")]
        private static extern IntPtr DispatchMessage(ref MSG lpMsg);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool PostThreadMessage(uint idThread, uint Msg, IntPtr wParam, IntPtr lParam);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern IntPtr CreateCursor(IntPtr hInst, int xHotSpot, int yHotSpot, int nWidth, int nHeight, byte[] pvANDPlane, byte[] pvXORPlane);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern IntPtr CopyIcon(IntPtr hIcon);

        [DllImport("user32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool DestroyCursor(IntPtr hCursor);

        [DllImport("user32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool SetSystemCursor(IntPtr hcur, uint id);

        [DllImport("user32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool SystemParametersInfo(uint uiAction, uint uiParam, IntPtr pvParam, uint fWinIni);

        [DllImport("user32.dll")]
        private static extern IntPtr LoadCursor(IntPtr hInstance, IntPtr lpCursorName);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool GetCursorInfo(ref CURSORINFO pci);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool GetCursorPos(out POINT lpPoint);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool SetProcessDPIAware();

        [DllImport("user32.dll")]
        private static extern bool SetProcessDpiAwarenessContext(IntPtr dpiContext);

        [DllImport("kernel32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool SetConsoleCtrlHandler(ConsoleCtrlHandlerDelegate handler, bool add);

        private static IntPtr _mouseHook = IntPtr.Zero;
        private static IntPtr _keyHook = IntPtr.Zero;
        private static LowLevelHookProc _mouseProc;
        private static LowLevelHookProc _keyProc;
        private static ConsoleCtrlHandlerDelegate _ctrlHandler;

        private static uint _mainThreadId;
        private static volatile bool _running = true;
        private static volatile bool _cursorHidden = false;
        private static readonly object _cursorLock = new object();

        private static IntPtr _blankCursorTemplate = IntPtr.Zero;
        private static IntPtr _hIBeam = IntPtr.Zero;
        private static IntPtr _hCross = IntPtr.Zero;
        private static IntPtr[] _hResizeCursors = new IntPtr[0];

        private static readonly ConcurrentQueue<string> _outQueue = new ConcurrentQueue<string>();
        private static readonly AutoResetEvent _outSignal = new AutoResetEvent(false);

        private static readonly Stopwatch _sw = Stopwatch.StartNew();
        private static long _lastMoveTicks = 0;
        private static readonly long _moveIntervalTicks = (Stopwatch.Frequency * 7) / 1000; // ~7ms (~140Hz max)

        private static void Enqueue(string line)
        {
            if (!_running) return;
            _outQueue.Enqueue(line);
            _outSignal.Set();
        }

        private static void InitDpiAwareness()
        {
            try
            {
                SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
            }
            catch
            {
                try { SetProcessDPIAware(); } catch { }
            }
        }

        private static void CacheStandardCursors()
        {
            _hIBeam = LoadCursor(IntPtr.Zero, new IntPtr((int)OCR_IBEAM));
            _hCross = LoadCursor(IntPtr.Zero, new IntPtr((int)OCR_CROSS));
            _hResizeCursors = new IntPtr[]
            {
                LoadCursor(IntPtr.Zero, new IntPtr((int)OCR_SIZENWSE)),
                LoadCursor(IntPtr.Zero, new IntPtr((int)OCR_SIZENESW)),
                LoadCursor(IntPtr.Zero, new IntPtr((int)OCR_SIZEWE)),
                LoadCursor(IntPtr.Zero, new IntPtr((int)OCR_SIZENS)),
                LoadCursor(IntPtr.Zero, new IntPtr((int)OCR_SIZEALL))
            };
        }

        private static void EnsureBlankCursorTemplate()
        {
            if (_blankCursorTemplate != IntPtr.Zero) return;
            byte[] andMask = new byte[128];
            byte[] xorMask = new byte[128];
            for (int i = 0; i < andMask.Length; i++)
            {
                andMask[i] = 0xFF;
                xorMask[i] = 0x00;
            }
            _blankCursorTemplate = CreateCursor(IntPtr.Zero, 0, 0, 32, 32, andMask, xorMask);
        }

        private static void HideSystemCursor()
        {
            lock (_cursorLock)
            {
                if (_cursorHidden) return;
                EnsureBlankCursorTemplate();
                if (_blankCursorTemplate == IntPtr.Zero) return;

                uint[] idsToReplace = new uint[] { OCR_NORMAL, OCR_HAND, OCR_APPSTARTING };
                for (int i = 0; i < idsToReplace.Length; i++)
                {
                    IntPtr copy = CopyIcon(_blankCursorTemplate);
                    if (copy != IntPtr.Zero)
                    {
                        SetSystemCursor(copy, idsToReplace[i]);
                    }
                }
                _cursorHidden = true;
            }
        }

        private static void RestoreSystemCursor()
        {
            lock (_cursorLock)
            {
                if (!_cursorHidden) return;
                SystemParametersInfo(SPI_SETCURSORS, 0, IntPtr.Zero, 0);
                _cursorHidden = false;
            }
        }

        private static void ForceRestoreSystemCursor()
        {
            lock (_cursorLock)
            {
                SystemParametersInfo(SPI_SETCURSORS, 0, IntPtr.Zero, 0);
                _cursorHidden = false;
            }
        }

        private static IntPtr MouseHookCallback(int nCode, IntPtr wParam, IntPtr lParam)
        {
            if (nCode >= 0)
            {
                int msg = wParam.ToInt32();
                MSLLHOOKSTRUCT info = (MSLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(MSLLHOOKSTRUCT));

                switch (msg)
                {
                    case WM_MOUSEMOVE:
                        long now = _sw.ElapsedTicks;
                        if (now - _lastMoveTicks >= _moveIntervalTicks)
                        {
                            _lastMoveTicks = now;
                            Enqueue("M " + info.pt.x + " " + info.pt.y);
                        }
                        break;
                    case WM_LBUTTONDOWN:
                        _lastMoveTicks = _sw.ElapsedTicks;
                        Enqueue("D 0 " + info.pt.x + " " + info.pt.y);
                        break;
                    case WM_LBUTTONUP:
                        Enqueue("U 0 " + info.pt.x + " " + info.pt.y);
                        break;
                    case WM_RBUTTONDOWN:
                        Enqueue("D 2 " + info.pt.x + " " + info.pt.y);
                        break;
                    case WM_RBUTTONUP:
                        Enqueue("U 2 " + info.pt.x + " " + info.pt.y);
                        break;
                    case WM_MBUTTONDOWN:
                        Enqueue("D 1 " + info.pt.x + " " + info.pt.y);
                        break;
                    case WM_MBUTTONUP:
                        Enqueue("U 1 " + info.pt.x + " " + info.pt.y);
                        break;
                    case WM_MOUSEWHEEL:
                        short delta = (short)((info.mouseData >> 16) & 0xFFFF);
                        Enqueue("W " + delta + " " + info.pt.x + " " + info.pt.y);
                        break;
                    case WM_MOUSEHWHEEL:
                        short hdelta = (short)((info.mouseData >> 16) & 0xFFFF);
                        Enqueue("W " + hdelta + " " + info.pt.x + " " + info.pt.y);
                        break;
                }
            }
            return CallNextHookEx(_mouseHook, nCode, wParam, lParam);
        }

        private static IntPtr KeyHookCallback(int nCode, IntPtr wParam, IntPtr lParam)
        {
            if (nCode >= 0)
            {
                int msg = wParam.ToInt32();
                if (msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN)
                {
                    // Privacy guarantee: inspect ONLY media volume keys; ignore all other keys.
                    KBDLLHOOKSTRUCT info = (KBDLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(KBDLLHOOKSTRUCT));
                    if (info.vkCode == VK_VOLUME_UP)
                    {
                        Enqueue("V up");
                    }
                    else if (info.vkCode == VK_VOLUME_DOWN)
                    {
                        Enqueue("V down");
                    }
                    else if (info.vkCode == VK_VOLUME_MUTE)
                    {
                        Enqueue("V mute");
                    }
                }
            }
            return CallNextHookEx(_keyHook, nCode, wParam, lParam);
        }

        private static void Shutdown()
        {
            if (!_running) return;
            _running = false;
            RestoreSystemCursor();
            _outSignal.Set();
            if (_mainThreadId != 0)
            {
                PostThreadMessage(_mainThreadId, WM_QUIT, IntPtr.Zero, IntPtr.Zero);
            }
        }

        private static void WriterLoop()
        {
            try
            {
                while (_running || !_outQueue.IsEmpty)
                {
                    string line;
                    while (_outQueue.TryDequeue(out line))
                    {
                        Console.Out.WriteLine(line);
                    }
                    Console.Out.Flush();
                    if (!_running) break;
                    _outSignal.WaitOne(50);
                }
            }
            catch
            {
                Shutdown();
            }
        }

        private static void CommandLoop()
        {
            try
            {
                string line;
                while (_running && (line = Console.In.ReadLine()) != null)
                {
                    string cmd = line.Trim();
                    if (cmd == "CURSOR_HIDE")
                    {
                        HideSystemCursor();
                    }
                    else if (cmd == "CURSOR_RESTORE")
                    {
                        RestoreSystemCursor();
                    }
                    else if (cmd == "CURSOR_FORCE_RESTORE")
                    {
                        ForceRestoreSystemCursor();
                    }
                    else if (cmd == "PING")
                    {
                        Enqueue("PONG");
                    }
                    else if (cmd == "QUIT")
                    {
                        Shutdown();
                        break;
                    }
                }
            }
            catch
            {
            }
            finally
            {
                Shutdown();
            }
        }

        private static void CursorTypePoller()
        {
            string lastType = "normal";
            while (_running)
            {
                try
                {
                    CURSORINFO ci = new CURSORINFO();
                    ci.cbSize = Marshal.SizeOf(typeof(CURSORINFO));
                    if (GetCursorInfo(ref ci))
                    {
                        string kind = "normal";
                        if ((ci.flags & CURSOR_SHOWING) == 0)
                        {
                            kind = "hidden";
                        }
                        else if (ci.hCursor == _hIBeam)
                        {
                            kind = "ibeam";
                        }
                        else if (ci.hCursor == _hCross)
                        {
                            kind = "cross";
                        }
                        else
                        {
                            for (int i = 0; i < _hResizeCursors.Length; i++)
                            {
                                if (ci.hCursor == _hResizeCursors[i])
                                {
                                    kind = "resize";
                                    break;
                                }
                            }
                        }

                        if (kind != lastType)
                        {
                            lastType = kind;
                            Enqueue("C " + kind);
                        }
                    }
                }
                catch { }
                Thread.Sleep(45);
            }
        }

        private static void WatchParentProcess(int parentPid)
        {
            try
            {
                Process parent = Process.GetProcessById(parentPid);
                parent.WaitForExit();
            }
            catch
            {
                // Parent already exited
            }
            finally
            {
                Shutdown();
            }
        }

        public static int Main(string[] args)
        {
            InitDpiAwareness();
            CacheStandardCursors();
            _mainThreadId = GetCurrentThreadId();

            // Safety nets to guarantee system cursor is always restored on exit
            AppDomain.CurrentDomain.ProcessExit += delegate { RestoreSystemCursor(); };
            _ctrlHandler = delegate(int ctrlType)
            {
                Shutdown();
                return false;
            };
            SetConsoleCtrlHandler(_ctrlHandler, true);

            // Optional parent PID watchdog
            if (args != null && args.Length > 0)
            {
                int parentPid;
                if (int.TryParse(args[0], out parentPid) && parentPid > 0)
                {
                    Thread watchdog = new Thread(delegate() { WatchParentProcess(parentPid); });
                    watchdog.IsBackground = true;
                    watchdog.Start();
                }
            }

            Thread writerThread = new Thread(WriterLoop);
            writerThread.IsBackground = true;
            writerThread.Start();

            Thread cmdThread = new Thread(CommandLoop);
            cmdThread.IsBackground = true;
            cmdThread.Start();

            Thread cursorPoller = new Thread(CursorTypePoller);
            cursorPoller.IsBackground = true;
            cursorPoller.Start();

            _mouseProc = MouseHookCallback;
            _keyProc = KeyHookCallback;

            IntPtr hMod = GetModuleHandle(null);
            _mouseHook = SetWindowsHookEx(WH_MOUSE_LL, _mouseProc, hMod, 0);
            _keyHook = SetWindowsHookEx(WH_KEYBOARD_LL, _keyProc, hMod, 0);

            POINT initialPt;
            if (GetCursorPos(out initialPt))
            {
                Enqueue("M " + initialPt.x + " " + initialPt.y);
            }
            Enqueue("READY");

            MSG msg;
            while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0)
            {
                TranslateMessage(ref msg);
                DispatchMessage(ref msg);
            }

            RestoreSystemCursor();

            if (_mouseHook != IntPtr.Zero)
            {
                UnhookWindowsHookEx(_mouseHook);
                _mouseHook = IntPtr.Zero;
            }
            if (_keyHook != IntPtr.Zero)
            {
                UnhookWindowsHookEx(_keyHook);
                _keyHook = IntPtr.Zero;
            }
            if (_blankCursorTemplate != IntPtr.Zero)
            {
                DestroyCursor(_blankCursorTemplate);
                _blankCursorTemplate = IntPtr.Zero;
            }

            return 0;
        }
    }
}

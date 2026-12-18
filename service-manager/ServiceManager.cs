using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.ServiceProcess;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace HmsControlCenter
{
    internal static class Program
    {
        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();

        [STAThread]
        private static void Main()
        {
            try { SetProcessDPIAware(); } catch (Exception) { }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm());
        }
    }

    internal enum SvcState
    {
        NotInstalled,
        Running,
        Stopped,
        Pending,
        Unknown
    }

    internal sealed class CardPanel : Panel
    {
        public int CornerRadius = 10;
        public Color BorderColor = Color.FromArgb(226, 232, 240);

        public CardPanel()
        {
            DoubleBuffered = true;
            BackColor = Color.White;
            Padding = new Padding(16);
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            base.OnPaint(e);
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            Rectangle rect = new Rectangle(0, 0, Width - 1, Height - 1);
            using (GraphicsPath path = RoundedRect(rect, CornerRadius))
            using (Pen pen = new Pen(BorderColor, 1F))
            {
                e.Graphics.DrawPath(pen, path);
            }
        }

        private static GraphicsPath RoundedRect(Rectangle bounds, int radius)
        {
            int d = radius * 2;
            GraphicsPath path = new GraphicsPath();
            path.AddArc(bounds.X, bounds.Y, d, d, 180, 90);
            path.AddArc(bounds.Right - d, bounds.Y, d, d, 270, 90);
            path.AddArc(bounds.Right - d, bounds.Bottom - d, d, d, 0, 90);
            path.AddArc(bounds.X, bounds.Bottom - d, d, d, 90, 90);
            path.CloseFigure();
            return path;
        }
    }

    internal sealed class MainForm : Form
    {
        private static readonly string[] ServiceNames = { "hms.exe", "hms" };
        private static readonly Color CanvasBg = Color.FromArgb(248, 250, 252);
        private static readonly Color PrimaryBlue = Color.FromArgb(37, 99, 235);
        private static readonly Color DangerRed = Color.FromArgb(220, 38, 38);
        private static readonly Color SuccessGreen = Color.FromArgb(22, 163, 74);
        private static readonly Color TextPrimary = Color.FromArgb(15, 23, 42);
        private static readonly Color TextMuted = Color.FromArgb(100, 116, 139);
        private static readonly Color Hairline = Color.FromArgb(226, 232, 240);
        private static readonly Color ConsoleBg = Color.FromArgb(15, 23, 42);

        private readonly string _root;
        private readonly string _node;

        // Top AppBar & Navigation
        private Label _pillStatus;
        private Button[] _navBtns;
        private Panel _navIndicator;
        private Panel[] _pages;
        private int _activePage;

        // Tab 0: Service
        private Label _svcStatusTitle;
        private Label _svcInfo;
        private TextBox _txtServicePort;
        private Label _busyText;
        private Button _btnInstall;
        private Button _btnRestart;
        private Button _btnUninstall;
        private ProgressBar _progress;
        private TextBox _log;

        // Tab 1: Runtime Logs
        private Button _btnTabOut;
        private Button _btnTabErr;
        private CheckBox _chkAutoScroll;
        private TextBox _outLog;
        private TextBox _errLog;
        private bool _showingErrLog;
        private string _outLogPath;
        private string _errLogPath;
        private long _outLogPos;
        private long _errLogPos;

        // Tab 2: Cloudflare Tunnel
        private RadioButton _rbQuick;
        private RadioButton _rbToken;
        private TextBox _txtPort;
        private TextBox _txtToken;
        private Label _lblPort;
        private Label _lblToken;
        private Label _lblTunnelStatus;
        private TextBox _txtPublicUrl;
        private Button _btnTunnelToggle;
        private Button _btnDownloadCf;
        private Button _btnCopyUrl;
        private Button _btnOpenUrl;
        private TextBox _tunnelLog;
        private Process _tunnelProc;
        private bool _tunnelRunning;
        private string _cloudflaredPath;
        private Button _btnTunnelSvcInstall;
        private Button _btnTunnelSvcUninstall;

        // System Tray
        private NotifyIcon _trayIcon;
        private bool _allowExit;

        private System.Windows.Forms.Timer _timer;
        private System.Windows.Forms.Timer _logTimer;
        private volatile bool _busy;
        private SvcState _state = SvcState.Unknown;

        public MainForm()
        {
            _root = FindRoot();
            _node = FindNode();
            _cloudflaredPath = FindCloudflared();

            Text = "HMS Control Center";
            Font = new Font("Segoe UI", 9F);
            BackColor = CanvasBg;
            StartPosition = FormStartPosition.CenterScreen;
            ClientSize = new Size(760, 640);
            MinimumSize = new Size(700, 600);

            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); }
            catch (Exception) { }

            BuildUi();
            InitTrayIcon();
            LoadSavedPort();
            LoadSavedToken();
            UpdateCloudflaredUi();

            Log("HMS Control Center siap.");
            if (_root == null)
                Log("PERINGATAN: win-service.js tidak ditemukan. Letakkan EXE ini di folder proyek HMS.");
            if (_node == null)
                Log("PERINGATAN: node.exe tidak ditemukan di PATH. Pasang Node.js terlebih dahulu.");

            _timer = new System.Windows.Forms.Timer();
            _timer.Interval = 1500;
            _timer.Tick += delegate { RefreshState(); };
            _timer.Start();
            RefreshState();

            InitRuntimeLogPaths();
            PollRuntimeLogs(true);
            _logTimer = new System.Windows.Forms.Timer();
            _logTimer.Interval = 1000;
            _logTimer.Tick += delegate { PollRuntimeLogs(false); };
            _logTimer.Start();

            FormClosing += OnFormClosing;
        }

        private void InitTrayIcon()
        {
            _trayIcon = new NotifyIcon();
            _trayIcon.Text = "HMS Control Center";
            try { _trayIcon.Icon = Icon ?? SystemIcons.Application; }
            catch (Exception) { _trayIcon.Icon = SystemIcons.Application; }
            _trayIcon.Visible = true;
            _trayIcon.DoubleClick += delegate { RestoreFromTray(); };

            ContextMenuStrip menu = new ContextMenuStrip();
            menu.Items.Add("Buka HMS Control Center", null, delegate { RestoreFromTray(); });
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("Keluar (Hentikan Tunnel)", null, delegate
            {
                _allowExit = true;
                StopTunnelProcess();
                if (_trayIcon != null) _trayIcon.Visible = false;
                Close();
            });
            _trayIcon.ContextMenuStrip = menu;
        }

        private void RestoreFromTray()
        {
            Show();
            WindowState = FormWindowState.Normal;
            Activate();
        }

        private void OnFormClosing(object sender, FormClosingEventArgs e)
        {
            if (!_allowExit && e.CloseReason == CloseReason.UserClosing && _tunnelRunning)
            {
                e.Cancel = true;
                Hide();
                if (_trayIcon != null)
                {
                    _trayIcon.ShowBalloonTip(
                        2500,
                        "HMS Control Center",
                        "Tunnel tetap berjalan di background (System Tray). Klik kanan ikon tray untuk keluar penuh.",
                        ToolTipIcon.Info);
                }
                return;
            }
            StopTunnelProcess();
            if (_trayIcon != null)
            {
                _trayIcon.Visible = false;
                _trayIcon.Dispose();
                _trayIcon = null;
            }
        }

        // ---------------------------------------------------------------- UI

        private void BuildUi()
        {
            // Top AppBar
            Panel appBar = new Panel();
            appBar.Dock = DockStyle.Top;
            appBar.Height = 78;
            appBar.BackColor = Color.White;
            Controls.Add(appBar);

            Label title = new Label();
            title.Text = "HMS Control Center";
            title.Font = new Font("Segoe UI", 14F, FontStyle.Bold);
            title.ForeColor = TextPrimary;
            title.AutoSize = true;
            title.Location = new Point(22, 12);
            appBar.Controls.Add(title);

            Label subtitle = new Label();
            subtitle.Text = "Pusat kendali Windows Service, log runtime, dan akses online.";
            subtitle.Font = new Font("Segoe UI", 8.5F);
            subtitle.ForeColor = TextMuted;
            subtitle.AutoSize = true;
            subtitle.Location = new Point(23, 46);
            appBar.Controls.Add(subtitle);

            _pillStatus = new Label();
            _pillStatus.Text = "\u25CF Memeriksa...";
            _pillStatus.Font = new Font("Segoe UI", 8.5F, FontStyle.Bold);
            _pillStatus.TextAlign = ContentAlignment.MiddleCenter;
            _pillStatus.Size = new Size(164, 30);
            _pillStatus.Location = new Point(574, 24);
            _pillStatus.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            _pillStatus.BackColor = Color.FromArgb(241, 245, 249);
            _pillStatus.ForeColor = TextMuted;
            appBar.Controls.Add(_pillStatus);

            Panel appBarLine = new Panel();
            appBarLine.Dock = DockStyle.Bottom;
            appBarLine.Height = 1;
            appBarLine.BackColor = Hairline;
            appBar.Controls.Add(appBarLine);

            // Material Navigation Bar
            Panel navBar = new Panel();
            navBar.Dock = DockStyle.Top;
            navBar.Height = 46;
            navBar.BackColor = Color.White;
            Controls.Add(navBar);
            navBar.BringToFront();

            string[] tabTitles = { "Service && Status", "Log Runtime", "Tunnel Online" };
            _navBtns = new Button[tabTitles.Length];
            int x = 20;
            for (int i = 0; i < tabTitles.Length; i++)
            {
                int idx = i;
                Button b = new Button();
                b.Text = tabTitles[i];
                b.FlatStyle = FlatStyle.Flat;
                b.FlatAppearance.BorderSize = 0;
                b.FlatAppearance.MouseOverBackColor = Color.FromArgb(248, 250, 252);
                b.BackColor = Color.White;
                b.Font = new Font("Segoe UI", 9.5F, FontStyle.Bold);
                b.Cursor = Cursors.Hand;
                b.Size = new Size(166, 42);
                b.Location = new Point(x, 0);
                b.Click += delegate { SwitchPage(idx); };
                navBar.Controls.Add(b);
                _navBtns[i] = b;
                x += 170;
            }

            _navIndicator = new Panel();
            _navIndicator.Height = 3;
            _navIndicator.Width = 166;
            _navIndicator.BackColor = PrimaryBlue;
            _navIndicator.Location = new Point(20, 42);
            navBar.Controls.Add(_navIndicator);
            _navIndicator.BringToFront();

            Panel navLine = new Panel();
            navLine.Dock = DockStyle.Bottom;
            navLine.Height = 1;
            navLine.BackColor = Hairline;
            navBar.Controls.Add(navLine);

            // Pages Container
            Panel content = new Panel();
            content.Dock = DockStyle.Fill;
            content.BackColor = CanvasBg;
            content.Padding = new Padding(20, 16, 20, 18);
            Controls.Add(content);
            content.BringToFront();

            _pages = new Panel[3];
            _pages[0] = BuildServicePage();
            _pages[1] = BuildRuntimeLogPage();
            _pages[2] = BuildTunnelPage();

            foreach (Panel p in _pages)
            {
                p.Dock = DockStyle.Fill;
                p.BackColor = CanvasBg;
                content.Controls.Add(p);
            }

            SwitchPage(0);
        }

        private void SwitchPage(int idx)
        {
            _activePage = idx;
            for (int i = 0; i < _pages.Length; i++)
            {
                _pages[i].Visible = (i == idx);
                _navBtns[i].ForeColor = (i == idx) ? PrimaryBlue : TextMuted;
            }
            _navIndicator.Left = _navBtns[idx].Left;
            _navIndicator.Width = _navBtns[idx].Width;
        }

        private Panel BuildServicePage()
        {
            Panel page = new Panel();
            page.Size = new Size(720, 480);

            CardPanel card = new CardPanel();
            card.Location = new Point(0, 0);
            card.Size = new Size(720, 224);
            card.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            page.Controls.Add(card);

            _svcStatusTitle = new Label();
            _svcStatusTitle.Text = "Memeriksa status service...";
            _svcStatusTitle.Font = new Font("Segoe UI", 11.5F, FontStyle.Bold);
            _svcStatusTitle.ForeColor = TextPrimary;
            _svcStatusTitle.AutoSize = true;
            _svcStatusTitle.Location = new Point(18, 14);
            card.Controls.Add(_svcStatusTitle);

            _svcInfo = new Label();
            _svcInfo.Font = new Font("Segoe UI", 8.5F);
            _svcInfo.ForeColor = TextMuted;
            _svcInfo.AutoEllipsis = true;
            _svcInfo.Location = new Point(19, 46);
            _svcInfo.Size = new Size(680, 68);
            _svcInfo.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            card.Controls.Add(_svcInfo);

            Label lblSvcPort = new Label();
            lblSvcPort.Text = "Port Server:";
            lblSvcPort.Font = new Font("Segoe UI", 8.5F, FontStyle.Bold);
            lblSvcPort.ForeColor = TextMuted;
            lblSvcPort.AutoSize = true;
            lblSvcPort.Location = new Point(19, 124);
            card.Controls.Add(lblSvcPort);

            _txtServicePort = new TextBox();
            _txtServicePort.Text = "3000";
            _txtServicePort.Location = new Point(120, 121);
            _txtServicePort.Width = 86;
            _txtServicePort.TextChanged += delegate
            {
                string p = (_txtServicePort.Text ?? "").Trim();
                if (_txtPort != null && !_tunnelRunning)
                    _txtPort.Text = string.IsNullOrEmpty(p) ? "3000" : p;
                SavePort(p);
            };
            card.Controls.Add(_txtServicePort);

            Label lblSvcPortHint = new Label();
            lblSvcPortHint.Text = "(Default: 3000 · sinkron otomatis ke Tunnel Online)";
            lblSvcPortHint.Font = new Font("Segoe UI", 8F);
            lblSvcPortHint.ForeColor = TextMuted;
            lblSvcPortHint.AutoSize = true;
            lblSvcPortHint.Location = new Point(216, 125);
            card.Controls.Add(lblSvcPortHint);

            TableLayoutPanel btnRow = new TableLayoutPanel();
            btnRow.Location = new Point(18, 162);
            btnRow.Size = new Size(684, 42);
            btnRow.ColumnCount = 3;
            btnRow.RowCount = 1;
            btnRow.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            for (int i = 0; i < 3; i++)
                btnRow.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 33.333F));
            btnRow.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            _btnInstall = MakePrimaryButton("Pasang && Jalankan", PrimaryBlue);
            _btnRestart = MakePrimaryButton("Restart Service", Color.FromArgb(71, 85, 105));
            _btnUninstall = MakePrimaryButton("Hapus Service", DangerRed);
            _btnInstall.Click += delegate { OnInstallClick(); };
            _btnRestart.Click += delegate { OnRestartClick(); };
            _btnUninstall.Click += delegate { OnUninstallClick(); };

            _btnInstall.Margin = new Padding(0, 0, 8, 0);
            _btnRestart.Margin = new Padding(4, 0, 4, 0);
            _btnUninstall.Margin = new Padding(8, 0, 0, 0);
            btnRow.Controls.Add(_btnInstall, 0, 0);
            btnRow.Controls.Add(_btnRestart, 1, 0);
            btnRow.Controls.Add(_btnUninstall, 2, 0);
            card.Controls.Add(btnRow);

            _progress = new ProgressBar();
            _progress.Style = ProgressBarStyle.Marquee;
            _progress.MarqueeAnimationSpeed = 25;
            _progress.Location = new Point(0, 232);
            _progress.Size = new Size(720, 5);
            _progress.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            _progress.Visible = false;
            page.Controls.Add(_progress);

            _busyText = new Label();
            _busyText.ForeColor = PrimaryBlue;
            _busyText.Font = new Font("Segoe UI", 8.5F, FontStyle.Bold);
            _busyText.Location = new Point(2, 240);
            _busyText.Size = new Size(716, 20);
            _busyText.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            page.Controls.Add(_busyText);

            Label lblLog = new Label();
            lblLog.Text = "LOG PROSES SERVICE";
            lblLog.Font = new Font("Segoe UI", 8F, FontStyle.Bold);
            lblLog.ForeColor = TextMuted;
            lblLog.AutoSize = true;
            lblLog.Location = new Point(2, 266);
            page.Controls.Add(lblLog);

            _log = MakeConsoleBox(Color.FromArgb(226, 232, 240));
            _log.Location = new Point(0, 288);
            _log.Size = new Size(720, 192);
            _log.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
            page.Controls.Add(_log);

            return page;
        }

        private Panel BuildRuntimeLogPage()
        {
            Panel page = new Panel();
            page.Size = new Size(720, 480);

            Panel bar = new Panel();
            bar.Location = new Point(0, 0);
            bar.Size = new Size(720, 36);
            bar.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            page.Controls.Add(bar);

            _btnTabOut = MakeChipButton("Output Log", true);
            _btnTabOut.Location = new Point(0, 2);
            _btnTabOut.Click += delegate { SwitchRuntimeLog(false); };
            bar.Controls.Add(_btnTabOut);

            _btnTabErr = MakeChipButton("Error Log", false);
            _btnTabErr.Location = new Point(112, 2);
            _btnTabErr.Click += delegate { SwitchRuntimeLog(true); };
            bar.Controls.Add(_btnTabErr);

            FlowLayoutPanel rightTools = new FlowLayoutPanel();
            rightTools.FlowDirection = FlowDirection.RightToLeft;
            rightTools.WrapContents = false;
            rightTools.Dock = DockStyle.Right;
            rightTools.Width = 480;
            bar.Controls.Add(rightTools);

            Button btnFolder = MakeOutlinedButton("Folder Log");
            btnFolder.Click += delegate { OpenLogFolder(); };
            rightTools.Controls.Add(btnFolder);

            Button btnClear = MakeOutlinedButton("Bersihkan");
            btnClear.Click += delegate { if (_showingErrLog) _errLog.Clear(); else _outLog.Clear(); };
            rightTools.Controls.Add(btnClear);

            Button btnReload = MakeOutlinedButton("Muat Ulang");
            btnReload.Click += delegate { ReloadRuntimeLogs(); };
            rightTools.Controls.Add(btnReload);

            _chkAutoScroll = new CheckBox();
            _chkAutoScroll.Text = "Auto-scroll";
            _chkAutoScroll.Checked = true;
            _chkAutoScroll.AutoSize = true;
            _chkAutoScroll.Font = new Font("Segoe UI", 8.5F);
            _chkAutoScroll.ForeColor = TextMuted;
            _chkAutoScroll.Margin = new Padding(0, 6, 8, 0);
            rightTools.Controls.Add(_chkAutoScroll);

            _outLog = MakeConsoleBox(Color.FromArgb(167, 243, 208));
            _outLog.Location = new Point(0, 44);
            _outLog.Size = new Size(720, 436);
            _outLog.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
            page.Controls.Add(_outLog);

            _errLog = MakeConsoleBox(Color.FromArgb(252, 165, 165));
            _errLog.Location = new Point(0, 44);
            _errLog.Size = new Size(720, 436);
            _errLog.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
            _errLog.Visible = false;
            page.Controls.Add(_errLog);

            return page;
        }

        private Panel BuildTunnelPage()
        {
            Panel page = new Panel();
            page.Size = new Size(720, 480);

            CardPanel card = new CardPanel();
            card.Location = new Point(0, 0);
            card.Size = new Size(720, 224);
            card.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            page.Controls.Add(card);

            Label h = new Label();
            h.Text = "Cloudflare Tunnel (Expose ke Internet)";
            h.Font = new Font("Segoe UI", 11F, FontStyle.Bold);
            h.ForeColor = TextPrimary;
            h.AutoSize = true;
            h.Location = new Point(18, 14);
            card.Controls.Add(h);

            _lblTunnelStatus = new Label();
            _lblTunnelStatus.Text = "\u25CF Offline";
            _lblTunnelStatus.Font = new Font("Segoe UI", 8.5F, FontStyle.Bold);
            _lblTunnelStatus.ForeColor = TextMuted;
            _lblTunnelStatus.AutoSize = false;
            _lblTunnelStatus.TextAlign = ContentAlignment.MiddleRight;
            _lblTunnelStatus.Size = new Size(160, 22);
            _lblTunnelStatus.Location = new Point(542, 15);
            _lblTunnelStatus.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            card.Controls.Add(_lblTunnelStatus);

            _rbQuick = new RadioButton();
            _rbQuick.Text = "Mode Cepat (Quick Tunnel - Gratis tanpa token)";
            _rbQuick.Checked = true;
            _rbQuick.AutoSize = true;
            _rbQuick.ForeColor = TextPrimary;
            _rbQuick.Location = new Point(18, 48);
            _rbQuick.CheckedChanged += delegate { UpdateTunnelModeUi(); };
            card.Controls.Add(_rbQuick);

            _rbToken = new RadioButton();
            _rbToken.Text = "Mode Permanen (Token Cloudflare)";
            _rbToken.AutoSize = true;
            _rbToken.ForeColor = TextPrimary;
            _rbToken.Location = new Point(370, 48);
            _rbToken.CheckedChanged += delegate { UpdateTunnelModeUi(); };
            card.Controls.Add(_rbToken);

            _lblPort = new Label();
            _lblPort.Text = "Port Lokal:";
            _lblPort.ForeColor = TextMuted;
            _lblPort.AutoSize = true;
            _lblPort.Location = new Point(18, 86);
            card.Controls.Add(_lblPort);

            _txtPort = new TextBox();
            _txtPort.Text = "3000";
            _txtPort.Location = new Point(112, 83);
            _txtPort.Width = 90;
            card.Controls.Add(_txtPort);

            _lblToken = new Label();
            _lblToken.Text = "Token:";
            _lblToken.ForeColor = TextMuted;
            _lblToken.AutoSize = true;
            _lblToken.Location = new Point(18, 86);
            _lblToken.Visible = false;
            card.Controls.Add(_lblToken);

            _txtToken = new TextBox();
            _txtToken.UseSystemPasswordChar = true;
            _txtToken.Location = new Point(84, 83);
            _txtToken.Size = new Size(616, 25);
            _txtToken.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            _txtToken.Visible = false;
            card.Controls.Add(_txtToken);

            // Action Buttons
            _btnTunnelToggle = MakePrimaryButton("Mulai Tunnel", PrimaryBlue);
            _btnTunnelToggle.Dock = DockStyle.None;
            _btnTunnelToggle.Location = new Point(18, 122);
            _btnTunnelToggle.Size = new Size(146, 36);
            _btnTunnelToggle.Click += delegate { OnTunnelToggleClick(); };
            card.Controls.Add(_btnTunnelToggle);

            _btnDownloadCf = MakeOutlinedButton("Unduh cloudflared.exe");
            _btnDownloadCf.Location = new Point(174, 126);
            _btnDownloadCf.Height = 28;
            _btnDownloadCf.Click += delegate { OnDownloadCloudflared(); };
            card.Controls.Add(_btnDownloadCf);

            _btnTunnelSvcInstall = MakeOutlinedButton("Pasang Service Tunnel");
            _btnTunnelSvcInstall.Location = new Point(174, 126);
            _btnTunnelSvcInstall.Height = 28;
            _btnTunnelSvcInstall.Visible = false;
            _btnTunnelSvcInstall.Click += delegate { OnInstallTunnelService(); };
            card.Controls.Add(_btnTunnelSvcInstall);

            _btnTunnelSvcUninstall = MakeOutlinedButton("Hapus Service Tunnel");
            _btnTunnelSvcUninstall.Location = new Point(342, 126);
            _btnTunnelSvcUninstall.Height = 28;
            _btnTunnelSvcUninstall.Visible = false;
            _btnTunnelSvcUninstall.Click += delegate { OnUninstallTunnelService(); };
            card.Controls.Add(_btnTunnelSvcUninstall);

            // Public URL Row
            Label lblUrl = new Label();
            lblUrl.Text = "URL Publik:";
            lblUrl.ForeColor = TextMuted;
            lblUrl.AutoSize = true;
            lblUrl.Location = new Point(18, 176);
            card.Controls.Add(lblUrl);

            _txtPublicUrl = new TextBox();
            _txtPublicUrl.ReadOnly = true;
            _txtPublicUrl.BackColor = Color.FromArgb(248, 250, 252);
            _txtPublicUrl.Location = new Point(112, 173);
            _txtPublicUrl.Size = new Size(428, 25);
            _txtPublicUrl.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            card.Controls.Add(_txtPublicUrl);

            _btnCopyUrl = MakeOutlinedButton("Salin");
            _btnCopyUrl.Location = new Point(548, 171);
            _btnCopyUrl.Size = new Size(72, 29);
            _btnCopyUrl.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            _btnCopyUrl.Enabled = false;
            _btnCopyUrl.Click += delegate
            {
                if (!string.IsNullOrEmpty(_txtPublicUrl.Text))
                    Clipboard.SetText(_txtPublicUrl.Text);
            };
            card.Controls.Add(_btnCopyUrl);

            _btnOpenUrl = MakeOutlinedButton("Buka");
            _btnOpenUrl.Location = new Point(626, 171);
            _btnOpenUrl.Size = new Size(74, 29);
            _btnOpenUrl.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            _btnOpenUrl.Enabled = false;
            _btnOpenUrl.Click += delegate
            {
                if (!string.IsNullOrEmpty(_txtPublicUrl.Text))
                    Process.Start(_txtPublicUrl.Text);
            };
            card.Controls.Add(_btnOpenUrl);

            Label lblTLog = new Label();
            lblTLog.Text = "LOG TUNNEL";
            lblTLog.Font = new Font("Segoe UI", 8F, FontStyle.Bold);
            lblTLog.ForeColor = TextMuted;
            lblTLog.AutoSize = true;
            lblTLog.Location = new Point(2, 238);
            page.Controls.Add(lblTLog);

            _tunnelLog = MakeConsoleBox(Color.FromArgb(191, 219, 254));
            _tunnelLog.Location = new Point(0, 258);
            _tunnelLog.Size = new Size(720, 222);
            _tunnelLog.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
            page.Controls.Add(_tunnelLog);

            return page;
        }

        private static TextBox MakeConsoleBox(Color foreColor)
        {
            TextBox tb = new TextBox();
            tb.Multiline = true;
            tb.ReadOnly = true;
            tb.ScrollBars = ScrollBars.Vertical;
            tb.WordWrap = true;
            tb.BorderStyle = BorderStyle.FixedSingle;
            tb.BackColor = ConsoleBg;
            tb.ForeColor = foreColor;
            tb.Font = new Font("Consolas", 9F);
            return tb;
        }

        private static Button MakePrimaryButton(string text, Color baseColor)
        {
            Button b = new Button();
            b.Text = text;
            b.Dock = DockStyle.Fill;
            b.FlatStyle = FlatStyle.Flat;
            b.FlatAppearance.BorderSize = 0;
            b.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
            b.UseVisualStyleBackColor = false;
            b.Cursor = Cursors.Hand;
            b.Tag = baseColor;
            b.BackColor = baseColor;
            b.ForeColor = Color.White;
            return b;
        }

        private static Button MakeOutlinedButton(string text)
        {
            Button b = new Button();
            b.Text = text;
            b.AutoSize = true;
            b.FlatStyle = FlatStyle.Flat;
            b.FlatAppearance.BorderColor = Color.FromArgb(203, 213, 225);
            b.FlatAppearance.BorderSize = 1;
            b.BackColor = Color.White;
            b.ForeColor = Color.FromArgb(51, 65, 85);
            b.Font = new Font("Segoe UI", 8.5F);
            b.Cursor = Cursors.Hand;
            b.Padding = new Padding(6, 2, 6, 2);
            b.Margin = new Padding(6, 0, 0, 0);
            return b;
        }

        private static Button MakeChipButton(string text, bool active)
        {
            Button b = new Button();
            b.Text = text;
            b.Size = new Size(106, 30);
            b.FlatStyle = FlatStyle.Flat;
            b.FlatAppearance.BorderSize = 1;
            b.Font = new Font("Segoe UI", 8.5F, FontStyle.Bold);
            b.Cursor = Cursors.Hand;
            StyleChip(b, active);
            return b;
        }

        private static void StyleChip(Button b, bool active)
        {
            b.BackColor = active ? PrimaryBlue : Color.White;
            b.ForeColor = active ? Color.White : TextMuted;
            b.FlatAppearance.BorderColor = active ? PrimaryBlue : Color.FromArgb(203, 213, 225);
        }

        private static void SetButton(Button b, bool enabled)
        {
            b.Enabled = enabled;
            b.BackColor = enabled ? (Color)b.Tag : Color.FromArgb(226, 232, 240);
            b.ForeColor = enabled ? Color.White : Color.FromArgb(148, 163, 184);
            b.Cursor = enabled ? Cursors.Hand : Cursors.Default;
        }

        private void SwitchRuntimeLog(bool showErr)
        {
            _showingErrLog = showErr;
            _outLog.Visible = !showErr;
            _errLog.Visible = showErr;
            StyleChip(_btnTabOut, !showErr);
            StyleChip(_btnTabErr, showErr);
        }

        // -------------------------------------------------------- Cloudflare Tunnel

        private void UpdateTunnelModeUi()
        {
            bool isQuick = _rbQuick.Checked;
            bool hasCf = !string.IsNullOrEmpty(_cloudflaredPath) && File.Exists(_cloudflaredPath);
            _lblPort.Visible = isQuick;
            _txtPort.Visible = isQuick;
            _lblToken.Visible = !isQuick;
            _txtToken.Visible = !isQuick;
            if (_btnTunnelSvcInstall != null) _btnTunnelSvcInstall.Visible = !isQuick && hasCf;
            if (_btnTunnelSvcUninstall != null) _btnTunnelSvcUninstall.Visible = !isQuick && hasCf;
        }

        private void UpdateCloudflaredUi()
        {
            bool hasCf = !string.IsNullOrEmpty(_cloudflaredPath) && File.Exists(_cloudflaredPath);
            _btnDownloadCf.Visible = !hasCf;
            SetButton(_btnTunnelToggle, hasCf);
            UpdateTunnelModeUi();
            if (!hasCf)
                TunnelLog("cloudflared.exe belum ditemukan. Klik 'Unduh cloudflared.exe' untuk mengunduh otomatis.");
        }

        private void OnInstallTunnelService()
        {
            if (string.IsNullOrEmpty(_cloudflaredPath) || !File.Exists(_cloudflaredPath)) return;
            string token = (_txtToken.Text ?? "").Trim();
            if (string.IsNullOrEmpty(token))
            {
                MessageBox.Show(this, "Masukkan Token Cloudflare Tunnel terlebih dahulu.", "Token Kosong", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }
            SaveToken(token);
            StopTunnelProcess();
            _btnTunnelSvcInstall.Enabled = false;
            TunnelLog("Memasang Cloudflare Tunnel sebagai Windows Service...");
            Task.Factory.StartNew(delegate
            {
                int code = RunTunnelCommand("service install " + token);
                BeginInvoke((Action)delegate
                {
                    _btnTunnelSvcInstall.Enabled = true;
                    if (code == 0)
                    {
                        TunnelLog("Berhasil! Cloudflare Tunnel terpasang sebagai Windows Service (otomatis jalan saat Windows menyala).");
                        _lblTunnelStatus.Text = "\u25CF Service Aktif";
                        _lblTunnelStatus.ForeColor = SuccessGreen;
                    }
                    else
                    {
                        TunnelLog("Gagal memasang service tunnel (kode " + code + ").");
                    }
                });
            });
        }

        private void OnUninstallTunnelService()
        {
            if (string.IsNullOrEmpty(_cloudflaredPath) || !File.Exists(_cloudflaredPath)) return;
            DialogResult r = MessageBox.Show(this, "Hapus Windows Service Cloudflare Tunnel?", "Konfirmasi", MessageBoxButtons.YesNo, MessageBoxIcon.Warning);
            if (r != DialogResult.Yes) return;
            _btnTunnelSvcUninstall.Enabled = false;
            TunnelLog("Menghapus Windows Service Cloudflare Tunnel...");
            Task.Factory.StartNew(delegate
            {
                int code = RunTunnelCommand("service uninstall");
                BeginInvoke((Action)delegate
                {
                    _btnTunnelSvcUninstall.Enabled = true;
                    TunnelLog(code == 0 ? "Service Cloudflare Tunnel berhasil dihapus." : "Gagal menghapus service tunnel (kode " + code + ").");
                    if (code == 0 && !_tunnelRunning)
                    {
                        _lblTunnelStatus.Text = "\u25CF Offline";
                        _lblTunnelStatus.ForeColor = TextMuted;
                    }
                });
            });
        }

        private int RunTunnelCommand(string args)
        {
            ProcessStartInfo psi = new ProcessStartInfo(_cloudflaredPath, args);
            psi.UseShellExecute = false;
            psi.CreateNoWindow = true;
            psi.RedirectStandardOutput = true;
            psi.RedirectStandardError = true;
            psi.StandardOutputEncoding = Encoding.UTF8;
            psi.StandardErrorEncoding = Encoding.UTF8;
            using (Process p = new Process())
            {
                p.StartInfo = psi;
                DataReceivedEventHandler h = delegate(object s, DataReceivedEventArgs e)
                {
                    if (!string.IsNullOrEmpty(e.Data)) TunnelLog(e.Data);
                };
                p.OutputDataReceived += h;
                p.ErrorDataReceived += h;
                p.Start();
                p.BeginOutputReadLine();
                p.BeginErrorReadLine();
                p.WaitForExit(60000);
                return p.ExitCode;
            }
        }

        private string GetPortFile()
        {
            if (string.IsNullOrEmpty(_root)) return null;
            return Path.Combine(Path.Combine(_root, "service-manager"), "service-port.dat");
        }

        private void LoadSavedPort()
        {
            string port = "3000";
            try
            {
                string f = GetPortFile();
                if (!string.IsNullOrEmpty(f) && File.Exists(f))
                {
                    string v = File.ReadAllText(f, Encoding.UTF8).Trim();
                    if (!string.IsNullOrEmpty(v)) port = v;
                }
            }
            catch (Exception) { }
            _txtServicePort.Text = port;
            _txtPort.Text = port;
        }

        private void SavePort(string port)
        {
            if (string.IsNullOrEmpty(port)) return;
            try
            {
                string f = GetPortFile();
                if (!string.IsNullOrEmpty(f))
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(f));
                    File.WriteAllText(f, port, Encoding.UTF8);
                }
            }
            catch (Exception) { }
        }

        private string GetTokenFile()
        {
            if (string.IsNullOrEmpty(_root)) return null;
            return Path.Combine(Path.Combine(_root, "service-manager"), "tunnel-token.dat");
        }

        private void LoadSavedToken()
        {
            try
            {
                string f = GetTokenFile();
                if (!string.IsNullOrEmpty(f) && File.Exists(f))
                    _txtToken.Text = File.ReadAllText(f, Encoding.UTF8).Trim();
            }
            catch (Exception) { }
        }

        private void SaveToken(string token)
        {
            try
            {
                string f = GetTokenFile();
                if (!string.IsNullOrEmpty(f))
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(f));
                    File.WriteAllText(f, token, Encoding.UTF8);
                }
            }
            catch (Exception) { }
        }

        private void OnDownloadCloudflared()
        {
            if (string.IsNullOrEmpty(_root)) return;
            _btnDownloadCf.Enabled = false;
            _btnDownloadCf.Text = "Mengunduh...";
            TunnelLog("Mengunduh cloudflared-windows-amd64.exe dari GitHub Releases...");

            string targetDir = Path.Combine(_root, "service-manager");
            string targetFile = Path.Combine(targetDir, "cloudflared.exe");

            Task.Factory.StartNew(delegate
            {
                try
                {
                    Directory.CreateDirectory(targetDir);
                    ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; // TLS 1.2
                    using (WebClient wc = new WebClient())
                    {
                        wc.Headers.Add("User-Agent", "HMS-Control-Center");
                        wc.DownloadFile("https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe", targetFile);
                    }
                    BeginInvoke((Action)delegate
                    {
                        _cloudflaredPath = targetFile;
                        TunnelLog("Berhasil mengunduh cloudflared.exe.");
                        UpdateCloudflaredUi();
                    });
                }
                catch (Exception ex)
                {
                    BeginInvoke((Action)delegate
                    {
                        _btnDownloadCf.Enabled = true;
                        _btnDownloadCf.Text = "Unduh cloudflared.exe";
                        TunnelLog("Gagal mengunduh: " + ex.Message);
                    });
                }
            });
        }

        private void OnTunnelToggleClick()
        {
            if (_tunnelRunning)
            {
                StopTunnelProcess();
                return;
            }

            if (string.IsNullOrEmpty(_cloudflaredPath) || !File.Exists(_cloudflaredPath))
            {
                TunnelLog("cloudflared.exe tidak ditemukan.");
                return;
            }

            string args;
            if (_rbQuick.Checked)
            {
                string port = (_txtPort.Text ?? "3000").Trim();
                if (string.IsNullOrEmpty(port)) port = "3000";
                args = "tunnel --url http://localhost:" + port;
            }
            else
            {
                string token = (_txtToken.Text ?? "").Trim();
                if (string.IsNullOrEmpty(token))
                {
                    MessageBox.Show(this, "Masukkan Token Cloudflare Tunnel terlebih dahulu.", "Token Kosong", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                    return;
                }
                SaveToken(token);
                args = "tunnel run --token " + token;
            }

            StartTunnelProcess(args);
        }

        private void StartTunnelProcess(string args)
        {
            _tunnelLog.Clear();
            _txtPublicUrl.Text = "";
            _btnCopyUrl.Enabled = false;
            _btnOpenUrl.Enabled = false;

            ProcessStartInfo psi = new ProcessStartInfo(_cloudflaredPath, args);
            psi.UseShellExecute = false;
            psi.CreateNoWindow = true;
            psi.RedirectStandardOutput = true;
            psi.RedirectStandardError = true;
            psi.StandardOutputEncoding = Encoding.UTF8;
            psi.StandardErrorEncoding = Encoding.UTF8;

            _tunnelProc = new Process();
            _tunnelProc.StartInfo = psi;
            _tunnelProc.EnableRaisingEvents = true;

            DataReceivedEventHandler onData = delegate(object s, DataReceivedEventArgs e)
            {
                if (string.IsNullOrEmpty(e.Data)) return;
                TunnelLog(e.Data);
                Match m = Regex.Match(e.Data, @"https://[a-zA-Z0-9\-]+\.trycloudflare\.com");
                if (m.Success)
                {
                    string url = m.Value;
                    try
                    {
                        BeginInvoke((Action)delegate
                        {
                            _txtPublicUrl.Text = url;
                            _btnCopyUrl.Enabled = true;
                            _btnOpenUrl.Enabled = true;
                            _lblTunnelStatus.Text = "\u25CF Online";
                            _lblTunnelStatus.ForeColor = SuccessGreen;
                        });
                    }
                    catch (Exception) { }
                }
                else if (e.Data.IndexOf("Registered tunnel connection", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    try
                    {
                        BeginInvoke((Action)delegate
                        {
                            _lblTunnelStatus.Text = "\u25CF Online";
                            _lblTunnelStatus.ForeColor = SuccessGreen;
                        });
                    }
                    catch (Exception) { }
                }
            };

            _tunnelProc.OutputDataReceived += onData;
            _tunnelProc.ErrorDataReceived += onData;
            _tunnelProc.Exited += delegate
            {
                try
                {
                    BeginInvoke((Action)delegate
                    {
                        _tunnelRunning = false;
                        _btnTunnelToggle.Text = "Mulai Tunnel";
                        _btnTunnelToggle.Tag = PrimaryBlue;
                        SetButton(_btnTunnelToggle, true);
                        _lblTunnelStatus.Text = "\u25CF Offline";
                        _lblTunnelStatus.ForeColor = TextMuted;
                        TunnelLog("Tunnel berhenti.");
                    });
                }
                catch (Exception) { }
            };

            try
            {
                _tunnelProc.Start();
                _tunnelProc.BeginOutputReadLine();
                _tunnelProc.BeginErrorReadLine();
                _tunnelRunning = true;
                _btnTunnelToggle.Text = "Hentikan Tunnel";
                _btnTunnelToggle.Tag = DangerRed;
                SetButton(_btnTunnelToggle, true);
                _lblTunnelStatus.Text = "\u25CF Menghubungkan...";
                _lblTunnelStatus.ForeColor = PrimaryBlue;
                TunnelLog("Menjalankan cloudflared...");
            }
            catch (Exception ex)
            {
                TunnelLog("Gagal menjalankan cloudflared: " + ex.Message);
            }
        }

        private void StopTunnelProcess()
        {
            if (_tunnelProc != null)
            {
                try
                {
                    if (!_tunnelProc.HasExited) _tunnelProc.Kill();
                }
                catch (Exception) { }
                try { _tunnelProc.Dispose(); } catch (Exception) { }
                _tunnelProc = null;
            }
            _tunnelRunning = false;
        }

        private void TunnelLog(string msg)
        {
            if (InvokeRequired)
            {
                try { BeginInvoke((Action<string>)TunnelLog, msg); } catch (Exception) { }
                return;
            }
            _tunnelLog.AppendText("[" + DateTime.Now.ToString("HH:mm:ss") + "] " + msg + Environment.NewLine);
        }

        // -------------------------------------------------------- Runtime Logs

        private string GetDaemonDir()
        {
            if (string.IsNullOrEmpty(_root)) return null;
            return Path.Combine(_root, "daemon");
        }

        private void InitRuntimeLogPaths()
        {
            string daemonDir = GetDaemonDir();
            if (string.IsNullOrEmpty(daemonDir) || !Directory.Exists(daemonDir)) return;

            string[] outs = Directory.GetFiles(daemonDir, "*.out.log");
            string[] errs = Directory.GetFiles(daemonDir, "*.err.log");
            if (outs.Length > 0) _outLogPath = PickNewest(outs);
            if (errs.Length > 0) _errLogPath = PickNewest(errs);
        }

        private static string PickNewest(string[] files)
        {
            string best = files[0];
            DateTime bestTime = File.GetLastWriteTimeUtc(best);
            for (int i = 1; i < files.Length; i++)
            {
                DateTime t = File.GetLastWriteTimeUtc(files[i]);
                if (t > bestTime) { best = files[i]; bestTime = t; }
            }
            return best;
        }

        private void ReloadRuntimeLogs()
        {
            _outLogPath = null;
            _errLogPath = null;
            _outLogPos = 0;
            _errLogPos = 0;
            _outLog.Clear();
            _errLog.Clear();
            InitRuntimeLogPaths();
            PollRuntimeLogs(true);
        }

        private void PollRuntimeLogs(bool initial)
        {
            if (string.IsNullOrEmpty(_outLogPath) || string.IsNullOrEmpty(_errLogPath))
                InitRuntimeLogPaths();

            TailFile(_outLogPath, _outLog, ref _outLogPos, initial, "Belum ada file *.out.log di folder daemon\\ (jalankan service terlebih dahulu).");
            TailFile(_errLogPath, _errLog, ref _errLogPos, initial, "Belum ada file *.err.log di folder daemon\\.");
        }

        private void TailFile(string path, TextBox target, ref long pos, bool initial, string emptyMsg)
        {
            if (string.IsNullOrEmpty(path) || !File.Exists(path))
            {
                if (initial && target.TextLength == 0) target.Text = emptyMsg;
                return;
            }
            try
            {
                using (FileStream fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                {
                    long len = fs.Length;
                    if (len < pos) { pos = 0; target.Clear(); }
                    if (initial && len > 32768) pos = len - 32768;
                    if (len == pos)
                    {
                        if (initial && target.TextLength == 0) target.Text = "(Log masih kosong)";
                        return;
                    }
                    fs.Seek(pos, SeekOrigin.Begin);
                    int toRead = (int)Math.Min(len - pos, 65536);
                    byte[] buf = new byte[toRead];
                    int read = fs.Read(buf, 0, toRead);
                    pos += read;
                    if (read > 0)
                    {
                        string chunk = Encoding.UTF8.GetString(buf, 0, read).Replace("\r\n", "\n").Replace("\n", Environment.NewLine);
                        if (initial && (target.Text == emptyMsg || target.Text == "(Log masih kosong)")) target.Clear();
                        target.AppendText(chunk);
                        if (_chkAutoScroll != null && _chkAutoScroll.Checked)
                        {
                            target.SelectionStart = target.TextLength;
                            target.ScrollToCaret();
                        }
                    }
                }
            }
            catch (Exception) { }
        }

        private void OpenLogFolder()
        {
            string daemonDir = GetDaemonDir();
            string dirToOpen = (!string.IsNullOrEmpty(daemonDir) && Directory.Exists(daemonDir)) ? daemonDir : _root;
            if (!string.IsNullOrEmpty(dirToOpen) && Directory.Exists(dirToOpen))
                Process.Start("explorer.exe", dirToOpen);
        }

        // ------------------------------------------------------------ Service Status & Ops

        private static bool IsHms(string name)
        {
            foreach (string n in ServiceNames)
                if (string.Equals(n, name, StringComparison.OrdinalIgnoreCase)) return true;
            return false;
        }

        private static SvcState QueryState()
        {
            try
            {
                SvcState result = SvcState.NotInstalled;
                foreach (ServiceController sc in ServiceController.GetServices())
                {
                    if (IsHms(sc.ServiceName))
                    {
                        switch (sc.Status)
                        {
                            case ServiceControllerStatus.Running: result = SvcState.Running; break;
                            case ServiceControllerStatus.Stopped: result = SvcState.Stopped; break;
                            default: result = SvcState.Pending; break;
                        }
                    }
                    sc.Dispose();
                }
                return result;
            }
            catch (Exception) { return SvcState.Unknown; }
        }

        private static ServiceController FindController()
        {
            ServiceController found = null;
            foreach (ServiceController sc in ServiceController.GetServices())
            {
                if (found == null && IsHms(sc.ServiceName)) found = sc;
                else sc.Dispose();
            }
            return found;
        }

        private void RefreshState()
        {
            _state = QueryState();
            string text;
            Color fg;
            Color bg;
            switch (_state)
            {
                case SvcState.Running: text = "Berjalan"; fg = SuccessGreen; bg = Color.FromArgb(220, 252, 231); break;
                case SvcState.Stopped: text = "Berhenti"; fg = Color.FromArgb(180, 83, 9); bg = Color.FromArgb(254, 243, 199); break;
                case SvcState.Pending: text = "Beralih..."; fg = PrimaryBlue; bg = Color.FromArgb(219, 234, 254); break;
                case SvcState.NotInstalled: text = "Belum Terpasang"; fg = TextMuted; bg = Color.FromArgb(241, 245, 249); break;
                default: text = "Tidak Terbaca"; fg = DangerRed; bg = Color.FromArgb(254, 226, 226); break;
            }
            _pillStatus.Text = "\u25CF " + text;
            _pillStatus.ForeColor = fg;
            _pillStatus.BackColor = bg;

            _svcStatusTitle.Text = "Status Service: " + text;
            _svcStatusTitle.ForeColor = fg;
            _svcInfo.Text =
                "Service : hms.exe" + Environment.NewLine +
                "Folder  : " + (_root ?? "(win-service.js tidak ditemukan)") + Environment.NewLine +
                "Node.js : " + (_node ?? "(node.exe tidak ditemukan di PATH)");

            bool ready = _root != null && _node != null;
            bool installed = _state != SvcState.NotInstalled && _state != SvcState.Unknown;
            SetButton(_btnInstall, !_busy && ready && _state == SvcState.NotInstalled);
            SetButton(_btnRestart, !_busy && installed);
            SetButton(_btnUninstall, !_busy && ready && installed);
        }

        private void OnInstallClick() { RunOp("Memasang & menjalankan service", InstallWork); }
        private void OnRestartClick() { RunOp("Restart service", RestartWork); }

        private void OnUninstallClick()
        {
            DialogResult r = MessageBox.Show(
                this,
                "Hapus service HMS dari Windows?\n\nServer tidak akan lagi berjalan otomatis. Data dan file aplikasi tidak dihapus.",
                "Konfirmasi Hapus Service",
                MessageBoxButtons.YesNo,
                MessageBoxIcon.Warning,
                MessageBoxDefaultButton.Button2);
            if (r != DialogResult.Yes) return;
            RunOp("Menghapus service", UninstallWork);
        }

        private void RunOp(string title, Func<bool> work)
        {
            if (_busy) return;
            _busy = true;
            _progress.Visible = true;
            _busyText.Text = title + "...";
            _busyText.ForeColor = PrimaryBlue;
            RefreshState();
            Log("=== " + title + " ===");

            Task.Factory.StartNew(delegate
            {
                bool ok = false;
                try { ok = work(); }
                catch (Exception ex) { Log("ERROR: " + ex.Message); }

                try
                {
                    BeginInvoke((Action)delegate
                    {
                        _busy = false;
                        _progress.Visible = false;
                        _busyText.Text = ok ? "Selesai." : "Gagal, periksa log di bawah.";
                        _busyText.ForeColor = ok ? SuccessGreen : DangerRed;
                        Log((ok ? "Selesai: " : "Gagal: ") + title);
                        RefreshState();
                    });
                }
                catch (Exception) { }
            });
        }

        private bool InstallWork()
        {
            if (!EnsureNodeWindows()) return false;
            string port = "3000";
            try
            {
                string v = (_txtServicePort.Text ?? "").Trim();
                int pNum;
                if (int.TryParse(v, out pNum) && pNum > 0 && pNum <= 65535) port = pNum.ToString();
            }
            catch (Exception) { }
            SavePort(port);
            Log("Memasang service pada port " + port + "...");
            int code = RunProcess(_node, Quote(Path.Combine(_root, "win-service.js")) + " " + port, _root);
            if (code != 0) { Log("win-service.js berakhir dengan kode " + code + "."); return false; }
            SetBusyText("Menunggu service berjalan...");
            return WaitFor(delegate { return QueryState() == SvcState.Running; }, 45, "Service berjalan.", "Service belum berstatus Berjalan setelah 45 detik.");
        }

        private bool RestartWork()
        {
            ServiceController sc = FindController();
            if (sc == null) { Log("Service HMS belum terpasang."); return false; }
            try
            {
                sc.Refresh();
                if (sc.Status != ServiceControllerStatus.Stopped && sc.Status != ServiceControllerStatus.StopPending)
                {
                    SetBusyText("Menghentikan service...");
                    Log("Menghentikan service...");
                    sc.Stop();
                }
                sc.WaitForStatus(ServiceControllerStatus.Stopped, TimeSpan.FromSeconds(40));
                Log("Service berhenti.");
                SetBusyText("Menjalankan service...");
                Log("Menjalankan service...");
                sc.Start();
                sc.WaitForStatus(ServiceControllerStatus.Running, TimeSpan.FromSeconds(40));
                Log("Service berjalan.");
                return true;
            }
            finally { sc.Dispose(); }
        }

        private bool UninstallWork()
        {
            int code = RunProcess(_node, Quote(Path.Combine(_root, "win-service-un.js")), _root);
            if (code != 0) { Log("win-service-un.js berakhir dengan kode " + code + "."); return false; }
            SetBusyText("Menunggu service terhapus...");
            return WaitFor(delegate { return QueryState() == SvcState.NotInstalled; }, 60, "Service sudah terhapus.", "Service masih terdaftar setelah 60 detik.");
        }

        private bool EnsureNodeWindows()
        {
            string nw = Path.Combine(Path.Combine(_root, "node_modules"), "node-windows");
            if (Directory.Exists(nw)) return true;
            Log("Paket node-windows belum terpasang, menjalankan npm install...");
            string npm = Path.Combine(Path.GetDirectoryName(_node), "npm.cmd");
            if (!File.Exists(npm)) { Log("npm.cmd tidak ditemukan."); return false; }
            int code = RunProcess("cmd.exe", "/c \"" + Quote(npm) + " install node-windows --no-audit --no-fund\"", _root);
            return code == 0 && Directory.Exists(nw);
        }

        private bool WaitFor(Func<bool> condition, int seconds, string okMsg, string failMsg)
        {
            DateTime until = DateTime.Now.AddSeconds(seconds);
            while (DateTime.Now < until)
            {
                if (condition()) { Log(okMsg); return true; }
                System.Threading.Thread.Sleep(1000);
            }
            Log(failMsg);
            return false;
        }

        private int RunProcess(string file, string args, string workDir)
        {
            ProcessStartInfo psi = new ProcessStartInfo(file, args);
            psi.WorkingDirectory = workDir;
            psi.UseShellExecute = false;
            psi.CreateNoWindow = true;
            psi.RedirectStandardOutput = true;
            psi.RedirectStandardError = true;
            psi.StandardOutputEncoding = Encoding.UTF8;
            psi.StandardErrorEncoding = Encoding.UTF8;

            using (Process p = new Process())
            {
                p.StartInfo = psi;
                DataReceivedEventHandler handler = delegate(object s, DataReceivedEventArgs e)
                {
                    if (!string.IsNullOrEmpty(e.Data)) Log(e.Data);
                };
                p.OutputDataReceived += handler;
                p.ErrorDataReceived += handler;
                Log("> " + Path.GetFileName(file) + " " + args);
                p.Start();
                p.BeginOutputReadLine();
                p.BeginErrorReadLine();
                if (!p.WaitForExit(180000))
                {
                    try { p.Kill(); } catch (Exception) { }
                    Log("Proses melebihi batas waktu 3 menit.");
                    return -1;
                }
                p.WaitForExit();
                return p.ExitCode;
            }
        }

        private void SetBusyText(string text)
        {
            if (InvokeRequired) { try { BeginInvoke((Action<string>)SetBusyText, text); } catch (Exception) { } return; }
            _busyText.Text = text;
        }

        private void Log(string message)
        {
            if (InvokeRequired) { try { BeginInvoke((Action<string>)Log, message); } catch (Exception) { } return; }
            _log.AppendText("[" + DateTime.Now.ToString("HH:mm:ss") + "] " + message + Environment.NewLine);
        }

        private static string Quote(string s) { return "\"" + s + "\""; }

        private static string FindRoot()
        {
            string dir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
            for (int i = 0; i < 3 && !string.IsNullOrEmpty(dir); i++)
            {
                if (File.Exists(Path.Combine(dir, "win-service.js"))) return dir;
                DirectoryInfo parent = Directory.GetParent(dir);
                dir = parent == null ? null : parent.FullName;
            }
            return null;
        }

        private static string FindNode()
        {
            string path = Environment.GetEnvironmentVariable("PATH") ?? "";
            foreach (string part in path.Split(';'))
            {
                if (string.IsNullOrWhiteSpace(part)) continue;
                try
                {
                    string c = Path.Combine(part.Trim().Trim('"'), "node.exe");
                    if (File.Exists(c)) return c;
                }
                catch (ArgumentException) { }
            }
            string[] roots = { Environment.GetEnvironmentVariable("ProgramFiles"), Environment.GetEnvironmentVariable("ProgramFiles(x86)") };
            foreach (string r in roots)
            {
                if (string.IsNullOrEmpty(r)) continue;
                string c = Path.Combine(Path.Combine(r, "nodejs"), "node.exe");
                if (File.Exists(c)) return c;
            }
            return null;
        }

        private string FindCloudflared()
        {
            if (!string.IsNullOrEmpty(_root))
            {
                string local1 = Path.Combine(Path.Combine(_root, "service-manager"), "cloudflared.exe");
                if (File.Exists(local1)) return local1;
                string local2 = Path.Combine(_root, "cloudflared.exe");
                if (File.Exists(local2)) return local2;
            }
            string path = Environment.GetEnvironmentVariable("PATH") ?? "";
            foreach (string part in path.Split(';'))
            {
                if (string.IsNullOrWhiteSpace(part)) continue;
                try
                {
                    string c = Path.Combine(part.Trim().Trim('"'), "cloudflared.exe");
                    if (File.Exists(c)) return c;
                }
                catch (ArgumentException) { }
            }
            return null;
        }
    }
}

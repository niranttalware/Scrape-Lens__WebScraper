import { useState, useEffect, useRef, useMemo } from 'react';
import {
  Download, Globe, Loader2, Terminal, StopCircle, RefreshCw, CheckCircle2, Maximize2, Minimize2, History, X,
  RotateCcw, Trash2, Eye, ArrowLeft, ArrowRight, LogOut, Play, Plus, Check, ChevronDown, Clock, AlertCircle,
  Network, ListChecks, Archive, CircleDashed, FileText, FileCode, FileBraces, FileSearch, FileSpreadsheet,
  Activity, Hash, ArrowDownToLine, SlidersHorizontal, Image as ImageIcon, BookOpen, Copy, Info,
} from 'lucide-react';
import { Logo, ThemeToggle } from './components/Brand';
import ReadableView from './components/ReadableView';
import AdminPanel from './components/admin/AdminPanel';
import { ADMIN_TABS } from './components/admin/adminTabs';
import { splitPreview, unescapeUnicode, parseReadable, readableToPlainText, computeBoilerplate, stripBoilerplate, pageLabel, urlPathOf, isPageKey } from './utils/previewUtils';
import { startScrape, getStatus, stopJob, continueScrape, getHistory, getHistoryPreview, deleteHistoryEntry, getDownloadZipUrl, getDownloadUrlsUrl, getPageFile } from './api/client';
import AuthScreen from './components/AuthScreen';
import LandingPage from './components/LandingPage';
import { getToken, setToken, getUser, validateToken } from './api/auth';

const QUICK_START_STEPS = [
  ['Configure', 'Pick a mode, name the job and add a URL.'],
  ['Review', 'Check working and broken URLs.'],
  ['Download', 'Get a ZIP or an Excel report.'],
];

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(!!getToken());
  const [showAuthScreen, setShowAuthScreen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [user, setUser] = useState(getUser());

  // Theme state
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('theme') || 'light';
  });

  useEffect(() => {
    localStorage.setItem('theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  useEffect(() => {
    if (isAuthenticated) {
      validateToken().then(userData => {
        setUser(userData);
      }).catch(() => {
        setIsAuthenticated(false);
        setUser(null);
      });
    }
  }, []);

  const [showActiveRerunConfirm, setShowActiveRerunConfirm] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [adminTab, setAdminTab] = useState('overview'); // section of the admin panel (admin accounts only)
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };
  
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');

  const [scrapeMode, setScrapeMode] = useState('full');
  const [targetedUrls, setTargetedUrls] = useState('');
  const [jobType, setJobType] = useState(null);
  const [rerunUrls, setRerunUrls] = useState([]);

  // Status can be: idle, starting, running, completed, error, stopped
  const [status, setStatus] = useState('idle');
  const [phase, setPhase] = useState('');
  const [logs, setLogs] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [jobId, setJobId] = useState(null);
  const [stats, setStats] = useState({ scraped: 0, total: 0, images: 0 });
  const [previewData, setPreviewData] = useState(null);

  const [selectedPreviewPage, setSelectedPreviewPage] = useState('');
  const [selectedPreviewFormat, setSelectedPreviewFormat] = useState('readable');
  const [showUrlsList, setShowUrlsList] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isClosingFullscreen, setIsClosingFullscreen] = useState(false);
  const [activeUrlTab, setActiveUrlTab] = useState('working');
  const [isHistoryPreview, setIsHistoryPreview] = useState(false);
  const [previousAppState, setPreviousAppState] = useState(null);
  
  const closeHistoryPreview = () => {
    setIsFullscreen(false);
    setIsHistoryPreview(false);
    setIsHistoryOpen(true);
    if (previousAppState) {
      setStatus(previousAppState.status);
      setJobId(previousAppState.jobId);
      setName(previousAppState.name);
      setScrapeMode(previousAppState.scrapeMode);
      setPreviewData(previousAppState.previewData);
      setSelectedPreviewPage(previousAppState.selectedPreviewPage);
      setShowUrlsList(previousAppState.showUrlsList);
      setLogs(previousAppState.logs);
      setStats(previousAppState.stats);
      setPhase(previousAppState.phase);
      setPreviousAppState(null);
    } else {
      setPreviewData(null);
      setJobId(null);
      setStatus('stopped');
      setPhase('');
      setLogs([]);
      setSelectedPreviewPage('');
    }
  };

  // History Vault state
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isClosingHistory, setIsClosingHistory] = useState(false);
  const [historyEntries, setHistoryEntries] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [pendingDeleteEntry, setPendingDeleteEntry] = useState(null);
  const [pendingRerunEntry, setPendingRerunEntry] = useState(null);
  const [historyActiveTab, setHistoryActiveTab] = useState('url_only');

  // Ref for the terminal container and a state for auto-scroll
  const terminalRef = useRef(null);
  const [autoScroll, setAutoScroll] = useState(true);

  // Auto-scroll logic
  useEffect(() => {
    if (autoScroll && terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [logs, autoScroll]);

  // Sync active job to localStorage to survive page refreshes
  useEffect(() => {
    if (jobId && !isHistoryPreview) {
      localStorage.setItem('activeJobId', jobId);
      localStorage.setItem('activeJobName', name);
      localStorage.setItem('activeJobUrl', url);
      localStorage.setItem('activeJobScrapeMode', scrapeMode);
      localStorage.setItem('activeJobTargetedUrls', targetedUrls);
    }
  }, [jobId, name, url, scrapeMode, targetedUrls, isHistoryPreview]);

  // Rehydrate active job from localStorage on initial load
  useEffect(() => {
    const savedJobId = localStorage.getItem('activeJobId');
    if (savedJobId) {
      const rehydrate = async () => {
        try {
          const response = await getStatus(savedJobId);
          if (response.ok) {
            const data = await response.json();
            setJobId(savedJobId);
            setStatus(data.status);
            setPhase(data.phase);
            setLogs(data.logs);
            if (data.stats) setStats(data.stats);
            if (data.preview_data) {
              setPreviewData(data.preview_data);
              const validKeys = Object.keys(data.preview_data).filter(k => !['urls.txt', 'working_urls', 'failed_urls'].includes(k));
              setSelectedPreviewPage(validKeys[0] || '');
            }
            if (data.status === 'error') {
              setErrorMsg(data.error || 'An unknown error occurred.');
            }
            setName(localStorage.getItem('activeJobName') || '');
            setUrl(localStorage.getItem('activeJobUrl') || '');
            setScrapeMode(localStorage.getItem('activeJobScrapeMode') || 'full');
            setTargetedUrls(localStorage.getItem('activeJobTargetedUrls') || '');
          } else {
            localStorage.removeItem('activeJobId');
          }
        } catch (err) {
          console.error('Failed to rehydrate active job:', err);
        }
      };
      rehydrate();
    }
  }, []);

  const handleScroll = () => {
    if (!terminalRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = terminalRef.current;

    // If we are within 20px of the bottom, turn auto-scroll back on
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 20;
    setAutoScroll(isAtBottom);
  };

  // Refs for tracking current state inside polling closure to prevent late responses from overwriting
  const currentJobIdRef = useRef(jobId);
  const isHistoryPreviewRef = useRef(isHistoryPreview);

  useEffect(() => {
    currentJobIdRef.current = jobId;
    isHistoryPreviewRef.current = isHistoryPreview;
  }, [jobId, isHistoryPreview]);

  // Polling logic for status updates
  useEffect(() => {
    let intervalId;

    const fetchStatus = async () => {
      if (!jobId || status === 'completed' || status === 'error' || status === 'stopped') return;

      try {
        const response = await getStatus(jobId);
        if (response.status === 404) {
          // The server no longer knows this job (it restarted and lost its in-memory jobs).
          // Stop polling instead of retrying forever.
          if (currentJobIdRef.current !== jobId || isHistoryPreviewRef.current) return;
          setStatus('error');
          setErrorMsg('The server restarted and this job was lost. Please run it again. Large sites can exceed the free server\'s memory.');
          setLogs(prev => [...prev, 'ERROR: Job not found on the server (it probably restarted).']);
          return;
        }
        if (!response.ok) throw new Error('Failed to fetch status');

        const data = await response.json();
        
        // Prevent late response from overwriting state if the job changed or we opened history preview
        if (currentJobIdRef.current !== jobId || isHistoryPreviewRef.current) return;

        setStatus(prev => prev === 'stopped' ? 'stopped' : data.status);
        setPhase(data.phase);
        setLogs(data.logs);
        if (data.stats) setStats(data.stats);
        if (data.preview_data) {
          setPreviewData(data.preview_data);
          setSelectedPreviewPage(prev => {
            if (prev && !['urls.txt', 'working_urls', 'failed_urls'].includes(prev)) return prev;
            const validKeys = Object.keys(data.preview_data).filter(k => !['urls.txt', 'working_urls', 'failed_urls'].includes(k));
            return validKeys[0] || '';
          });
        }

        if (data.status === 'error') {
          setErrorMsg(data.error || 'An unknown error occurred.');
        }
      } catch (err) {
        console.error('Polling error:', err);
      }
    };

    if (jobId && (status === 'starting' || status === 'running')) {
      intervalId = setInterval(fetchStatus, 1000); // Poll every 1 second
    }

    return () => clearInterval(intervalId);
  }, [jobId, status]);


  const handleScrape = async (e, overrides = null) => {
    if (e) e.preventDefault();
    
    const runName = overrides ? overrides.name : name;
    const runMode = overrides ? overrides.scrapeMode : scrapeMode;
    const runUrl = overrides ? overrides.url : url;
    const runTargeted = overrides ? overrides.targetedUrls : targetedUrls;
    const runJobType = (overrides && overrides.jobType) ? overrides.jobType : jobType;
    const runJobId = (overrides && overrides.jobId) ? overrides.jobId : null;

    if (!runName) return;
    if (runMode === 'full' && !runUrl) return;
    if (runMode === 'targeted' && !runTargeted.trim()) return;

    setStatus('starting');
    setPhase('Initializing');
    setLogs(['Connecting to server...']);
    setErrorMsg('');
    setJobId(null);
    setStats({ scraped: 0, total: 0, images: 0 });
    setPreviewData(null);
    setSelectedPreviewPage('');
    setShowUrlsList(false);
    setIsHistoryPreview(false);
    setAutoScroll(true);

    const payloadUrls = runMode === 'full' 
      ? runUrl
      : runTargeted.split('\n').filter(u => u.trim());
    
    let finalPayloadUrls = payloadUrls;
    const runHiddenUrls = overrides && overrides.hiddenUrls ? overrides.hiddenUrls : rerunUrls;
    if (runMode === 'full' && runHiddenUrls && runHiddenUrls.length > 1) {
      finalPayloadUrls = runHiddenUrls;
    }
    
    const payload = {
      mode: runMode,
      name: runName,
      urls: finalPayloadUrls,
      job_type: runJobType,
    };
    if (runJobId) {
      payload.job_id = runJobId;
    }

    try {
      const response = await startScrape(payload);

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to start scraping');
      }

      const data = await response.json();
      setJobId(data.job_id);
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message);
      setStatus('error');
    }
  };

  const handleStop = async () => {
    if (!jobId) return;
    try {
      setStatus('stopped');
      setPhase('Stopped by user');
      await stopJob(jobId);
    } catch (err) {
      console.error('Failed to stop job:', err);
    }
  };

  const handleContinueScrape = async () => {
    if (!jobId) return;
    try {
      setStatus('running');
      setPhase('Initializing Scraping');
      setIsHistoryPreview(false); // Reset history preview flag since this is now an active running job
      closeFullscreen();
      await continueScrape(jobId);
    } catch (err) {
      console.error('Failed to continue scrape:', err);
    }
  };

  const handleDownloadUrls = () => {
    if (!jobId) return;
    window.location.href = getDownloadUrlsUrl(jobId);
  };

  const resetState = async () => {
    setStatus('idle');
    setPhase('');
    setUrl('');
    setTargetedUrls('');
    setName('');
    setJobId(null);
    setJobType(null);
    setRerunUrls([]);


    setLogs([]);
    setStats({ scraped: 0, total: 0, images: 0 });
    setPreviewData(null);
    setSelectedPreviewPage('');

    localStorage.removeItem('activeJobId');
    localStorage.removeItem('activeJobName');
    localStorage.removeItem('activeJobUrl');
    localStorage.removeItem('activeJobScrapeMode');
    localStorage.removeItem('activeJobTargetedUrls');
  };

  const closeFullscreen = () => {
    setIsClosingFullscreen(true);
    setTimeout(() => {
      setIsFullscreen(false);
      setIsClosingFullscreen(false);
    }, 250);
  };

  const handleFullscreenToggle = () => {
    if (isFullscreen) {
      closeFullscreen();
    } else {
      setIsFullscreen(true);
    }
  };

  const openHistoryVault = async () => {
    setIsHistoryOpen(true);
    setHistoryLoading(true);
    try {
      const res = await getHistory();
      const data = await res.json();
      setHistoryEntries(data);
    } catch {
      setHistoryEntries([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const closeHistoryVault = () => {
    setIsClosingHistory(true);
    setTimeout(() => {
      setIsHistoryOpen(false);
      setIsClosingHistory(false);
    }, 250);
  };

  const loadHistoricalPreview = async (entry, forceUrlInspector = false) => {
    try {
      const res = await getHistoryPreview(entry.job_id);
      if (res.ok) {
        const data = await res.json();
        
        // Save current state before overriding
        setPreviousAppState({
          status,
          jobId,
          name,
          scrapeMode,
          previewData,
          selectedPreviewPage,
          showUrlsList,
          logs,
          stats,
          phase,
        });
        
        setPreviewData(data);
        setStatus(entry.job_type === 'url_only' || forceUrlInspector ? 'urls_discovered' : 'completed');
        setName(entry.name);
        setJobId(entry.job_id);
        setScrapeMode(entry.mode);
        
        const validKeys = Object.keys(data).filter(k => !['urls.txt', 'working_urls', 'failed_urls'].includes(k));
        setSelectedPreviewPage(validKeys[0] || '');
        setShowUrlsList(false);
        setIsHistoryPreview(true);
        // If they forced URL inspector on a full scrape, it means they shouldn't be able to continue scraping
        if (forceUrlInspector && entry.job_type === 'full_scrape') {
          // We can use a special flag, or just hide the bottom buttons if the job_type was full_scrape
          // We will check historyActiveTab === 'full_scrape' to hide the bottom buttons in renderUrlInspectorContent
        }
        
        closeHistoryVault();
        setIsFullscreen(true);
      }
    } catch (err) {
      console.error('Failed to load historical preview:', err);
    }
  };

  const handleRerunFromHistory = (entry) => {
    setPendingRerunEntry(entry);
  };

  const confirmRerun = (entry) => {
    closeHistoryVault();
    setName(entry.name);
    
    let actualMode = 'full';
    let jobTypeParam = entry.job_type || 'full_scrape';
    
    if (entry.job_type === 'full_scrape') {
      actualMode = 'full'; 
      jobTypeParam = 'full_scrape'; 
    } else if (entry.job_type === 'url_only') {
      actualMode = 'full';
      jobTypeParam = 'url_only';
    } else {
      actualMode = 'targeted';
      jobTypeParam = 'targeted';
    }
    
    const runUrl = entry.urls && entry.urls.length > 0 ? entry.urls[0] : '';
    const runTargeted = (entry.urls || []).join('\n');

    setJobType(jobTypeParam);
    if (actualMode === 'full') {
      setScrapeMode('full');
      setUrl(runUrl);
      setTargetedUrls(''); 
      setRerunUrls(entry.urls || []);
    } else {
      setScrapeMode('targeted');
      setTargetedUrls(runTargeted);
      setUrl('');
      setRerunUrls([]);
    }

    setStatus('idle');
    setLogs([]);
    setStats({ scraped: 0, total: 0, images: 0 });
    setPreviewData(null);
    setSelectedPreviewPage('');
    setJobId(null);

    handleScrape(null, {
      name: entry.name,
      scrapeMode: actualMode,
      url: actualMode === 'full' ? runUrl : '',
      targetedUrls: actualMode === 'full' ? '' : runTargeted
    });
  };

  const handleScrapeFromHistory = async (entry) => {
    closeHistoryVault();
    const newName = entry.name;
    const runTargeted = (entry.urls || []).join('\n');
    const runUrl = entry.urls?.[0] || '';
    
    setName(newName);
    
    let actualMode = 'full';
    let jobTypeParam = entry.job_type || 'full_scrape';
    
    if (entry.job_type === 'full_scrape') {
      actualMode = 'full'; 
      jobTypeParam = 'full_scrape'; 
    } else if (entry.job_type === 'url_only') {
      actualMode = 'full';
      jobTypeParam = 'full_scrape'; // Upgraded because we are continuing to scrape data
    } else {
      actualMode = 'targeted';
      jobTypeParam = 'targeted';
    }
    
    const hiddenUrls = entry.urls || [];
    
    setScrapeMode(actualMode); 
    setUrl(runUrl);
    setTargetedUrls(actualMode === 'targeted' ? runTargeted : '');
    setRerunUrls(actualMode === 'full' ? hiddenUrls : []);
    setJobType(jobTypeParam);
    setStatus('idle');
    setLogs([]);
    setStats({ scraped: 0, total: 0, images: 0 });
    setPreviewData(null);
    setSelectedPreviewPage('');
    setJobId(null);
    setErrorMsg('');

    handleScrape(null, {
      name: newName,
      scrapeMode: actualMode,
      url: runUrl,
      targetedUrls: runTargeted,
      jobType: jobTypeParam,
      hiddenUrls: hiddenUrls,
      jobId: entry.job_id
    });
  };


  const handleDeleteHistory = async (jobId) => {
    try {
      const res = await deleteHistoryEntry(jobId);
      if (res && res.ok === false) throw new Error('Delete failed');
      setHistoryEntries(prev => prev.filter(e => e.job_id !== jobId));
      showToast('Job deleted successfully', 'success');
    } catch {
      showToast('Could not delete the job. Please try again.', 'error');
    } finally {
      setPendingDeleteEntry(null);
    }
  };


  // ── Page names and repeated-menu detection (computed once per loaded job) ──
  const [showFullPage, setShowFullPage] = useState(false);
  const boilerplate = useMemo(() => computeBoilerplate(previewData), [previewData]);
  const pageMeta = useMemo(() => {
    const out = {};
    if (!previewData) return out;
    for (const key of Object.keys(previewData)) {
      if (!isPageKey(key)) continue;
      const md = splitPreview(previewData[key]?.md || '').body;
      out[key] = { label: pageLabel(md, boilerplate, key), urlPath: urlPathOf(md, key) };
    }
    return out;
  }, [previewData, boilerplate]);

  // ── JSON / HTML of one page are read from the job's ZIP on demand (not stored in the database) ──
  const [devFile, setDevFile] = useState({ key: '', state: 'idle', text: '' });
  const devCache = useRef({});
  useEffect(() => {
    if (!isAuthenticated || !jobId || !selectedPreviewPage || status !== 'completed') return;
    if (selectedPreviewFormat !== 'json' && selectedPreviewFormat !== 'html') return;
    const key = `${jobId}|${selectedPreviewPage}|${selectedPreviewFormat}`;
    if (devCache.current[key] !== undefined) {
      setDevFile({ key, state: 'ok', text: devCache.current[key] });
      return;
    }
    let cancelled = false;
    setDevFile({ key, state: 'loading', text: '' });
    getPageFile(jobId, selectedPreviewPage, selectedPreviewFormat)
      .then(async (res) => {
        if (cancelled) return;
        if (res.ok) {
          const data = await res.json();
          devCache.current[key] = data.content;
          if (!cancelled) setDevFile({ key, state: 'ok', text: data.content });
        } else {
          setDevFile({ key, state: res.status === 410 ? 'expired' : 'error', text: '' });
        }
      })
      .catch(() => { if (!cancelled) setDevFile({ key, state: 'error', text: '' }); });
    return () => { cancelled = true; };
  }, [isAuthenticated, jobId, selectedPreviewPage, selectedPreviewFormat, status]);

  const STATUS_META = {
    idle:            { label: 'Ready',           cls: 'bg-zinc-500/10 text-zinc-400 ring-zinc-500/20',          dot: 'bg-zinc-400' },
    starting:        { label: 'Starting',        cls: 'bg-indigo-500/10 text-indigo-300 ring-indigo-500/30',    dot: 'bg-indigo-400 animate-pulse' },
    running:         { label: 'Running',         cls: 'bg-indigo-500/10 text-indigo-300 ring-indigo-500/30',    dot: 'bg-indigo-400 animate-pulse' },
    urls_discovered: { label: 'Awaiting review', cls: 'bg-amber-500/10 text-amber-300 ring-amber-500/30',       dot: 'bg-amber-400' },
    completed:       { label: 'Completed',       cls: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/30', dot: 'bg-emerald-400' },
    error:           { label: 'Failed',          cls: 'bg-red-500/10 text-red-300 ring-red-500/30',             dot: 'bg-red-400' },
    stopped:         { label: 'Stopped',         cls: 'bg-zinc-500/10 text-zinc-300 ring-zinc-500/30',          dot: 'bg-zinc-400' },
  };
  const statusMeta = STATUS_META[status] || STATUS_META.idle;
  const isBusy = status === 'starting' || status === 'running';

  const filteredHistory = historyEntries.filter(e => e.job_type === historyActiveTab || (historyActiveTab === 'full_scrape' && (e.job_type === 'targeted' || !e.job_type)));

  const renderUrlInspectorContent = () => (
    <>
      <div className={`console-header z-30 relative ${isFullscreen ? 'h-14 px-5' : ''}`}>
        <div className="flex items-center gap-2.5 min-w-0">
          {isFullscreen ? (
            <div className="w-8 h-8 rounded-lg bg-zinc-800 ring-1 ring-inset ring-white/5 flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4 text-indigo-300" aria-hidden="true" />
            </div>
          ) : (
            <Globe className="w-4 h-4 text-indigo-400 shrink-0" aria-hidden="true" />
          )}
          <div className="min-w-0 leading-tight">
            <h3 className="text-sm font-semibold text-zinc-100 truncate">URL Inspector</h3>
            {isFullscreen && (
              <p className="text-xs text-zinc-500 truncate">{name ? `${name} · ` : ''}{(previewData?.working_urls?.length || 0) + (previewData?.failed_urls?.length || 0)} URLs checked</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-3">
          {isHistoryPreview && isFullscreen ? (
            <button
              onClick={closeHistoryPreview}
              className="console-btn hover:!bg-red-500/15 hover:!text-red-300 hover:!border-red-500/40"
              title="Close Preview and return to History"
              aria-label="Close preview and return to history"
            >
              <X className="w-4 h-4" /> <span className="hidden sm:inline">Close</span>
            </button>
          ) : (
            <button
              onClick={handleFullscreenToggle}
              className={`console-btn ${isFullscreen ? '' : 'w-8 px-0'}`}
              title={isFullscreen ? "Exit Fullscreen" : "Expand to Fullscreen"}
              aria-label={isFullscreen ? "Exit fullscreen" : "Expand to fullscreen"}
            >
              {isFullscreen ? <><Minimize2 className="w-4 h-4" /> <span className="hidden sm:inline">Exit full screen</span></> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      <div className={`flex-1 min-h-0 overflow-y-auto flex flex-col items-center bg-zinc-950 scroll-thin ${isFullscreen ? 'p-6' : 'p-4'}`}>

        <div className={`grid grid-cols-2 gap-3 mb-3 w-full ${isFullscreen ? 'max-w-5xl' : 'max-w-3xl'}`} role="tablist" aria-label="URL lists">
          <button
            type="button"
            role="tab"
            aria-selected={activeUrlTab === 'working'}
            onClick={() => setActiveUrlTab('working')}
            className={`rounded-lg border px-4 py-2.5 cursor-pointer transition-colors flex items-center justify-between text-left ${activeUrlTab === 'working' ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700'}`}>
            <span className="flex items-center gap-2 text-xs font-medium text-zinc-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />Working URLs
            </span>
            <span className="text-xl font-semibold text-emerald-300 tabular-nums">{previewData?.working_urls?.length || stats.working_count || 0}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeUrlTab === 'failed'}
            onClick={() => setActiveUrlTab('failed')}
            className={`rounded-lg border px-4 py-2.5 cursor-pointer transition-colors flex items-center justify-between text-left ${activeUrlTab === 'failed' ? 'bg-red-500/10 border-red-500/40' : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700'}`}>
            <span className="flex items-center gap-2 text-xs font-medium text-zinc-400">
              <span className="w-2 h-2 rounded-full bg-red-400" aria-hidden="true" />Non-working
            </span>
            <span className="text-xl font-semibold text-red-300 tabular-nums">{previewData?.failed_urls?.length || stats.failed_count || 0}</span>
          </button>
        </div>

        <div className={`w-full flex-1 min-h-[120px] flex flex-col bg-zinc-900/50 border border-zinc-800 rounded-lg overflow-hidden text-left ${isFullscreen ? 'max-w-5xl' : 'max-w-3xl'}`}>
            {activeUrlTab === 'working' ? (
                <>
                <div className="px-4 py-2.5 text-xs font-medium text-zinc-400 border-b border-zinc-800 shrink-0">
                    Working URLs
                </div>
                <div className="p-4 text-[13px] font-mono flex-1 overflow-y-auto scroll-thin selection:bg-emerald-500/40 selection:text-white">
                    {previewData?.working_urls?.length > 0 ? previewData.working_urls.map((u, i) => (
                        <div key={i} className="truncate py-0.5 text-emerald-300/90 hover:text-emerald-200 transition-colors cursor-text" title={u}>{u}</div>
                    )) : <span className="text-zinc-500">No working URLs found or list not available.</span>}
                </div>
                </>
            ) : (
                <>
                <div className="px-4 py-2.5 text-xs font-medium text-zinc-400 border-b border-zinc-800 shrink-0">
                    Failed / broken links
                </div>
                <div className="p-4 text-[13px] font-mono flex-1 overflow-y-auto scroll-thin selection:bg-red-500/40 selection:text-white">
                    {previewData?.failed_urls?.length > 0 ? previewData.failed_urls.map((u, i) => (
                        <div key={i} className="py-0.5 text-red-300/90 hover:text-red-200 transition-colors cursor-text flex items-center justify-between gap-3" title={typeof u === 'string' ? u : u.url}>
                            <span className="truncate">{typeof u === 'string' ? u : u.url}</span>
                            {typeof u === 'object' && u.reason && (
                               <span className="badge bg-red-500/10 text-red-300 ring-red-500/25 font-sans">{u.reason}</span>
                            )}
                        </div>
                    )) : <span className="text-zinc-500">No failed URLs detected.</span>}
                </div>
                </>
            )}
        </div>

        {(!isHistoryPreview || historyActiveTab === 'url_only') && !isFullscreen && (
          <div className="flex gap-3 w-full max-w-3xl mt-3 shrink-0">
            <button
              onClick={() => {
                if (jobId) stopJob(jobId).catch(console.error);
                resetState();
              }}
              className="btn h-10 px-4 border border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800 hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>

            <button
              onClick={handleContinueScrape}
              className="btn btn-primary h-10 flex-1 group"
            >
              Continue to scrape data
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        )}
      </div>
    </>
  );

  const renderDataPreviewerContent = (isExpanded) => {
    const pageKeys = previewData
      ? Object.keys(previewData).filter(isPageKey)
      : [];
    const hasPreview = previewData && Object.keys(previewData).length > 0;
    const labelOf = (path) => pageMeta[path]?.label || path;
    const urlPathFor = (path) => pageMeta[path]?.urlPath || path;

    // ── Current page, in each format ──
    const page = previewData && selectedPreviewPage ? previewData[selectedPreviewPage] : null;
    const mdInfo = splitPreview(page?.md || '');
    const pageTruncated = mdInfo.truncated; // only true for older jobs that saved just the start of each page

    // Readable view: hide lines repeated on most pages (menus, footers) unless "Full page" is chosen.
    const stripped = stripBoilerplate(mdInfo.body, boilerplate);
    const hiddenCount = stripped.hidden;
    const readableMd = showFullPage || hiddenCount === 0 ? mdInfo.body : stripped.text;

    // JSON / HTML come from the ZIP on demand; older jobs may still have a short copy stored.
    const devKey = `${jobId}|${selectedPreviewPage}|${selectedPreviewFormat}`;
    const dev = devFile.key === devKey ? devFile : { state: 'loading', text: '' };
    const legacyText = selectedPreviewFormat === 'json' ? unescapeUnicode(page?.json || '') : splitPreview(page?.html || '').body;
    const devText = dev.state === 'ok' ? dev.text : '';
    const devMessage = dev.state === 'loading'
      ? 'Loading from the ZIP...'
      : dev.state === 'expired'
        ? 'The ZIP for this job has expired, so this file can no longer be shown. Re-run the job to rebuild it. Readable and Markdown are still available.'
        : dev.state === 'error' ? 'Could not load this file. Please try again.' : '';

    const FORMATS = [
      { key: 'readable', label: 'Readable', icon: BookOpen, dev: false,
        help: 'How the page reads: its title, headings, text, lists and links, without any code.' },
      { key: 'json', label: 'JSON', icon: FileBraces, dev: true,
        help: 'JSON: the page as structured data (title, headings, text). Used by developers and apps. Loaded from the ZIP.' },
      { key: 'md', label: 'Markdown', icon: FileText, dev: true,
        help: 'Markdown: plain text with simple formatting. Easy to read and good for AI tools.' },
      { key: 'html', label: 'HTML', icon: FileCode, dev: true,
        help: 'HTML: the original code of the page. Only needed by developers. Loaded from the ZIP.' },
    ];
    const activeFormat = FORMATS.find(f => f.key === selectedPreviewFormat) || FORMATS[0];

    const copyCurrent = async () => {
      let text = '';
      if (activeFormat.key === 'readable') text = readableToPlainText(parseReadable(readableMd));
      else if (activeFormat.key === 'md') text = mdInfo.body;
      else text = devText || legacyText;
      try {
        await navigator.clipboard.writeText(text);
        showToast('Copied to clipboard', 'success');
      } catch {
        showToast('Could not copy. Please select the text and copy it manually.', 'error');
      }
    };

    const formatTabs = !showUrlsList && hasPreview && (
      <div className="shrink-0 z-10 relative bg-zinc-950 border-b border-zinc-800">
        <div className="flex items-center overflow-x-auto scroll-thin px-2" role="tablist" aria-label="Preview format">
          {FORMATS.map((f) => {
            const isSelected = activeFormat.key === f.key;
            const Icon = f.icon;
            return (
              <div key={f.key} className="flex items-center shrink-0">
                <button
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedPreviewFormat(f.key)}
                  title={f.help}
                  className={`flex items-center gap-1.5 px-3 h-10 text-xs font-medium transition-colors cursor-pointer border-b-2 -mb-px whitespace-nowrap
                    ${isSelected
                      ? 'border-indigo-400 text-white'
                      : 'border-transparent text-zinc-500 hover:text-zinc-200'
                    }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" /> {f.label}
                </button>
              </div>
            );
          })}
          {isExpanded && selectedPreviewPage && (
            <span className="ml-auto pl-3 self-center pr-2 text-[11px] font-mono text-zinc-500 truncate max-w-[40%] hidden md:block" title={urlPathFor(selectedPreviewPage)}>{urlPathFor(selectedPreviewPage)}</span>
          )}
        </div>
        {/* Explanation, Copy and the Main content / Full page switch: full screen only */}
        {isExpanded && (<>
        <div className="flex items-start gap-2.5 px-4 py-2 border-t border-zinc-800/70 bg-zinc-900/50">
          <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-indigo-300" aria-hidden="true" />
          <p className="flex-1 min-w-0 text-xs leading-snug text-zinc-400 font-sans">
            {activeFormat.help}
            {pageTruncated && <span className="text-amber-300/90"> This older job only saved the start of each page. Re-run it for the full content.</span>}
          </p>
          {page && (
            <button onClick={copyCurrent} className="console-btn !h-7 !px-2 shrink-0" title={activeFormat.key === 'readable' ? 'Copy the text of this page' : `Copy ${activeFormat.label}`}>
              <Copy className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Copy</span>
            </button>
          )}
        </div>
        {activeFormat.key === 'readable' && page && hiddenCount > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 pb-2.5 bg-zinc-900/50 font-sans">
            <div className="inline-flex p-0.5 rounded-md bg-zinc-800 border border-zinc-700" role="group" aria-label="Readable view mode">
              {[[false, 'Main content'], [true, 'Full page']].map(([full, label]) => (
                <button
                  key={label}
                  onClick={() => setShowFullPage(full)}
                  aria-pressed={showFullPage === full}
                  className={`h-6 px-2.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${showFullPage === full ? 'bg-zinc-600 text-white' : 'text-zinc-400 hover:text-zinc-200'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-zinc-500">
              {showFullPage
                ? 'Showing everything. Text that repeats on most pages (menus, footer) is faded.'
                : `Hiding ${hiddenCount} line${hiddenCount === 1 ? '' : 's'} that repeat on most pages (menus, footer).`}
            </span>
          </div>
        )}
        </>)}
      </div>
    );

    const isReadableView = !showUrlsList && page && activeFormat.key === 'readable';
    const contentBody = (
      <div key={`${selectedPreviewPage}|${activeFormat.key}|${showFullPage}`} className={`overflow-y-auto flex-1 text-zinc-300 scroll-thin selection:bg-indigo-500/40 selection:text-white z-10 relative ${isReadableView
        ? `bg-zinc-900/60 ${isExpanded ? 'p-6' : 'p-3 sm:p-4'}`
        : `bg-zinc-950 font-mono leading-relaxed ${isExpanded ? 'p-6 text-[13px]' : 'p-5 text-[12.5px]'}`}`}>
        {showUrlsList ? (
          <pre className="whitespace-pre-wrap text-zinc-300">{previewData['urls.txt']?.json || 'No URLs found.'}</pre>
        ) : page ? (
          activeFormat.key === 'readable' ? (
            page.md
              ? <ReadableView
                  markdown={readableMd}
                  truncated={mdInfo.truncated}
                  fadeLines={showFullPage && hiddenCount > 0 ? boilerplate : undefined}
                  emptyMessage={!showFullPage && hiddenCount > 0 ? 'This page has no content that differs from the rest of the site. Switch to "Full page" to see everything.' : undefined}
                />
              : <p className="text-center text-sm text-zinc-500 py-10 font-sans">No readable text is available for this page. Try the other tabs.</p>
          ) : activeFormat.key === 'md' ? (
            <pre className="whitespace-pre-wrap">{mdInfo.body || 'Format not available for this page.'}</pre>
          ) : devText ? (
            <pre className="whitespace-pre-wrap">{devText}</pre>
          ) : legacyText && dev.state !== 'loading' ? (
            <div>
              <p className="mb-3 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 font-sans text-xs text-amber-200">{devMessage} Showing the short copy saved with this older job.</p>
              <pre className="whitespace-pre-wrap">{legacyText}</pre>
            </div>
          ) : (
            <p className="py-10 text-center font-sans text-sm text-zinc-500">{devMessage || 'Format not available for this page.'}</p>
          )
        ) : (
          <div className="text-zinc-500 flex items-center h-full justify-center font-sans text-sm">No preview data available for this run.</div>
        )}
      </div>
    );

    return (
    <>
      {/* Top Header */}
      <div className={`console-header z-30 relative ${isExpanded ? 'h-14 px-5' : ''}`}>
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {isExpanded ? (
            <div className="w-8 h-8 rounded-lg bg-zinc-800 ring-1 ring-inset ring-white/5 flex items-center justify-center shrink-0">
              <FileSearch className="w-4 h-4 text-indigo-300" aria-hidden="true" />
            </div>
          ) : (
            <FileSearch className="w-4 h-4 text-indigo-400 shrink-0" aria-hidden="true" />
          )}
          <div className="min-w-0 leading-tight">
            <h3 className="text-sm font-semibold text-zinc-100 truncate">Data Inspector</h3>
            {isExpanded && (
              <p className="text-xs text-zinc-500 truncate">{name ? `${name} · ` : ''}{pageKeys.length} page{pageKeys.length === 1 ? '' : 's'} scraped</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {previewData && previewData['urls.txt'] && (
            <button
              onClick={() => setShowUrlsList(!showUrlsList)}
              className={`console-btn shrink-0 ${showUrlsList ? '!bg-zinc-700 !text-white !border-zinc-600' : ''}`}
              title={showUrlsList ? "Back to Preview" : "View All Scraped URLs"}
            >
              {showUrlsList ? <><ArrowLeft className="w-3.5 h-3.5" /> <span className="hidden sm:inline lg:hidden xl:inline">Back</span></> : <><Eye className="w-3.5 h-3.5" /> <span className="hidden sm:inline lg:hidden xl:inline">URLs</span></>}
            </button>
          )}

          {hasPreview && !showUrlsList && (
            <div className={`relative min-w-0 ${isExpanded ? 'md:hidden' : ''}`}>
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                aria-haspopup="listbox"
                aria-expanded={isDropdownOpen}
                className="console-btn font-mono justify-between gap-2 w-[110px] sm:w-[140px] lg:w-[110px] xl:w-[140px]"
                title={selectedPreviewPage}
              >
                <span className="truncate block text-left w-full">{labelOf(selectedPreviewPage)}</span>
                <ChevronDown className="w-3.5 h-3.5 text-zinc-500 shrink-0" aria-hidden="true" />
              </button>

              {isDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsDropdownOpen(false)}
                  ></div>
                  <div role="listbox" className="absolute right-0 top-full mt-1.5 bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl z-50 overflow-y-auto scroll-thin py-1 w-[240px]" style={{ maxHeight: '260px' }}>
                    {pageKeys.map(path => {
                      const isSelected = selectedPreviewPage === path;
                      return (
                        <div
                          key={path}
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => { setSelectedPreviewPage(path); setIsDropdownOpen(false); }}
                          className={`px-3 py-2 cursor-pointer transition-colors ${isSelected ? 'bg-indigo-500/15 text-indigo-300' : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'}`}
                          title={urlPathFor(path)}
                        >
                          <span className="block truncate text-xs font-medium">{labelOf(path)}</span>
                          <span className="block truncate text-[10.5px] font-mono text-zinc-500">{urlPathFor(path)}</span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
          {isHistoryPreview && isExpanded ? (
            <button
              onClick={closeHistoryPreview}
              className="console-btn shrink-0 hover:!bg-red-500/15 hover:!text-red-300 hover:!border-red-500/40"
              title="Close Preview and return to History"
              aria-label="Close preview and return to history"
            >
              <X className="w-4 h-4" /> <span className="hidden sm:inline">Close</span>
            </button>
          ) : (
            <button
              onClick={handleFullscreenToggle}
              className={`console-btn shrink-0 ${isExpanded ? '' : 'w-8 px-0'}`}
              title={isExpanded ? "Exit Fullscreen" : "Expand Fullscreen"}
              aria-label={isExpanded ? "Exit fullscreen" : "Expand to fullscreen"}
            >
              {isExpanded ? <><Minimize2 className="w-4 h-4" /> <span className="hidden sm:inline">Exit full screen</span></> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {isExpanded && !showUrlsList && pageKeys.length > 0 ? (
        <div className="flex-1 min-h-0 flex">
          {/* Page list */}
          <aside className="hidden md:flex w-72 shrink-0 flex-col border-r border-zinc-800 bg-zinc-900/40" aria-label="Scraped pages">
            <div className="h-10 px-4 flex items-center justify-between border-b border-zinc-800 shrink-0">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Pages</span>
              <span className="text-[11px] font-medium text-zinc-400 tabular-nums">{pageKeys.length}</span>
            </div>
            <ul className="flex-1 overflow-y-auto scroll-thin p-2 space-y-0.5" role="listbox" aria-label="Select a page">
              {pageKeys.map(path => {
                const isSelected = selectedPreviewPage === path;
                return (
                  <li key={path}>
                    <button
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => setSelectedPreviewPage(path)}
                      title={urlPathFor(path)}
                      className={`w-full text-left rounded-md px-2.5 py-2 flex items-start gap-2 transition-colors cursor-pointer ${isSelected ? 'bg-indigo-500/15 text-white ring-1 ring-inset ring-indigo-500/30' : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'}`}
                    >
                      <FileText className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${isSelected ? 'text-indigo-300' : 'text-zinc-600'}`} aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-xs font-medium truncate">{labelOf(path)}</span>
                        <span className="block text-[10.5px] font-mono text-zinc-500 truncate">{urlPathFor(path)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
          <div className="flex-1 min-w-0 flex flex-col">
            {formatTabs}
            {contentBody}
          </div>
        </div>
      ) : (
        <>
          {formatTabs}
          {contentBody}
        </>
      )}
    </>
    );
  };

  // ── Presentation-only values (read existing state; no behavior) ──
  const PAGE_TITLES = {
    idle:            ['New scrape job', 'Choose a mode and enter the website details to begin.'],
    starting:        ['Job in progress', 'Preparing your job...'],
    running:         ['Job in progress', 'Follow the live progress in the console.'],
    urls_discovered: ['Review discovered URLs', 'Check the working and broken URLs, then continue to scrape.'],
    completed:       ['Scrape complete', 'Your results are ready to preview and download.'],
    error:           ['New scrape job', 'The last job failed. Adjust the details and try again.'],
    stopped:         ['New scrape job', 'The last job was stopped. Start a new one any time.'],
  };
  const [pageTitle, pageSubtitle] = PAGE_TITLES[status] || PAGE_TITLES.idle;
  // The Admin view is only ever shown to admin accounts (the server enforces this too).
  const isAdmin = !!user?.is_admin;
  const adminActive = isAdmin; // admin accounts only see the admin side, never the scraper
  // ZIP files are temporary on the server. For a job opened from History we know if it has expired.
  const zipExpired = isHistoryPreview && historyEntries.find(e => e.job_id === jobId)?.zip_available === false;
  const progressPct = stats.total > 0 ? Math.min(100, Math.round((stats.scraped / stats.total) * 100)) : 0;
  const urlsFound = stats.total_discovered ?? previewData?.working_urls?.length;
  const historyCounts = {
    url_only: historyEntries.filter(e => e.job_type === 'url_only').length,
    full_scrape: historyEntries.filter(e => e.job_type === 'full_scrape' || e.job_type === 'targeted' || !e.job_type).length,
  };
  const domainOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
  const userInitial = user?.full_name?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || 'U';
  const userName = user?.full_name || user?.email?.split('@')[0];

  return (
    <>
      {!isAuthenticated ? (
        !showAuthScreen ? (
          <LandingPage
            onGetStarted={() => {
              setAuthMode('signup');
              setShowAuthScreen(true);
            }}
            onLogin={() => {
              setAuthMode('login');
              setShowAuthScreen(true);
            }}
            theme={theme}
            toggleTheme={toggleTheme}
          />
        ) : (
          <AuthScreen
            initialMode={authMode}
            onBack={() => setShowAuthScreen(false)}
            onLoginSuccess={(userData) => {
              setIsAuthenticated(true);
              if (userData) setUser(userData);
              showToast('Login successful', 'success');
            }}
            theme={theme}
            toggleTheme={toggleTheme}
          />
        )
      ) : (
    <div className="h-screen overflow-hidden bg-zinc-100/70 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200 flex font-sans selection:bg-indigo-200 dark:selection:bg-indigo-500/30 relative">

      <style>{`
        @keyframes modalPop {
          0% { opacity: 0; transform: scale(0.97) translateY(6px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        .animate-modal-pop { animation: modalPop 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        @keyframes modalPopOut {
          0% { opacity: 1; transform: scale(1) translateY(0); }
          100% { opacity: 0; transform: scale(0.97) translateY(6px); }
        }
        .animate-modal-pop-out { animation: modalPopOut 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        @keyframes fadeIn { 0% { opacity: 0; } 100% { opacity: 1; } }
        .animate-fade-in { animation: fadeIn 0.2s ease-out forwards; }
        @keyframes fadeOut { 0% { opacity: 1; } 100% { opacity: 0; } }
        .animate-fade-out { animation: fadeOut 0.2s ease-out forwards; }
        @keyframes slideInRight { 0% { transform: translateX(100%); } 100% { transform: translateX(0); } }
        .animate-slide-in-right { animation: slideInRight 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        @keyframes slideOutRight { 0% { transform: translateX(0); } 100% { transform: translateX(100%); } }
        .animate-slide-out-right { animation: slideOutRight 0.22s cubic-bezier(0.4, 0, 1, 1) forwards; }
        @keyframes shimmer { 0% { transform: translateX(-100%); } 100% { transform: translateX(250%); } }
        .progress-shimmer { animation: shimmer 1.6s ease-in-out infinite; }
      `}</style>

      {/* ── Sidebar ─────────────────────────────────────────────── */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800" aria-label="Sidebar">
        <div className="h-16 px-5 flex items-center border-b border-zinc-200 dark:border-zinc-800">
          <Logo />
        </div>

        <div className="flex-1 px-4 py-5 space-y-5 overflow-y-auto scroll-thin">
          {adminActive && (
            <nav aria-label="Admin sections">
              <h2 className="px-1 mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Admin</h2>
              <ul className="space-y-1">
                {ADMIN_TABS.map(({ key, label, icon: Icon }) => (
                  <li key={key}>
                    <button
                      onClick={() => setAdminTab(key)}
                      aria-current={adminTab === key ? 'page' : undefined}
                      className={`w-full flex items-center gap-2.5 h-9 px-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${adminTab === key
                        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300'
                        : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'}`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" /> {label}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          {!adminActive && (<>
          {/* Current job: only once a job has started */}
          {status !== 'idle' && (
          <section aria-labelledby="current-job-heading">
            <h2 id="current-job-heading" className="px-1 mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Current job</h2>
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 overflow-hidden">
              {/* Job identity */}
              <div className="p-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-3">
                {status === 'idle' ? (
                  <div className="w-9 h-9 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 flex items-center justify-center shrink-0" aria-hidden="true">
                    <CircleDashed className="w-4 h-4 text-zinc-400" />
                  </div>
                ) : (
                  <div className="relative w-9 h-9 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white text-sm font-semibold flex items-center justify-center shrink-0 shadow-sm" aria-hidden="true">
                    {(name || '?').charAt(0).toUpperCase()}
                    {isBusy && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-zinc-50 dark:ring-zinc-950 animate-pulse" />}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate" title={name || undefined}>
                    {status === 'idle' ? 'No active job' : (name || 'Untitled job')}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {status === 'idle' ? 'Waiting to start' : (scrapeMode === 'full' ? 'Full crawl' : 'Targeted URLs')}
                  </p>
                </div>
              </div>

              {/* Live metrics (same positions when idle, so nothing jumps when a job starts) */}
              <dl className="divide-y divide-zinc-200 dark:divide-zinc-800" aria-label="Job metrics">
                <SidebarMetric icon={Activity} label="Status" hint={phase || (status === 'idle' ? 'Waiting for a job' : '—')}>
                  <StatusPill status={status} meta={statusMeta} />
                </SidebarMetric>
                <SidebarMetric
                  icon={FileText}
                  label="Pages scraped"
                  hint={stats.total > 0 ? `${progressPct}% complete` : 'No pages yet'}
                  progress={stats.total > 0 ? progressPct : null}
                >
                  {stats.total > 0
                    ? <span>{stats.scraped}<span className="text-zinc-400 dark:text-zinc-500 font-medium"> / {stats.total}</span></span>
                    : <span className="text-zinc-400 dark:text-zinc-600">—</span>}
                </SidebarMetric>
                <SidebarMetric icon={ImageIcon} label="Images downloaded" hint="Across all pages">
                  {status === 'idle' ? <span className="text-zinc-400 dark:text-zinc-600">—</span> : (stats.images || 0)}
                </SidebarMetric>
                <SidebarMetric
                  icon={Network}
                  label="URLs discovered"
                  hint={stats.failed_count ? `${stats.failed_count} broken link${stats.failed_count === 1 ? '' : 's'}` : (urlsFound != null ? 'No broken links' : 'Run a discovery')}
                  hintTone={stats.failed_count ? 'bad' : undefined}
                >
                  {urlsFound ?? <span className="text-zinc-400 dark:text-zinc-600">—</span>}
                </SidebarMetric>
              </dl>
            </div>
          </section>

          )}

          {/* Quick start: only before a job, so live stats stand alone while one runs */}
          {status === 'idle' && (
            <section aria-labelledby="quick-start-heading">
              <h2 id="quick-start-heading" className="px-1 mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Quick start</h2>
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3.5">
                <ol className="space-y-3">
                  {QUICK_START_STEPS.map(([title, text], i) => (
                    <li key={title} className="flex gap-3">
                      <span className="w-5 h-5 mt-px rounded-full bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold flex items-center justify-center shrink-0 tabular-nums">{i + 1}</span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">{title}</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-snug">{text}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                <button onClick={openHistoryVault} className="btn btn-secondary btn-sm w-full mt-4">
                  <History className="w-3.5 h-3.5" /> View job history
                </button>
              </div>
            </section>
          )}
          </>)}
        </div>

        {user && (
          <div className="p-3 border-t border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center gap-3 rounded-lg p-2">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white text-sm font-semibold shrink-0" aria-hidden="true">
                {userInitial}
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">{userName}</p>
                {user.email && <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{user.email}</p>}
              </div>
              <button
                onClick={() => setShowLogoutConfirm(true)}
                className="btn btn-ghost btn-icon w-8 h-8 hover:!text-red-600 dark:hover:!text-red-400"
                title="Logout"
                aria-label="Log out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* ── Main column ─────────────────────────────────────────── */}
      <div className="flex-1 min-w-0 flex flex-col">

        {/* Top bar */}
        <header className="h-16 shrink-0 bg-white/90 dark:bg-zinc-900/90 backdrop-blur border-b border-zinc-200 dark:border-zinc-800 z-10">
          <div className="h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="lg:hidden"><Logo /></div>
              <div className="hidden sm:block min-w-0">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{adminActive ? 'Admin' : 'Dashboard'}</p>
                <h1 className="text-[15px] font-semibold text-zinc-900 dark:text-white truncate leading-tight mt-0.5">{adminActive ? (ADMIN_TABS.find(t => t.key === adminTab)?.label || 'Overview') : pageTitle}</h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!adminActive && (<>
              <button onClick={openHistoryVault} className="btn btn-secondary" title="Job history">
                <History className="w-4 h-4" />
                <span className="hidden sm:inline">History</span>
              </button>

              {isBusy && (
                <button onClick={handleStop} className="btn btn-danger" aria-label="Stop job" title="Stop job">
                  <StopCircle className="w-4 h-4" />
                  <span className="hidden sm:inline">Stop job</span>
                </button>
              )}
              {(status === 'completed' || status === 'error' || status === 'stopped') && (
                <button onClick={resetState} className="btn btn-primary" aria-label="New scrape" title="New scrape">
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">New scrape</span>
                </button>
              )}
              </>)}

              <ThemeToggle theme={theme} toggleTheme={toggleTheme} />

              {user && (
                <button
                  onClick={() => setShowLogoutConfirm(true)}
                  className="btn btn-ghost btn-icon lg:hidden hover:!text-red-600 dark:hover:!text-red-400"
                  title="Logout"
                  aria-label="Log out"
                >
                  <LogOut className="w-[18px] h-[18px]" />
                </button>
              )}
            </div>
          </div>
        </header>

      {/* History Vault Drawer */}
      {(isHistoryOpen || isClosingHistory) && (
        <>
          <div
            className={`fixed inset-0 bg-zinc-950/50 backdrop-blur-[2px] z-[200] ${isClosingHistory ? 'animate-fade-out' : 'animate-fade-in'}`}
            onClick={closeHistoryVault}
          />
          <aside
            className={`fixed top-0 right-0 h-full w-full max-w-[600px] bg-zinc-50 dark:bg-zinc-950 border-l border-zinc-200 dark:border-zinc-800 z-[210] flex flex-col shadow-2xl ${isClosingHistory ? 'animate-slide-out-right' : 'animate-slide-in-right'}`}
            aria-label="Job history"
          >
            <div className="bg-white dark:bg-zinc-900 px-6 pt-5 pb-0 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 ring-1 ring-inset ring-indigo-100 dark:ring-indigo-500/20 flex items-center justify-center">
                    <History className="w-5 h-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-zinc-900 dark:text-white leading-tight">Job history</h2>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">Preview, download or re-run previous jobs.</p>
                  </div>
                </div>
                <button onClick={closeHistoryVault} className="btn btn-ghost btn-icon" aria-label="Close history">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-5 flex gap-6" role="tablist" aria-label="History type">
                {[['url_only', 'URL discoveries', Network], ['full_scrape', 'Full scrapes', Archive]].map(([key, label, Icon]) => (
                  <button
                    key={key}
                    role="tab"
                    aria-selected={historyActiveTab === key}
                    onClick={() => setHistoryActiveTab(key)}
                    className={`flex items-center gap-2 pb-3 text-sm font-medium border-b-2 -mb-px transition-colors cursor-pointer ${historyActiveTab === key
                      ? 'border-indigo-600 dark:border-indigo-400 text-zinc-900 dark:text-white'
                      : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'}`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    {label}
                    <span className={`text-[11px] font-semibold px-1.5 py-px rounded-md tabular-nums ${historyActiveTab === key
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                      : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'}`}>
                      {historyCounts[key]}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3 scroll-thin">
              {historyLoading ? (
                <div className="space-y-3" aria-label="Loading history">
                  {[0, 1, 2].map(i => (
                    <div key={i} className="card p-4 animate-pulse">
                      <div className="flex gap-3">
                        <div className="w-10 h-10 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
                        <div className="flex-1 space-y-2 py-1">
                          <div className="h-3 w-1/2 rounded bg-zinc-200 dark:bg-zinc-800" />
                          <div className="h-3 w-1/3 rounded bg-zinc-200 dark:bg-zinc-800" />
                        </div>
                      </div>
                      <div className="mt-4 h-8 rounded bg-zinc-100 dark:bg-zinc-800/60" />
                    </div>
                  ))}
                </div>
              ) : historyEntries.length === 0 ? (
                <EmptyState icon={History} title="No history yet" text="Completed jobs will appear here." />
              ) : filteredHistory.length === 0 ? (
                <EmptyState
                  icon={historyActiveTab === 'url_only' ? Network : Archive}
                  title={`No ${historyActiveTab === 'url_only' ? 'URL discoveries' : 'full scrapes'} found`}
                  text="Run a job to see it listed here."
                />
              ) : filteredHistory.map((entry, idx) => (
                  <article key={entry.job_id || idx} className="card overflow-hidden hover:shadow-md hover:border-zinc-300 dark:hover:border-zinc-700 transition-[box-shadow,border-color] duration-200">
                    <div className="p-4">
                      <div className="flex flex-wrap sm:flex-nowrap items-start gap-x-3 gap-y-3">
                        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-semibold flex items-center justify-center shrink-0 shadow-sm" aria-hidden="true">
                          {(entry.name || '?').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1 basis-[calc(100%-3.5rem)] sm:basis-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                            <h3 className="font-semibold text-sm text-zinc-900 dark:text-white truncate max-w-full" title={entry.name}>{entry.name}</h3>
                            <span className={`badge ${entry.mode === 'full'
                              ? 'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/25'
                              : 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/25'}`}>
                              {entry.mode === 'full' ? 'Full crawl' : 'Targeted'}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                            <span className="flex items-center gap-1 min-w-0 max-w-[220px]">
                              <Globe className="w-3 h-3 shrink-0" aria-hidden="true" />
                              {entry.mode === 'full' ? (
                                <span className="truncate" title={entry.urls?.[0]}>{domainOf(entry.urls?.[0])}</span>
                              ) : (
                                <span className="truncate">{`${entry.urls?.length ?? 0} custom URLs`}</span>
                              )}
                            </span>
                            <span className="flex items-center gap-1 whitespace-nowrap">
                              <Clock className="w-3 h-3" aria-hidden="true" /> {entry.scraped_at}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0 ml-[52px] sm:ml-0">
                          {historyActiveTab === 'full_scrape' && (
                            <button
                              onClick={(e) => { e.stopPropagation(); loadHistoricalPreview(entry, true); }}
                              className="btn btn-ghost btn-sm"
                              title="View URL Inspector"
                            >
                              <Globe className="w-3.5 h-3.5" /> URLs
                            </button>
                          )}
                          <button
                            onClick={(e) => { e.stopPropagation(); loadHistoricalPreview(entry); }}
                            className="btn btn-secondary btn-sm"
                            title={historyActiveTab === 'full_scrape' ? "Open Data Inspector" : "Open URL Inspector"}
                          >
                            <Eye className="w-3.5 h-3.5" /> Preview
                          </button>
                        </div>
                      </div>

                      <dl className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 pl-[52px] text-xs">
                        {historyActiveTab === 'full_scrape' ? (
                          <>
                            <InlineStat icon={FileText} label="Pages" value={entry.stats?.scraped ?? 0} />
                            <InlineStat icon={ImageIcon} label="Images" value={entry.stats?.images ?? 0} />
                            <InlineStat icon={Archive} label="ZIP" value={entry.zip_available ? 'Ready' : 'Expired'} tone={entry.zip_available ? 'good' : 'muted'} />
                          </>
                        ) : (
                          <>
                            <InlineStat icon={Network} label="URLs" value={entry.stats?.total_discovered ?? (entry.urls?.length ?? 0)} />
                            <InlineStat icon={CheckCircle2} label="Working" value={entry.stats?.working_count ?? '—'} tone="good" />
                            <InlineStat icon={AlertCircle} label="Broken" value={entry.stats?.failed_count ?? '—'} tone={entry.stats?.failed_count ? 'bad' : undefined} />
                          </>
                        )}
                      </dl>
                    </div>

                    <div className="px-4 py-2.5 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/40 flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => handleRerunFromHistory(entry)}
                        className="btn btn-secondary btn-sm"
                        title="Re-run exactly as before"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Re-run
                      </button>
                      <button
                        onClick={() => window.location.href = getDownloadUrlsUrl(entry.job_id)}
                        className="btn btn-secondary btn-sm"
                        title="Download URLs Excel"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
                      </button>
                      {historyActiveTab === 'full_scrape' && (
                        entry.zip_available ? (
                          <button
                            onClick={() => window.location.href = getDownloadZipUrl(entry.job_id)}
                            className="btn btn-secondary btn-sm"
                          >
                            <Download className="w-3.5 h-3.5" /> ZIP
                          </button>
                        ) : (
                          <button
                            disabled
                            className="btn btn-secondary btn-sm"
                            title="ZIP files are kept for 24 hours. Re-run the job to create a new one."
                          >
                            <Download className="w-3.5 h-3.5" /> ZIP expired
                          </button>
                        )
                      )}
                      {historyActiveTab === 'url_only' && (
                        <button
                          onClick={() => handleScrapeFromHistory(entry)}
                          className="btn btn-primary btn-sm"
                          title="Start a new Data Scrape using these discovered URLs"
                        >
                          <Play className="w-3.5 h-3.5" />
                          Continue to scrape
                        </button>
                      )}
                      <button
                        onClick={() => setPendingDeleteEntry(entry)}
                        className="btn btn-ghost btn-sm w-8 px-0 ml-auto hover:!text-red-600 hover:!bg-red-50 dark:hover:!text-red-400 dark:hover:!bg-red-500/10"
                        title="Delete this record"
                        aria-label={`Delete ${entry.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                ))}
            </div>

            {pendingDeleteEntry && (
              <ConfirmDialog
                tone="danger"
                icon={Trash2}
                title="Delete record?"
                message="This action cannot be undone."
                detail={pendingDeleteEntry.name}
                confirmLabel="Delete"
                onCancel={() => setPendingDeleteEntry(null)}
                onConfirm={() => handleDeleteHistory(pendingDeleteEntry.job_id)}
                className="absolute inset-0 z-[10]"
              />
            )}

            {pendingRerunEntry && (
              <ConfirmDialog
                icon={RotateCcw}
                title="Re-run job?"
                message={pendingRerunEntry.job_type === 'url_only'
                  ? 'This will discover the URLs for this website again.'
                  : 'This will scrape the website again.'}
                detail={pendingRerunEntry.name}
                confirmLabel="Re-run"
                onCancel={() => setPendingRerunEntry(null)}
                onConfirm={() => {
                  const entryToRun = pendingRerunEntry;
                  setPendingRerunEntry(null);
                  confirmRerun(entryToRun);
                }}
                className="absolute inset-0 z-[10]"
              />
            )}
          </aside>
        </>
      )}

      {/* Main Content Dashboard */}
      <main className={`flex-1 min-h-0 w-full max-w-[1680px] mx-auto p-4 lg:p-5 flex flex-col gap-4 overflow-y-auto lg:overflow-hidden scroll-thin ${adminActive ? 'hidden' : ''}`}>

        {/* Metrics */}
        {/* Small screens (no sidebar): Quick start until a job starts, then the live stats */}
        {status === 'idle' ? (
          <section className="card p-4 shrink-0 lg:hidden" aria-labelledby="quick-start-compact-heading">
            <div className="flex items-center justify-between gap-3">
              <h2 id="quick-start-compact-heading" className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Quick start</h2>
              <button onClick={openHistoryVault} className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">
                <History className="w-3.5 h-3.5" aria-hidden="true" /> Job history
              </button>
            </div>
            <ol className="mt-3 grid gap-3 sm:grid-cols-3">
              {QUICK_START_STEPS.map(([title, text], i) => (
                <li key={title} className="flex gap-3">
                  <span className="w-5 h-5 mt-px rounded-full bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold flex items-center justify-center shrink-0 tabular-nums">{i + 1}</span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">{title}</p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-snug">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ) : (
          <section className="grid grid-cols-2 gap-3 sm:gap-4 shrink-0 lg:hidden" aria-label="Job metrics (compact)">
            <MetricCard icon={Activity} label="Status" value={<StatusPill status={status} meta={statusMeta} large />} hint={phase || (status === 'idle' ? 'Waiting for a job' : '—')} />
            <MetricCard icon={FileText} label="Pages scraped" value={stats.total > 0 ? <>{stats.scraped}<span className="text-zinc-400 dark:text-zinc-500 font-medium text-base"> / {stats.total}</span></> : '—'} hint={stats.total > 0 ? `${progressPct}% complete` : 'No pages yet'} />
            <MetricCard icon={ImageIcon} label="Images downloaded" value={stats.images || 0} hint="Across all pages" />
            <MetricCard
              icon={Network}
              label="URLs discovered"
              value={urlsFound ?? '—'}
              hint={stats.failed_count ? `${stats.failed_count} broken link${stats.failed_count === 1 ? '' : 's'}` : (urlsFound != null ? 'No broken links' : 'Run a discovery')}
            />
          </section>
        )}

        <div className="shrink-0 lg:shrink lg:flex-1 lg:min-h-0 flex flex-col lg:flex-row gap-4 lg:gap-5">

        {/* Left Column: Form Controls or Success State */}
        <div className="w-full lg:w-[340px] xl:w-[400px] 2xl:w-[420px] lg:shrink-0 flex flex-col gap-4 lg:h-full lg:min-h-0 lg:overflow-y-auto scroll-thin">

          {status === 'completed' || status === 'urls_discovered' ? (
            <div className="flex flex-col lg:h-full gap-4 lg:min-h-0">
              {/* Success Banner */}
              <div className="card shrink-0 p-3.5">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-emerald-50 dark:bg-emerald-500/10 ring-1 ring-inset ring-emerald-200 dark:ring-emerald-500/25 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-[18px] h-[18px] text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-semibold text-zinc-900 dark:text-white leading-tight">
                      {status === 'urls_discovered' ? 'URL discovery complete' : 'Scraping complete'}
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {status === 'urls_discovered' ? 'Download the report or continue to scrape.' : 'Your files are ready to download.'}
                    </p>
                  </div>
                  <button
                      onClick={() => setShowActiveRerunConfirm(true)}
                      className="btn btn-ghost btn-icon w-8 h-8 shrink-0"
                      title={status === 'urls_discovered' ? "Re-run Discovery" : "Re-run Scrape"}
                      aria-label={status === 'urls_discovered' ? "Re-run discovery" : "Re-run scrape"}
                    >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>

                {/* Downloads */}
                <div className={`mt-3 grid gap-2 ${status === 'completed' ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  {status === 'completed' && (
                    zipExpired ? (
                      <button disabled className="btn btn-secondary h-9 px-3 text-[13px]" title="This ZIP has expired. Re-run the job to create a new one.">
                        <Archive className="w-4 h-4" /> ZIP expired
                      </button>
                    ) : (
                      <button
                        onClick={() => { window.location.href = getDownloadZipUrl(jobId); }}
                        className="btn btn-primary h-9 px-3 text-[13px]"
                        title="All pages: Markdown, HTML, JSON and images"
                      >
                        <Archive className="w-4 h-4" /> Download ZIP
                      </button>
                    )
                  )}
                  <button
                    onClick={handleDownloadUrls}
                    className={`btn h-9 px-3 text-[13px] ${status === 'urls_discovered' ? 'btn-primary' : 'btn-secondary'}`}
                    title="Working and broken URLs (.xlsx)"
                  >
                    <FileSpreadsheet className="w-4 h-4" /> {status === 'urls_discovered' ? 'Download Excel report' : 'Excel report'}
                  </button>
                </div>
                {status === 'completed' && (
                  <p className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                    <Clock className="w-3 h-3 mt-px shrink-0" aria-hidden="true" />
                    {zipExpired
                      ? 'This ZIP has expired. Re-run the job to create a new one. The readable text and Excel report are still available.'
                      : 'Download your ZIP now. ZIP files are kept for 24 hours. The readable text and Excel report stay in History.'}
                  </p>
                )}
              </div>

              {/* Fullscreen inspector */}
              {(isFullscreen || isClosingFullscreen) && (
                <>
                  <div className={`fixed inset-0 bg-zinc-950/75 backdrop-blur-md z-[90] ${isClosingFullscreen ? 'animate-fade-out' : 'animate-fade-in'}`} onClick={closeFullscreen}></div>
                  <div className="fixed inset-0 z-[100] p-3 sm:p-6 lg:p-10 flex items-center justify-center pointer-events-none">
                    <div
                      role="dialog"
                      aria-modal="true"
                      aria-label={status === 'urls_discovered' ? 'URL Inspector' : 'Data Inspector'}
                      className={`console pointer-events-auto w-full max-w-[1440px] h-full flex flex-col shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)] ring-1 ring-white/10 ${isClosingFullscreen ? 'animate-modal-pop-out' : 'animate-modal-pop'}`}
                    >
                      {status === 'urls_discovered' ? renderUrlInspectorContent() : renderDataPreviewerContent(true)}
                    </div>
                  </div>
                </>
              )}

              {/* Inline inspector (always rendered so layout never breaks) */}
              <div className="console flex flex-col h-[440px] lg:h-auto lg:flex-1 lg:min-h-[220px] relative shadow-sm">
                {status === 'urls_discovered' ? renderUrlInspectorContent() : renderDataPreviewerContent(false)}
              </div>
            </div>
          ) : (
            <section className="card flex flex-col lg:min-h-0 lg:max-h-full overflow-hidden shrink-0 lg:shrink" aria-labelledby="config-heading">
              {/* Fixed, compact heading */}
              <div className="px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-3 shrink-0">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 ring-1 ring-inset ring-indigo-100 dark:ring-indigo-500/20 flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 id="config-heading" className="text-[15px] font-semibold text-zinc-900 dark:text-white leading-tight">Job configuration</h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{pageSubtitle}</p>
                </div>
              </div>

              <form onSubmit={handleScrape} className="flex flex-col lg:flex-1 lg:min-h-0">
              {/* Scrollable fields */}
              <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto scroll-thin px-4 sm:px-5 py-4 space-y-4">

                {/* Mode selector */}
                <fieldset>
                  <legend className="field-label">Scraping mode</legend>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { key: 'full', title: 'Full crawl', text: 'Discover every page from one URL', icon: Network },
                      { key: 'targeted', title: 'Targeted URLs', text: 'Scrape a list of specific pages', icon: ListChecks },
                    ].map(({ key, title, text, icon: Icon }) => {
                      const selected = scrapeMode === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            if (status !== 'idle') resetState();
                            setScrapeMode(key);
                          }}
                          disabled={isBusy}
                          className={`relative text-left rounded-lg border p-3.5 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60
                            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500
                            ${selected
                              ? 'border-indigo-500 bg-indigo-50/60 ring-1 ring-indigo-500 dark:bg-indigo-500/10'
                              : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'}`}
                        >
                          <Icon className={`w-4 h-4 mb-2 ${selected ? 'text-indigo-600 dark:text-indigo-400' : 'text-zinc-400'}`} aria-hidden="true" />
                          <p className="text-sm font-semibold text-zinc-900 dark:text-white">{title}</p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">{text}</p>
                          {selected && (
                            <span className="absolute top-3 right-3 w-4 h-4 rounded-full bg-indigo-600 flex items-center justify-center" aria-hidden="true">
                              <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <div>
                  <label htmlFor="name" className="field-label">Website name</label>
                  <input
                    type="text"
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Example Co"
                    disabled={isBusy}
                    className="field-input"
                    required
                  />
                  <p className="field-hint">Used to name the job and the downloaded files.</p>
                </div>

                {scrapeMode === 'full' ? (
                  <div>
                    <label htmlFor="url" className="field-label">Website base URL</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Globe className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                      </div>
                      <input
                        type="url"
                        id="url"
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="https://example.com"
                        disabled={isBusy}
                        className="field-input pl-9"
                        required
                      />
                    </div>
                    <p className="field-hint">We’ll find the internal pages and let you review them before scraping.</p>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="urls" className="field-label">Page URLs</label>
                    <textarea
                      id="urls"
                      value={targetedUrls}
                      onChange={(e) => setTargetedUrls(e.target.value)}
                      placeholder="https://example.com/page1&#10;https://example.com/page2"
                      disabled={isBusy}
                      rows={5}
                      className="field-input font-mono text-[13px] resize-none leading-relaxed"
                      required
                    />
                    <p className="field-hint">One URL per line.</p>
                  </div>
                )}

                {status === 'error' && (
                  <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

              </div>

              {/* Pinned action: always visible, no scrolling needed */}
              <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60">
                {status === 'idle' || status === 'error' || status === 'stopped' || status === 'completed' ? (
                  <button type="submit" className="btn btn-primary w-full h-10 shadow-md shadow-indigo-600/20">
                    <Play className="w-4 h-4" />
                    Start scraping
                  </button>
                ) : (
                  <button type="button" disabled className="btn btn-secondary w-full h-10">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processing...
                  </button>
                )}
              </div>
              </form>
            </section>
          )}

        </div>

        {/* Right Column: Console */}
        <section className="w-full lg:flex-1 lg:min-w-0 flex flex-col h-[70vh] min-h-[380px] max-h-[640px] lg:max-h-none lg:h-full lg:min-h-0 shrink-0 lg:shrink" aria-label="Live console">
          <div className="console flex flex-col h-full shadow-lg shadow-zinc-900/10 ring-1 ring-black/5 dark:ring-white/5">
            <div className={`h-px shrink-0 bg-gradient-to-r from-transparent ${isBusy ? 'via-indigo-400' : 'via-indigo-500/40'} to-transparent`} aria-hidden="true" />

            {/* Console title bar */}
            <div className="flex items-center justify-between gap-3 px-4 h-14 border-b border-zinc-800 bg-gradient-to-b from-zinc-900 to-zinc-900/80 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-zinc-800 ring-1 ring-inset ring-white/5 flex items-center justify-center shrink-0">
                  <Terminal className="w-4 h-4 text-indigo-300" aria-hidden="true" />
                </div>
                <div className="min-w-0 leading-tight">
                  <p className="text-sm font-semibold text-zinc-100">Live console</p>
                  <p className="text-xs text-zinc-500 truncate">{phase || 'Idle · waiting for a job'}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-zinc-500 tabular-nums">
                  <Hash className="w-3 h-3" aria-hidden="true" />{logs.length} lines
                </span>
                <StatusPill status={status} meta={statusMeta} dark />
              </div>
            </div>

            {/* Progress */}
            {(status !== 'idle' && status !== 'error' && stats.total > 0) && (
              <div className="border-b border-zinc-800 px-4 py-3 shrink-0 bg-zinc-900/40">
                <div className="flex flex-wrap items-end justify-between mb-2.5 gap-x-4 gap-y-1.5">
                  <div className="flex items-baseline gap-2 whitespace-nowrap">
                    <span className="text-xl font-semibold text-white tabular-nums leading-none">{progressPct}%</span>
                    <span className="text-xs text-zinc-500">scraping progress</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-zinc-400 tabular-nums whitespace-nowrap">
                    <span className="flex items-center gap-1.5"><FileText className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />{stats.scraped} / {stats.total} URLs</span>
                    <span className="flex items-center gap-1.5"><ImageIcon className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />{stats.images} images</span>
                  </div>
                </div>
                <div
                  className="relative w-full bg-zinc-800 rounded-full h-2 overflow-hidden"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={stats.total}
                  aria-valuenow={stats.scraped}
                >
                  <div
                    className="relative h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500 ease-out overflow-hidden"
                    style={{ width: `${Math.min(100, Math.max(5, (stats.scraped / stats.total) * 100))}%` }}
                  >
                    {isBusy && <span className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent progress-shimmer" aria-hidden="true" />}
                  </div>
                </div>
              </div>
            )}

            {/* Console body */}
            <div
              ref={terminalRef}
              onScroll={handleScroll}
              className="flex-1 py-3 overflow-y-auto font-mono text-[13px] leading-[1.7rem] scroll-smooth scroll-thin selection:bg-indigo-500/40 selection:text-white bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.06),transparent_60%)]"
            >
              {logs.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center font-sans px-6">
                  <div className="font-mono text-sm text-zinc-400 mb-6">
                    <span className="text-emerald-400">~/scrapelens</span> <span className="text-zinc-600">$</span> ready<span className="inline-block w-2 h-4 align-middle ml-1 bg-zinc-400 cursor-blink" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-medium text-zinc-200">No job running</p>
                  <p className="text-sm text-zinc-500 mt-1 max-w-sm">Configure a job on the left and press <span className="text-zinc-300 font-medium">Start scraping</span>. Live progress will stream here.</p>
                </div>
              ) : (
                logs.map((log, index) => {
                  // Pure separator lines from the scraper (=====, -----) render as a thin rule.
                  if (/^[=\-─]{10,}$/.test(log.trim())) {
                    return <div key={index} className="mx-4 my-2 border-t border-dashed border-zinc-800" role="separator" />;
                  }
                  const isError       = log.includes("ERROR") || log.includes("[FAILED]") || log.includes("error:");
                  const isSkip        = log.startsWith("[SKIP]") || log.includes("Not Found") || log.includes("404");
                  const isWarning     = log.includes("[WARNING]");
                  const isRetry       = log.toLowerCase().includes("retry") || log.toLowerCase().includes("retrying");
                  const isPhase       = log.startsWith("---") || log.startsWith("===") || log.includes("Using provided") || log.includes("Launching Chromium") || log.includes("Launching browser");
                  const isFound       = log.startsWith("Found ->") || log.includes("Found ->");
                  const isSaved       = log.startsWith("Saved ->") || log.includes("Saved ->");
                  const isQueued      = log.startsWith("Queued");
                  const isSuccess     = log.includes("successfully") || log.includes("Done!") || log.includes("ZIP file created");
                  const isIndex       = /^\[\d+\]/.test(log);
                  const isScrapeIndex = /^\[\d+\/\d+\]/.test(log);

                  let textColor = "text-zinc-300";
                  let marker = '';
                  let markerColor = 'text-zinc-600';
                  let rowBg = '';
                  if (isError)         { textColor = "text-red-300 font-medium"; marker = '✕'; markerColor = 'text-red-400'; rowBg = 'bg-red-500/[0.07] border-l-2 border-red-500/60'; }
                  else if (isSkip)     { textColor = "text-red-400/70"; marker = '–'; markerColor = 'text-red-400/60'; }
                  else if (isWarning || isRetry) { textColor = "text-amber-300"; marker = '!'; markerColor = 'text-amber-400'; rowBg = 'bg-amber-500/[0.05] border-l-2 border-amber-500/50'; }
                  else if (isPhase)    { textColor = "text-indigo-200 font-semibold"; marker = '▸'; markerColor = 'text-indigo-400'; rowBg = 'bg-indigo-500/[0.07] border-l-2 border-indigo-400/70 mt-3 mb-1'; }
                  else if (isFound)    { textColor = "text-emerald-300"; marker = '+'; markerColor = 'text-emerald-500'; }
                  else if (isSaved)    { textColor = "text-emerald-300"; marker = '✓'; markerColor = 'text-emerald-500'; }
                  else if (isQueued)   { textColor = "text-zinc-500"; marker = '·'; }
                  else if (isSuccess)  { textColor = "text-emerald-300 font-semibold"; marker = '✓'; markerColor = 'text-emerald-400'; rowBg = 'bg-emerald-500/[0.06] border-l-2 border-emerald-500/60'; }
                  else if (isScrapeIndex || isIndex) { textColor = "text-sky-300/90"; marker = '→'; markerColor = 'text-sky-500/70'; }

                  return (
                    <div key={index} className={`group flex items-start pr-4 hover:bg-white/[0.025] ${rowBg || 'border-l-2 border-transparent'}`}>
                      <span className="w-12 shrink-0 text-right pr-3 text-zinc-600 select-none tabular-nums group-hover:text-zinc-500" aria-hidden="true">{index + 1}</span>
                      <span className={`w-4 shrink-0 select-none ${markerColor}`} aria-hidden="true">{marker}</span>
                      <span className={`min-w-0 whitespace-pre-wrap break-all ${textColor}`}>{log}</span>
                    </div>
                  );
                })
              )}
            </div>

            {/* Status bar */}
            <div className="h-8 shrink-0 border-t border-zinc-800 bg-zinc-900 px-4 flex items-center justify-between text-[11px] text-zinc-500">
              <span className="flex items-center gap-2 min-w-0">
                <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} aria-hidden="true" />
                <span className="truncate">{statusMeta.label}{phase ? ` · ${phase}` : ''}</span>
              </span>
              <span className="flex items-center gap-4 shrink-0">
                <span className="flex items-center gap-1.5">
                  <ArrowDownToLine className={`w-3 h-3 ${autoScroll ? 'text-indigo-400' : ''}`} aria-hidden="true" />
                  Auto-scroll {autoScroll ? 'on' : 'off'}
                </span>
                <span className="hidden sm:inline">UTF-8</span>
              </span>
            </div>
          </div>
        </section>
        </div>

      </main>

      {showActiveRerunConfirm && (
        <ConfirmDialog
          icon={RotateCcw}
          title="Re-run job?"
          message={status === 'urls_discovered'
            ? 'This will discover the URLs for this website again.'
            : 'This will scrape the website again.'}
          detail={name}
          confirmLabel="Re-run"
          onCancel={() => setShowActiveRerunConfirm(false)}
          onConfirm={() => {
            setShowActiveRerunConfirm(false);
            handleScrape();
          }}
          className="fixed inset-0 z-[9999]"
        />
      )}

      {showLogoutConfirm && (
        <ConfirmDialog
          tone="danger"
          icon={LogOut}
          title="Log out?"
          message="You'll need to sign in again to see your jobs."
          confirmLabel="Log out"
          onCancel={() => setShowLogoutConfirm(false)}
          onConfirm={() => {
            setShowLogoutConfirm(false);
            setToken(null);
            setIsAuthenticated(false);
            setShowAuthScreen(false);
            setUser(null);
            resetState();
            showToast('Logout successful', 'success');
          }}
          className="fixed inset-0 z-[9999]"
        />
      )}

      {adminActive && <AdminPanel tab={adminTab} onTabChange={setAdminTab} />}
      </div>
    </div>
    )}
      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed top-5 left-1/2 -translate-x-1/2 z-[99999] pl-3 pr-4 py-2.5 rounded-lg shadow-lg border flex items-center gap-2.5 animate-modal-pop bg-white border-zinc-200 text-zinc-900 dark:bg-zinc-900 dark:border-zinc-800 dark:text-zinc-100"
        >
           {toast.type === 'success'
             ? <CheckCircle2 className="w-5 h-5 text-emerald-500" aria-hidden="true" />
             : <AlertCircle className="w-5 h-5 text-red-500" aria-hidden="true" />}
           <span className="text-sm font-medium">{toast.msg}</span>
        </div>
      )}
    </>
  );
}

function StatusPill({ meta, large, dark }) {
  // Static class names (Tailwind can only generate classes it can see in the source).
  const THEMED = {
    Ready:             'bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-500/10 dark:text-zinc-400 dark:ring-zinc-500/20',
    Starting:          'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/30',
    Running:           'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/30',
    'Awaiting review': 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
    Completed:         'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30',
    Failed:            'bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30',
    Stopped:           'bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-500/10 dark:text-zinc-300 dark:ring-zinc-500/30',
  };
  const cls = dark ? meta.cls : (THEMED[meta.label] || THEMED.Ready);
  return (
    <span className={`badge ${cls} ${large ? 'text-xs px-2.5 py-1' : ''}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

function SidebarMetric({ icon: Icon, label, hint, hintTone, progress, children }) {
  return (
    <div className="px-3.5 py-3">
      <div className="flex items-center justify-between gap-2">
        <dt className="flex items-center gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
          <Icon className="w-3.5 h-3.5" aria-hidden="true" /> {label}
        </dt>
        <dd className="text-sm font-semibold text-zinc-900 dark:text-white tabular-nums">{children}</dd>
      </div>
      {progress != null && (
        <div className="mt-2 h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
          <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>
      )}
      <p className={`mt-1 text-[11px] truncate ${hintTone === 'bad' ? 'text-red-600 dark:text-red-400' : 'text-zinc-400 dark:text-zinc-500'}`}>{hint}</p>
    </div>
  );
}

function InlineStat({ icon: Icon, label, value, tone }) {
  const color = tone === 'good' ? 'text-emerald-600 dark:text-emerald-400'
    : tone === 'bad' ? 'text-red-600 dark:text-red-400'
    : tone === 'muted' ? 'text-zinc-400 dark:text-zinc-500'
    : 'text-zinc-900 dark:text-white';
  return (
    <div className="flex items-center gap-1.5">
      <Icon className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
      <dt className="text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className={`font-semibold tabular-nums ${color}`}>{value}</dd>
    </div>
  );
}

function MetricCard({ icon: Icon, label, value, hint }) {
  return (
    <div className="card px-4 py-3 flex items-start justify-between gap-3 min-w-0">
      <div className="min-w-0">
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
        <div className="mt-1 text-lg font-semibold text-zinc-900 dark:text-white tabular-nums leading-7">{value}</div>
        <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500 truncate">{hint}</p>
      </div>
      <div className="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, title, text }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6">
      <div className="w-14 h-14 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm flex items-center justify-center mb-4">
        <Icon className="w-6 h-6 text-zinc-400" aria-hidden="true" />
      </div>
      <p className="text-sm font-semibold text-zinc-900 dark:text-white">{title}</p>
      <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">{text}</p>
    </div>
  );
}

function ConfirmDialog({ icon: Icon, tone = 'default', title, message, detail, confirmLabel, onCancel, onConfirm, className = '' }) {
  const danger = tone === 'danger';
  return (
    <div className={`${className} bg-zinc-950/50 backdrop-blur-[2px] flex items-center justify-center p-6`}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 w-full max-w-[380px] shadow-2xl animate-modal-pop"
      >
        <div className="flex items-start gap-4">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${danger ? 'bg-red-50 dark:bg-red-500/10' : 'bg-indigo-50 dark:bg-indigo-500/10'}`}>
            <Icon className={`w-5 h-5 ${danger ? 'text-red-600 dark:text-red-400' : 'text-indigo-600 dark:text-indigo-400'}`} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold text-zinc-900 dark:text-white">{title}</h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">{message}</p>
            {detail && (
              <p className="mt-3 text-xs font-mono text-zinc-700 dark:text-zinc-300 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md px-2.5 py-1.5 truncate">
                {detail}
              </p>
            )}
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onCancel} className="btn btn-secondary">Cancel</button>
          <button onClick={onConfirm} className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} autoFocus>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default App;

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  clearAuthSessionState,
  getSessionLockTimeoutMs,
  getTimePartsInTimeZone,
  isFilePickerBlurTarget,
  isLoginProtectionExempt,
  getOrCreateLoginDeviceId,
  isSessionIdleExpired,
  isWeekendInTimeZone,
  shouldLockForVisibilityChange,
  shouldRestoreAuthSession,
} from './security';
import { getSectionForType, getVisibleContentItems } from './contentRules';
import { compressImageFile } from './mediaCompression';
import {
  BookOpenText,
  CalendarDays,
  Eye,
  EyeOff,
  Gamepad2,
  Headphones,
  Home,
  Image as ImageIcon,
  LogOut,
  MessageCircle,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Video,
} from 'lucide-react';

const START_DATE = new Date('2026-03-10T00:00:00-06:00');
const STORAGE_KEY = 'family-portal-content-v2';
const ROLE_KEY = 'family-portal-role-v2';
const AUTH_TOKEN_KEY = 'family-portal-auth-token-v2';
const THEME_KEY = 'family-portal-theme-v2';
const SCHEDULE_KEY = 'family-portal-schedule-v2';
const LOGO_KEY = 'family-portal-logo-v2';
const defaultLogo = { text: '🇨🇦', url: '' };
const FAMILY_STATUS_TZ = {
  dad: 'America/Edmonton',
  daughter: 'Asia/Shanghai',
};

const defaultGameCatalog = [
  { id: 'game-snake', title: '贪吃蛇', href: './snake-game.html', type: 'game', accent: 'from-emerald-400 to-lime-300', visual: '🐍', visible: true, reads: 0, sortAt: new Date().toISOString() },
  { id: 'game-whack-a-mole', title: '打地鼠', href: './whack-a-mole.html', type: 'game', accent: 'from-amber-400 to-yellow-300', visual: '🦔', visible: true, reads: 0, sortAt: new Date().toISOString() },
  { id: 'game-go', title: '围棋对弈', href: './go-game.html', type: 'game', accent: 'from-slate-500 to-zinc-300', visual: '⚫', visible: true, reads: 0, sortAt: new Date().toISOString() },
  { id: 'game-racing', title: '极速躲避赛车', href: './racing-game.html', type: 'game', accent: 'from-red-400 to-orange-300', visual: '🏎️', visible: true, reads: 0, sortAt: new Date().toISOString() },
  { id: 'game-shooting', title: 'WASD射击', href: './shooting-game.html', type: 'game', accent: 'from-cyan-400 to-blue-300', visual: '🎯', visible: true, reads: 0, sortAt: new Date().toISOString() },
  { id: 'game-campus', title: '校园求生', href: './campus-survival.html', type: 'game', accent: 'from-violet-400 to-fuchsia-300', visual: '🏫', visible: true, reads: 0, sortAt: new Date().toISOString() },
  { id: 'game-rainbow-tetris', title: '七彩俄罗斯方块', href: './rainbow-tetris.html', type: 'game', accent: 'from-pink-400 to-purple-300', visual: '🌈', visible: true, reads: 0, sortAt: new Date().toISOString() },
];

const DEFAULT_CONTENT = {
  reading: [
    { id: 'r1', title: '阅读时间：从好奇到掌握', text: '今天我们一起看了加拿大的乡村故事，学习如何从好奇心出发去观察真实世界。', type: 'text', url: '', visible: true, reads: 18, sortAt: '2026-10-20T09:00:00.000Z' },
    { id: 'r2', title: '小小作业计划', text: '把作业拆成三段，先做最难的部分，然后休息一下，最终更有成就感。', type: 'story', url: '', visible: true, reads: 12, sortAt: '2026-10-18T18:30:00.000Z' },
  ],
  listening: [
    { id: 'l1', title: '加拿大森林的声音', text: '一段轻柔的森林风声，适合放松和睡前整理思绪。', type: 'audio', url: 'https://samplelib.com/lib/preview/mp3/sample-3s.mp3', visible: true, reads: 9, sortAt: '2026-10-19T20:00:00.000Z' },
  ],
  album: [
    { id: 'a1', title: '校园风景', text: '秋天的阳光和树影，像一张温暖的明信片。', type: 'image', url: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80', visible: true, reads: 16, sortAt: '2026-10-17T15:20:00.000Z' },
  ],
  video: [
    { id: 'v1', title: '加拿大小镇微电影', text: '一个安静的小镇下午，和风、树叶和人群一起慢下来。', type: 'video', url: 'https://www.bilibili.com/video/BV1GJ411x7h7/?share_source=copy_web&vd_source=38d745f4d4a2c2b32a4a0e1e8d44a1f0', visible: true, reads: 11, sortAt: '2026-10-16T12:00:00.000Z' },
  ],
  game: defaultGameCatalog,
};

const defaultWishBoard = [
  { id: 'wish-1', author: 'yjh', target: '爸爸', title: '想学做加拿大小点心', detail: '我想做一个简单的甜点，记录第一次尝试的开心时刻。', status: 'pending', response: '', sortAt: '2026-10-20T08:00:00.000Z' },
  { id: 'wish-2', author: '爸爸', target: 'yjh', title: '想和你一起去湖边散步', detail: '周末我们一起去看湖边的枫叶和风景，留住一段温暖的记忆。', status: 'accepted', response: '已安排周末出发。', sortAt: '2026-10-19T17:00:00.000Z' },
];

const defaultQaEntries = [
  { id: 'qa-1', q: '为什么加拿大的树叶会变色？', a: '因为树木会减少叶绿素，橙黄色和红色更容易显现出来。', from: '爸爸', sortAt: '2026-10-20T10:15:00.000Z', replies: [{ author: '爸爸', text: '因为树木会减少叶绿素，橙黄色和红色更容易显现出来。', createdAt: '2026-10-20T10:15:00.000Z' }] },
  { id: 'qa-2', q: '为什么有时候放慢脚步也很重要？', a: '因为成长不需要赶路，慢一点才能更清晰地感受幸福。', from: 'yjh', sortAt: '2026-10-19T11:00:00.000Z', replies: [{ author: 'yjh', text: '因为成长不需要赶路，慢一点才能更清晰地感受幸福。', createdAt: '2026-10-19T11:00:00.000Z' }] },
];

const FAMILY_SCHEDULE_STATUS_OPTIONS = ['工作', '上课', '休息', '睡觉'];

const defaultFamilySchedule = {
  dad: [
    { id: 'dad-work', name: '工作', status: '工作', start: '08:00', end: '17:00' },
    { id: 'dad-rest', name: '休息', status: '休息', start: '17:00', end: '22:00' },
    { id: 'dad-sleep', name: '睡觉', status: '睡觉', start: '22:00', end: '08:00' },
  ],
  daughter: [
    { id: 'daughter-class', name: '上课', status: '上课', start: '07:00', end: '18:00' },
    { id: 'daughter-rest', name: '休息', status: '休息', start: '18:00', end: '22:00' },
    { id: 'daughter-sleep', name: '睡觉', status: '睡觉', start: '22:00', end: '07:00' },
  ],
};

const copy = {
  zh: {
    pageTitle: '爸爸来到加拿大',
    home: 'Home',
    reading: '读书',
    listening: '聆听',
    album: '相册',
    video: '视频',
    game: '游戏',
    admin: '后台',
    wishWall: 'Wish wall',
    askAnswer: 'Ask & Answer',
    addContent: '新增内容',
    filterAll: '全部',
    filterText: '文字',
    filterAudio: '音频',
    filterImage: '图片',
    filterVideo: '视频',
    hidden: '已隐藏',
    visible: '已显示',
    reads: '阅读',
    save: '保存',
    cancel: '取消',
    delete: '删除',
    edit: '编辑',
    reset: '重置',
    ask: '提问',
    answer: '回答',
    status: '状态',
    visibleLabel: '显示',
    hiddenLabel: '隐藏',
    upload: '上传',
    labelTitle: '标题',
    text: '正文',
    url: '链接',
    type: '类型',
    author: '作者',
    add: '新增',
    roleAdmin: '管理员权限',
    roleDad: '爸爸权限',
    roleDaughter: '女儿权限',
    logout: '退出',
    noData: '暂无内容',
    readingStats: '总阅读量',
  },
  en: {
    pageTitle: 'Dad in Canada',
    home: 'Home',
    reading: 'Read',
    listening: 'Listen',
    album: 'Album',
    video: 'Video',
    game: 'Game',
    admin: 'Admin',
    wishWall: 'Wish wall',
    askAnswer: 'Ask & Answer',
    addContent: 'New content',
    filterAll: 'All',
    filterText: 'Text',
    filterAudio: 'Audio',
    filterImage: 'Image',
    filterVideo: 'Video',
    hidden: 'Hidden',
    visible: 'Visible',
    reads: 'Reads',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    reset: 'Reset',
    ask: 'Ask',
    answer: 'Answer',
    status: 'Status',
    visibleLabel: 'Show',
    hiddenLabel: 'Hide',
    upload: 'Upload',
    labelTitle: 'Title',
    text: 'Text',
    url: 'URL',
    type: 'Type',
    author: 'Author',
    add: 'Add',
    roleAdmin: 'Admin',
    roleDad: 'Dad',
    roleDaughter: 'Daughter',
    logout: 'Log out',
    noData: 'No content yet',
    readingStats: 'Total reads',
  },
};

const contentTabMap = [
  { key: 'home', icon: Home },
  { key: 'reading', icon: BookOpenText },
  { key: 'listening', icon: Headphones },
  { key: 'album', icon: ImageIcon },
  { key: 'video', icon: Video },
  { key: 'game', icon: Gamepad2 },
];

const filterOptions = {
  reading: ['all', 'text', 'story', 'website'],
  listening: ['all', 'audio'],
  album: ['all', 'image'],
  video: ['all', 'video'],
  game: ['all', 'game'],
};

const composerTypeOptions = [
  { value: 'website', section: 'reading', label: { en: 'Website', zh: '网站' } },
  { value: 'text', section: 'reading', label: { en: 'Text', zh: '文字' } },
  { value: 'audio', section: 'listening', label: { en: 'Audio', zh: '音频' } },
  { value: 'image', section: 'album', label: { en: 'Image', zh: '图片' } },
  { value: 'video', section: 'video', label: { en: 'Video', zh: '视频' } },
  { value: 'game', section: 'game', label: { en: 'Game', zh: '游戏' } },
];

function getCanadaElapsed() {
  const now = new Date();
  const canadaNow = new Date(now.toLocaleString('en-US', { timeZone: 'America/Edmonton' }));
  const diff = Math.max(0, canadaNow.getTime() - START_DATE.getTime());
  const total = Math.floor(diff / 1000);
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

function sortByDateDesc(items = []) {
  return [...items].sort((a, b) => new Date(b.sortAt || b.createdAt || 0).getTime() - new Date(a.sortAt || a.createdAt || 0).getTime());
}

function normalizeCollectionWithIds(section, items = []) {
  return (Array.isArray(items) ? items : []).map((item, index) => ({
    ...item,
    id: item?.id || `${section}-${index}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    ...(section === 'game' ? { type: 'game' } : {}),
  }));
}

function normalizeRole(role) {
  const value = String(role || '').trim().toLowerCase();
  if (value === 'father' || value === 'dad') return 'dad';
  if (value === 'game_admin') return 'daughter';
  if (value === 'system_admin') return 'admin';
  if (value === 'daughter' || value === 'admin' || value === 'member') return value;
  return 'member';
}

function getLocalFallbackRole(username, password) {
  const user = String(username || '').trim().toLowerCase();
  const pass = String(password || '').trim();

  if ((user === 'yqcw@qq.com' && pass === '123456') || (user === 'admin' && pass === '123456')) return 'admin';
  if ((user === 'yjh' && pass === '150113') || (user === 'daughter' && pass === '150113')) return 'daughter';
  if ((user === 'dad' && pass === '150113') || (user === 'father' && pass === '150113')) return 'dad';
  return null;
}

function getPresenceLabelFromRule(rule) {
  const status = String(rule?.status || rule?.name || '休息');
  if (status === '睡觉') return '睡觉中';
  if (status === '工作') return '工作中';
  if (status === '上课') return '上课中';
  return '休息中';
}

function getMemberPresence(member, schedule = defaultFamilySchedule) {
  const timeZone = FAMILY_STATUS_TZ[member] || 'UTC';
  const now = new Date();
  const localNow = getTimePartsInTimeZone(now, timeZone);
  const minutes = localNow.minutes;

  if (member === 'daughter' && isWeekendInTimeZone(now, timeZone)) {
    return { label: '休息中' };
  }

  const rules = schedule[member] || defaultFamilySchedule[member] || [];

  for (const rule of rules) {
    const startMinutes = parseInt(rule.start.split(':')[0], 10) * 60 + parseInt(rule.start.split(':')[1], 10);
    const endMinutes = parseInt(rule.end.split(':')[0], 10) * 60 + parseInt(rule.end.split(':')[1], 10);
    const crossesMidnight = endMinutes < startMinutes;

    if (crossesMidnight) {
      if (minutes >= startMinutes || minutes < endMinutes) {
        return { label: getPresenceLabelFromRule(rule) };
      }
      continue;
    }

    if (minutes >= startMinutes && minutes < endMinutes) {
      return { label: getPresenceLabelFromRule(rule) };
    }
  }

  return { label: '休息中' };
}

async function uploadLocalMediaBatchToR2(files, title = 'family-upload', section = 'general') {
  const selectedFiles = Array.isArray(files) ? files.filter(Boolean) : [files].filter(Boolean);
  if (!selectedFiles.length) return [];

  const uploaded = [];

  for (const file of selectedFiles) {
    const normalizedFile = file && file.type && file.type.startsWith('image/')
      ? await compressImageFile(file, {
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
        })
      : file;

    const formData = new FormData();
    formData.append('file', normalizedFile);
    formData.append('title', title || normalizedFile.name || 'family-upload');
    formData.append('section', section || 'general');

    const response = await fetch('/api/media', {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload?.error || 'Upload failed');
    }

    uploaded.push(await response.json());
  }

  return uploaded;
}

async function uploadLocalMediaToR2(file, title = 'family-upload', section = 'general') {
  const results = await uploadLocalMediaBatchToR2([file].filter(Boolean), title, section);
  return results[0] || null;
}

function reorderBatchItems(items, fromIndex, step) {
  if (!Array.isArray(items) || items.length < 2) return items;
  const next = [...items];
  const toIndex = fromIndex + step;
  if (toIndex < 0 || toIndex >= next.length) return items;
  [next[fromIndex], next[toIndex]] = [next[toIndex], next[fromIndex]];
  return next;
}

function moveBatchItem(items, fromIndex, toIndex) {
  if (!Array.isArray(items) || items.length < 2) return items;
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= items.length || toIndex >= items.length) return items;
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

function removeBatchItem(items, index) {
  if (!Array.isArray(items)) return [];
  return items.filter((_, itemIndex) => itemIndex !== index);
}

function getDefaultItemBySection(section) {
  const base = { id: '', title: '', text: '', type: 'text', url: '', visible: true, reads: 0, sortAt: new Date().toISOString(), batchItems: [] };
  if (section === 'reading') return { ...base, type: 'text' };
  if (section === 'listening') return { ...base, type: 'audio', url: 'https://samplelib.com/lib/preview/mp3/sample-3s.mp3' };
  if (section === 'album') return { ...base, type: 'image', url: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80' };
  if (section === 'video') return { ...base, type: 'video', url: 'https://www.bilibili.com/' };
  if (section === 'game') return { id: '', title: '', href: './snake-game.html', visual: '🎮', accent: 'from-emerald-400 to-lime-300', visible: true, reads: 0, sortAt: new Date().toISOString(), type: 'game' };
  return base;
}

function isWebsiteUrl(value) {
  if (!value) return false;
  const url = String(value).trim();
  return /^https?:\/\//i.test(url) || /^\/\//.test(url);
}

function normalizeVideoEmbedUrl(rawUrl) {
  if (!rawUrl) return '';
  const url = String(rawUrl).trim();

  if (/\.(mp4|webm|mov|m4v|ogg|avi|m3u8)(\?.*)?$/i.test(url)) {
    return url;
  }

  if (/bilibili\.com\/video\//i.test(url) || /b23\.tv\//i.test(url)) {
    const match = url.match(/BV[a-zA-Z0-9]+/i) || url.match(/[a-zA-Z0-9]+/);
    if (match) {
      return `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(match[0])}&autoplay=0&danmaku=0`;
    }
    return url;
  }

  if (/douyin\.com\//i.test(url) || /iesdouyin\.com\//i.test(url)) {
    return url;
  }

  if (/xhs|xiaohongshu/i.test(url)) {
    return url;
  }

  if (/youtube\.com|youtu\.be/i.test(url)) {
    const videoId = url.match(/(?:v=|be\/)([A-Za-z0-9_-]{11})/i)?.[1];
    if (videoId) return `https://www.youtube.com/embed/${videoId}`;
  }

  if (/vimeo\.com/i.test(url)) {
    const videoId = url.match(/vimeo\.com\/(\d+)/i)?.[1];
    if (videoId) return `https://player.vimeo.com/video/${videoId}`;
  }

  return url;
}

function MediaPreview({ item, compact = false, onOpen = null }) {
  const url = item.url || item.mediaUrl || '';
  if (!url) return null;

  const isImage = item.type === 'image' || /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?.*)?$/i.test(url) || /unsplash|images?\.|cdn/i.test(url);
  const isAudio = item.type === 'audio' || /\.(mp3|wav|ogg|m4a|aac|flac)(\?.*)?$/i.test(url) || /audio/i.test(url);
  const isVideo = item.type === 'video' || /\.(mp4|webm|mov|m4v|ogg|avi|m3u8)(\?.*)?$/i.test(url) || /video|bilibili|youtube|douyin|xiaohongshu|xhs/i.test(url);
  const isWebsite = item.type === 'website' || (item.type !== 'video' && isWebsiteUrl(url));

  if (isImage) {
    return <button type="button" className={compact ? 'media-preview compact image-preview' : 'media-preview image-preview'} onClick={() => onOpen && onOpen()}><img src={url} alt={item.title} /></button>;
  }
  if (isAudio) {
    return <div className={compact ? 'media-preview compact' : 'media-preview'}><audio controls preload="none" src={url} /></div>;
  }
  if (isVideo) {
    const embedUrl = normalizeVideoEmbedUrl(url);
    const isExternalShareLink = /bilibili|youtube|youtu\.be|vimeo|douyin|xiaohongshu|xhs/i.test(url) && !/\.(mp4|webm|mov|m4v|ogg|avi|m3u8)(\?.*)?$/i.test(url);
    return <div className={compact ? 'media-preview compact video-preview' : 'media-preview video-preview'}>
      {isExternalShareLink ? (
        <iframe src={embedUrl} title={item.title || 'video'} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
      ) : (
        <video controls preload="metadata" playsInline src={embedUrl || url} />
      )}
    </div>;
  }
  if (isWebsite) {
    return <div className={compact ? 'media-preview compact embedded-page' : 'media-preview embedded-page'}><iframe src={url} title={item.title || 'website'} sandbox="allow-scripts allow-same-origin allow-popups allow-forms" loading="lazy" /></div>;
  }

  return <div className="media-preview unsupported"><span>{item.title || 'Media'}</span></div>;
}

function App() {
  const [lang, setLang] = useState('en');
  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = window.localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [role, setRole] = useState(() => {
    if (typeof window === 'undefined' || !shouldRestoreAuthSession()) return null;
    return window.localStorage.getItem(ROLE_KEY) || null;
  });
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    if (typeof window === 'undefined' || !shouldRestoreAuthSession()) return false;
    return Boolean(window.localStorage.getItem(ROLE_KEY));
  });
  const [authToken, setAuthToken] = useState(() => {
    if (typeof window === 'undefined' || !shouldRestoreAuthSession()) return '';
    return window.localStorage.getItem(AUTH_TOKEN_KEY) || '';
  });
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [currentUsername, setCurrentUsername] = useState('');
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordPanelOpen, setPasswordPanelOpen] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [deviceWarning, setDeviceWarning] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [sessionLockedMessage, setSessionLockedMessage] = useState('');
  const [members, setMembers] = useState([]);
  const [memberForm, setMemberForm] = useState({
    id: '',
    username: '',
    displayName: '',
    password: '',
    role: 'member',
    points: 0,
  });
  const [memberMessage, setMemberMessage] = useState('');
  const [memberLoading, setMemberLoading] = useState(false);
  const lastActivityRef = useRef(Date.now());
  const filePickerGuardRef = useRef(false);
  const [draggedBatchItemIndex, setDraggedBatchItemIndex] = useState(null);
  const [activeTab, setActiveTab] = useState('home');
  const [clock, setClock] = useState(getCanadaElapsed());
  const [wishBoard, setWishBoard] = useState(defaultWishBoard);
  const [qaEntries, setQaEntries] = useState(defaultQaEntries);
  const [showQaPanel, setShowQaPanel] = useState(false);
  const [qaDraft, setQaDraft] = useState({ from: '爸爸', question: '', answer: '' });
  const [replyDrafts, setReplyDrafts] = useState({});
  const [composerOpen, setComposerOpen] = useState(false);
  const [wishFormOpen, setWishFormOpen] = useState(false);
  const [wishDraft, setWishDraft] = useState({ title: '', detail: '', response: '' });
  const [lightboxMedia, setLightboxMedia] = useState(null);
  const [composer, setComposer] = useState({ section: 'reading', title: '', text: '', url: '', type: 'text', visible: true, href: './snake-game.html', visual: '🎮', accent: 'from-emerald-400 to-lime-300' });
  const [contentFilters, setContentFilters] = useState({ reading: 'all', listening: 'all', album: 'all', video: 'all', game: 'all' });
  const [contentSort, setContentSort] = useState('unseen');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [contentPreferences, setContentPreferences] = useState([]);
  const [contentNoteDraft, setContentNoteDraft] = useState({});
  const [contentAnalytics, setContentAnalytics] = useState({ users: [], events: [], preferences: [], content: [] });
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [contentSections, setContentSections] = useState(() => {
    if (typeof window === 'undefined') return DEFAULT_CONTENT;
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (!stored) return DEFAULT_CONTENT;
      const parsed = JSON.parse(stored);
      const merged = { ...DEFAULT_CONTENT, ...parsed };
      if (!Array.isArray(parsed.game) || parsed.game.length === 0) merged.game = defaultGameCatalog;
      return Object.fromEntries(
        Object.entries(merged).map(([section, list]) => [section, normalizeCollectionWithIds(section, list)])
      );
    } catch (error) {
      console.warn('Unable to parse stored content', error);
      return DEFAULT_CONTENT;
    }
  });
  const [adminSection, setAdminSection] = useState('reading');
  const [adminDraft, setAdminDraft] = useState(getDefaultItemBySection('reading'));
  const [familySchedule, setFamilySchedule] = useState(() => {
    if (typeof window === 'undefined') return defaultFamilySchedule;
    try {
      const stored = window.localStorage.getItem(SCHEDULE_KEY);
      return stored ? JSON.parse(stored) : defaultFamilySchedule;
    } catch (error) {
      return defaultFamilySchedule;
    }
  });
  const [siteLogo, setSiteLogo] = useState(() => {
    if (typeof window === 'undefined') return defaultLogo;
    try {
      const stored = window.localStorage.getItem(LOGO_KEY);
      return stored ? { ...defaultLogo, ...JSON.parse(stored) } : defaultLogo;
    } catch (error) {
      return defaultLogo;
    }
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      clearAuthSessionState();
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(getCanadaElapsed()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const armFilePickerGuard = () => {
    filePickerGuardRef.current = true;
    window.setTimeout(() => {
      filePickerGuardRef.current = false;
    }, 8000);
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !isLoggedIn || isLoginProtectionExempt(currentUsername, role)) {
      return undefined;
    }

    const updateLastActivity = () => {
      lastActivityRef.current = Date.now();
    };

    const lockSession = (message = 'I miss you and am waiting for you!') => {
      const displayMessage = message || 'I miss you and am waiting for you!';
      setRole(null);
      setIsLoggedIn(false);
      setActiveTab('home');
      setShowQaPanel(false);
      setLoginForm({ username: '', password: '' });
      clearAuthSessionState();
      setSessionLockedMessage(displayMessage);
    };

    const handleVisibilityChange = () => {
      if (filePickerGuardRef.current) {
        lastActivityRef.current = Date.now();
        return;
      }
      if (shouldLockForVisibilityChange(document.visibilityState === 'hidden')) {
        lockSession('I miss you and am waiting for you!');
      }
    };

    const handleWindowBlur = (event) => {
      if (filePickerGuardRef.current || isFilePickerBlurTarget(event?.target) || isFilePickerBlurTarget(document.activeElement)) {
        lastActivityRef.current = Date.now();
        return;
      }
      lockSession('I miss you and am waiting for you!');
    };

    const checkIdleTimeout = () => {
      if (isSessionIdleExpired(lastActivityRef.current, Date.now())) {
        lockSession('I miss you and am waiting for you!');
      }
    };

    const activityEvents = ['click', 'keydown', 'pointerdown', 'mousedown', 'mousemove', 'touchstart', 'scroll', 'wheel'];
    activityEvents.forEach((eventName) => window.addEventListener(eventName, updateLastActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    const idleTimer = window.setInterval(checkIdleTimeout, 1000);

    lastActivityRef.current = Date.now();

    return () => {
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, updateLastActivity));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.clearInterval(idleTimer);
    };
  }, [isLoggedIn, role, currentUsername]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(contentSections));
    }
  }, [contentSections]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SCHEDULE_KEY, JSON.stringify(familySchedule));
    }
  }, [familySchedule]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LOGO_KEY, JSON.stringify(siteLogo));
    }
  }, [siteLogo]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_KEY, theme);
      document.documentElement.setAttribute('data-theme', theme);
      document.documentElement.style.colorScheme = theme;
    }
  }, [theme]);

  const apiRequest = async (action, body = {}) => {
    const payload = { action, ...body, ...(authToken ? { token: authToken } : {}) };
    const response = await fetch('/api/auth', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify(payload),
    });

    let data = null;
    try {
      data = await response.json();
    } catch (error) {
      data = null;
    }

    if (!response.ok || !data?.success) {
      throw new Error(data?.error || '请求失败');
    }

    return data;
  };

  const t = copy[lang];
  const isAdmin = role === 'admin';
  const canManageWishAndQa = role === 'dad' || role === 'admin';
  const dadStatus = getMemberPresence('dad', familySchedule);
  const daughterStatus = getMemberPresence('daughter', familySchedule);

  const handleLogin = async (event = null) => {
    if (event) {
      event.preventDefault();
    }

    const username = (loginForm.username || '').trim();
    const password = (loginForm.password || '').trim();
    if (!username || !password) {
      setSessionLockedMessage('请输入用户名和密码。');
      return;
    }

    lastActivityRef.current = Date.now();
    setSessionLockedMessage('');
    setLoginLoading(true);

    try {
      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', username, password, deviceId: getOrCreateLoginDeviceId() }),
      });

      let payload = null;
      try {
        payload = await response.json();
      } catch (error) {
        payload = null;
      }

      if (!response.ok || !payload?.success) {
        const fallbackRole = getLocalFallbackRole(username, password);
        if (fallbackRole) {
          setRole(fallbackRole);
          setCurrentUsername(username);
          setAuthToken('');
          setIsLoggedIn(true);
          setActiveTab('home');
          return;
        }
        throw new Error(payload?.error || '账号或密码错误。');
      }

      const nextToken = payload.token || '';
      const nextRole = normalizeRole(payload.user?.role || 'member');
      setAuthToken(nextToken);
      setRole(nextRole);
      setCurrentUsername(username);
      setDeviceWarning(payload?.security?.shouldChangePassword
        ? `检测到过去一周已有 ${payload.security.deviceCount} 台设备登录，请及时修改密码。`
        : '');
      setIsLoggedIn(true);
      setActiveTab('home');
    } catch (error) {
      const fallbackRole = getLocalFallbackRole(username, password);
      if (fallbackRole) {
        setRole(fallbackRole);
        setCurrentUsername(username);
        setAuthToken('');
        setIsLoggedIn(true);
        setActiveTab('home');
        setSessionLockedMessage('');
        return;
      }
      setSessionLockedMessage(error.message || '登录失败，请确认账号密码。');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    setRole(null);
    setAuthToken('');
    setIsLoggedIn(false);
    setActiveTab('home');
    setShowQaPanel(false);
    setSessionLockedMessage('');
    setLoginForm({ username: '', password: '' });
    setCurrentUsername('');
    setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setPasswordPanelOpen(false);
    setPasswordMessage('');
    setDeviceWarning('');
    setLoginLoading(false);
    setMembers([]);
    clearAuthSessionState();
  };

  const handleChangePassword = async () => {
    const { currentPassword, newPassword, confirmPassword } = passwordForm;
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordMessage('请填写完整密码信息。');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMessage('两次输入的新密码不一致。');
      return;
    }
    try {
      setPasswordMessage('正在修改...');
      await apiRequest('changePassword', { currentPassword, newPassword, confirmPassword });
      setPasswordMessage('密码修改成功，请重新登录。');
      window.setTimeout(handleLogout, 500);
    } catch (error) {
      setPasswordMessage(error.message || '修改密码失败。');
    }
  };

  const loadContentPreferences = async () => {
    if (!isLoggedIn || !authToken) return;
    try {
      const result = await apiRequest('getContentPreferences', {});
      setContentPreferences(result.preferences || []);
    } catch (error) {
      setContentPreferences([]);
    }
  };

  const loadContentAnalytics = async () => {
    if (!isAdmin || !authToken) return;
    try {
      setAnalyticsLoading(true);
      const result = await apiRequest('contentAnalytics', {});
      setContentAnalytics(result);
    } catch (error) {
      setContentAnalytics((current) => ({ ...current, users: [], events: [], preferences: [], content: [] }));
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const saveContentPreference = async (section, item, favorite = null, note = null) => {
    if (!isLoggedIn || !authToken) return;
    const key = `${section}:${item.id}`;
    const existing = contentPreferences.find((entry) => entry.section === section && entry.item_id === item.id);
    const nextFavorite = favorite === null ? Boolean(existing?.favorite) : favorite;
    const nextNote = note === null ? String(existing?.note || '') : note;
    await apiRequest('saveContentPreference', { section, itemId: item.id, favorite: nextFavorite, note: nextNote });
    setContentPreferences((current) => {
      const rest = current.filter((entry) => !(entry.section === section && entry.item_id === item.id));
      return [{ section, item_id: item.id, favorite: nextFavorite ? 1 : 0, note: nextNote, updated_at: new Date().toISOString() }, ...rest];
    });
  };

  const trackContentView = (section, item, durationMs = 0, completedRatio = 0, eventType = 'view') => {
    if (!isLoggedIn || !authToken) return;
    apiRequest('trackContent', {
      section,
      itemId: item.id,
      itemTitle: item.title || item.id,
      durationMs,
      completedRatio,
      eventType,
    }).catch(() => {});
  };

  const getVisibleItems = (section) => {
    let items = [...getVisibleContentItems(section, contentSections[section] || [], { isAdmin })];
    const filter = contentFilters[section] || 'all';
    items = filter === 'all' ? items : items.filter((item) => {
      if (section === 'reading') {
        if (filter === 'website') return item.type === 'website';
        return item.type === filter || (item.type === 'text' && filter === 'text') || (item.type === 'story' && filter === 'story');
      }
      if (section === 'listening') return item.type === 'audio';
      if (section === 'album') return item.type === 'image';
      if (section === 'video') return item.type === 'video';
      return true;
    });

    if (favoritesOnly) {
      items = items.filter((item) => contentPreferences.some((entry) => entry.section === section && entry.item_id === item.id && Number(entry.favorite) === 1));
    }

    if (contentSort === 'unseen') {
      const seenIds = new Set(contentPreferences.filter((entry) => entry.section === section).map((entry) => entry.item_id));
      items.sort((a, b) => Number(seenIds.has(a.id)) - Number(seenIds.has(b.id)) || new Date(b.sortAt || 0).getTime() - new Date(a.sortAt || 0).getTime());
    } else if (contentSort === 'oldest') {
      items.sort((a, b) => new Date(a.sortAt || 0).getTime() - new Date(b.sortAt || 0).getTime());
    } else {
      items.sort((a, b) => new Date(b.sortAt || 0).getTime() - new Date(a.sortAt || 0).getTime());
    }
    return items;
  };

  const getTotalReads = (section) => (contentSections[section] || []).reduce((sum, item) => sum + Number(item.reads || 0), 0);

  const handleSaveComposer = () => {
    const batchItems = Array.isArray(composer.batchItems) ? composer.batchItems.filter((item) => item?.url) : [];
    const targetSection = composer.section || getSectionForType(composer.type || 'text');
    const sourceSection = composer.sourceSection || (composer.id ? getSectionForType(composer.type || 'text') : targetSection);
    const nextId = composer.id || `${targetSection}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const base = {
      id: nextId,
      title: composer.title.trim(),
      text: composer.text.trim(),
      visible: composer.visible !== false,
      reads: Number(composer.reads || 0),
      sortAt: composer.sortAt || new Date().toISOString(),
    };

    if (targetSection === 'game') {
      const gameItem = {
        ...base,
        id: composer.id || nextId,
        type: 'game',
        href: composer.href || './snake-game.html',
        visual: composer.visual || '🎮',
        accent: composer.accent || 'from-emerald-400 to-lime-300',
      };
      setContentSections((current) => {
        const upcoming = { ...current };
        if (sourceSection && sourceSection !== targetSection && Array.isArray(current[sourceSection])) {
          upcoming[sourceSection] = normalizeCollectionWithIds(sourceSection, current[sourceSection]).filter((item) => String(item.id ?? '') !== String(composer.id ?? ''));
        }
        upcoming.game = sortByDateDesc([
          gameItem,
          ...normalizeCollectionWithIds('game', current.game || []).filter((item) => item.id !== gameItem.id),
        ]);
        return upcoming;
      });
    } else {
      const mediaEntries = batchItems.length > 1
        ? batchItems.map((item, index) => ({
            ...base,
            id: `${targetSection}-${Date.now()}-${index}-${Math.random().toString(16).slice(2)}`,
            title: (composer.title || item.title || `Image ${index + 1}`).trim() || `Image ${index + 1}`,
            text: composer.text.trim() || item.title || '',
            type: composer.type || 'image',
            url: item.url || '',
          }))
        : [{
            ...base,
            id: composer.id || nextId,
            type: composer.type || 'text',
            url: composer.url || '',
          }];

      setContentSections((current) => {
        const upcoming = { ...current };
        if (sourceSection && sourceSection !== targetSection && Array.isArray(current[sourceSection])) {
          upcoming[sourceSection] = normalizeCollectionWithIds(sourceSection, current[sourceSection]).filter((item) => String(item.id ?? '') !== String(composer.id ?? ''));
        }
        const existing = normalizeCollectionWithIds(targetSection, current[targetSection] || []);
        const nextEntries = [
          ...mediaEntries,
          ...existing.filter((item) => !mediaEntries.some((entry) => String(item.id ?? '') === String(entry.id ?? ''))),
        ];
        upcoming[targetSection] = sortByDateDesc(nextEntries);
        return upcoming;
      });
    }
    setComposerOpen(false);
    setComposer({ section: targetSection, title: '', text: '', url: '', type: 'text', visible: true, href: './snake-game.html', visual: '🎮', accent: 'from-emerald-400 to-lime-300', batchItems: [] });
  };

  const openComposer = (section = 'reading', item = null) => {
    if (item) {
      setComposer({ ...item, section, sourceSection: section, batchItems: item.batchItems || [] });
    } else {
      setComposer({ ...getDefaultItemBySection(section), section, sourceSection: section, title: '', text: '', url: '', visible: true, batchItems: [] });
    }
    setComposerOpen(true);
  };

  const openComposerFromTop = () => {
    setComposer({ ...getDefaultItemBySection('reading'), section: 'reading', title: '', text: '', url: '', type: 'text', visible: true, batchItems: [] });
    setComposerOpen(true);
  };

  const handleDeleteItem = (section, item) => {
    setContentSections((current) => ({
      ...current,
      [section]: normalizeCollectionWithIds(section, (current[section] || [])).filter((entry) => String(entry.id ?? '') !== String(item?.id ?? '')),
    }));
  };

  const handleWishAction = (type, detail = null) => {
    if (!canManageWishAndQa) return;
    if (type === 'add') {
      const title = (wishDraft.title || '').trim();
      const detailText = (wishDraft.detail || '').trim();
      if (!title || !detailText) return;
      const nextWish = {
        id: `wish-${Date.now()}`,
        author: '爸爸',
        target: 'yjh',
        title,
        detail: detailText,
        status: 'pending',
        response: wishDraft.response || '',
        sortAt: new Date().toISOString(),
      };
      setWishBoard((current) => [nextWish, ...current]);
      setWishDraft({ title: '', detail: '', response: '' });
      setWishFormOpen(false);
      return;
    }
    if (type === 'update') {
      setWishBoard((current) => current.map((item) => item.id === detail.id ? { ...item, ...detail } : item));
      return;
    }
    if (type === 'delete') {
      setWishBoard((current) => current.filter((item) => item.id !== detail.id));
    }
  };

  const handleQaAction = (type, detail = null) => {
    if (!canManageWishAndQa) return;
    if (type === 'add') {
      const input = (detail?.question || '').trim();
      if (!input) return;
      const answerText = (detail?.answer || '').trim();
      const nextItem = {
        id: `qa-${Date.now()}`,
        q: input,
        a: answerText || '待回答',
        from: detail?.from || '爸爸',
        sortAt: new Date().toISOString(),
        replies: answerText ? [{ author: detail?.from || '爸爸', text: answerText, createdAt: new Date().toISOString() }] : [],
      };
      setQaEntries((current) => [nextItem, ...current]);
      return;
    }
    if (type === 'reply') {
      const text = (detail?.text || '').trim();
      if (!text) return;
      const author = detail?.author || (role === 'dad' ? '爸爸' : '女儿');
      setQaEntries((current) => current.map((item) => item.id === detail.id ? {
        ...item,
        a: text,
        replies: [...(item.replies || []), { author, text, createdAt: new Date().toISOString() }],
      } : item));
      return;
    }
    if (type === 'update') {
      setQaEntries((current) => current.map((item) => item.id === detail.id ? { ...item, ...detail } : item));
      return;
    }
    if (type === 'delete') {
      setQaEntries((current) => current.filter((item) => item.id !== detail.id));
    }
  };

  const handleToggleVisibility = (section, item) => {
    setContentSections((current) => ({
      ...current,
      [section]: (current[section] || []).map((entry) => entry.id === item.id ? { ...entry, visible: !entry.visible } : entry),
    }));
  };

  const incrementReads = (section, item) => {
    setContentSections((current) => ({
      ...current,
      [section]: (current[section] || []).map((entry) => entry.id === item.id ? { ...entry, reads: Number(entry.reads || 0) + 1 } : entry),
    }));
  };

  const handleSaveAdmin = () => {
    if (!adminDraft) return;
    const { batchItems = [], ...draftData } = adminDraft;
    const targetSection = getSectionForType(adminDraft.type || adminSection);
    const sourceSection = adminDraft.sourceSection || adminSection;
    const payload = {
      ...draftData,
      id: draftData.id || `${targetSection}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    };

    const entries = batchItems.length > 1
      ? batchItems.map((item, index) => ({
          ...payload,
          id: `${targetSection}-${Date.now()}-${index}-${Math.random().toString(16).slice(2)}`,
          title: (draftData.title || item.title || `Image ${index + 1}`).trim() || `Image ${index + 1}`,
          text: draftData.text || item.title || '',
          type: targetSection === 'album' ? 'image' : (draftData.type || 'text'),
          url: item.url || '',
          visible: draftData.visible !== false,
          reads: Number(draftData.reads || 0),
          sortAt: draftData.sortAt || new Date().toISOString(),
        }))
      : [{
          ...payload,
          type: targetSection === 'album' ? 'image' : (draftData.type || 'text'),
          visible: draftData.visible !== false,
          reads: Number(draftData.reads || 0),
          sortAt: draftData.sortAt || new Date().toISOString(),
        }];

    setContentSections((current) => {
      const upcoming = { ...current };
      if (sourceSection && sourceSection !== targetSection && Array.isArray(current[sourceSection])) {
        upcoming[sourceSection] = normalizeCollectionWithIds(sourceSection, current[sourceSection]).filter((item) => String(item.id ?? '') !== String(draftData.id ?? ''));
      }
      const existing = normalizeCollectionWithIds(targetSection, current[targetSection] || []);
      const nextEntries = [
        ...entries,
        ...existing.filter((item) => !entries.some((entry) => String(item.id ?? '') === String(entry.id ?? ''))),
      ];
      upcoming[targetSection] = sortByDateDesc(nextEntries);
      return upcoming;
    });
    setAdminDraft(getDefaultItemBySection(adminSection));
  };

  const loadMembers = async () => {
    if (!isAdmin || !authToken) return;
    try {
      setMemberLoading(true);
      const result = await apiRequest('listMembers', {});
      setMembers(result.members || []);
      setMemberMessage('');
    } catch (error) {
      setMembers([]);
      setMemberMessage(error.message || '加载成员列表失败。');
    } finally {
      setMemberLoading(false);
    }
  };

  const resetMemberForm = () => {
    setMemberForm({ id: '', username: '', displayName: '', password: '', role: 'member', points: 0 });
  };

  const saveMemberRecord = async () => {
    const username = (memberForm.username || '').trim();
    const displayName = (memberForm.displayName || '').trim();
    const password = (memberForm.password || '').trim();
    if (!username) {
      setMemberMessage('用户名不能为空。');
      return;
    }

    try {
      setMemberLoading(true);
      const result = await apiRequest('saveMember', {
        username,
        password,
        displayName,
        points: Number(memberForm.points || 0),
        role: memberForm.role || 'member',
      });
      setMembers(result.members || []);
      setMemberMessage('用户信息已保存。');
      resetMemberForm();
    } catch (error) {
      setMemberMessage(error.message || '保存用户失败。');
    } finally {
      setMemberLoading(false);
    }
  };

  const deleteMemberRecord = async (username) => {
    if (!username) return;
    if (!window.confirm(`确定要删除用户 ${username} 吗？`)) return;
    try {
      setMemberLoading(true);
      const result = await apiRequest('deleteMember', { username });
      setMembers(result.members || []);
      setMemberMessage('用户已删除。');
      if (memberForm.username === username) resetMemberForm();
    } catch (error) {
      setMemberMessage(error.message || '删除用户失败。');
    } finally {
      setMemberLoading(false);
    }
  };

  const updateScheduleForMember = (member, targetId, field, value) => {
    setFamilySchedule((current) => ({
      ...current,
      [member]: (current[member] || []).map((rule) => {
        if (rule.id !== targetId) return rule;
        if (field === 'status') {
          return { ...rule, status: value, name: value };
        }
        return { ...rule, [field]: value };
      }),
    }));
  };

  const addScheduleRuleForMember = (member) => {
    const defaultName = '休息';
    const nextRule = {
      id: `${member}-${Date.now()}`,
      name: defaultName,
      status: defaultName,
      start: '08:00',
      end: '17:00',
    };
    setFamilySchedule((current) => ({
      ...current,
      [member]: [...(current[member] || []), nextRule],
    }));
  };

  const deleteScheduleRuleForMember = (member, ruleId) => {
    setFamilySchedule((current) => ({
      ...current,
      [member]: (current[member] || []).filter((rule) => rule.id !== ruleId),
    }));
  };

  const handleDeleteAdmin = (item) => {
    setContentSections((current) => ({
      ...current,
      [adminSection]: normalizeCollectionWithIds(adminSection, current[adminSection] || []).filter((entry) => String(entry.id ?? '') !== String(item?.id ?? '')),
    }));
  };

  useEffect(() => {
    if (isLoggedIn) loadContentPreferences();
  }, [isLoggedIn, authToken, currentUsername]);

  useEffect(() => {
    if (isLoggedIn && isAdmin) {
      loadMembers();
      loadContentAnalytics();
    }
  }, [isLoggedIn, isAdmin, authToken]);

  const adminItems = useMemo(() => contentSections[adminSection] || [], [contentSections, adminSection]);
  const adminStats = useMemo(() => ({
    total: adminItems.reduce((sum, item) => sum + Number(item.reads || 0), 0),
    visible: adminItems.filter((item) => item.visible !== false).length,
    hidden: adminItems.filter((item) => item.visible === false).length,
  }), [adminItems]);

  const albumHeroItems = useMemo(() => {
    const albumItems = Array.isArray(contentSections.album) ? contentSections.album.filter((item) => item.visible !== false && item.type === 'image') : [];
    if (!albumItems.length) return [];

    const shuffled = [...albumItems];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
    }
    return shuffled;
  }, [contentSections.album]);

  const videoHeroItems = useMemo(() => {
    const videoItems = Array.isArray(contentSections.video) ? contentSections.video.filter((item) => item.visible !== false && item.type === 'video') : [];
    return [...videoItems].sort((a, b) => new Date(b.sortAt || b.createdAt || 0).getTime() - new Date(a.sortAt || a.createdAt || 0).getTime());
  }, [contentSections.video]);

  const [albumHeroIndex, setAlbumHeroIndex] = useState(0);
  const [videoHeroIndex, setVideoHeroIndex] = useState(0);

  useEffect(() => {
    if (!albumHeroItems.length) {
      setAlbumHeroIndex(0);
      return undefined;
    }

    const timer = window.setInterval(() => {
      setAlbumHeroIndex((current) => (current + 1) % albumHeroItems.length);
    }, 4000);

    return () => window.clearInterval(timer);
  }, [albumHeroItems]);

  useEffect(() => {
    if (!videoHeroItems.length) {
      setVideoHeroIndex(0);
      return undefined;
    }
    setVideoHeroIndex(0);
    return undefined;
  }, [videoHeroItems]);

  const renderContentList = (section, label) => {
    const items = getVisibleItems(section);
    const filters = filterOptions[section] || ['all'];
    const websiteItems = section === 'reading' ? items.filter((item) => item.type === 'website') : [];
    const regularItems = section === 'reading' ? items.filter((item) => item.type !== 'website') : items;
    const albumThumbnailItems = section === 'album' ? items : regularItems;
    const videoThumbnailItems = section === 'video' ? items.filter((item) => item.type === 'video') : regularItems;
    return (
      <section className="page-block">
        <div className="section-toolbar">
          <h3>{label}</h3>
          <div className="toolbar-actions">
            {filters.map((filter) => (
              <button
                key={filter}
                type="button"
                className={contentFilters[section] === filter ? 'filter-btn active' : 'filter-btn'}
                onClick={() => setContentFilters((current) => ({ ...current, [section]: filter }))}
              >
                {filter === 'all' ? t.filterAll : filter === 'text' ? t.filterText : filter === 'story' ? '故事' : filter === 'audio' ? t.filterAudio : filter === 'image' ? t.filterImage : filter === 'video' ? t.filterVideo : filter === 'website' ? '网站' : filter}
              </button>
            ))}
            <select className="filter-btn" value={contentSort} onChange={(event) => setContentSort(event.target.value)}>
              <option value="unseen">未看优先</option>
              <option value="newest">发布时间降序</option>
              <option value="oldest">发布时间升序</option>
            </select>
            <button type="button" className={favoritesOnly ? 'filter-btn active' : 'filter-btn'} onClick={() => setFavoritesOnly((current) => !current)}>
              {favoritesOnly ? '★ 收藏内容' : '☆ 查看收藏'}
            </button>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="empty-state">{t.noData}</div>
        ) : (
          <>
            {(section === 'album' || section === 'video') && (section === 'album' ? albumHeroItems : videoHeroItems).length > 0 && (
              <div className="album-featured-wrap">
                <div className="album-hero-display">
                  {(section === 'album' ? albumHeroItems : videoHeroItems).map((item, index) => {
                    const heroIndex = section === 'album' ? albumHeroIndex : videoHeroIndex;
                    const isActive = index === heroIndex;
                    return (
                      <button
                        key={item.id || `${item.title}-${index}`}
                        type="button"
                        className={isActive ? 'album-hero-slide active' : 'album-hero-slide'}
                        onClick={() => setLightboxMedia({ items: section === 'album' ? albumHeroItems : videoHeroItems, index: index })}
                      >
                        {item.type === 'video' ? (
                          <div className="video-featured-frame">
                            <MediaPreview item={item} compact={false} />
                          </div>
                        ) : (
                          <img src={item.url} alt={item.title} />
                        )}
                        <div className="album-hero-overlay">
                          <span className="album-hero-label">{section === 'video' ? '最新视频' : '相册精选'}</span>
                          <strong>{item.title || (section === 'video' ? `视频 ${index + 1}` : `相册 ${index + 1}`)}</strong>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="album-hero-dots" aria-label={section === 'video' ? 'Video slides' : 'Album slides'}>
                  {(section === 'album' ? albumHeroItems : videoHeroItems).map((item, index) => (
                    <button
                      key={`${item.id || item.title}-dot-${index}`}
                      type="button"
                      className={index === (section === 'album' ? albumHeroIndex : videoHeroIndex) ? 'album-hero-dot active' : 'album-hero-dot'}
                      onClick={() => { if (section === 'album') setAlbumHeroIndex(index); else setVideoHeroIndex(index); }}
                      aria-label={`Show ${section} ${index + 1}`}
                    />
                  ))}
                </div>
              </div>
            )}

            {websiteItems.length > 0 && (
              <div className="website-full-row">
                {websiteItems.map((item) => (
                  <article key={item.id || `${section}-${item.title}`} className="content-card website-card full-width">
                    <MediaPreview item={item} onOpen={() => item.type === 'image' && setLightboxMedia({ items: items, index: items.findIndex((entry) => entry.id === item.id) })} />
                    <div className="content-card-body">
                      <div className="card-topline">
                        <span className="pill-type">{item.type || 'text'}</span>
                      </div>
                      <h4>{item.title}</h4>
                      {item.text && <p>{item.text}</p>}
                      <div className="content-card-actions">
                        <button type="button" className="inline-action" onClick={() => { incrementReads(section, item); trackContentView(section, item, 0, 0, 'open'); if (item.url) { window.open(item.url, '_blank', 'noopener,noreferrer'); } }}>{lang === 'zh' ? '阅读' : 'Open'}</button>
                        {isLoggedIn && (
                          <>
                            <button type="button" className={contentPreferences.some((entry) => entry.section === section && entry.item_id === item.id && Number(entry.favorite) === 1) ? 'inline-action active' : 'inline-action'} onClick={() => { const existing = contentPreferences.find((entry) => entry.section === section && entry.item_id === item.id); saveContentPreference(section, item, !Number(existing?.favorite || 0), existing?.note || ''); }}>收藏</button>
                            <button type="button" className="inline-action" onClick={() => setContentNoteDraft((current) => ({ ...current, [`${section}:${item.id}`]: contentPreferences.find((entry) => entry.section === section && entry.item_id === item.id)?.note || '' }))}>笔记</button>
                          </>
                        )}
                        {isAdmin && (
                          <>
                            <button type="button" className="inline-action" onClick={() => openComposer(section, item)}><Pencil size={14} /></button>
                            <button type="button" className="inline-action danger" onClick={() => handleDeleteItem(section, item)}><Trash2 size={14} /></button>
                            <button type="button" className="inline-action" onClick={() => handleToggleVisibility(section, item)}>
                              {item.visible !== false ? <EyeOff size={14} /> : <Eye size={14} />}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    {isLoggedIn && contentNoteDraft[`${section}:${item.id}`] !== undefined && (
                      <div className="content-note-box">
                        <textarea rows={3} value={contentNoteDraft[`${section}:${item.id}`] || ''} onChange={(event) => setContentNoteDraft((current) => ({ ...current, [`${section}:${item.id}`]: event.target.value }))} placeholder="添加备注文字..." />
                        <button type="button" className="inline-action" onClick={() => {
                          const existing = contentPreferences.find((entry) => entry.section === section && entry.item_id === item.id);
                          saveContentPreference(section, item, Boolean(existing?.favorite), contentNoteDraft[`${section}:${item.id}`] || '');
                        }}>保存备注</button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}

            <div className={section === 'album' ? 'content-grid album-grid' : 'content-grid'}>
              {(section === 'video' ? videoThumbnailItems : section === 'album' ? albumThumbnailItems : regularItems).map((item) => (
                <article key={item.id || `${section}-${item.title}`} className={section === 'album' ? 'content-card album-card' : section === 'video' ? 'content-card video-card' : 'content-card'}>
                  <MediaPreview item={item} onOpen={() => item.type === 'image' && setLightboxMedia({ items: items, index: items.findIndex((entry) => entry.id === item.id) })} />
                  <div className="content-card-body">
                    <div className="card-topline">
                      <span className="pill-type">{item.type || 'text'}</span>
                    </div>
                    <h4>{item.title}</h4>
                    {item.text && <p>{item.text}</p>}
                    <div className="content-card-actions">
                      {section !== 'game' ? (
                        <button type="button" className="inline-action" onClick={() => { const started = Date.now(); incrementReads(section, item); trackContentView(section, item, 0, 0, 'open'); if (item.url) { window.open(item.url, '_blank', 'noopener,noreferrer'); } }}>{lang === 'zh' ? '阅读' : 'Open'}</button>
                      ) : (
                        <a href={item.href} target="_blank" rel="noreferrer" className="inline-action-link" onClick={() => trackContentView(section, item, 0, 0, 'play')}>{lang === 'zh' ? '进入游戏' : 'Play'}</a>
                      )}
                      {isLoggedIn && (
                        <>
                          <button type="button" className={contentPreferences.some((entry) => entry.section === section && entry.item_id === item.id && Number(entry.favorite) === 1) ? 'inline-action active' : 'inline-action'} onClick={() => {
                            const existing = contentPreferences.find((entry) => entry.section === section && entry.item_id === item.id);
                            saveContentPreference(section, item, !Number(existing?.favorite || 0), existing?.note || '');
                          }}>收藏</button>
                          <button type="button" className="inline-action" onClick={() => setContentNoteDraft((current) => ({ ...current, [`${section}:${item.id}`]: contentPreferences.find((entry) => entry.section === section && entry.item_id === item.id)?.note || '' }))}>笔记</button>
                        </>
                      )}
                      {isAdmin && (
                        <>
                          <button type="button" className="inline-action" onClick={() => openComposer(section, item)}><Pencil size={14} /></button>
                          <button type="button" className="inline-action danger" onClick={() => handleDeleteItem(section, item)}><Trash2 size={14} /></button>
                          <button type="button" className="inline-action" onClick={() => handleToggleVisibility(section, item)}>
                            {item.visible !== false ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                        </>
                      )}
                    </div>
                    {isLoggedIn && contentNoteDraft[`${section}:${item.id}`] !== undefined && (
                      <div className="content-note-box">
                        <textarea rows={3} value={contentNoteDraft[`${section}:${item.id}`] || ''} onChange={(event) => setContentNoteDraft((current) => ({ ...current, [`${section}:${item.id}`]: event.target.value }))} placeholder="添加备注文字..." />
                        <button type="button" className="inline-action" onClick={() => {
                          const existing = contentPreferences.find((entry) => entry.section === section && entry.item_id === item.id);
                          saveContentPreference(section, item, Boolean(existing?.favorite), contentNoteDraft[`${section}:${item.id}`] || '');
                        }}>保存备注</button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    );
  };

  if (!isLoggedIn) {
    return (
      <div className="auth-shell">
        <div className="auth-card">
          <div className="auth-topbar">
            <button type="button" className="ghost-btn auth-lang-btn" onClick={() => setLang((prev) => (prev === 'en' ? 'zh' : 'en'))}>{lang === 'en' ? '中文' : 'English'}</button>
          </div>

          <div className="auth-brand">
            {siteLogo.url ? <img className="brand-mark-image" src={siteLogo.url} alt="site logo" /> : <div className="brand-mark">{siteLogo.text || '🇨🇦'}</div>}
            <div>
              <small>Secret</small>
              <strong>{lang === 'en' ? 'Secret Base' : '秘密基地'}</strong>
            </div>
          </div>

          <form className="auth-form" onSubmit={handleLogin} autoComplete="off">
            <label className="auth-field">
              <span>{lang === 'en' ? 'Username' : '用户名'}</span>
              <input
                type="text"
                name="username"
                autoComplete="off"
                spellCheck={false}
                value={loginForm.username}
                onChange={(event) => setLoginForm((current) => ({ ...current, username: event.target.value }))}
                placeholder={lang === 'en' ? 'Enter username' : '请输入用户名'}
              />
            </label>

            <label className="auth-field">
              <span>{lang === 'en' ? 'Password' : '密码'}</span>
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                spellCheck={false}
                value={loginForm.password}
                onChange={(event) => setLoginForm((current) => ({ ...current, password: event.target.value }))}
                placeholder={lang === 'en' ? 'Enter password' : '请输入密码'}
              />
            </label>

            <div className="auth-note">I miss you and am waiting for you!</div>

            {(sessionLockedMessage) && (
              <div className="auth-error" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', textAlign: 'center' }}>
                <span>{sessionLockedMessage}</span>
              </div>
            )}

            <button type="submit" className="auth-role-btn primary" disabled={loginLoading}>
              {loginLoading ? (lang === 'en' ? 'Logging in...' : '登录中...') : (lang === 'en' ? 'Enter Base' : '登陆基地')}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">

      <div className="header-banner">
        <div className="family-status-row banner-status-row">

          <span className="status-pill">爸爸 {dadStatus.label}</span>
          <span className="status-pill">女儿 {daughterStatus.label}</span>
        </div>

        <div className="header-main-row">
          <div className="banner-tip">不定期更新哦，看完下次再来！</div>

          <div className="banner-title-group">
            <div className="banner-pill"><CalendarDays size={16} /> 来到加拿大</div>
            <div className="banner-counter">
              <strong>{clock.days}</strong>
              <span>{lang === 'zh' ? '天' : 'days'}</span>
              <small>{clock.hours}:{String(clock.minutes).padStart(2, '0')}:{String(clock.seconds).padStart(2, '0')}</small>
            </div>
          </div>
        </div>
      </div>

      <header className="topbar">
        <div className="brand-group">
          {siteLogo.url ? <img className="brand-mark-image" src={siteLogo.url} alt="site logo" /> : <div className="brand-mark">{siteLogo.text || '🇨🇦'}</div>}
          <div className="brand-copy">
            <small>Secret</small>
            <strong>Base</strong>
          </div>
        </div>

        <nav className="tab-bar" aria-label="Main navigation">
          {contentTabMap.map(({ key, icon: Icon }) => (
            isAdmin || key !== 'admin' ? (
              <button key={key} type="button" className={activeTab === key ? 'tab active' : 'tab'} onClick={() => setActiveTab(key)}>
                <Icon size={16} />
                <span>{key === 'home' ? t.home : key === 'reading' ? t.reading : key === 'listening' ? t.listening : key === 'album' ? t.album : key === 'video' ? t.video : key === 'game' ? t.game : t.admin}</span>
              </button>
            ) : null
          ))}
          {isAdmin && (
            <button type="button" className={activeTab === 'admin' ? 'tab active' : 'tab'} onClick={() => setActiveTab('admin')}>
              <ShieldCheck size={16} />
              <span>{t.admin}</span>
            </button>
          )}
        </nav>

        <div className="top-actions">
          <button type="button" className="ghost-btn" onClick={() => setLang((prev) => prev === 'zh' ? 'en' : 'zh')}>{lang === 'zh' ? 'EN' : '中文'}</button>
          <button type="button" className="ghost-btn" onClick={() => setTheme((prev) => prev === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? 'Light' : 'Dark'}</button>
          <button type="button" className="ghost-btn" onClick={openComposerFromTop}>
            <Plus size={14} /> {t.addContent}
          </button>
          {!isLoginProtectionExempt(currentUsername, role) && (
            <button type="button" className="ghost-btn" onClick={() => setPasswordPanelOpen((open) => !open)}>修改密码</button>
          )}
          <button type="button" className="ghost-btn" onClick={handleLogout}><LogOut size={14} /> {t.logout}</button>
        </div>
      </header>

      <main className="content-panel">
        {(deviceWarning || passwordPanelOpen) && (
          <section className="page-block" style={{ marginBottom: '14px', maxWidth: '720px' }}>
            {deviceWarning && <div className="auth-error" style={{ marginBottom: '10px' }}>{deviceWarning}</div>}
            {passwordPanelOpen && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' }}>
                <label className="full"><span>当前密码</span><input type="password" value={passwordForm.currentPassword} onChange={(event) => setPasswordForm((current) => ({ ...current, currentPassword: event.target.value }))} /></label>
                <label className="full"><span>新密码</span><input type="password" value={passwordForm.newPassword} onChange={(event) => setPasswordForm((current) => ({ ...current, newPassword: event.target.value }))} /></label>
                <label className="full"><span>确认新密码</span><input type="password" value={passwordForm.confirmPassword} onChange={(event) => setPasswordForm((current) => ({ ...current, confirmPassword: event.target.value }))} /></label>
                <div className="editor-actions" style={{ gridColumn: '1 / -1' }}>
                  <button type="button" className="qa-submit-btn" onClick={handleChangePassword}>确认修改</button>
                  <button type="button" className="qa-cancel-btn" onClick={() => setPasswordPanelOpen(false)}>取消</button>
                </div>
                {passwordMessage && <div className="auth-error" style={{ gridColumn: '1 / -1' }}>{passwordMessage}</div>}
              </div>
 )}
          </section>
        )}

        {activeTab === 'home' && (
          <section className="page-block home-page">
            <div className="home-grid">
              <div className="mini-panel">
                <div className="mini-header">
                  <h3>{t.wishWall}</h3>
                  {canManageWishAndQa && (
                    <button type="button" onClick={() => setWishFormOpen(true)}>+ {t.add}</button>
                  )}
                </div>
                <div className="wish-list">
                  {wishBoard.map((wish) => (
                    <div key={wish.id} className="wish-item">
                      <div>
                        <strong>{wish.title}</strong>
                        <p>{wish.detail}</p>
                        {wish.response && <small>{wish.response}</small>}
                      </div>
                      {canManageWishAndQa && (
                        <div className="story-actions compact-actions">
                          <button type="button" className="inline-action" onClick={() => handleWishAction('update', { id: wish.id, status: 'accepted', response: '已接受，马上安排。' })}>Accept</button>
                          <button type="button" className="inline-action danger" onClick={() => handleWishAction('update', { id: wish.id, status: 'rejected', response: '暂时调整计划。' })}>Reject</button>
                          <button type="button" className="inline-action" onClick={() => handleWishAction('delete', { id: wish.id })}>Delete</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="mini-panel">
                <div className="mini-header">
                  <h3>{t.askAnswer}</h3>
                </div>
                <div className="qa-list home-qa-list">
                  {qaEntries.map((entry) => (
                    <div key={entry.id || entry.q} className="qa-item-floating">
                      <p><strong>{entry.from || '爸爸'}：</strong> {entry.q}</p>
                      {entry.a && <p>{entry.a}</p>}
                      {(entry.replies || []).map((reply, idx) => (
                        <div key={`${entry.id}-reply-${idx}`} className="qa-reply-line">
                          <strong>{reply.author || '爸爸'}：</strong> {reply.text}
                        </div>
                      ))}
                      {canManageWishAndQa && (
                        <div className="qa-reply-box">
                          <textarea
                            rows={2}
                            value={replyDrafts[entry.id] || ''}
                            onChange={(event) => setReplyDrafts((current) => ({ ...current, [entry.id]: event.target.value }))}
                            placeholder="继续补充讨论..."
                          />
                          <button type="button" className="inline-action" onClick={() => {
                            const text = (replyDrafts[entry.id] || '').trim();
                            if (!text) return;
                            handleQaAction('reply', { id: entry.id, text, author: role === 'dad' || role === 'admin' ? '爸爸' : '女儿' });
                            setReplyDrafts((current) => ({ ...current, [entry.id]: '' }));
                          }}>继续讨论</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'reading' && renderContentList('reading', t.reading)}
        {activeTab === 'listening' && renderContentList('listening', t.listening)}
        {activeTab === 'album' && renderContentList('album', t.album)}
        {activeTab === 'video' && renderContentList('video', t.video)}
        {activeTab === 'game' && renderContentList('game', t.game)}

        {isAdmin && activeTab === 'admin' && (
          <section className="page-block admin-panel">
            <div className="section-toolbar">
              <h3>管理员后台</h3>
              <div className="toolbar-actions">
                <span className="summary-badge">总阅读量: {Object.values(contentSections).flat().reduce((sum, item) => sum + Number(item.reads || 0), 0)}</span>
              </div>
            </div>

            <div className="admin-overview-grid">
              {['reading', 'listening', 'album', 'video', 'game'].map((key) => (
                <button key={key} type="button" className={adminSection === key ? 'admin-overview-card active' : 'admin-overview-card'} onClick={() => { setAdminSection(key); setAdminDraft(getDefaultItemBySection(key)); }}>
                  <span>{key === 'reading' ? t.reading : key === 'listening' ? t.listening : key === 'album' ? t.album : key === 'video' ? t.video : t.game}</span>
                  <strong>{(contentSections[key] || []).length}</strong>
                  <small>{getTotalReads(key)} 阅读</small>
                </button>
              ))}
            </div>

            <div className="admin-manager-layout">
              <aside className="admin-sidebar">
                <div className="brand-config-box">
                  <h4>站点 Logo</h4>
                  <label className="full"><span>图片链接</span><input value={siteLogo.url} onChange={(event) => setSiteLogo((current) => ({ ...current, url: event.target.value }))} /></label>
                  <label className="full"><span>文字 / Emoji</span><input value={siteLogo.text} onChange={(event) => setSiteLogo((current) => ({ ...current, text: event.target.value }))} /></label>
                  <div className="preview-row">
                    {siteLogo.url ? <img className="brand-mark-image" src={siteLogo.url} alt="logo preview" /> : <div className="brand-mark">{siteLogo.text || '🇨🇦'}</div>}
                  </div>
                </div>

                <div className="admin-sidebar-header">
                  <h4>批量管理</h4>
                  <select value={adminSection} onChange={(event) => {
                    setAdminSection(event.target.value);
                    setAdminDraft(getDefaultItemBySection(event.target.value));
                  }}>
                    <option value="reading">{t.reading}</option>
                    <option value="listening">{t.listening}</option>
                    <option value="album">{t.album}</option>
                    <option value="video">{t.video}</option>
                    <option value="game">{t.game}</option>
                  </select>
                </div>

                <div className="admin-list">
                  {adminItems.map((item) => (
                    <div key={item.id || item.title} className="admin-list-item">
                      <div>
                        <strong>{item.title || 'Untitled'}</strong>
                        <small>{item.type || 'item'} · {item.visible === false ? t.hidden : t.visible}</small>
                      </div>
                      <div className="story-actions compact-actions">
                        <button type="button" className="inline-action" onClick={() => setAdminDraft({ ...item })}>{t.edit}</button>
                        <button type="button" className="inline-action danger" onClick={() => handleDeleteAdmin(item)}>{t.delete}</button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="members-box">
                  <div className="section-toolbar compact">
                    <h4>用户管理</h4>
                    <button type="button" className="schedule-add-btn" onClick={resetMemberForm}>+ 新增</button>
                  </div>

                  {memberMessage && <div className="auth-error" style={{ marginBottom: '10px' }}>{memberMessage}</div>}

                  <div className="member-editor">
                    <label className="full"><span>用户名</span><input value={memberForm.username} onChange={(event) => setMemberForm((current) => ({ ...current, username: event.target.value }))} /></label>
                    <label className="full"><span>昵称</span><input value={memberForm.displayName} onChange={(event) => setMemberForm((current) => ({ ...current, displayName: event.target.value }))} /></label>
                    <label className="full"><span>密码</span><input type="password" value={memberForm.password} onChange={(event) => setMemberForm((current) => ({ ...current, password: event.target.value }))} placeholder="仅修改时填写" /></label>
                    <label className="full"><span>角色</span>
                      <select value={memberForm.role} onChange={(event) => setMemberForm((current) => ({ ...current, role: event.target.value }))}>
                        <option value="member">会员</option>
                        <option value="dad">爸爸</option>
                        <option value="daughter">女儿</option>
                        <option value="admin">管理员</option>
                      </select>
                    </label>
                    <label className="full"><span>积分</span><input type="number" value={memberForm.points} onChange={(event) => setMemberForm((current) => ({ ...current, points: Number(event.target.value || 0) }))} /></label>
                    <div className="editor-actions">
                      <button type="button" className="qa-submit-btn" onClick={saveMemberRecord} disabled={memberLoading}>{memberLoading ? '保存中...' : '保存用户'}</button>
                      <button type="button" className="qa-cancel-btn" onClick={resetMemberForm}>清空</button>
                    </div>
                  </div>

                  <div className="member-list-box">
                    {members.length === 0 ? <div className="empty-state">暂无用户</div> : members.map((member) => (
                      <div key={member.id || member.username} className="member-item">
                        <div>
                          <strong>{member.display_name || member.username}</strong>
                          <small>{member.username} · {member.role}</small>
                        </div>
                        <div className="story-actions compact-actions">
                          <button type="button" className="inline-action" onClick={() => setMemberForm({
                            id: member.id || '',
                            username: member.username || '',
                            displayName: member.display_name || '',
                            password: '',
                            role: member.role || 'member',
                            points: Number(member.points || 0),
                          })}>编辑</button>
                          <button type="button" className="inline-action danger" onClick={() => deleteMemberRecord(member.username)}>删除</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="schedule-box">
                  <h4>作息设置</h4>
                  {['dad', 'daughter'].map((member) => (
                    <div key={member} className="schedule-member-block">
                      <div className="schedule-member-header">
                        <strong>{member === 'dad' ? '爸爸' : '女儿'}</strong>
                        <span>{member === 'dad' ? '卡尔加里' : '成都'}</span>
                        <button type="button" className="schedule-add-btn" onClick={() => addScheduleRuleForMember(member)}>+ 新增</button>
                      </div>
                      <div className="schedule-rules">
                        {(familySchedule[member] || []).map((rule) => (
                          <div key={rule.id} className="schedule-rule-row">
                            <input value={rule.name} onChange={(event) => updateScheduleForMember(member, rule.id, 'name', event.target.value)} />
                            <input type="time" value={rule.start} onChange={(event) => updateScheduleForMember(member, rule.id, 'start', event.target.value)} />
                            <input type="time" value={rule.end} onChange={(event) => updateScheduleForMember(member, rule.id, 'end', event.target.value)} />
                            <select value={rule.status || rule.name || '休息'} onChange={(event) => updateScheduleForMember(member, rule.id, 'status', event.target.value)}>
                              {FAMILY_SCHEDULE_STATUS_OPTIONS.map((status) => (
                                <option key={status} value={status}>{status}</option>
                              ))}
                            </select>
                            <button type="button" className="schedule-delete-btn" onClick={() => deleteScheduleRuleForMember(member, rule.id)}>删除</button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </aside>

              <div className="admin-form-card">
                <div className="section-toolbar">
                  <h3>{adminSection === 'game' ? '游戏板块管理' : t.addContent}</h3>
                  <div className="toolbar-actions">
                    <button type="button" className="section-editor" onClick={() => setAdminDraft(getDefaultItemBySection(adminSection))}>{t.reset}</button>
                  </div>
                </div>

                <div className="editor-grid">
                  {adminSection === 'game' ? (
                    <>
                      <label className="full"><span>{t.labelTitle}</span><input value={adminDraft.title || ''} onChange={(event) => setAdminDraft((current) => ({ ...current, title: event.target.value }))} /></label>
                      <label className="full"><span>{t.url}</span><input value={adminDraft.href || ''} onChange={(event) => setAdminDraft((current) => ({ ...current, href: event.target.value }))} /></label>
                      <label className="full"><span>Emoji</span><input value={adminDraft.visual || '🎮'} onChange={(event) => setAdminDraft((current) => ({ ...current, visual: event.target.value }))} /></label>
                    </>
                  ) : (
                    <>
                      <label className="full"><span>{t.labelTitle}</span><input value={adminDraft.title || ''} onChange={(event) => setAdminDraft((current) => ({ ...current, title: event.target.value }))} /></label>
                      <label className="full"><span>{t.type}</span>
                        <select value={adminDraft.section === 'game' ? 'game' : adminDraft.type || 'text'} onChange={(event) => {
                          const nextType = event.target.value;
                          const nextSection = getSectionForType(nextType);
                          setAdminDraft((current) => ({
                            ...getDefaultItemBySection(nextSection),
                            ...current,
                            section: nextSection,
                            type: nextType,
                            title: current.title || '',
                            text: current.text || '',
                            url: current.url || '',
                            visible: current.visible !== false,
                          }));
                        }}>
                          {composerTypeOptions.map((option) => (
                            <option key={option.value} value={option.value}>{option.label[lang]}</option>
                          ))}
                        </select>
                      </label>
                      <label className="full"><span>{t.text}</span><textarea rows={4} value={adminDraft.text || ''} onChange={(event) => setAdminDraft((current) => ({ ...current, text: event.target.value }))} /></label>
                      <label className="full"><span>{t.url}</span><input value={adminDraft.url || ''} onChange={(event) => setAdminDraft((current) => ({ ...current, url: event.target.value }))} /></label>
                    </>
                  )}

                  <label className="full"><span>{t.status}</span>
                    <select value={adminDraft.visible === false ? 'hidden' : 'visible'} onChange={(event) => setAdminDraft((current) => ({ ...current, visible: event.target.value === 'visible' }))}>
                      <option value="visible">{t.visibleLabel}</option>
                      <option value="hidden">{t.hiddenLabel}</option>
                    </select>
                  </label>

                  <label className="full"><span>{t.reads}</span><input type="number" value={adminDraft.reads || 0} onChange={(event) => setAdminDraft((current) => ({ ...current, reads: Number(event.target.value || 0) }))} /></label>

                  {adminSection !== 'game' && (
                    <label className="full upload-label"><span>{t.upload}</span>
                      <input type="file" multiple accept={adminSection === 'video' ? 'video/*' : adminSection === 'listening' ? 'audio/*' : 'image/*'} onClick={armFilePickerGuard} onChange={async (event) => {
                        const selectedFiles = Array.from(event.target.files || []);
                        if (!selectedFiles.length) return;
                        try {
                          const results = await uploadLocalMediaBatchToR2(selectedFiles, adminDraft.title || selectedFiles[0].name, adminSection);
                          const primary = results[0] || null;
                          setAdminDraft((current) => ({
                            ...current,
                            batchItems: results.map((result, index) => ({
                              id: `${result.key || index}-${Date.now()}`,
                              title: result?.title || selectedFiles[index]?.name || `Image ${index + 1}`,
                              url: result?.url || '',
                            })),
                            url: primary?.url || current.url,
                            type: primary?.type || current.type,
                            title: current.title || primary?.title || selectedFiles[0]?.name || 'family-upload',
                          }));
                          event.target.value = '';
                        } catch (error) {
                          console.error('R2 upload failed', error);
                          window.alert(error.message || 'Upload failed');
                        }
                      }} />
                    </label>
                  )}

                  {(adminDraft.batchItems || []).length > 0 && (
                    <div className="full" style={{ display: 'grid', gap: '10px', marginTop: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <span style={{ fontSize: '12px', color: '#5b6475', fontWeight: 700 }}>已上传预览（按顺序显示）</span>
                        <span style={{ fontSize: '11px', color: '#64748b', background: '#eef2ff', padding: '3px 8px', borderRadius: '999px' }}>拖拽可排序</span>
                      </div>
                      <div style={{ display: 'grid', gap: '8px' }}>
                        {(adminDraft.batchItems || []).map((item, index) => (
                          <div
                            key={item.id || `${item.url || index}-${index}`}
                            draggable
                            onDragStart={() => setDraggedBatchItemIndex(index)}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={() => {
                              if (draggedBatchItemIndex === null || draggedBatchItemIndex === index) return;
                              setAdminDraft((current) => ({
                                ...current,
                                batchItems: moveBatchItem(current.batchItems || [], draggedBatchItemIndex, index),
                              }));
                              setDraggedBatchItemIndex(null);
                            }}
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', border: '1px solid #dbeafe', borderRadius: '12px', padding: '8px 10px', background: draggedBatchItemIndex === index ? '#e0f2fe' : '#f8fafc', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)' }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                              <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'linear-gradient(135deg, #2563eb, #60a5fa)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 700 }}>{index + 1}</div>
                              <img src={item.url} alt={item.title || `image-${index + 1}`} style={{ width: '56px', height: '56px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #dbeafe' }} />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontWeight: 700, fontSize: '12px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{item.title || `Image ${index + 1}`}</div>
                                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>第 {index + 1} 张 · 拖动调整顺序</div>
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                              <button type="button" className="inline-action" onClick={() => setAdminDraft((current) => ({ ...current, batchItems: reorderBatchItems(current.batchItems || [], index, -1) }))} disabled={index === 0}>↑</button>
                              <button type="button" className="inline-action" onClick={() => setAdminDraft((current) => ({ ...current, batchItems: reorderBatchItems(current.batchItems || [], index, 1) }))} disabled={index === (adminDraft.batchItems || []).length - 1}>↓</button>
                              <button type="button" className="inline-action danger" onClick={() => setAdminDraft((current) => ({ ...current, batchItems: removeBatchItem(current.batchItems || [], index) }))}>删除</button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="editor-actions">
                  <button type="button" className="qa-submit-btn" onClick={handleSaveAdmin}>{t.save}</button>
                  <button type="button" className="qa-cancel-btn" onClick={() => setAdminDraft(getDefaultItemBySection(adminSection))}>{t.cancel}</button>
                </div>

                <div className="admin-summary-box">
                  <strong>{adminStats.visible}</strong> {t.visible} · <strong>{adminStats.hidden}</strong> {t.hidden} · <strong>{adminStats.total}</strong> {t.reads}
                </div>
              </div>
            </div>

            <div className="analytics-panel">
              <div className="section-toolbar compact">
                <h4>浏览统计</h4>
                <button type="button" className="section-editor" onClick={loadContentAnalytics} disabled={analyticsLoading}>{analyticsLoading ? '加载中...' : '刷新数据'}</button>
              </div>

              <div className="analytics-summary-grid">
                <div><strong>{contentAnalytics.users.length}</strong><small>用户数</small></div>
                <div><strong>{contentAnalytics.events.length}</strong><small>浏览事件</small></div>
                <div><strong>{contentAnalytics.content.length}</strong><small>受访内容</small></div>
                <div><strong>{contentAnalytics.preferences.length}</strong><small>收藏与备注记录</small></div>
              </div>

              <div className="analytics-table-wrap">
                <h5>用户登录与浏览</h5>
                {contentAnalytics.users.length === 0 ? <div className="empty-state">暂无统计数据</div> : (
                  <table className="analytics-table">
                    <thead><tr><th>用户</th><th>角色</th><th>最后登录</th><th>浏览次数</th><th>最后浏览时间</th></tr></thead>
                    <tbody>{contentAnalytics.users.map((user) => {
                      const userEvents = contentAnalytics.events.filter((event) => event.username === user.username);
                      return <tr key={user.username}><td>{user.display_name || user.username}</td><td>{user.role}</td><td>{user.last_login_at ? new Date(user.last_login_at).toLocaleString() : '暂无'}</td><td>{userEvents.length}</td><td>{userEvents[0]?.created_at ? new Date(userEvents[0].created_at).toLocaleString() : '暂无'}</td></tr>;
                    })}</tbody>
                  </table>
                )}
              </div>

              <div className="analytics-table-wrap">
                <h5>内容访问详情</h5>
                {contentAnalytics.content.length === 0 ? <div className="empty-state">暂无内容访问记录</div> : (
                  <table className="analytics-table">
                    <thead><tr><th>板块</th><th>内容</th><th>浏览次数</th><th>访问用户数</th><th>平均浏览时长</th><th>最高完成比例</th></tr></thead>
                    <tbody>{contentAnalytics.content.map((row) => (
                      <tr key={`${row.section}:${row.itemId}`}><td>{row.section}</td><td>{row.title}</td><td>{row.views}</td><td>{row.uniqueUsers}</td><td>{Math.round(row.avgDurationMs / 1000)} 秒</td><td>{Math.round(row.bestCompletedRatio * 100)}%</td></tr>
                    ))}</tbody>
                  </table>
                )}
              </div>

              <div className="analytics-table-wrap">
                <h5>收藏与备注</h5>
                {contentAnalytics.preferences.length === 0 ? <div className="empty-state">暂无收藏或备注</div> : (
                  <table className="analytics-table">
                    <thead><tr><th>用户</th><th>板块</th><th>内容 ID</th><th>收藏</th><th>备注</th><th>更新时间</th></tr></thead>
                    <tbody>{contentAnalytics.preferences.map((entry, index) => (
                      <tr key={`${entry.username}:${entry.item_id}:${index}`}><td>{entry.display_name || entry.username}</td><td>{entry.section}</td><td>{entry.item_id}</td><td>{Number(entry.favorite) ? '是' : '否'}</td><td>{entry.note || '-'}</td><td>{entry.updated_at ? new Date(entry.updated_at).toLocaleString() : '-'}</td></tr>
                    ))}</tbody>
                  </table>
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      <div className="qa-floating">
        <button type="button" className="qa-toggle" onClick={() => setShowQaPanel((current) => !current)}>{showQaPanel ? 'Hide' : t.askAnswer}</button>
        {showQaPanel && (
          <div className="qa-panel">
            <div className="qa-panel-header">
              <strong>{t.askAnswer}</strong>
              <button type="button" onClick={() => setShowQaPanel(false)}>×</button>
            </div>
            <div className="qa-actions-row">
              {canManageWishAndQa && (
                <>
                  <button type="button" className="qa-mini-btn" onClick={() => setQaDraft({ from: '爸爸', question: '', answer: '' })}>{t.ask}</button>
                  <button type="button" className="qa-mini-btn" onClick={() => setQaDraft((current) => ({ ...current, question: qaEntries[0]?.q || '', answer: '' }))}>{t.answer}</button>
                </>
              )}
            </div>
            <div className="qa-list-ordered">
              {qaEntries.map((entry, index) => (
                <div key={entry.id || `${entry.q}-${index}`} className="qa-thread-item">
                  <div className="qa-thread-index">#{index + 1}</div>
                  <div className="qa-thread-body">
                    <p><strong>{entry.from || '爸爸'}：</strong> {entry.q}</p>
                    <p className="qa-summary">{entry.a || '待回答'}</p>
                    {(entry.replies || []).map((reply, replyIdx) => (
                      <div key={`${entry.id}-reply-${replyIdx}`} className="qa-reply-line">
                        <strong>{reply.author || '爸爸'}：</strong> {reply.text}
                      </div>
                    ))}
                    {canManageWishAndQa && (
                      <button type="button" className="inline-action danger qa-inline-delete" onClick={() => handleQaAction('delete', { id: entry.id })}>Delete</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {canManageWishAndQa && (
            <div className="qa-form-box">
              <label>
                <span>{lang === 'zh' ? '提问' : 'Question'}</span>
                <textarea rows={3} value={qaDraft.question} onChange={(event) => setQaDraft((current) => ({ ...current, question: event.target.value }))} />
              </label>
              <label>
                <span>{lang === 'zh' ? '回答' : 'Answer'}</span>
                <textarea rows={3} value={qaDraft.answer} onChange={(event) => setQaDraft((current) => ({ ...current, answer: event.target.value }))} />
              </label>
              <div className="qa-form-actions">
                <button type="button" className="qa-submit-btn" onClick={() => {
                  handleQaAction('add', { question: qaDraft.question, answer: qaDraft.answer, from: qaDraft.from || '爸爸' });
                  setQaDraft({ from: '爸爸', question: '', answer: '' });
                }}>{t.save}</button>
                <button type="button" className="qa-cancel-btn" onClick={() => setShowQaPanel(false)}>{t.cancel}</button>
              </div>
            </div>
            )}
          </div>
        )}
      </div>

      {lightboxMedia && (
        <div className="lightbox-overlay" onClick={() => setLightboxMedia(null)}>
          <div className="lightbox-dialog" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="lightbox-close" onClick={() => setLightboxMedia(null)}>×</button>
            {lightboxMedia.items && lightboxMedia.items.length > 1 && (
              <>
                <button type="button" className="lightbox-nav prev" onClick={() => setLightboxMedia((current) => {
                  if (!current?.items?.length) return current;
                  const nextIndex = (current.index - 1 + current.items.length) % current.items.length;
                  return { ...current, index: nextIndex };
                })}>←</button>
                <button type="button" className="lightbox-nav next" onClick={() => setLightboxMedia((current) => {
                  if (!current?.items?.length) return current;
                  const nextIndex = (current.index + 1) % current.items.length;
                  return { ...current, index: nextIndex };
                })}>→</button>
              </>
            )}
            <img src={lightboxMedia.items?.[lightboxMedia.index]?.url || lightboxMedia.url} alt={lightboxMedia.items?.[lightboxMedia.index]?.title || lightboxMedia.title || 'Preview'} />
            <div className="lightbox-meta">
              <strong>{lightboxMedia.items?.[lightboxMedia.index]?.title || lightboxMedia.title}</strong>
              {(lightboxMedia.items?.[lightboxMedia.index]?.text || lightboxMedia.text) && <p>{lightboxMedia.items?.[lightboxMedia.index]?.text || lightboxMedia.text}</p>}
            </div>
          </div>
        </div>
      )}

      {wishFormOpen && (
        <div className="editor-modal-overlay" onClick={() => setWishFormOpen(false)}>
          <div className="editor-modal" onClick={(event) => event.stopPropagation()}>
            <div className="editor-modal-header">
              <h3>新增愿望</h3>
              <button type="button" onClick={() => setWishFormOpen(false)}>×</button>
            </div>
            <div className="editor-grid">
              <label className="full"><span>标题</span><input value={wishDraft.title} onChange={(event) => setWishDraft((current) => ({ ...current, title: event.target.value }))} /></label>
              <label className="full"><span>愿望内容</span><textarea rows={4} value={wishDraft.detail} onChange={(event) => setWishDraft((current) => ({ ...current, detail: event.target.value }))} /></label>
              <label className="full"><span>回复</span><textarea rows={2} value={wishDraft.response} onChange={(event) => setWishDraft((current) => ({ ...current, response: event.target.value }))} /></label>
            </div>
            <div className="editor-actions">
              <button type="button" className="qa-submit-btn" onClick={() => handleWishAction('add')}>保存</button>
              <button type="button" className="qa-cancel-btn" onClick={() => setWishFormOpen(false)}>取消</button>
            </div>
          </div>
        </div>
      )}

      {composerOpen && (
        <div className="editor-modal-overlay">
          <div className="editor-modal" onClick={(event) => event.stopPropagation()}>
            <div className="editor-modal-header">
              <h3>{composer.id ? t.edit : t.addContent}</h3>
              <button type="button" onClick={() => setComposerOpen(false)}>×</button>
            </div>
            <div className="editor-grid">
              {composer.section === 'game' ? (
                <>
                  <label className="full"><span>{t.labelTitle}</span><input value={composer.title || ''} onChange={(event) => setComposer((current) => ({ ...current, title: event.target.value }))} /></label>
                  <label className="full"><span>{t.url}</span><input value={composer.href || ''} onChange={(event) => setComposer((current) => ({ ...current, href: event.target.value }))} /></label>
                  <label className="full"><span>Emoji</span><input value={composer.visual || '🎮'} onChange={(event) => setComposer((current) => ({ ...current, visual: event.target.value }))} /></label>
                </>
              ) : (
                <>
                  <label className="full"><span>{t.labelTitle}</span><input value={composer.title || ''} onChange={(event) => setComposer((current) => ({ ...current, title: event.target.value }))} /></label>
                  <label className="full"><span>{t.type}</span>
                    <select value={composer.section === 'game' ? 'game' : composer.type || 'text'} onChange={(event) => {
                      const nextType = event.target.value;
                      const nextSection = getSectionForType(nextType);
                      setComposer((current) => ({
                        ...getDefaultItemBySection(nextSection),
                        ...current,
                        section: nextSection,
                        type: nextType,
                        title: current.title || '',
                        text: current.text || '',
                        url: current.url || '',
                        visible: current.visible !== false,
                      }));
                    }}>
                      {composerTypeOptions.map((option) => (
                        <option key={option.value} value={option.value}>{option.label[lang]}</option>
                      ))}
                    </select>
                  </label>
                  <label className="full"><span>{t.text}</span><textarea rows={4} value={composer.text || ''} onChange={(event) => setComposer((current) => ({ ...current, text: event.target.value }))} /></label>
                  <label className="full"><span>{t.url}</span><input value={composer.url || ''} onChange={(event) => setComposer((current) => ({ ...current, url: event.target.value }))} /></label>
                  <label className="full upload-label"><span>{t.upload}</span>
                    <input type="file" multiple accept={composer.section === 'video' ? 'video/*' : composer.section === 'listening' ? 'audio/*' : 'image/*'} onClick={armFilePickerGuard} onChange={async (event) => {
                      const selectedFiles = Array.from(event.target.files || []);
                      if (!selectedFiles.length) return;
                      try {
                        const results = await uploadLocalMediaBatchToR2(selectedFiles, composer.title || selectedFiles[0].name, composer.section);
                        const primary = results[0] || null;
                        setComposer((current) => ({
                          ...current,
                          batchItems: results.map((result, index) => ({
                            id: `${result.key || index}-${Date.now()}`,
                            title: result?.title || selectedFiles[index]?.name || `Image ${index + 1}`,
                            url: result?.url || '',
                          })),
                          url: primary?.url || current.url,
                          type: primary?.type || current.type,
                          title: current.title || primary?.title || selectedFiles[0]?.name || 'family-upload',
                        }));
                        event.target.value = '';
                      } catch (error) {
                        console.error('R2 upload failed', error);
                        window.alert(error.message || 'Upload failed');
                      }
                    }} />
                  </label>

                  {(composer.batchItems || []).length > 0 && (
                    <div className="full" style={{ display: 'grid', gap: '10px', marginTop: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <span style={{ fontSize: '12px', color: '#5b6475', fontWeight: 700 }}>已上传预览（按顺序显示）</span>
                        <span style={{ fontSize: '11px', color: '#64748b', background: '#eef2ff', padding: '3px 8px', borderRadius: '999px' }}>拖拽可排序</span>
                      </div>
                      <div style={{ display: 'grid', gap: '8px' }}>
                        {(composer.batchItems || []).map((item, index) => (
                          <div
                            key={item.id || `${item.url || index}-${index}`}
                            draggable
                            onDragStart={() => setDraggedBatchItemIndex(index)}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={() => {
                              if (draggedBatchItemIndex === null || draggedBatchItemIndex === index) return;
                              setComposer((current) => ({
                                ...current,
                                batchItems: moveBatchItem(current.batchItems || [], draggedBatchItemIndex, index),
                              }));
                              setDraggedBatchItemIndex(null);
                            }}
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', border: '1px solid #dbeafe', borderRadius: '12px', padding: '8px 10px', background: draggedBatchItemIndex === index ? '#e0f2fe' : '#f8fafc', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)' }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                              <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'linear-gradient(135deg, #2563eb, #60a5fa)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 700 }}>{index + 1}</div>
                              <img src={item.url} alt={item.title || `image-${index + 1}`} style={{ width: '56px', height: '56px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #dbeafe' }} />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontWeight: 700, fontSize: '12px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{item.title || `Image ${index + 1}`}</div>
                                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>第 {index + 1} 张 · 拖动调整顺序</div>
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                              <button type="button" className="inline-action" onClick={() => setComposer((current) => ({ ...current, batchItems: reorderBatchItems(current.batchItems || [], index, -1) }))} disabled={index === 0}>↑</button>
                              <button type="button" className="inline-action" onClick={() => setComposer((current) => ({ ...current, batchItems: reorderBatchItems(current.batchItems || [], index, 1) }))} disabled={index === (composer.batchItems || []).length - 1}>↓</button>
                              <button type="button" className="inline-action danger" onClick={() => setComposer((current) => ({ ...current, batchItems: removeBatchItem(current.batchItems || [], index) }))}>删除</button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="editor-actions">
              <button type="button" className="qa-submit-btn" onClick={handleSaveComposer}>{t.save}</button>
              <button type="button" className="qa-cancel-btn" onClick={() => setComposerOpen(false)}>{t.cancel}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

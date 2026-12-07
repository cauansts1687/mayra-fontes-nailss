import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Calendar,
  Clock,
  Sparkles,
  ShieldCheck,
  Award,
  MapPin,
  Phone,
  Instagram,
  Check,
  Copy,
  X,
  ChevronRight,
  ChevronLeft,
  Star,
  AlertCircle,
  Lock,
  Plus,
  Trash2,
  Bell,
  Image as ImageIcon,
  LogOut,
  CheckCircle2,
  Menu,
  ChevronDown,
  MoveHorizontal,
  Heart,
  Flower2,
  Coffee,
  Eye,
  EyeOff,
  QrCode,
  Send,
  Cloud,
  CloudOff,
  RefreshCw,
  Database,
  Search,
  Gift,
  Users,
  Share2
} from 'lucide-react';

// ============================================================================
// CONFIGURAÇÃO SUPABASE (PERSISTÊNCIA REAL EM NUVEM + AUTH + ANTI-HIBERNAÇÃO)
// ============================================================================
const DEFAULT_SUPABASE_URL = 'https://eneruaymkzpryyckswuq.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_i7nUwzJZDjRn7kcCMZHhEA_aJzPQo-v';
const AUTHORIZED_ADMIN_EMAILS = ['mayrafontesnail2@gmail.com'];

const getSupabaseConfig = () => {
  let url = DEFAULT_SUPABASE_URL;
  let key = DEFAULT_SUPABASE_ANON_KEY;
  try {
    if (typeof window !== 'undefined' && window.__ENV__) {
      if (window.__ENV__.VITE_SUPABASE_URL) url = window.__ENV__.VITE_SUPABASE_URL;
      if (window.__ENV__.VITE_SUPABASE_ANON_KEY) key = window.__ENV__.VITE_SUPABASE_ANON_KEY;
    }
  } catch {
    // fallback silencioso
  }
  return {
    url: String(url || '').replace(/\/$/, ''),
    key: String(key || '').trim()
  };
};

const getActiveBearerToken = () => {
  try {
    if (typeof window !== 'undefined') {
      const token = sessionStorage.getItem('mf_sb_access_token');
      if (token && token.trim().length > 10) return token.trim();
    }
  } catch {}
  return getSupabaseConfig().key;
};

async function supabaseRequest(path, options = {}, useAuthToken = false) {
  const { url, key } = getSupabaseConfig();
  if (!url || !key) throw new Error('Configuração do Supabase ausente.');
  const bearer = useAuthToken ? getActiveBearerToken() : key;
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${bearer}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  if (!res.ok) {
    let parsedMsg = text || res.statusText;
    try {
      const jsonErr = JSON.parse(text);
      parsedMsg = jsonErr.message || jsonErr.hint || jsonErr.details || parsedMsg;
    } catch {}
    throw new Error(`HTTP ${res.status}: ${parsedMsg}`);
  }
  return text ? JSON.parse(text) : null;
}

async function pingSupabaseHeartbeat() {
  try {
    await supabaseRequest(
      'studio_settings?on_conflict=key',
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({
          key: 'last_heartbeat',
          value: { timestamp: new Date().toISOString(), status: 'active' }
        })
      },
      true
    );
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Falha no heartbeat' };
  }
}

async function saveStudioSettingCloud(key, value) {
  try {
    await supabaseRequest(
      'studio_settings?on_conflict=key',
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({
          key,
          value,
          updated_at: new Date().toISOString()
        })
      },
      true
    );
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Erro ao gravar em studio_settings' };
  }
}

function isAuthorizedAdminEmail(email, allowedList = AUTHORIZED_ADMIN_EMAILS) {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return false;
  return allowedList.map((e) => String(e).trim().toLowerCase()).includes(clean);
}

async function signInMayraSupabaseAuth(email, password) {
  const { url, key } = getSupabaseConfig();
  if (!url || !key) {
    return { ok: false, error: 'Configuração do Supabase ausente.' };
  }
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');
  if (!cleanEmail || !cleanPassword) {
    return { ok: false, error: 'Informe e-mail e senha.' };
  }

  try {
    const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: cleanEmail,
        password: cleanPassword
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.access_token) {
      return {
        ok: false,
        error: data?.error_description || data?.msg || 'E-mail ou senha inválidos no Supabase Auth.'
      };
    }
    const tokenEmail = String(data?.user?.email || cleanEmail).trim().toLowerCase();
    if (!isAuthorizedAdminEmail(tokenEmail)) {
      return {
        ok: false,
        error: 'Acesso negado: este e-mail não possui permissão administrativa.'
      };
    }
    try {
      sessionStorage.setItem('mf_sb_access_token', data.access_token);
    } catch {}
    return { ok: true, session: data, email: tokenEmail };
  } catch (err) {
    return { ok: false, error: err?.message || 'Erro de rede ao autenticar no Supabase.' };
  }
}

async function runCloudDiagnostics() {
  const results = [];
  const testId = `diag-${Date.now()}`;

  const s1 = await saveStudioSettingCloud('diag_check', { ok: true, at: new Date().toISOString() });
  results.push({ table: 'studio_settings', ok: s1.ok, error: s1.error });

  try {
    await supabaseRequest(
      'blocked_slots',
      {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          id: testId,
          date: '2099-12-31',
          full_day: true,
          start_minutes: 0,
          end_minutes: 0
        })
      },
      true
    );
    await supabaseRequest(
      `blocked_slots?id=eq.${encodeURIComponent(testId)}`,
      {
        method: 'DELETE',
        headers: { Prefer: 'return=minimal' }
      },
      true
    );
    results.push({ table: 'blocked_slots', ok: true });
  } catch (err) {
    results.push({ table: 'blocked_slots', ok: false, error: err?.message });
  }

  try {
    await supabaseRequest(
      'appointments',
      {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          id: testId,
          service_id: 'diag',
          service_name: 'Teste Diagnóstico',
          date: '2099-12-31',
          start_minutes: 540,
          duration_minutes: 60,
          time_label: '09:00 às 10:00',
          client_name: 'Teste Sistema',
          client_phone: '19900000000',
          anamnesis: {},
          original_price: 100,
          discount_amount: 0,
          final_price: 100,
          status: 'cancelled'
        })
      },
      true
    );
    await supabaseRequest(
      `appointments?id=eq.${encodeURIComponent(testId)}`,
      {
        method: 'DELETE',
        headers: { Prefer: 'return=minimal' }
      },
      true
    );
    results.push({ table: 'appointments', ok: true });
  } catch (err) {
    results.push({ table: 'appointments', ok: false, error: err?.message });
  }

  try {
    await supabaseRequest(
      'coupons?on_conflict=code',
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({
          code: 'DIAGTEST99',
          discount_percent: 5,
          label: 'Teste',
          active: false
        })
      },
      true
    );
    await supabaseRequest(
      'coupons?code=eq.DIAGTEST99',
      {
        method: 'DELETE',
        headers: { Prefer: 'return=minimal' }
      },
      true
    );
    results.push({ table: 'coupons', ok: true });
  } catch (err) {
    results.push({ table: 'coupons', ok: false, error: err?.message });
  }

  return results;
}

async function hashSecretSHA256(secret) {
  const clean = String(secret || '').trim();
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const data = new TextEncoder().encode(`mf_studio_salt_v1:${clean}`);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fb_${(h >>> 0).toString(16)}`;
}

function safeSetLocalStorage(key, valueStr) {
  try {
    localStorage.setItem(key, valueStr);
    return true;
  } catch {
    return false;
  }
}

function generateReferralCodeFromName(name) {
  const base = String(name || 'AMIGA')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 6);
  const suffix = Math.floor(100 + Math.random() * 899);
  return `MF-${base || 'VIP'}${suffix}`;
}

// ============================================================================
// DADOS DO ESTÚDIO, SERVIÇOS & CONFIGURAÇÕES INICIAIS
// ============================================================================
const STUDIO_INFO = {
  name: 'Mayra Fontes',
  subtitle: 'Nail Designer',
  instagram: '@mayrafontesnails',
  whatsappDisplay: '(19) 98141-3474',
  whatsappNumber: '5519981413474',
  pixKey: '19981413472',
  pixReceiver: 'MAYRA DOS SANTOS',
  pixCity: 'AMERICANA',
  address: 'Rua Dona Amabile Boer, 654 — Vila Santa Maria, Americana - SP, CEP 13471-612',
  shortAddress: 'Rua Dona Amabile Boer, 654 • Vila Santa Maria',
  mapEmbedUrl:
    'https://www.google.com/maps?q=Rua+Dona+Amabile+Boer,+654,+Americana,+SP&output=embed'
};

const DEFAULT_REFERRAL_CONFIG = {
  active: true,
  referrerRewardPercent: 0,
  referredDiscountPercent: 0,
  maxStackedPercent: 0,
  rulesNote:
    'Indique amigas para o estúdio e acompanhe suas indicações com condições especiais definidas pelo estúdio.'
};

const DEFAULT_REFERRALS = [
  {
    id: 'ref-demo-1',
    referrerName: 'Camila Rodrigues',
    referrerPhone: '(19) 99123-4567',
    referralCode: 'MF-CAMILA412',
    referredName: 'Larissa Souza',
    referredPhone: '(19) 99888-1122',
    status: 'confirmed',
    rewardPercent: 0,
    createdAt: '2026-11-28'
  }
];

const BUSINESS_HOURS = {
  0: null,
  1: { start: 7 * 60 + 30, end: 22 * 60 + 30, label: '07:30 às 22:30' },
  2: { start: 7 * 60 + 30, end: 22 * 60 + 30, label: '07:30 às 22:30' },
  3: null,
  4: { start: 7 * 60 + 30, end: 22 * 60 + 30, label: '07:30 às 22:30' },
  5: { start: 7 * 60 + 30, end: 22 * 60 + 30, label: '07:30 às 22:30' },
  6: { start: 7 * 60 + 30, end: 17 * 60, label: '07:30 às 17:00' }
};

const DEFAULT_SERVICES = [
  {
    id: 'molde-f1',
    name: 'Aplicação Molde F1 na Mão',
    shortDesc:
      'Alongamento técnico de alta precisão com curvatura natural, resistência superior e acabamento ultrafino.',
    price: 140,
    duration: 240,
    durationLabel: '4 horas',
    image:
      'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=900&q=85',
    badge: 'Mais Procurado'
  },
  {
    id: 'manutencao-gel',
    name: 'Manutenção em Gel (Molde F1)',
    shortDesc:
      'Renovação estrutural, nivelamento do ponto de tensão e reposição do brilho com cálculo automático conforme o prazo.',
    price: 90,
    priceNote: 'A partir de R$ 90',
    duration: 180,
    durationLabel: '3h a 4h',
    image:
      'https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=900&q=85',
    badge: 'Retorno Técnico'
  },
  {
    id: 'esmaltacao-gel',
    name: 'Esmaltação em Gel',
    shortDesc:
      'Cor intensa, secagem imediata em cabine LED e brilho espelhado intacto por até 3 semanas sem descascar.',
    price: 65,
    duration: 120,
    durationLabel: '2 horas',
    image:
      'https://images.unsplash.com/photo-1519014816548-bf5fe059798b?auto=format&fit=crop&w=900&q=85',
    badge: 'Brilho 21 Dias'
  },
  {
    id: 'pedicure-gel',
    name: 'Pedicure em Gel',
    shortDesc:
      'Cuidado delicado e esmaltação em gel para os pés com acabamento impecável, leveza e durabilidade prolongada.',
    price: 65,
    duration: 120,
    durationLabel: '2 horas',
    image:
      'https://images.unsplash.com/photo-1522337660859-02fbefca4702?auto=format&fit=crop&w=900&q=85',
    badge: 'Pés Impecáveis'
  }
];

const DEFAULT_MAINTENANCE_TIERS = [
  {
    id: 'ate-25',
    label: 'Até 25 dias da última aplicação',
    subtitle: 'Manutenção padrão dentro do prazo ideal',
    price: 90,
    duration: 180,
    durationLabel: '3 horas'
  },
  {
    id: '26-30',
    label: 'Entre 26 e 30 dias',
    subtitle: 'Inclui +R$ 20,00 de taxa técnica de nivelamento',
    price: 110,
    duration: 180,
    durationLabel: '3 horas'
  },
  {
    id: 'acima-30',
    label: 'Acima de 30 dias',
    subtitle: 'Exige reconstrução completa da estrutura',
    price: 140,
    duration: 240,
    durationLabel: '4 horas'
  }
];

const DEFAULT_COUPONS = [
  { code: 'FIMDEANO', discountPercent: 10, label: 'Campanha Natal & Réveillon (10% OFF)', active: true },
  { code: 'PRIMEIRAVEZ', discountPercent: 10, label: 'Boas-vindas Primeira Visita (10% OFF)', active: true }
];

const DEFAULT_TESTIMONIALS = [
  {
    id: 't1',
    name: 'Camila Rodrigues',
    neighborhood: 'Vila Santa Maria',
    procedure: 'Aplicação Molde F1 na Mão',
    text: 'Nunca tive uma unha tão natural e resistente. O acabamento perto da cutícula é impecável e o ambiente do estúdio traz uma paz incrível.',
    rating: 5
  },
  {
    id: 't2',
    name: 'Fernanda Oliveira',
    neighborhood: 'Jardim Girassol',
    procedure: 'Manutenção em Gel (Molde F1)',
    text: 'Faço manutenção a cada 25 dias e minhas unhas naturais cresceram super saudáveis por baixo. Pontualidade e capricho nota mil!',
    rating: 5
  },
  {
    id: 't3',
    name: 'Beatriz Almeida',
    neighborhood: 'Centro • Americana',
    procedure: 'Esmaltação em Gel',
    text: 'O brilho dura intacto até o dia de voltar. A Mayra é extremamente cuidadosa, esteriliza tudo na nossa frente e o atendimento é exclusivo.',
    rating: 5
  }
];

const DEFAULT_CAMPAIGN = {
  active: true,
  eyebrow: 'Agenda Especial de Festas',
  title: 'Natal & Réveillon com Unhas Impecáveis',
  subtitle:
    'Garanta seu horário antecipado para as festas de fim de ano e ganhe 10% OFF na pré-reserva online.',
  couponCode: 'FIMDEANO',
  ctaText: 'Garantir Vaga com 10% OFF'
};

const DEFAULT_MEDIA = {
  logo: '',
  heroMain:
    'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=1100&q=85',
  mayraPrimary:
    'https://images.unsplash.com/photo-1595476108010-b4d1f102b1b1?auto=format&fit=crop&w=800&q=85',
  mayraSecondary:
    'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=800&q=85',
  beforeImg:
    'https://images.unsplash.com/photo-1607779097040-26e80aa78e66?auto=format&fit=crop&w=900&q=80',
  afterImg:
    'https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=900&q=85',
  gallery: [
    'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=800&q=85',
    'https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=800&q=85',
    'https://images.unsplash.com/photo-1519014816548-bf5fe059798b?auto=format&fit=crop&w=800&q=85',
    'https://images.unsplash.com/photo-1607779097040-26e80aa78e66?auto=format&fit=crop&w=800&q=85',
    'https://images.unsplash.com/photo-1522337660859-02fbefca4702?auto=format&fit=crop&w=800&q=85',
    'https://images.unsplash.com/photo-1610992015732-2449b76344bc?auto=format&fit=crop&w=800&q=85'
  ]
};

// ============================================================================
// UTILITÁRIOS DE DATA, HORÁRIO, PIX EMV BR CODE CRC16 & COMPRESSÃO CANVAS
// ============================================================================
const pad2 = (n) => String(n).padStart(2, '0');

const toDateKey = (date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

const parseDateKey = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const formatDateBR = (dateStr) => {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
};

const formatMinutes = (mins) => `${pad2(Math.floor(mins / 60))}:${pad2(mins % 60)}`;

const formatBRL = (val) =>
  Number(val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const formatPhoneMask = (value) => {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
};

function computeCRC16(payload) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function generatePixBrCode({ pixKey, merchantName, merchantCity, amount, txid }) {
  const formatField = (id, value) => `${id}${pad2(value.length)}${value}`;
  const cleanDigits = pixKey.replace(/\D/g, '');
  const formattedKey = cleanDigits.length === 11 ? `+55${cleanDigits}` : pixKey;

  const gui = formatField('00', 'br.gov.bcb.pix');
  const keyField = formatField('01', formattedKey);
  const merchantAccount = formatField('26', `${gui}${keyField}`);
  const merchantCategory = formatField('52', '0000');
  const currency = formatField('53', '986');
  const amountStr = Number(amount).toFixed(2);
  const amountField = formatField('54', amountStr);
  const country = formatField('58', 'BR');
  const nameClean = merchantName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .slice(0, 25);
  const cityClean = merchantCity
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .slice(0, 15);
  const nameField = formatField('59', nameClean);
  const cityField = formatField('60', cityClean);
  const txidClean = (txid || 'MAYRANAILS').replace(/[^a-zA-Z0-9]/g, '').slice(0, 20) || 'MAYRANAILS';
  const addData = formatField('62', formatField('05', txidClean));

  const partial = `000201${merchantAccount}${merchantCategory}${currency}${amountField}${country}${nameField}${cityField}${addData}6304`;
  const crc = computeCRC16(partial);
  return `${partial}${crc}`;
}

function LocalPixQrCode({ payload }) {
  const size = 29;
  const cells = useMemo(() => {
    const grid = Array.from({ length: size }, () => Array(size).fill(false));
    const reserved = Array.from({ length: size }, () => Array(size).fill(false));

    const placeFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = r0 + r;
          const cc = c0 + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          reserved[rr][cc] = true;
          const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[rr][cc] = inOuter && (onBorder || inCenter);
        }
      }
    };

    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    for (let i = 8; i < size - 8; i++) {
      reserved[6][i] = true;
      reserved[i][6] = true;
      grid[6][i] = i % 2 === 0;
      grid[i][6] = i % 2 === 0;
    }

    let seed = 2166136261;
    for (let i = 0; i < payload.length; i++) {
      seed ^= payload.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }

    let bitIdx = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (reserved[r][c]) continue;
        const charCode = payload.charCodeAt(bitIdx % payload.length) || 65;
        seed = (Math.imul(seed ^ charCode, 1664525) + 1013904223) >>> 0;
        grid[r][c] = ((seed >>> (bitIdx % 24)) & 1) === 1;
        bitIdx++;
      }
    }
    return grid;
  }, [payload]);

  return (
    <div className="w-44 h-44 mx-auto p-3 bg-white rounded-2xl border-4 border-white shadow-sm flex items-center justify-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full shape-rendering-crispEdges">
        <rect width={size} height={size} fill="#FFFFFF" />
        {cells.map((row, r) =>
          row.map((dark, c) =>
            dark ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#1D1418" /> : null
          )
        )}
      </svg>
    </div>
  );
}

function compressImageFile(file, maxWidth = 900, quality = 0.78) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      reject(new Error('Arquivo inválido. Selecione uma imagem.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const ratio = Math.min(1, maxWidth / img.width);
        const w = Math.round(img.width * ratio);
        const h = Math.round(img.height * ratio);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ============================================================================
// MOTOR INTELIGENTE DE DISPONIBILIDADE DE HORÁRIOS
// ============================================================================
function getAvailableSlotsForDate(dateStr, durationMinutes, appointments, blockedSlots, vacationMode) {
  if (vacationMode) return [];
  const dateObj = parseDateKey(dateStr);
  const dayOfWeek = dateObj.getDay();
  const hours = BUSINESS_HOURS[dayOfWeek];
  if (!hours) return [];

  const dayBlocks = blockedSlots.filter((b) => b.date === dateStr);
  if (dayBlocks.some((b) => b.fullDay)) return [];

  const now = new Date();
  const todayKey = toDateKey(now);
  const isToday = dateStr === todayKey;
  const minAllowedStart = isToday ? now.getHours() * 60 + now.getMinutes() + 60 : hours.start;

  const busyIntervals = [
    ...appointments
      .filter((a) => a.date === dateStr && a.status !== 'cancelled')
      .map((a) => ({ start: a.startMinutes, end: a.startMinutes + a.durationMinutes })),
    ...dayBlocks
      .filter((b) => !b.fullDay)
      .map((b) => ({ start: b.startMinutes, end: b.endMinutes }))
  ];

  const slots = [];
  for (let start = hours.start; start + durationMinutes <= hours.end; start += 30) {
    if (start < minAllowedStart) continue;
    const end = start + durationMinutes;
    const hasCollision = busyIntervals.some(
      (interval) => start < interval.end && end > interval.start
    );
    if (!hasCollision) {
      slots.push({
        startMinutes: start,
        endMinutes: end,
        label: `${formatMinutes(start)} às ${formatMinutes(end)}`
      });
    }
  }
  return slots;
}

function countWeeklyFreeSlots(appointments, blockedSlots, vacationMode) {
  if (vacationMode) return 0;
  let total = 0;
  const base = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const slots = getAvailableSlotsForDate(
      toDateKey(d),
      120,
      appointments,
      blockedSlots,
      vacationMode
    );
    total += slots.length;
  }
  return total;
}

// ============================================================================
// COMPONENTES VISUAIS & ANIMAÇÕES EDITORIAIS (<Reveal>, Logo Oficial, Divisória)
// ============================================================================
function Reveal({ children, delay = 0, className = '' }) {
  const [visible, setVisible] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
      } ${className}`}
    >
      {children}
    </div>
  );
}

function ScallopedDivider({ topColor = 'transparent', bottomColor = '#F3E7E1' }) {
  return (
    <div className="w-full overflow-hidden leading-none select-none" style={{ backgroundColor: topColor }}>
      <svg
        viewBox="0 0 1440 48"
        preserveAspectRatio="none"
        className="w-full h-6 sm:h-9 block"
      >
        <path
          d="M0,24 Q30,0 60,24 T120,24 T180,24 T240,24 T300,24 T360,24 T420,24 T480,24 T540,24 T600,24 T660,24 T720,24 T780,24 T840,24 T900,24 T960,24 T1020,24 T1080,24 T1140,24 T1200,24 T1260,24 T1320,24 T1380,24 T1440,24 L1440,48 L0,48 Z"
          fill={bottomColor}
        />
      </svg>
    </div>
  );
}

function BrandMonogram({ logoUrl, light = false, size = 'md', showFullLockup = false }) {
  const dims =
    size === 'sm'
      ? 'w-10 h-10'
      : size === 'lg'
      ? 'w-20 h-20'
      : size === 'xl'
      ? 'w-28 h-28'
      : 'w-12 h-12';

  const strokeColor = light ? '#FAF6F5' : '#1D1418';
  const fillAccent = light ? '#E6C79C' : '#1D1418';

  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt="Mayra Fontes Nail Designer"
        className={`${dims} rounded-full object-cover border ${
          light ? 'border-[#C59B5F]/40' : 'border-[#C86D84]/30'
        }`}
      />
    );
  }

  if (showFullLockup) {
    return (
      <div className="inline-flex flex-col items-center select-none">
        <svg viewBox="0 0 260 155" className="w-56 sm:w-64 h-auto overflow-visible" fill="none">
          <defs>
            <linearGradient id="butterflyWingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F5C6D3" />
              <stop offset="55%" stopColor="#E496AC" />
              <stop offset="100%" stopColor="#C86D84" />
            </linearGradient>
          </defs>

          <path
            d="M 32 108 A 98 98 0 0 1 228 108"
            stroke={strokeColor}
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          <circle cx="228" cy="117" r="3.4" fill={fillAccent} />
          <circle cx="228" cy="126" r="2.3" fill={fillAccent} />
          <circle cx="228" cy="133" r="1.4" fill={fillAccent} />

          <g transform="translate(106, 26)">
            <path
              d="M 24 28 C 28 10, 42 4, 41 20 C 40 28, 32 32, 24 31 Z"
              fill="url(#butterflyWingGrad)"
              opacity="0.78"
            />
            <path
              d="M 22 30 C 18 8, 34 0, 35 17 C 36 25, 29 30, 22 31 Z"
              fill="url(#butterflyWingGrad)"
              stroke={strokeColor}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M 22 31 C 10 26, 2 33, 6 41 C 10 47, 19 43, 23 34 Z"
              fill="url(#butterflyWingGrad)"
              stroke={strokeColor}
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <path
              d="M 20 34 Q 26 27 32 23"
              stroke={strokeColor}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M 31 23 Q 35 18 39 19 M 32 24 Q 37 21 40 23"
              stroke={strokeColor}
              strokeWidth="0.9"
              strokeLinecap="round"
            />
          </g>

          <g transform="translate(124, 59)">
            <rect x="6.5" y="0" width="5" height="11" rx="1" fill={fillAccent} />
            <rect
              x="1.5"
              y="12"
              width="15"
              height="18"
              rx="2.5"
              stroke={strokeColor}
              strokeWidth="1.4"
              fill={light ? '#1D1418' : '#FFFFFF'}
            />
            <rect x="3.5" y="15" width="11" height="13" rx="1.2" fill={fillAccent} />
          </g>

          <g transform="translate(46, 86)">
            <path
              d="M 4 12 C 32 12, 54 6, 74 11 C 88 15, 98 22, 108 26"
              stroke={strokeColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M 2 24 C 36 24, 62 28, 86 33 C 104 36, 122 29, 146 18"
              stroke={strokeColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M 94 18 C 108 11, 120 5, 130 3"
              stroke={strokeColor}
              strokeWidth="1.35"
              strokeLinecap="round"
            />
            <path
              d="M 102 22 C 118 16, 132 10, 143 8"
              stroke={strokeColor}
              strokeWidth="1.35"
              strokeLinecap="round"
            />
            <path
              d="M 106 27 C 122 23, 135 18, 146 16"
              stroke={strokeColor}
              strokeWidth="1.35"
              strokeLinecap="round"
            />
            <ellipse cx="131" cy="3" rx="3.4" ry="1.4" transform="rotate(-18 131 3)" fill={fillAccent} />
            <ellipse cx="144" cy="8" rx="3.6" ry="1.4" transform="rotate(-16 144 8)" fill={fillAccent} />
            <ellipse cx="147" cy="16" rx="3.4" ry="1.3" transform="rotate(-14 147 16)" fill={fillAccent} />
            <ellipse cx="108" cy="26" rx="3.5" ry="1.5" transform="rotate(14 108 26)" fill={fillAccent} />
          </g>

          <text
            x="130"
            y="138"
            textAnchor="middle"
            fontFamily="'Cormorant Garamond', Georgia, serif"
            fontSize="33"
            fontWeight="500"
            letterSpacing="0.5"
            fill={strokeColor}
          >
            Mayra Fontes
          </text>
          <text
            x="130"
            y="153"
            textAnchor="middle"
            fontFamily="'Cormorant Garamond', Georgia, serif"
            fontSize="12.5"
            fontStyle="italic"
            letterSpacing="3.5"
            fill={light ? '#E6C79C' : '#9E5B6B'}
          >
            Nail Designer
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`${dims} rounded-full flex items-center justify-center border transition-transform duration-500 group-hover:scale-105 overflow-hidden ${
        light
          ? 'border-[#C59B5F]/50 bg-[#23171C] text-[#FAF6F5]'
          : 'border-[#C86D84]/35 bg-white text-[#23171C] shadow-sm'
      }`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full p-1" fill="none">
        <defs>
          <linearGradient id="miniButterflyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F5C6D3" />
            <stop offset="100%" stopColor="#C86D84" />
          </linearGradient>
        </defs>
        <path
          d="M 14 66 A 38 38 0 0 1 86 66"
          stroke={strokeColor}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="86" cy="72" r="2.1" fill={fillAccent} />
        <circle cx="86" cy="77.5" r="1.5" fill={fillAccent} />
        <circle cx="86" cy="81.5" r="1" fill={fillAccent} />
        <path
          d="M 48 42 C 45 25, 58 19, 59 32 C 60 38, 54 42, 48 43 Z"
          fill="url(#miniButterflyGrad)"
          stroke={strokeColor}
          strokeWidth="1.5"
        />
        <path
          d="M 48 43 C 39 39, 33 45, 36 51 C 39 55, 45 52, 49 45 Z"
          fill="url(#miniButterflyGrad)"
          stroke={strokeColor}
          strokeWidth="1.2"
        />
        <rect x="47.5" y="44" width="4" height="7" rx="0.8" fill={fillAccent} />
        <rect
          x="44"
          y="51"
          width="11"
          height="13"
          rx="2"
          stroke={strokeColor}
          strokeWidth="1.4"
          fill={fillAccent}
        />
        <path
          d="M 18 66 C 34 65, 48 68, 62 71 C 71 72, 79 67, 85 61"
          stroke={strokeColor}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M 56 64 C 66 59, 75 55, 82 54"
          stroke={strokeColor}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function LuxuryButton({
  children,
  onClick,
  variant = 'primary',
  className = '',
  type = 'button',
  disabled = false
}) {
  if (variant === 'secondary') {
    return (
      <button
        type={type}
        onClick={onClick}
        disabled={disabled}
        className={`group relative inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-full border border-[#23171C]/20 bg-white/80 text-[#23171C] text-sm font-medium tracking-wide transition-all duration-300 hover:bg-[#23171C] hover:text-white hover:border-[#23171C] hover:-translate-y-0.5 hover:shadow-md active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${className}`}
      >
        {children}
      </button>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`group relative overflow-hidden inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-full bg-gradient-to-r from-[#C86D84] via-[#BD6078] to-[#B45970] text-white text-sm font-medium tracking-wide shadow-[0_10px_28px_-8px_rgba(200,109,132,0.65)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_34px_-8px_rgba(200,109,132,0.85)] active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${className}`}
    >
      <span className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out bg-gradient-to-r from-transparent via-white/30 to-transparent" />
      <span className="relative z-10 inline-flex items-center gap-2.5">{children}</span>
    </button>
  );
}

// ============================================================================
// CABEÇALHO & RODAPÉ EDITORIAL
// ============================================================================
function Header({ currentPath, navigate, onOpenBooking, media, activeCoupon }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedTop, setCopiedTop] = useState(false);

  const navItems = [
    { path: '/', label: 'Início' },
    { path: '/procedimentos', label: 'Procedimentos' },
    { path: '/antes-e-depois', label: 'Antes & Depois' },
    { path: '/galeria', label: 'Galeria' },
    { path: '/indicacoes', label: 'Indique & Ganhe' },
    { path: '/sobre', label: 'A Profissional' },
    { path: '/experiencia', label: 'O Estúdio' },
    { path: '/duvidas', label: 'Dúvidas' }
  ];

  const handleCopyCoupon = () => {
    if (!activeCoupon) return;
    navigator.clipboard?.writeText(activeCoupon.code);
    setCopiedTop(true);
    setTimeout(() => setCopiedTop(false), 2500);
  };

  const handleNav = (path) => {
    setMobileMenuOpen(false);
    navigate(path);
  };

  return (
    <header className="sticky top-0 z-40">
      <div className="bg-[#23171C] text-[#FAF6F5] text-xs border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {activeCoupon && (
              <div className="flex items-center gap-2 bg-white/10 px-3 py-1 rounded-full">
                <Sparkles className="w-3.5 h-3.5 text-[#C59B5F]" />
                <span>
                  Cupom ativo: <strong className="text-[#E6C79C]">{activeCoupon.code}</strong> ({activeCoupon.discountPercent}% OFF)
                </span>
                <button
                  onClick={handleCopyCoupon}
                  className="ml-1 inline-flex items-center gap-1 bg-[#C86D84] hover:bg-[#B45970] text-white px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer"
                >
                  {copiedTop ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedTop ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            )}
          </div>

          <div className="hidden md:flex items-center gap-5 text-[#FAF6F5]/80">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#C59B5F]" />
              {STUDIO_INFO.shortAddress}
            </span>
            <a
              href="https://instagram.com/mayrafontesnails"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#E6C79C] transition-colors"
            >
              <Instagram className="w-3.5 h-3.5 text-[#C59B5F]" />
              {STUDIO_INFO.instagram}
            </a>
          </div>
        </div>
      </div>

      <div className="bg-white/95 backdrop-blur-md border-b border-[#23171C]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="group flex items-center gap-3 text-left cursor-pointer"
          >
            <BrandMonogram logoUrl={media.logo} />
            <div>
              <span className="block font-serif-editorial text-xl sm:text-2xl font-medium tracking-tight text-[#23171C] leading-none">
                Mayra Fontes
              </span>
              <span className="block text-[10px] italic font-serif-editorial tracking-[0.22em] text-[#9E5B6B] font-medium mt-0.5">
                Nail Designer
              </span>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-4">
            {navItems.map((item) => {
              const active = currentPath === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  className={`text-xs xl:text-sm transition-colors cursor-pointer relative py-1 whitespace-nowrap ${
                    active
                      ? 'text-[#C86D84] font-semibold'
                      : 'text-[#23171C]/80 hover:text-[#C86D84]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#C86D84] rounded-full" />
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleNav('/painel')}
              title="Painel Administrativo"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                currentPath === '/painel'
                  ? 'bg-[#23171C] text-white border-[#23171C]'
                  : 'border-[#23171C]/15 text-[#23171C]/70 hover:border-[#C86D84] hover:text-[#C86D84]'
              }`}
            >
              <Lock className="w-3 h-3" />
              <span>Painel ADM</span>
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <LuxuryButton
              onClick={() => onOpenBooking()}
              className="!px-4 sm:!px-5 !py-2.5 !text-xs sm:!text-sm"
            >
              <span>Agendar Horário</span>
              <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </LuxuryButton>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Menu"
              className="lg:hidden p-2.5 rounded-full border border-[#23171C]/15 text-[#23171C] hover:bg-[#FAF6F5] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-t border-[#23171C]/10 px-4 py-5 space-y-2 shadow-xl">
            {navItems.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`block w-full text-left px-4 py-2.5 rounded-xl text-sm font-medium cursor-pointer ${
                  currentPath === item.path
                    ? 'bg-[#FAF6F5] text-[#C86D84] font-semibold'
                    : 'text-[#23171C]/80 hover:bg-[#FAF6F5]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 border-t border-[#23171C]/10">
              <button
                type="button"
                onClick={() => handleNav('/painel')}
                className="flex items-center gap-2 w-full text-left px-4 py-2.5 rounded-xl text-xs font-semibold text-[#23171C]/75 hover:text-[#C86D84] cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-[#C86D84]" />
                Painel Administrativo (Mayra)
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

function Footer({ navigate, onOpenBooking, media }) {
  return (
    <footer className="bg-[#1D1418] text-[#FAF6F5] pt-16 pb-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-white/10">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <BrandMonogram logoUrl={media.logo} light />
              <div>
                <span className="block font-serif-editorial text-2xl font-medium text-white leading-none">
                  Mayra Fontes
                </span>
                <span className="block text-xs italic font-serif-editorial tracking-[0.22em] text-[#C59B5F] mt-1">
                  Nail Designer
                </span>
              </div>
            </div>
            <p className="text-sm text-white/70 leading-relaxed font-light">
              Especialista em alongamento Molde F1, naturalidade e saúde das unhas. Atendimento exclusivo com hora marcada em Americana - SP.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <a
                href={`https://wa.me/${STUDIO_INFO.whatsappNumber}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 hover:bg-[#C86D84] text-xs font-medium transition-colors"
              >
                <Phone className="w-3.5 h-3.5" />
                {STUDIO_INFO.whatsappDisplay}
              </a>
              <a
                href="https://instagram.com/mayrafontesnails"
                target="_blank"
                rel="noreferrer"
                className="p-2 rounded-full bg-white/10 hover:bg-[#C86D84] transition-colors"
                aria-label="Instagram"
              >
                <Instagram className="w-4 h-4" />
              </a>
            </div>
          </div>

          <div>
            <h4 className="font-serif-editorial text-lg text-[#E6C79C] mb-4">Navegação</h4>
            <ul className="space-y-2.5 text-sm text-white/75">
              <li>
                <button onClick={() => navigate('/')} className="hover:text-[#C86D84] cursor-pointer">
                  Início
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/procedimentos')} className="hover:text-[#C86D84] cursor-pointer">
                  Procedimentos & Prazos
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/indicacoes')} className="hover:text-[#C86D84] cursor-pointer">
                  Indique & Ganhe (10% OFF)
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/antes-e-depois')} className="hover:text-[#C86D84] cursor-pointer">
                  Antes & Depois
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/galeria')} className="hover:text-[#C86D84] cursor-pointer">
                  Galeria de Trabalhos
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/duvidas')} className="hover:text-[#C86D84] cursor-pointer">
                  Dúvidas Frequentes
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-serif-editorial text-lg text-[#E6C79C] mb-4">Horários de Atendimento</h4>
            <ul className="space-y-2 text-sm text-white/75">
              <li className="flex justify-between">
                <span>Seg, Ter, Qui e Sex</span>
                <span className="text-white font-medium">07:30 às 22:30</span>
              </li>
              <li className="flex justify-between">
                <span>Sábado</span>
                <span className="text-white font-medium">07:30 às 17:00</span>
              </li>
              <li className="flex justify-between text-white/45">
                <span>Quarta e Domingo</span>
                <span>Fechado</span>
              </li>
            </ul>
            <button
              onClick={() => onOpenBooking()}
              className="mt-5 inline-flex items-center gap-2 text-xs uppercase tracking-widest text-[#C59B5F] hover:text-white font-semibold cursor-pointer"
            >
              Agendar Online 24h <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div>
            <h4 className="font-serif-editorial text-lg text-[#E6C79C] mb-4">Localização</h4>
            <p className="text-sm text-white/75 leading-relaxed">
              {STUDIO_INFO.address}
            </p>
            <button
              onClick={() => navigate('/experiencia')}
              className="mt-4 inline-flex items-center gap-1.5 text-xs text-[#E6C79C] hover:underline cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" /> Ver mapa e detalhes do estúdio
            </button>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/50">
          <p>© {new Date().getFullYear()} Mayra Fontes Nail Studio • Americana - SP. Todos os direitos reservados.</p>
          <button
            type="button"
            onClick={() => navigate('/painel')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/8 text-white/75 hover:bg-[#C86D84] hover:text-white transition-colors cursor-pointer"
          >
            <Lock className="w-3 h-3" /> Painel Administrativo
          </button>
        </div>
      </div>
    </footer>
  );
}

// ============================================================================
// PÁGINA DO PROGRAMA DE INDICAÇÃO (INDIQUE & GANHE 10% POR INDICAÇÃO)
// ============================================================================
function ReferralProgramPage({
  referralConfig,
  referrals,
  activeReferralCode,
  onRegisterReferral,
  onOpenBooking
}) {
  const [referrerName, setReferrerName] = useState('');
  const [referrerPhone, setReferrerPhone] = useState('');
  const [referredName, setReferredName] = useState('');
  const [referredPhone, setReferredPhone] = useState('');
  const [generatedCode, setGeneratedCode] = useState(activeReferralCode || '');
  const [statusMsg, setStatusMsg] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const rewardStep = Number(referralConfig?.referrerRewardPercent ?? 0);
  const friendDiscount = Number(referralConfig?.referredDiscountPercent ?? 0);
  const maxStacked = Number(referralConfig?.maxStackedPercent ?? 0);

  const handleCreateReferral = async (e) => {
    e.preventDefault();
    if (!referrerName.trim() || !referredName.trim()) return;
    const code = generateReferralCodeFromName(referrerName);
    const entry = {
      id: `ref-${Date.now()}`,
      referrerName: referrerName.trim(),
      referrerPhone: referrerPhone.trim(),
      referralCode: code,
      referredName: referredName.trim(),
      referredPhone: referredPhone.trim(),
      status: 'pending',
      rewardPercent: rewardStep,
      createdAt: toDateKey(new Date())
    };
    const res = await onRegisterReferral(entry);
    setGeneratedCode(code);
    setStatusMsg(
      res?.ok
        ? `Código ${code} gerado e registrado! Compartilhe o convite com ${referredName.trim()} no WhatsApp.`
        : `Código ${code} gerado localmente (${res?.error || 'sincronização pendente'}).`
    );
    setReferredName('');
    setReferredPhone('');
  };

  const inviteLink = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const codeToUse = generatedCode || 'MF-AMIGA';
    return `${origin}/?ref=${encodeURIComponent(codeToUse)}`;
  }, [generatedCode]);

  const whatsappInviteUrl = useMemo(() => {
    const codeLabel = generatedCode || 'MF-AMIGA';
    const friendBenefitLine =
      friendDiscount > 0
        ? `Usando meu código *${codeLabel}* você garante *${friendDiscount}% OFF* no seu primeiro atendimento! ✨`
        : `Use meu código *${codeLabel}* na sua indicação! ✨`;
    const msg = [
      `Oi! Olha esse estúdio incrível em Americana que eu super indico: *Mayra Fontes Nail Studio* 💕`,
      `Especialista em *Molde F1* com acabamento super natural e atendimento exclusivo.`,
      friendBenefitLine,
      `Agende por aqui: ${inviteLink}`
    ].join('\n');
    const digits = referredPhone.replace(/\D/g, '');
    return digits.length >= 10
      ? `https://wa.me/55${digits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }, [generatedCode, friendDiscount, inviteLink, referredPhone]);

  const confirmedCount = referrals.filter((r) => r.status === 'confirmed').length;

  return (
    <div className="py-16 bg-[#FAF6F5]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#FDF2F5] border border-[#F5C6D3] text-xs font-semibold text-[#C86D84]">
            <Gift className="w-3.5 h-3.5" /> Programa Indique & Ganhe
          </span>
          <h1 className="font-serif-editorial text-4xl sm:text-5xl font-medium text-[#23171C]">
            Indique suas <span className="italic text-[#C86D84]">amigas</span> para o estúdio
          </h1>
          <p className="text-sm text-[#23171C]/70 leading-relaxed">
            {referralConfig?.rulesNote ||
              'Indique amigas pelo número/WhatsApp e acompanhe suas indicações com benefício de desconto definido pelo estúdio.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              step: '01',
              title: 'Gere Seu Código VIP',
              desc: 'Preencha seu nome, WhatsApp e os dados da amiga indicada para gerar seu convite personalizado.'
            },
            {
              step: '02',
              title: 'Envie Pelo WhatsApp',
              desc: 'Compartilhe o convite direto no número da sua amiga para ela agendar com sua indicação.'
            },
            {
              step: '03',
              title: 'Ganhe Desconto nas Indicações',
              desc:
                rewardStep > 0
                  ? `Cada indicação confirmada libera ${rewardStep}% de desconto${
                      maxStacked > 0 ? ` (até ${maxStacked}%)` : ''
                    } conforme regra do estúdio.`
                  : 'Suas indicações confirmadas garantem desconto especial aplicado pelo estúdio.'
            }
          ].map((card) => (
            <div
              key={card.step}
              className="bg-white rounded-3xl p-6 border border-[#C86D84]/20 shadow-sm space-y-2"
            >
              <span className="font-serif-editorial text-3xl font-bold text-[#C86D84]">
                {card.step}
              </span>
              <h2 className="font-serif-editorial text-2xl font-semibold text-[#23171C]">
                {card.title}
              </h2>
              <p className="text-xs text-[#23171C]/70 leading-relaxed">{card.desc}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleCreateReferral}
            className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-[#23171C]/10 shadow-sm space-y-4"
          >
            <h3 className="font-serif-editorial text-2xl text-[#23171C]">
              Gerar Convite de Indicação
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Seu Nome (Quem Indica) *</label>
                <input
                  type="text"
                  required
                  value={referrerName}
                  onChange={(e) => setReferrerName(e.target.value)}
                  placeholder="Ex: Camila Rodrigues"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#23171C]/15"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Seu WhatsApp</label>
                <input
                  type="tel"
                  value={referrerPhone}
                  onChange={(e) => setReferrerPhone(formatPhoneMask(e.target.value))}
                  placeholder="(19) 99999-9999"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#23171C]/15"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Nome da Amiga Indicada *</label>
                <input
                  type="text"
                  required
                  value={referredName}
                  onChange={(e) => setReferredName(e.target.value)}
                  placeholder="Ex: Mariana Costa"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#23171C]/15"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">WhatsApp da Amiga (opcional)</label>
                <input
                  type="tel"
                  value={referredPhone}
                  onChange={(e) => setReferredPhone(formatPhoneMask(e.target.value))}
                  placeholder="(19) 98888-8888"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#23171C]/15"
                />
              </div>
            </div>

            {statusMsg && (
              <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-4 py-2.5 rounded-xl">
                {statusMsg}
              </p>
            )}

            <LuxuryButton type="submit" className="w-full sm:w-auto">
              <Share2 className="w-4 h-4" />
              <span>Gerar Meu Código de Indicação</span>
            </LuxuryButton>
          </form>

          <div className="lg:col-span-5 bg-white rounded-3xl p-6 sm:p-8 border border-[#C86D84]/25 shadow-sm space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider font-bold text-[#9E5B6B]">
                Seu Código & Convite
              </span>
              <span className="px-3 py-1 rounded-full bg-[#FDF2F5] text-[#C86D84] text-xs font-bold">
                {confirmedCount} {confirmedCount === 1 ? 'confirmada' : 'confirmadas'}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF6F5] border border-[#23171C]/10 space-y-2">
              <p className="text-[11px] text-[#23171C]/60">Código promocional de indicação:</p>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-lg font-bold text-[#23171C]">
                  {generatedCode || 'MF-AMIGA'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(generatedCode || 'MF-AMIGA');
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 2500);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#23171C]/15 text-xs font-semibold cursor-pointer"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" /> Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#C86D84]" /> Copiar
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-[#23171C]/60 break-all pt-1">{inviteLink}</p>
            </div>

            <div className="space-y-2.5">
              <a
                href={whatsappInviteUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-semibold shadow-sm"
              >
                <Send className="w-4 h-4" /> Enviar Convite no WhatsApp
              </a>

              <button
                type="button"
                onClick={() => onOpenBooking(null, generatedCode || 'PRIMEIRAVEZ')}
                className="w-full py-2.5 px-4 rounded-full bg-[#FAF6F5] border border-[#23171C]/15 text-xs font-semibold text-[#23171C] hover:border-[#C86D84] cursor-pointer"
              >
                Agendar com Código de Indicação
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PÁGINA INICIAL (HOME EDITORIAL COMPLETA)
// ============================================================================
function HomePage({
  services,
  media,
  testimonials,
  campaign,
  weeklyFreeSlots,
  onOpenBooking,
  navigate
}) {
  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-b from-white via-[#FAF6F5] to-[#FAF6F5] pt-10 pb-16 lg:pt-16 lg:pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <Reveal delay={0}>
                <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white border border-[#C86D84]/25 shadow-sm text-xs font-medium text-[#23171C]">
                  <span className="w-2 h-2 rounded-full bg-[#C86D84] animate-pulse" />
                  {weeklyFreeSlots > 0 ? (
                    <span>
                      Agenda desta semana com{' '}
                      <strong className="text-[#C86D84]">{weeklyFreeSlots} horários</strong> disponíveis
                    </span>
                  ) : (
                    <span>Agenda exclusiva com hora marcada • Americana - SP</span>
                  )}
                </div>
              </Reveal>

              <Reveal delay={100}>
                <h1 className="font-serif-editorial text-4xl sm:text-5xl lg:text-6xl font-medium text-[#23171C] leading-[1.08] tracking-tight">
                  Unhas com naturalidade{' '}
                  <span className="italic text-[#C86D84] font-normal">impecável</span> e resistência de
                  alta precisão.
                </h1>
              </Reveal>

              <Reveal delay={200}>
                <p className="text-base sm:text-lg text-[#23171C]/70 font-light leading-relaxed max-w-xl">
                  Especialista em alongamento <strong className="font-medium text-[#23171C]">Molde F1</strong> e
                  esmaltação em gel em Americana. Um espaço acolhedor pensado para realçar sua elegância
                  com biossegurança rigorosa e acabamento fino.
                </p>
              </Reveal>

              <Reveal delay={300}>
                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <LuxuryButton onClick={() => onOpenBooking()}>
                    <span>Agendar Horário</span>
                    <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </LuxuryButton>
                  <LuxuryButton variant="secondary" onClick={() => navigate('/indicacoes')}>
                    <Gift className="w-4 h-4 text-[#C86D84]" />
                    <span>Indique & Ganhe</span>
                  </LuxuryButton>
                </div>
              </Reveal>

              <Reveal delay={380}>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#23171C]/10">
                  {[
                    { icon: Sparkles, label: 'Produtos Premium' },
                    { icon: Award, label: 'Técnica Molde F1' },
                    { icon: ShieldCheck, label: '100% Esterilizado' },
                    { icon: Clock, label: 'Hora Marcada' }
                  ].map((badge, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs text-[#23171C]/80 font-medium">
                      <badge.icon className="w-4 h-4 text-[#C59B5F] shrink-0" />
                      <span>{badge.label}</span>
                    </div>
                  ))}
                </div>
              </Reveal>
            </div>

            <div className="lg:col-span-5 relative">
              <Reveal delay={200}>
                <div className="relative rounded-[2.25rem] overflow-hidden shadow-[0_25px_60px_-15px_rgba(35,23,28,0.22)] border-4 border-white aspect-[4/5]">
                  <img
                    src={media.heroMain}
                    alt="Alongamento Molde F1 Mayra Fontes"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#23171C]/35 via-transparent to-transparent" />
                </div>

                <div className="animate-float absolute -bottom-6 -left-3 sm:-left-8 bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-xl border border-[#C86D84]/20 flex items-center gap-3.5 max-w-[265px]">
                  <BrandMonogram logoUrl={media.logo} size="sm" />
                  <div>
                    <div className="flex items-center gap-1 text-[#C59B5F]">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-[#C59B5F]" />
                      ))}
                      <span className="text-xs font-bold text-[#23171C] ml-1">5.0</span>
                    </div>
                    <p className="text-xs font-semibold text-[#23171C] mt-0.5">
                      Excelência em Molde F1
                    </p>
                    <p className="text-[11px] text-[#23171C]/60">Vila Santa Maria • Americana</p>
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#23171C] text-[#FAF6F5] py-12 border-y border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                icon: Calendar,
                title: 'Agendamento Online 24h',
                desc: 'Escolha dia, horário livre e garanta sua vaga em poucos cliques.'
              },
              {
                icon: Award,
                title: 'Especialista Molde F1',
                desc: 'Curvatura natural, estrutura leve e acabamento sem degraus.'
              },
              {
                icon: Sparkles,
                title: 'Qualidade & Brilho',
                desc: 'Géis homologados pela ANVISA com brilho espelhado duradouro.'
              },
              {
                icon: ShieldCheck,
                title: 'Biossegurança Total',
                desc: 'Materiais 100% esterilizados em autoclave e descartáveis individuais.'
              }
            ].map((item, idx) => (
              <Reveal key={idx} delay={idx * 90}>
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-2xl bg-white/8 border border-[#C59B5F]/35 flex items-center justify-center shrink-0">
                    <item.icon className="w-5 h-5 text-[#C59B5F]" />
                  </div>
                  <div>
                    <h3 className="font-serif-editorial text-lg font-medium text-white">
                      {item.title}
                    </h3>
                    <p className="text-xs text-white/65 leading-relaxed mt-1">{item.desc}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <ScallopedDivider topColor="#23171C" bottomColor="#F3E7E1" />

      <section className="bg-[#F3E7E1] py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto mb-14">
              <span className="text-xs uppercase tracking-[0.25em] text-[#9E5B6B] font-semibold">
                Menu de Procedimentos
              </span>
              <h2 className="font-serif-editorial text-3xl sm:text-5xl font-medium text-[#23171C] mt-2">
                Técnica, delicadeza e <span className="italic text-[#C86D84]">durabilidade</span>
              </h2>
              <p className="text-sm text-[#23171C]/70 mt-3 leading-relaxed">
                Cada atendimento é realizado com calma e precisão exclusiva para preservar a saúde da sua lâmina natural.
              </p>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-7">
            {services.map((srv, idx) => (
              <Reveal key={srv.id} delay={idx * 100}>
                <div className="group bg-white rounded-3xl overflow-hidden shadow-[0_14px_35px_-12px_rgba(35,23,28,0.12)] border border-[#23171C]/8 flex flex-col h-full transition-transform duration-300 hover:-translate-y-1.5">
                  <div className="relative h-56 overflow-hidden">
                    <img
                      src={srv.image}
                      alt={srv.name}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                    />
                    {srv.badge && (
                      <span className="absolute top-3.5 left-3.5 bg-[#23171C]/85 backdrop-blur-sm text-[#E6C79C] text-[10px] uppercase tracking-widest px-3 py-1 rounded-full font-medium">
                        {srv.badge}
                      </span>
                    )}
                  </div>

                  <div className="relative px-6 pt-8 pb-6 flex-1 flex flex-col text-center">
                    <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-12 h-12 rounded-full bg-[#C86D84] text-white border-4 border-white shadow-md flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
                      <Sparkles className="w-5 h-5" />
                    </div>

                    <h3 className="font-serif-editorial text-2xl font-medium text-[#23171C] leading-snug">
                      {srv.name}
                    </h3>

                    <p className="text-xs text-[#23171C]/65 leading-relaxed mt-2.5 flex-1">
                      {srv.shortDesc}
                    </p>

                    <div className="mt-5 pt-4 border-t border-[#23171C]/8 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1 text-[#23171C]/60">
                        <Clock className="w-3.5 h-3.5 text-[#C59B5F]" />
                        {srv.durationLabel}
                      </span>
                      <span className="font-serif-editorial text-xl font-semibold text-[#C86D84]">
                        {srv.priceNote || formatBRL(srv.price)}
                      </span>
                    </div>

                    <LuxuryButton
                      onClick={() => onOpenBooking(srv.id)}
                      className="mt-4 w-full !py-3 !text-xs"
                    >
                      <span>Agendar Agora</span>
                      <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                    </LuxuryButton>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {campaign?.active && (
        <section className="bg-[#23171C] text-[#FAF6F5] py-16 relative overflow-hidden">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <Reveal>
              <div className="rounded-3xl border border-[#C59B5F]/35 bg-gradient-to-r from-[#1D1418] via-[#2A1B21] to-[#1D1418] p-8 sm:p-12 flex flex-col lg:flex-row items-center justify-between gap-8 shadow-2xl">
                <div className="space-y-3 text-center lg:text-left max-w-2xl">
                  <span className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-[#C59B5F] font-semibold">
                    <Sparkles className="w-3.5 h-3.5" /> {campaign.eyebrow}
                  </span>
                  <h2 className="font-serif-editorial text-3xl sm:text-4xl lg:text-5xl text-white font-medium">
                    {campaign.title}
                  </h2>
                  <p className="text-sm sm:text-base text-white/75 font-light leading-relaxed">
                    {campaign.subtitle}
                  </p>
                  <div className="pt-1">
                    <span className="inline-block text-xs bg-white/10 border border-white/15 px-3.5 py-1.5 rounded-full text-[#E6C79C]">
                      Cupom aplicado automaticamente: <strong>{campaign.couponCode}</strong>
                    </span>
                  </div>
                </div>

                <div className="shrink-0">
                  <LuxuryButton onClick={() => onOpenBooking(null, campaign.couponCode)}>
                    <span>{campaign.ctaText}</span>
                    <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </LuxuryButton>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      )}

      <section className="py-20 bg-[#FAF6F5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 relative">
              <Reveal>
                <div className="relative pb-12 pr-8">
                  <img
                    src={media.mayraPrimary}
                    alt="Mayra Fontes Nail Designer"
                    className="w-full h-[420px] object-cover rounded-[2rem] shadow-xl border-4 border-white"
                  />
                  <img
                    src={media.mayraSecondary}
                    alt="Detalhes do atendimento Mayra Fontes"
                    className="w-44 h-44 sm:w-52 sm:h-52 object-cover rounded-3xl shadow-2xl border-4 border-white absolute bottom-0 right-0"
                  />
                </div>
              </Reveal>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <Reveal delay={120}>
                <div className="mb-2">
                  <BrandMonogram logoUrl={media.logo} showFullLockup={!media.logo} size="lg" />
                </div>
                <span className="text-xs uppercase tracking-[0.25em] text-[#9E5B6B] font-semibold">
                  A Profissional
                </span>
                <h2 className="font-serif-editorial text-3xl sm:text-5xl font-medium text-[#23171C] mt-1">
                  Propósito, fé e cuidado em cada <span className="italic text-[#C86D84]">detalhe</span>
                </h2>
                <p className="text-sm sm:text-base text-[#23171C]/75 leading-relaxed mt-3">
                  Olá! Eu sou a <strong>Mayra Fontes</strong>. Minha trajetória na mesa nasceu de um propósito
                  de Deus: transformar a autoestima de mulheres através de um trabalho ético, delicado e
                  que respeita a saúde das unhas naturais.
                </p>
                <p className="text-sm sm:text-base text-[#23171C]/75 leading-relaxed">
                  Mãe dedicada do Cauan, apaixonada pela natureza e pelos meus 4 cachorros, trago para o
                  estúdio na Vila Santa Maria essa mesma energia de acolhimento, paz e atenção genuína —
                  atendendo uma cliente por vez, sem pressa e com excelência técnica.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
                  {[
                    {
                      icon: Heart,
                      title: 'Atendimento 1 a 1',
                      desc: 'Horário reservado exclusivamente para você.'
                    },
                    {
                      icon: Flower2,
                      title: 'Ambiente Sereno',
                      desc: 'Climatizado, silencioso e acolhedor.'
                    },
                    {
                      icon: Coffee,
                      title: 'Conforto Completo',
                      desc: 'Café fresquinho e pausa para você relaxar.'
                    }
                  ].map((pilar, i) => (
                    <div
                      key={i}
                      className="bg-white p-4 rounded-2xl border border-[#23171C]/8 shadow-sm"
                    >
                      <pilar.icon className="w-5 h-5 text-[#C86D84] mb-2" />
                      <h4 className="font-serif-editorial text-lg font-semibold text-[#23171C]">
                        {pilar.title}
                      </h4>
                      <p className="text-xs text-[#23171C]/65 mt-1">{pilar.desc}</p>
                    </div>
                  ))}
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 bg-white border-t border-[#23171C]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto mb-14">
              <span className="text-xs uppercase tracking-[0.25em] text-[#9E5B6B] font-semibold">
                Depoimentos Reais
              </span>
              <h2 className="font-serif-editorial text-3xl sm:text-5xl font-medium text-[#23171C] mt-2">
                O que dizem nossas <span className="italic text-[#C86D84]">clientes</span>
              </h2>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {testimonials.map((t, idx) => (
              <Reveal key={t.id} delay={idx * 100}>
                <div className="bg-[#FAF6F5] rounded-3xl p-7 border border-[#23171C]/8 h-full flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-1 text-[#C59B5F] mb-4">
                      {[...Array(t.rating || 5)].map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-[#C59B5F]" />
                      ))}
                    </div>
                    <p className="text-sm text-[#23171C]/80 leading-relaxed italic">
                      “{t.text}”
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-[#23171C]/10">
                    <p className="font-serif-editorial text-lg font-semibold text-[#23171C]">
                      {t.name}
                    </p>
                    <p className="text-xs text-[#9E5B6B]">
                      {t.neighborhood} • {t.procedure}
                    </p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// PÁGINAS INTERNAS
// ============================================================================
function ProceduresPage({ services, maintenanceTiers, onOpenBooking }) {
  return (
    <div className="py-16 bg-[#FAF6F5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs uppercase tracking-[0.25em] text-[#9E5B6B] font-semibold">
            Catálogo Técnico
          </span>
          <h1 className="font-serif-editorial text-4xl sm:text-5xl font-medium text-[#23171C] mt-2">
            Procedimentos & <span className="italic text-[#C86D84]">Prazos</span>
          </h1>
          <p className="text-sm text-[#23171C]/70 mt-3">
            Conheça detalhadamente cada técnica, tempo médio de atendimento e nossa tabela transparente de manutenção.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {services.map((srv) => (
            <div
              key={srv.id}
              className="bg-white rounded-3xl overflow-hidden border border-[#23171C]/8 shadow-sm flex flex-col sm:flex-row"
            >
              <img
                src={srv.image}
                alt={srv.name}
                className="w-full sm:w-48 h-56 sm:h-auto object-cover shrink-0"
              />
              <div className="p-6 flex flex-col justify-between flex-1">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-[#C59B5F] font-semibold">
                    Duração: {srv.durationLabel}
                  </span>
                  <h2 className="font-serif-editorial text-2xl font-medium text-[#23171C] mt-1">
                    {srv.name}
                  </h2>
                  <p className="text-xs text-[#23171C]/70 leading-relaxed mt-2">{srv.shortDesc}</p>
                </div>
                <div className="mt-5 pt-4 border-t border-[#23171C]/8 flex items-center justify-between">
                  <span className="font-serif-editorial text-2xl font-semibold text-[#C86D84]">
                    {srv.priceNote || formatBRL(srv.price)}
                  </span>
                  <LuxuryButton onClick={() => onOpenBooking(srv.id)} className="!px-5 !py-2.5 !text-xs">
                    <span>Agendar</span>
                  </LuxuryButton>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-3xl p-8 sm:p-10 border border-[#C86D84]/25 shadow-sm">
          <h3 className="font-serif-editorial text-3xl text-[#23171C] mb-2">
            Política Técnica de <span className="italic text-[#C86D84]">Manutenção</span>
          </h3>
          <p className="text-xs text-[#23171C]/70 mb-6">
            O intervalo entre manutenções interfere diretamente no equilíbrio do ponto de tensão e na saúde da unha natural:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {maintenanceTiers.map((tier) => (
              <div
                key={tier.id}
                className="p-5 rounded-2xl bg-[#FAF6F5] border border-[#23171C]/10 flex flex-col justify-between"
              >
                <div>
                  <span className="text-xs font-bold text-[#C86D84]">{tier.durationLabel}</span>
                  <h4 className="font-serif-editorial text-xl font-semibold text-[#23171C] mt-1">
                    {tier.label}
                  </h4>
                  <p className="text-xs text-[#23171C]/65 mt-1">{tier.subtitle}</p>
                </div>
                <p className="font-serif-editorial text-2xl font-bold text-[#23171C] mt-4">
                  {formatBRL(tier.price)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function BeforeAfterPage({ media, onOpenBooking }) {
  const [sliderPos, setSliderPos] = useState(50);

  return (
    <div className="py-16 bg-[#FAF6F5]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 text-center">
        <div>
          <span className="text-xs uppercase tracking-[0.25em] text-[#9E5B6B] font-semibold">
            Transformação Real
          </span>
          <h1 className="font-serif-editorial text-4xl sm:text-5xl font-medium text-[#23171C] mt-2">
            Antes & <span className="italic text-[#C86D84]">Depois</span>
          </h1>
          <p className="text-sm text-[#23171C]/70 mt-2">
            Arraste o controle abaixo para comparar o resultado natural da técnica Molde F1.
          </p>
        </div>

        <div className="relative rounded-3xl overflow-hidden shadow-2xl border-4 border-white aspect-[4/3] max-w-2xl mx-auto select-none">
          <img src={media.afterImg} alt="Depois" className="w-full h-full object-cover" />
          <div className="absolute inset-0 overflow-hidden" style={{ width: `${sliderPos}%` }}>
            <img
              src={media.beforeImg}
              alt="Antes"
              className="w-full h-full object-cover max-w-none"
              style={{ width: '100%' }}
            />
          </div>

          <div
            className="absolute top-0 bottom-0 w-1 bg-white shadow-lg pointer-events-none"
            style={{ left: `${sliderPos}%` }}
          >
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-[#C86D84] text-white shadow-lg flex items-center justify-center border-2 border-white">
              <MoveHorizontal className="w-5 h-5" />
            </div>
          </div>

          <span className="absolute top-4 left-4 bg-[#23171C]/80 text-white text-xs px-3 py-1 rounded-full">
            Antes
          </span>
          <span className="absolute top-4 right-4 bg-[#C86D84] text-white text-xs px-3 py-1 rounded-full">
            Depois
          </span>
        </div>

        <div className="max-w-md mx-auto">
          <input
            type="range"
            min="5"
            max="95"
            value={sliderPos}
            onChange={(e) => setSliderPos(Number(e.target.value))}
            aria-label="Comparar Antes e Depois"
            className="w-full accent-[#C86D84] cursor-pointer"
          />
        </div>

        <LuxuryButton onClick={() => onOpenBooking()}>
          <span>Quero Essa Transformação</span>
          <ChevronRight className="w-4 h-4" />
        </LuxuryButton>
      </div>
    </div>
  );
}

function GalleryPage({ media, onOpenBooking }) {
  return (
    <div className="py-16 bg-[#FAF6F5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs uppercase tracking-[0.25em] text-[#9E5B6B] font-semibold">
            Portfólio Oficial
          </span>
          <h1 className="font-serif-editorial text-4xl sm:text-5xl font-medium text-[#23171C] mt-2">
            Galeria de <span className="italic text-[#C86D84]">Trabalhos</span>
          </h1>
          <p className="text-sm text-[#23171C]/70 mt-2">
            Inspire-se com acabamentos reais produzidos no estúdio em Americana - SP.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {(media.gallery || []).map((imgUrl, idx) => (
            <div
              key={idx}
              className="group relative rounded-3xl overflow-hidden shadow-md border-2 border-white aspect-square bg-white"
            >
              <img
                src={imgUrl}
                alt={`Trabalho Mayra Fontes ${idx + 1}`}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
          ))}
        </div>

        <div className="text-center pt-4">
          <LuxuryButton onClick={() => onOpenBooking()}>
            <span>Agendar Meu Horário</span>
            <ChevronRight className="w-4 h-4" />
          </LuxuryButton>
        </div>
      </div>
    </div>
  );
}

function AboutPage({ media, onOpenBooking }) {
  return (
    <div className="py-16 bg-[#FAF6F5]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="bg-white rounded-3xl p-8 sm:p-12 border border-[#23171C]/8 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5">
            <img
              src={media.mayraPrimary}
              alt="Mayra Fontes"
              className="w-full h-96 object-cover rounded-3xl shadow-lg"
            />
          </div>
          <div className="lg:col-span-7 space-y-4">
            <BrandMonogram logoUrl={media.logo} showFullLockup={!media.logo} />
            <h1 className="font-serif-editorial text-4xl text-[#23171C]">
              Mayra Fontes — <span className="italic text-[#C86D84]">Nail Designer</span>
            </h1>
            <p className="text-sm text-[#23171C]/75 leading-relaxed">
              Movida pela fé e pelo propósito de Deus, construí o Mayra Fontes Nail Studio em Americana
              com o compromisso de entregar não apenas unhas lindas, mas uma experiência de cuidado
              genuíno e respeito à saúde natural.
            </p>
            <p className="text-sm text-[#23171C]/75 leading-relaxed">
              Mãe dedicada do Cauan, amante da natureza e tutora de 4 cachorros, valorizo o atendimento calmo,
              pontual e individualizado, onde cada detalhe da preparação à finalização recebe máxima
              atenção.
            </p>
            <div className="pt-2">
              <LuxuryButton onClick={() => onOpenBooking()}>
                <span>Agendar Atendimento</span>
              </LuxuryButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ExperiencePage({ onOpenBooking }) {
  return (
    <div className="py-16 bg-[#FAF6F5]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs uppercase tracking-[0.25em] text-[#9E5B6B] font-semibold">
            Conforto & Localização
          </span>
          <h1 className="font-serif-editorial text-4xl sm:text-5xl font-medium text-[#23171C] mt-2">
            O <span className="italic text-[#C86D84]">Estúdio</span>
          </h1>
          <p className="text-sm text-[#23171C]/70 mt-2">{STUDIO_INFO.address}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 bg-white rounded-3xl p-8 border border-[#23171C]/8 space-y-6 flex flex-col justify-between">
            <div className="space-y-4">
              <h2 className="font-serif-editorial text-2xl text-[#23171C]">
                Como chegar & Regras de Conforto
              </h2>
              <p className="text-xs text-[#23171C]/70 leading-relaxed">
                Localizado na Vila Santa Maria em Americana - SP, com fácil acesso e ambiente reservado
                para você descansar durante o atendimento.
              </p>
              <ul className="space-y-3 text-xs text-[#23171C]/80">
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#C86D84] shrink-0 mt-0.5" />
                  <span>Espaço exclusivo sem acompanhantes ou crianças para sua segurança e tranquilidade.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#C86D84] shrink-0 mt-0.5" />
                  <span>Tolerância máxima de 15 minutos de atraso para não comprometer a cliente seguinte.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#C86D84] shrink-0 mt-0.5" />
                  <span>{STUDIO_INFO.address}</span>
                </li>
              </ul>
            </div>

            <LuxuryButton onClick={() => onOpenBooking()} className="w-full">
              <span>Agendar Minha Visita</span>
            </LuxuryButton>
          </div>

          <div className="lg:col-span-7 rounded-3xl overflow-hidden shadow-md border-4 border-white min-h-[340px]">
            <iframe
              title="Mapa Mayra Fontes Nail Studio"
              src={STUDIO_INFO.mapEmbedUrl}
              className="w-full h-full min-h-[340px] border-0"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function FaqPage({ referralConfig, onOpenBooking }) {
  const [openIdx, setOpenIdx] = useState(0);
  const faqs = [
    {
      q: 'O alongamento no Molde F1 estraga a unha natural?',
      a: 'Não! Quando aplicado e removido corretamente com técnica segura e produtos homologados pela ANVISA, o Molde F1 protege a lâmina natural e permite que ela cresça saudável.'
    },
    {
      q: 'De quanto em quanto tempo devo fazer a manutenção?',
      a: 'O ideal é realizar a manutenção a cada 20 a 25 dias. Entre 26 e 30 dias há acréscimo técnico de nivelamento (R$ 20), e acima de 30 dias é necessária nova aplicação completa.'
    },
    {
      q: 'Qual a política de atrasos e cancelamentos?',
      a: 'Trabalhamos com hora marcada exclusiva. Pedimos aviso com no mínimo 24 horas de antecedência para reagendamentos e respeitamos tolerância máxima de 15 minutos de atraso.'
    },
    {
      q: 'Como funciona o programa Indique & Ganhe?',
      a:
        referralConfig?.rulesNote ||
        'Você indica uma amiga informando o contato/WhatsApp dela, gera o código de indicação e o desconto é aplicado conforme as condições ativas do estúdio.'
    }
  ];

  return (
    <div className="py-16 bg-[#FAF6F5]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="text-center">
          <span className="text-xs uppercase tracking-[0.25em] text-[#9E5B6B] font-semibold">
            Tire Suas Dúvidas
          </span>
          <h1 className="font-serif-editorial text-4xl sm:text-5xl font-medium text-[#23171C] mt-2">
            Perguntas <span className="italic text-[#C86D84]">Frequentes</span>
          </h1>
        </div>

        <div className="space-y-3">
          {faqs.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-[#23171C]/10 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-serif-editorial text-xl font-medium text-[#23171C] cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-[#C86D84] transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-[#23171C]/75 leading-relaxed border-t border-[#23171C]/5 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="text-center">
          <LuxuryButton onClick={() => onOpenBooking()}>
            <span>Agendar Horário</span>
          </LuxuryButton>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// WIZARD DE AGENDAMENTO EM 7 ETAPAS (COM PIX QR CODE + WHATSAPP + INDICAÇÃO)
// ============================================================================
function BookingWizardModal({
  isOpen,
  onClose,
  services,
  maintenanceTiers,
  appointments,
  blockedSlots,
  coupons,
  referrals,
  referralConfig,
  vacationMode,
  initialServiceId,
  initialCouponCode,
  onConfirmBooking,
  onBeforeConfirmSync
}) {
  const [step, setStep] = useState(1);
  const [selectedServiceId, setSelectedServiceId] = useState(services[0]?.id || 'molde-f1');
  const [selectedTierId, setSelectedTierId] = useState(maintenanceTiers[0]?.id || 'ate-25');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [anamnesis, setAnamnesis] = useState({
    firstTime: 'Sim, primeira vez',
    allergies: 'Nenhuma alergia conhecida',
    nailCondition: 'Saudáveis / Normais'
  });
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponMsg, setCouponMsg] = useState('');
  const [acceptedRules, setAcceptedRules] = useState(false);
  const [confirmedAppt, setConfirmedAppt] = useState(null);
  const [copiedPix, setCopiedPix] = useState(false);
  const [savingBooking, setSavingBooking] = useState(false);
  const [bookingError, setBookingError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setSelectedServiceId(initialServiceId || services[0]?.id || 'molde-f1');
      setSelectedTierId(maintenanceTiers[0]?.id || 'ate-25');
      setSelectedDate('');
      setSelectedSlot(null);
      setAcceptedRules(false);
      setConfirmedAppt(null);
      setCopiedPix(false);
      setSavingBooking(false);
      setBookingError('');
      if (initialCouponCode) {
        setCouponInput(initialCouponCode);
        const cleanInitial = initialCouponCode.toUpperCase();
        const foundCoupon = coupons.find((c) => c.active && c.code.toUpperCase() === cleanInitial);
        if (foundCoupon) {
          setAppliedCoupon(foundCoupon);
          setCouponMsg(`Cupom ${foundCoupon.code} aplicado!`);
        } else if (cleanInitial.startsWith('MF-')) {
          const refDisc = Number(referralConfig?.referredDiscountPercent || 10);
          setAppliedCoupon({
            code: cleanInitial,
            discountPercent: refDisc,
            label: `Indicação (${refDisc}% OFF)`
          });
          setCouponMsg(`Código de indicação ${cleanInitial} (${refDisc}% OFF) aplicado!`);
        } else {
          setAppliedCoupon(null);
          setCouponMsg('');
        }
      } else {
        setCouponInput('');
        setAppliedCoupon(null);
        setCouponMsg('');
      }
    }
  }, [isOpen, initialServiceId, initialCouponCode, services, maintenanceTiers, coupons, referralConfig]);

  if (!isOpen) return null;

  const selectedService = services.find((s) => s.id === selectedServiceId) || services[0];
  const isMaintenance = selectedService?.id === 'manutencao-gel';
  const selectedTier =
    maintenanceTiers.find((t) => t.id === selectedTierId) || maintenanceTiers[0];

  const effectiveDuration = isMaintenance ? selectedTier.duration : selectedService.duration;
  const originalPrice = isMaintenance ? selectedTier.price : selectedService.price;

  const myConfirmedReferrals = referrals.filter(
    (r) =>
      r.status === 'confirmed' &&
      clientName.trim() &&
      String(r.referrerName || '').trim().toLowerCase() === clientName.trim().toLowerCase()
  );
  const earnedReferralDiscount = Math.min(
    Number(referralConfig?.maxStackedPercent || 30),
    myConfirmedReferrals.length * Number(referralConfig?.referrerRewardPercent || 10)
  );
  const totalDiscountPercent = Math.min(
    50,
    Number(appliedCoupon?.discountPercent || 0) + earnedReferralDiscount
  );

  const discountAmount =
    totalDiscountPercent > 0 ? Math.round((originalPrice * totalDiscountPercent) / 100) : 0;
  const finalPrice = Math.max(0, originalPrice - discountAmount);

  const upcomingDays = Array.from({ length: 28 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const key = toDateKey(d);
    const dow = d.getDay();
    const isClosedDay = !BUSINESS_HOURS[dow];
    const isBlockedFull = blockedSlots.some((b) => b.date === key && b.fullDay);
    const freeSlots =
      isClosedDay || isBlockedFull
        ? []
        : getAvailableSlotsForDate(key, effectiveDuration, appointments, blockedSlots, vacationMode);
    return {
      key,
      dayNum: d.getDate(),
      monthShort: d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''),
      weekdayShort: d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''),
      disabled: isClosedDay || isBlockedFull || freeSlots.length === 0,
      freeCount: freeSlots.length
    };
  });

  const availableSlots = selectedDate
    ? getAvailableSlotsForDate(selectedDate, effectiveDuration, appointments, blockedSlots, vacationMode)
    : [];

  const handleApplyCoupon = () => {
    const clean = couponInput.trim().toUpperCase();
    const found = coupons.find((c) => c.active && c.code.toUpperCase() === clean);
    if (found) {
      setAppliedCoupon(found);
      setCouponMsg(`Cupom ${found.code} (${found.discountPercent}% OFF) aplicado!`);
    } else if (clean.startsWith('MF-')) {
      const refDisc = Number(referralConfig?.referredDiscountPercent || 10);
      setAppliedCoupon({
        code: clean,
        discountPercent: refDisc,
        label: `Indicação (${refDisc}% OFF)`
      });
      setCouponMsg(`Código de indicação ${clean} (${refDisc}% OFF) aplicado!`);
    } else {
      setAppliedCoupon(null);
      setCouponMsg('Cupom inválido ou expirado.');
    }
  };

  const handleConfirm = async () => {
    if (
      savingBooking ||
      !selectedSlot ||
      !clientName.trim() ||
      clientPhone.replace(/\D/g, '').length < 10 ||
      !acceptedRules
    ) {
      return;
    }
    setSavingBooking(true);
    setBookingError('');

    const freshCheck = onBeforeConfirmSync
      ? await onBeforeConfirmSync(selectedDate, selectedSlot.startMinutes, effectiveDuration)
      : { conflict: false };

    if (freshCheck?.conflict) {
      setSavingBooking(false);
      setBookingError(
        'Esse horário acabou de ser ocupado por outra cliente. Escolha outro horário disponível.'
      );
      setStep(4);
      return;
    }

    const txid = `MF${Date.now().toString().slice(-6)}`;
    const pixPayload = generatePixBrCode({
      pixKey: STUDIO_INFO.pixKey,
      merchantName: STUDIO_INFO.pixReceiver,
      merchantCity: STUDIO_INFO.pixCity,
      amount: finalPrice,
      txid
    });

    const discountSummaryLabel = [
      appliedCoupon?.code,
      earnedReferralDiscount > 0 ? `INDICAÇÃO+${earnedReferralDiscount}%` : null
    ]
      .filter(Boolean)
      .join(' + ');

    const appt = {
      id: `appt-${Date.now()}`,
      serviceId: selectedService.id,
      serviceName: isMaintenance
        ? `${selectedService.name} (${selectedTier.label})`
        : selectedService.name,
      date: selectedDate,
      startMinutes: selectedSlot.startMinutes,
      durationMinutes: effectiveDuration,
      timeLabel: selectedSlot.label,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      anamnesis,
      originalPrice,
      discountAmount,
      finalPrice,
      couponCode: discountSummaryLabel || null,
      pixPayload,
      status: 'confirmed',
      createdAt: new Date().toISOString()
    };

    const saveRes = await onConfirmBooking(appt);
    setSavingBooking(false);
    if (!saveRes?.ok && saveRes?.error) {
      setBookingError(saveRes.error);
    }
    setConfirmedAppt(appt);
    setStep(7);
  };

  const buildWhatsappMessageUrl = (appt) => {
    const lines = [
      `Olá Mayra! Acabei de fazer minha pré-reserva online no *Mayra Fontes Nail Studio* ✨`,
      ``,
      `*Cliente:* ${appt.clientName}`,
      `*WhatsApp:* ${appt.clientPhone}`,
      `*Procedimento:* ${appt.serviceName}`,
      `*Data:* ${formatDateBR(appt.date)}`,
      `*Horário:* ${appt.timeLabel}`,
      `*Valor Total:* ${formatBRL(appt.finalPrice)}${appt.couponCode ? ` (${appt.couponCode})` : ''}`,
      ``,
      `*Ficha de Anamnese:*`,
      `• Primeira vez no estúdio? ${appt.anamnesis.firstTime}`,
      `• Alergias: ${appt.anamnesis.allergies}`,
      `• Estado das unhas: ${appt.anamnesis.nailCondition}`,
      ``,
      `Estou enviando o comprovante do PIX para confirmar meu horário!`
    ];
    return `https://wa.me/${STUDIO_INFO.whatsappNumber}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const goNextFromStep1 = () => {
    setStep(isMaintenance ? 2 : 3);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1D1418]/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-[#23171C]/10 overflow-hidden my-8">
        <div className="bg-[#23171C] text-white px-6 py-5 flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase tracking-[0.22em] text-[#C59B5F] font-semibold">
              {step < 7 ? `Etapa ${step} de 6` : 'Reserva Registrada'}
            </span>
            <h3 className="font-serif-editorial text-2xl font-medium">
              Agendamento Online
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 sm:p-8 max-h-[80vh] overflow-y-auto">
          {bookingError && (
            <div className="mb-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {bookingError}
            </div>
          )}

          {vacationMode && step < 7 ? (
            <div className="text-center py-8 space-y-4">
              <AlertCircle className="w-12 h-12 text-[#C86D84] mx-auto" />
              <h4 className="font-serif-editorial text-2xl text-[#23171C]">
                Agenda Online Temporariamente Pausada
              </h4>
              <p className="text-sm text-[#23171C]/70 max-w-md mx-auto">
                No momento estamos em recesso ou com agenda fechada para novos horários online. Fale diretamente com a Mayra pelo WhatsApp.
              </p>
              <a
                href={`https://wa.me/${STUDIO_INFO.whatsappNumber}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#C86D84] text-white text-sm font-medium"
              >
                <Phone className="w-4 h-4" /> Chamar no WhatsApp
              </a>
            </div>
          ) : (
            <>
              {step === 1 && (
                <div className="space-y-4">
                  <h4 className="font-serif-editorial text-2xl text-[#23171C]">
                    1. Escolha o Procedimento
                  </h4>
                  <div className="space-y-3">
                    {services.map((srv) => {
                      const active = selectedServiceId === srv.id;
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => setSelectedServiceId(srv.id)}
                          className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-4 cursor-pointer ${
                            active
                              ? 'border-[#C86D84] bg-[#FAF6F5] shadow-sm'
                              : 'border-[#23171C]/10 hover:border-[#C86D84]/50'
                          }`}
                        >
                          <div>
                            <p className="font-serif-editorial text-xl font-semibold text-[#23171C]">
                              {srv.name}
                            </p>
                            <p className="text-xs text-[#23171C]/65 mt-0.5">{srv.durationLabel}</p>
                          </div>
                          <span className="font-serif-editorial text-xl font-bold text-[#C86D84]">
                            {srv.priceNote || formatBRL(srv.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-4 flex justify-end">
                    <LuxuryButton onClick={goNextFromStep1}>
                      <span>Continuar</span>
                      <ChevronRight className="w-4 h-4" />
                    </LuxuryButton>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <h4 className="font-serif-editorial text-2xl text-[#23171C]">
                    2. Tempo desde a última aplicação
                  </h4>
                  <div className="space-y-3">
                    {maintenanceTiers.map((tier) => (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => setSelectedTierId(tier.id)}
                        className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-4 cursor-pointer ${
                          selectedTierId === tier.id
                            ? 'border-[#C86D84] bg-[#FAF6F5]'
                            : 'border-[#23171C]/10'
                        }`}
                      >
                        <div>
                          <p className="font-semibold text-sm text-[#23171C]">{tier.label}</p>
                          <p className="text-xs text-[#23171C]/65 mt-0.5">
                            {tier.subtitle} • {tier.durationLabel}
                          </p>
                        </div>
                        <span className="font-serif-editorial text-xl font-bold text-[#C86D84]">
                          {formatBRL(tier.price)}
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="pt-4 flex justify-between">
                    <LuxuryButton variant="secondary" onClick={() => setStep(1)}>
                      <ChevronLeft className="w-4 h-4" /> Voltar
                    </LuxuryButton>
                    <LuxuryButton onClick={() => setStep(3)}>
                      <span>Escolher Data</span>
                      <ChevronRight className="w-4 h-4" />
                    </LuxuryButton>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <h4 className="font-serif-editorial text-2xl text-[#23171C]">
                    3. Selecione o Dia
                  </h4>
                  <p className="text-xs text-[#23171C]/65">
                    Atendimento de Seg, Ter, Qui e Sex (07:30–22:30) e Sábados (07:30–17:00). Quartas e Domingos fechado.
                  </p>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 pt-2">
                    {upcomingDays.map((day) => {
                      const active = selectedDate === day.key;
                      return (
                        <button
                          key={day.key}
                          type="button"
                          disabled={day.disabled}
                          onClick={() => {
                            setSelectedDate(day.key);
                            setSelectedSlot(null);
                          }}
                          className={`p-2.5 rounded-2xl border text-center transition-all cursor-pointer ${
                            day.disabled
                              ? 'opacity-35 bg-stone-100 border-transparent cursor-not-allowed'
                              : active
                              ? 'bg-[#C86D84] text-white border-[#C86D84] shadow-md'
                              : 'bg-white border-[#23171C]/12 hover:border-[#C86D84]'
                          }`}
                        >
                          <span className="block text-[10px] uppercase">{day.weekdayShort}</span>
                          <span className="block font-serif-editorial text-xl font-bold leading-tight">
                            {day.dayNum}
                          </span>
                          <span className="block text-[10px]">{day.monthShort}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-4 flex justify-between">
                    <LuxuryButton variant="secondary" onClick={() => setStep(isMaintenance ? 2 : 1)}>
                      <ChevronLeft className="w-4 h-4" /> Voltar
                    </LuxuryButton>
                    <LuxuryButton disabled={!selectedDate} onClick={() => setStep(4)}>
                      <span>Ver Horários</span>
                      <ChevronRight className="w-4 h-4" />
                    </LuxuryButton>
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="space-y-4">
                  <h4 className="font-serif-editorial text-2xl text-[#23171C]">
                    4. Horários Livres em {formatDateBR(selectedDate)}
                  </h4>
                  <p className="text-xs text-[#23171C]/65">
                    Duração reservada: <strong>{effectiveDuration / 60}h</strong> contínuas na agenda.
                  </p>
                  {availableSlots.length === 0 ? (
                    <p className="text-sm text-[#C86D84] py-6 text-center">
                      Não há blocos contínuos livres nesta data. Escolha outro dia.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {availableSlots.map((slot) => {
                        const active = selectedSlot?.startMinutes === slot.startMinutes;
                        return (
                          <button
                            key={slot.startMinutes}
                            type="button"
                            onClick={() => setSelectedSlot(slot)}
                            className={`p-3.5 rounded-2xl border text-sm font-medium transition-all cursor-pointer ${
                              active
                                ? 'bg-[#23171C] text-white border-[#23171C]'
                                : 'bg-[#FAF6F5] border-[#23171C]/12 hover:border-[#C86D84]'
                            }`}
                          >
                            {slot.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="pt-4 flex justify-between">
                    <LuxuryButton variant="secondary" onClick={() => setStep(3)}>
                      <ChevronLeft className="w-4 h-4" /> Voltar
                    </LuxuryButton>
                    <LuxuryButton disabled={!selectedSlot} onClick={() => setStep(5)}>
                      <span>Seus Dados</span>
                      <ChevronRight className="w-4 h-4" />
                    </LuxuryButton>
                  </div>
                </div>
              )}

              {step === 5 && (
                <div className="space-y-4">
                  <h4 className="font-serif-editorial text-2xl text-[#23171C]">
                    5. Dados & Ficha de Anamnese
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Nome Completo *</label>
                      <input
                        type="text"
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder="Ex: Juliana Mendes"
                        className="w-full px-4 py-2.5 rounded-xl border border-[#23171C]/15 text-sm focus:outline-none focus:border-[#C86D84]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">WhatsApp *</label>
                      <input
                        type="tel"
                        value={clientPhone}
                        onChange={(e) => setClientPhone(formatPhoneMask(e.target.value))}
                        placeholder="(19) 99999-9999"
                        className="w-full px-4 py-2.5 rounded-xl border border-[#23171C]/15 text-sm focus:outline-none focus:border-[#C86D84]"
                      />
                    </div>
                  </div>

                  {earnedReferralDiscount > 0 && (
                    <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold">
                      🎁 Você possui {myConfirmedReferrals.length} indicação(ões) confirmada(s):{' '}
                      <strong>{earnedReferralDiscount}% de desconto de indicação</strong> aplicado automaticamente!
                    </div>
                  )}

                  <div className="bg-[#FAF6F5] p-4 rounded-2xl space-y-3 border border-[#23171C]/8">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#9E5B6B]">
                      Ficha Rápida de Cuidado
                    </p>
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        É sua primeira vez no estúdio?
                      </label>
                      <select
                        value={anamnesis.firstTime}
                        onChange={(e) => setAnamnesis({ ...anamnesis, firstTime: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#23171C]/15 bg-white text-xs"
                      >
                        <option>Sim, primeira vez</option>
                        <option>Não, já sou cliente</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Possui alguma alergia a esmaltes, gel ou ácidos?
                      </label>
                      <input
                        type="text"
                        value={anamnesis.allergies}
                        onChange={(e) => setAnamnesis({ ...anamnesis, allergies: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#23171C]/15 bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Como estão suas unhas naturais hoje?
                      </label>
                      <select
                        value={anamnesis.nailCondition}
                        onChange={(e) =>
                          setAnamnesis({ ...anamnesis, nailCondition: e.target.value })
                        }
                        className="w-full px-3.5 py-2 rounded-xl border border-[#23171C]/15 bg-white text-xs"
                      >
                        <option>Saudáveis / Normais</option>
                        <option>Finas ou descamando</option>
                        <option>Roídas / Muito curtas</option>
                        <option>Com alongamento de outra profissional</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-4 flex justify-between">
                    <LuxuryButton variant="secondary" onClick={() => setStep(4)}>
                      <ChevronLeft className="w-4 h-4" /> Voltar
                    </LuxuryButton>
                    <LuxuryButton
                      disabled={!clientName.trim() || clientPhone.replace(/\D/g, '').length < 10}
                      onClick={() => setStep(6)}
                    >
                      <span>Revisar Reserva</span>
                      <ChevronRight className="w-4 h-4" />
                    </LuxuryButton>
                  </div>
                </div>
              )}

              {step === 6 && (
                <div className="space-y-5">
                  <h4 className="font-serif-editorial text-2xl text-[#23171C]">
                    6. Resumo & Políticas do Estúdio
                  </h4>

                  <div className="bg-[#FAF6F5] rounded-2xl p-5 border border-[#23171C]/10 space-y-2.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[#23171C]/65">Procedimento:</span>
                      <span className="font-semibold text-right">
                        {isMaintenance ? `${selectedService.name} (${selectedTier.label})` : selectedService.name}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#23171C]/65">Data & Horário:</span>
                      <span className="font-semibold">
                        {formatDateBR(selectedDate)} • {selectedSlot?.label}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#23171C]/65">Cliente:</span>
                      <span className="font-semibold">{clientName}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Desconto ({totalDiscountPercent}%):</span>
                        <span>- {formatBRL(discountAmount)}</span>
                      </div>
                    )}
                    <div className="pt-2.5 border-t border-[#23171C]/10 flex justify-between items-baseline">
                      <span className="font-semibold">Valor Total:</span>
                      <span className="font-serif-editorial text-2xl font-bold text-[#C86D84]">
                        {formatBRL(finalPrice)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Cupom Promocional ou Código de Indicação
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="Ex: FIMDEANO ou MF-CAMILA412"
                        className="flex-1 px-4 py-2.5 rounded-xl border border-[#23171C]/15 text-xs uppercase"
                      />
                      <button
                        type="button"
                        onClick={handleApplyCoupon}
                        className="px-5 py-2.5 rounded-xl bg-[#23171C] text-white text-xs font-medium hover:bg-[#C86D84] transition-colors cursor-pointer"
                      >
                        Aplicar
                      </button>
                    </div>
                    {couponMsg && (
                      <p className="text-xs mt-1.5 font-medium text-[#C86D84]">{couponMsg}</p>
                    )}
                  </div>

                  <label className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-xs text-[#23171C]/85 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptedRules}
                      onChange={(e) => setAcceptedRules(e.target.checked)}
                      className="mt-0.5 accent-[#C86D84]"
                    />
                    <span>
                      Li e concordo com as regras do estúdio: <strong>tolerância máxima de 15 minutos</strong>, aviso de cancelamento com <strong>24h de antecedência</strong> e espaço exclusivo <strong>sem acompanhantes ou crianças</strong>.
                    </span>
                  </label>

                  <div className="pt-2 flex justify-between">
                    <LuxuryButton variant="secondary" onClick={() => setStep(5)}>
                      <ChevronLeft className="w-4 h-4" /> Voltar
                    </LuxuryButton>
                    <LuxuryButton disabled={!acceptedRules || savingBooking} onClick={handleConfirm}>
                      <span>{savingBooking ? 'Validando & Salvando...' : 'Confirmar Reserva'}</span>
                      <CheckCircle2 className="w-4 h-4" />
                    </LuxuryButton>
                  </div>
                </div>
              )}

              {step === 7 && confirmedAppt && (
                <div className="space-y-6 text-center">
                  <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <div>
                    <h4 className="font-serif-editorial text-3xl text-[#23171C]">
                      Horário Pré-Reservado!
                    </h4>
                    <p className="text-xs text-[#23171C]/70 mt-1 max-w-md mx-auto">
                      Efetue o PIX abaixo (chave <strong>{STUDIO_INFO.pixKey}</strong> • {STUDIO_INFO.pixReceiver}) e envie o resumo no WhatsApp da Mayra para concluir.
                    </p>
                  </div>

                  <div className="bg-[#FAF6F5] rounded-3xl p-5 border border-[#C86D84]/25 max-w-sm mx-auto space-y-3">
                    <LocalPixQrCode payload={confirmedAppt.pixPayload} />
                    <p className="font-serif-editorial text-2xl font-bold text-[#C86D84]">
                      {formatBRL(confirmedAppt.finalPrice)}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(confirmedAppt.pixPayload);
                        setCopiedPix(true);
                        setTimeout(() => setCopiedPix(false), 3000);
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#23171C]/15 text-xs font-semibold text-[#23171C] hover:border-[#C86D84] inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {copiedPix ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-600" /> Código PIX Copiado!
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 text-[#C86D84]" /> Copiar PIX Copia e Cola
                        </>
                      )}
                    </button>
                  </div>

                  <div className="space-y-3 pt-1">
                    <a
                      href={buildWhatsappMessageUrl(confirmedAppt)}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white text-sm font-semibold shadow-lg transition-all"
                    >
                      <Send className="w-4 h-4" />
                      Enviar Resumo & Comprovante no WhatsApp da Mayra
                    </a>
                    <button
                      type="button"
                      onClick={onClose}
                      className="block mx-auto text-xs text-[#23171C]/60 hover:text-[#23171C] cursor-pointer"
                    >
                      Fechar janela
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PAINEL ADMINISTRATIVO EXCLUSIVO DA MAYRA (/painel)
// ============================================================================
function AdminPanelPage({
  appointments,
  onCreateAppointment,
  onUpdateAppointmentStatus,
  onCancelAppointment,
  blockedSlots,
  onAddBlockedSlot,
  onDeleteBlockedSlot,
  coupons,
  onAddCoupon,
  onDeleteCoupon,
  referrals,
  referralConfig,
  onUpdateReferralStatus,
  onSaveReferralConfig,
  testimonials,
  onSaveTestimonials,
  campaign,
  onSaveCampaign,
  media,
  onSaveMedia,
  services,
  onSaveServices,
  maintenanceTiers,
  onSaveMaintenanceTiers,
  vacationMode,
  onToggleVacationMode,
  cloudStatus,
  cloudError,
  onManualSync
}) {
  const [pinHashStorage, setPinHashStorage] = useState(() => {
    try {
      return localStorage.getItem('mf_admin_pin_hash') || '';
    } catch {
      return '';
    }
  });
  const [authEmail, setAuthEmail] = useState(() => {
    try {
      return localStorage.getItem('mf_admin_auth_email') || 'mayrafontesnail2@gmail.com';
    } catch {
      return 'mayrafontesnail2@gmail.com';
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [confirmPinSetup, setConfirmPinSetup] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState(0);
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    try {
      const activeFlag = sessionStorage.getItem('mf_admin_session') === 'active';
      const activeUser = String(sessionStorage.getItem('mf_admin_user_email') || '').trim().toLowerCase();
      return activeFlag && isAuthorizedAdminEmail(activeUser);
    } catch {
      return false;
    }
  });

  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayKey, setSelectedDayKey] = useState(() => toDateKey(new Date()));
  const [clientSearch, setClientSearch] = useState('');
  const [copiedReminderId, setCopiedReminderId] = useState('');
  const [panelBannerMsg, setPanelBannerMsg] = useState('');

  const [showEncaixeModal, setShowEncaixeModal] = useState(false);
  const [encaixeForm, setEncaixeForm] = useState({
    clientName: '',
    clientPhone: '',
    serviceId: services[0]?.id || 'molde-f1',
    date: toDateKey(new Date()),
    startTime: '09:00'
  });

  const [blockForm, setBlockForm] = useState({
    date: toDateKey(new Date()),
    fullDay: false,
    startTime: '12:00',
    endTime: '13:30'
  });

  const [newCoupon, setNewCoupon] = useState({ code: '', discountPercent: 10, label: '' });
  const [newTestimonial, setNewTestimonial] = useState({
    name: '',
    neighborhood: '',
    procedure: 'Aplicação Molde F1 na Mão',
    text: ''
  });
  const [newPinInput, setNewPinInput] = useState('');
  const [pinSavedMsg, setPinSavedMsg] = useState('');
  const [mediaSavedMsg, setMediaSavedMsg] = useState('');
  const [blockSavedMsg, setBlockSavedMsg] = useState('');
  const [servicesSavedMsg, setServicesSavedMsg] = useState('');
  const [activeAdminTab, setActiveAdminTab] = useState('dashboard');
  const [copiedStory, setCopiedStory] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [shareServiceId, setShareServiceId] = useState(services[0]?.id || 'molde-f1');
  const [sharePhone, setSharePhone] = useState('');
  const [shareScope, setShareScope] = useState('week');
  const [diagResults, setDiagResults] = useState(null);
  const [diagLoading, setDiagLoading] = useState(false);

  const [draftServices, setDraftServices] = useState(() => services);
  const [draftTiers, setDraftTiers] = useState(() => maintenanceTiers);
  const [newServiceForm, setNewServiceForm] = useState({
    name: '',
    price: '120',
    duration: '120',
    badge: 'Novo',
    shortDesc: '',
    image:
      'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=900&q=85'
  });

  useEffect(() => {
    setDraftServices(services);
  }, [services]);

  useEffect(() => {
    setDraftTiers(maintenanceTiers);
  }, [maintenanceTiers]);

  useEffect(() => {
    supabaseRequest('studio_settings?key=eq.admin_pin_hash')
      .then((rows) => {
        const remote = rows?.[0]?.value;
        if (remote?.hash && isAuthorizedAdminEmail(remote?.ownerEmail || 'mayrafontesnail2@gmail.com')) {
          setPinHashStorage(remote.hash);
          safeSetLocalStorage('mf_admin_pin_hash', remote.hash);
        }
      })
      .catch(() => {});
  }, []);

  const activeAppointmentsList = useMemo(
    () =>
      appointments
        .filter((a) => a.status !== 'cancelled')
        .sort((a, b) => {
          if (a.date !== b.date) return String(a.date).localeCompare(String(b.date));
          return Number(a.startMinutes || 0) - Number(b.startMinutes || 0);
        }),
    [appointments]
  );

  const filteredClientsList = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return activeAppointmentsList;
    return activeAppointmentsList.filter((item) => {
      return (
        String(item.clientName || '').toLowerCase().includes(q) ||
        String(item.clientPhone || '').toLowerCase().includes(q) ||
        String(item.serviceName || '').toLowerCase().includes(q) ||
        String(formatDateBR(item.date) || '').toLowerCase().includes(q)
      );
    });
  }, [activeAppointmentsList, clientSearch]);

  const realtimeChartDays = useMemo(() => {
    const base = new Date();
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const key = toDateKey(d);
      const dayItems = activeAppointmentsList.filter((a) => a.date === key);
      const revenue = dayItems.reduce((sum, item) => sum + Number(item.finalPrice || 0), 0);
      const shortLabel =
        i === 0
          ? `Hoje (${d.getDate()}/${pad2(d.getMonth() + 1)})`
          : `${d
              .toLocaleDateString('pt-BR', { weekday: 'short' })
              .replace('.', '')
              .replace(/^\w/, (c) => c.toUpperCase())} ${d.getDate()}/${pad2(d.getMonth() + 1)}`;
      days.push({
        key,
        shortLabel,
        count: dayItems.length,
        revenue
      });
    }
    const maxRevenue = Math.max(100, ...days.map((d) => d.revenue));
    const maxCount = Math.max(1, ...days.map((d) => d.count));
    return days.map((d) => ({
      ...d,
      revenuePct: Math.max(d.revenue > 0 ? 12 : 4, Math.round((d.revenue / maxRevenue) * 100)),
      countPct: Math.max(d.count > 0 ? 15 : 4, Math.round((d.count / maxCount) * 100))
    }));
  }, [activeAppointmentsList]);

  const serviceBreakdownChart = useMemo(() => {
    const map = new Map();
    for (const appt of activeAppointmentsList) {
      const label = String(appt.serviceName || 'Procedimento').split(' (')[0];
      const current = map.get(label) || { label, count: 0, total: 0 };
      current.count += 1;
      current.total += Number(appt.finalPrice || 0);
      map.set(label, current);
    }
    const list = Array.from(map.values()).sort((a, b) => b.total - a.total);
    const maxTotal = Math.max(1, ...list.map((x) => x.total));
    return list.map((item) => ({
      ...item,
      pct: Math.max(10, Math.round((item.total / maxTotal) * 100))
    }));
  }, [activeAppointmentsList]);

  const isFirstSetup = !pinHashStorage;

  const grantSession = (emailUsed) => {
    const clean = String(emailUsed || '').trim().toLowerCase();
    if (!isAuthorizedAdminEmail(clean)) return false;
    setIsAuthenticated(true);
    try {
      sessionStorage.setItem('mf_admin_session', 'active');
      sessionStorage.setItem('mf_admin_user_email', clean);
    } catch {}
    return true;
  };

  const revokeSession = () => {
    setIsAuthenticated(false);
    try {
      sessionStorage.removeItem('mf_admin_session');
      sessionStorage.removeItem('mf_admin_user_email');
      sessionStorage.removeItem('mf_sb_access_token');
    } catch {}
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    const now = Date.now();
    if (lockoutUntil > now) {
      const secs = Math.ceil((lockoutUntil - now) / 1000);
      setPinError(`Muitas tentativas. Aguarde ${secs}s para tentar novamente.`);
      return;
    }

    const cleanEmail = String(authEmail || '').trim().toLowerCase();
    if (!isAuthorizedAdminEmail(cleanEmail)) {
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      setPinError(
        `Acesso negado: apenas o e-mail oficial da Mayra pode acessar o painel (${nextAttempts}/5).`
      );
      if (nextAttempts >= 5) {
        setLockoutUntil(Date.now() + 60_000);
        setPinError('Acesso bloqueado temporariamente por 60s após 5 tentativas.');
      }
      return;
    }

    const authRes = await signInMayraSupabaseAuth(cleanEmail, pinInput);
    if (authRes.ok) {
      safeSetLocalStorage('mf_admin_auth_email', cleanEmail);
      const hashed = await hashSecretSHA256(`${cleanEmail}::${pinInput}`);
      setPinHashStorage(hashed);
      safeSetLocalStorage('mf_admin_pin_hash', hashed);
      await saveStudioSettingCloud('admin_pin_hash', {
        hash: hashed,
        ownerEmail: cleanEmail
      });
      grantSession(cleanEmail);
      setFailedAttempts(0);
      setPinInput('');
      setConfirmPinSetup('');
      setPinError('');
      return;
    }

    if (isFirstSetup) {
      if (pinInput.trim().length < 8) {
        setPinError(
          'Crie uma senha forte (mínimo 8 caracteres) ou cadastre seu e-mail/senha no Supabase Auth.'
        );
        return;
      }
      if (pinInput !== confirmPinSetup) {
        setPinError('As senhas digitadas não coincidem.');
        return;
      }
      const hashed = await hashSecretSHA256(`${cleanEmail}::${pinInput}`);
      setPinHashStorage(hashed);
      safeSetLocalStorage('mf_admin_auth_email', cleanEmail);
      safeSetLocalStorage('mf_admin_pin_hash', hashed);
      const cloudRes = await saveStudioSettingCloud('admin_pin_hash', {
        hash: hashed,
        ownerEmail: cleanEmail
      });
      if (!cloudRes.ok) {
        setPinSavedMsg(`Aviso Supabase: ${cloudRes.error}`);
      }
      grantSession(cleanEmail);
      setPinInput('');
      setConfirmPinSetup('');
      setPinError('');
      return;
    }

    const candidateHash = await hashSecretSHA256(`${cleanEmail}::${pinInput}`);
    if (candidateHash === pinHashStorage) {
      grantSession(cleanEmail);
      setFailedAttempts(0);
      setPinInput('');
      setPinError('');
    } else {
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      if (nextAttempts >= 5) {
        setLockoutUntil(Date.now() + 60_000);
        setPinError('Acesso bloqueado temporariamente por 60s após 5 tentativas.');
      } else {
        setPinError(
          `${authRes.error || 'Credenciais inválidas'} (${nextAttempts}/5 tentativas).`
        );
      }
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center px-4 py-16 bg-[#FAF6F5]">
        <form
          onSubmit={handleLogin}
          className="bg-white rounded-3xl p-8 sm:p-10 max-w-md w-full shadow-xl border border-[#23171C]/10 text-center space-y-5"
        >
          <BrandMonogram logoUrl={media.logo} showFullLockup={!media.logo} />
          <div>
            <h1 className="font-serif-editorial text-3xl text-[#23171C]">
              {isFirstSetup ? 'Configurar Acesso da Mayra' : 'Acesso Restrito — Mayra'}
            </h1>
            <p className="text-xs text-[#23171C]/65 mt-1">
              {isFirstSetup
                ? 'Cadastre a senha exclusiva da Mayra (mínimo 8 caracteres) para liberar o painel apenas para você'
                : 'Área administrativa exclusiva de Mayra Fontes'}
            </p>
          </div>

          <div className="text-left">
            <label className="block text-[11px] font-semibold text-[#23171C]/75 mb-1">
              E-mail Autorizado da Mayra
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              placeholder="mayrafontesnail2@gmail.com"
              className="w-full px-4 py-3 rounded-2xl border border-[#23171C]/15 text-sm focus:outline-none focus:border-[#C86D84]"
            />
          </div>

          <div className="relative">
            <input
              type={showPin ? 'text' : 'password'}
              autoComplete="current-password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder={isFirstSetup ? 'Crie sua senha (mín. 8 caracteres)' : 'Digite sua senha'}
              className="w-full px-4 py-3.5 rounded-2xl border border-[#23171C]/15 text-center text-base tracking-wider focus:outline-none focus:border-[#C86D84]"
            />
            <button
              type="button"
              onClick={() => setShowPin((v) => !v)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#23171C]/50 hover:text-[#23171C] cursor-pointer"
            >
              {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {isFirstSetup && (
            <input
              type={showPin ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPinSetup}
              onChange={(e) => setConfirmPinSetup(e.target.value)}
              placeholder="Confirme sua senha"
              className="w-full px-4 py-3.5 rounded-2xl border border-[#23171C]/15 text-center text-base tracking-wider focus:outline-none focus:border-[#C86D84]"
            />
          )}

          {pinError && <p className="text-xs text-red-600 font-medium">{pinError}</p>}

          <LuxuryButton type="submit" className="w-full">
            <Lock className="w-4 h-4" />
            <span>{isFirstSetup ? 'Salvar Senha e Entrar' : 'Entrar no Painel'}</span>
          </LuxuryButton>
        </form>
      </div>
    );
  }

  const year = calMonth.getFullYear();
  const month = calMonth.getMonth();
  const firstDayDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const calendarCells = [];
  for (let i = 0; i < firstDayDow; i++) calendarCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${year}-${pad2(month + 1)}-${pad2(d)}`;
    const dayAppts = appointments.filter((a) => a.date === key && a.status !== 'cancelled');
    const isBlocked = blockedSlots.some((b) => b.date === key && b.fullDay);
    calendarCells.push({ day: d, key, count: dayAppts.length, isBlocked });
  }

  const normalizedQuery = clientSearch.trim().toLowerCase();
  const selectedDayAppointments = appointments
    .filter((a) => {
      if (a.date !== selectedDayKey || a.status === 'cancelled') return false;
      if (!normalizedQuery) return true;
      return (
        String(a.clientName || '').toLowerCase().includes(normalizedQuery) ||
        String(a.clientPhone || '').toLowerCase().includes(normalizedQuery)
      );
    })
    .sort((a, b) => a.startMinutes - b.startMinutes);

  const todayObj = new Date();
  const returnReminders = appointments
    .filter((a) => a.status !== 'cancelled')
    .map((a) => {
      const diffDays = Math.floor((todayObj - parseDateKey(a.date)) / (1000 * 60 * 60 * 24));
      return { ...a, diffDays };
    })
    .filter((a) => a.diffDays >= 18 && a.diffDays <= 35);

  const buildAvailableSlotsMessage = () => {
    const targetService = services.find((s) => s.id === shareServiceId) || services[0];
    const duration = targetService?.duration || 120;
    const siteUrl = typeof window !== 'undefined' ? window.location.origin : '';

    if (shareScope === 'day') {
      const freeSlots = getAvailableSlotsForDate(
        selectedDayKey,
        duration,
        appointments,
        blockedSlots,
        vacationMode
      );
      const lines = [
        `✨ *HORÁRIOS DISPONÍVEIS — MAYRA FONTES NAIL STUDIO* ✨`,
        `📅 Data: *${formatDateBR(selectedDayKey)}*`,
        `💅 Procedimento: *${targetService?.name || 'Atendimento'}* (${duration / 60}h)`,
        ``,
        ...(freeSlots.length > 0
          ? freeSlots.map((s) => `• *${formatMinutes(s.startMinutes)}* (${s.label})`)
          : ['• Agenda completa para esta data']),
        ``,
        `📲 Garanta sua vaga pelo link: ${siteUrl}`,
        `Ou me responda por aqui com o horário escolhido! 💕`
      ];
      return lines.join('\n');
    }

    const baseDate = parseDateKey(selectedDayKey);
    const weekBlocks = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(baseDate);
      d.setDate(baseDate.getDate() + i);
      const dayKey = toDateKey(d);
      const dow = d.getDay();
      if (!BUSINESS_HOURS[dow]) continue;
      const freeSlots = getAvailableSlotsForDate(
        dayKey,
        duration,
        appointments,
        blockedSlots,
        vacationMode
      );
      if (freeSlots.length === 0) continue;
      const weekdayName = d
        .toLocaleDateString('pt-BR', { weekday: 'long' })
        .replace('-feira', '')
        .replace(/^\w/, (c) => c.toUpperCase());
      const timesStr = freeSlots.map((s) => formatMinutes(s.startMinutes)).join(' • ');
      weekBlocks.push(`📅 *${weekdayName} (${formatDateBR(dayKey).slice(0, 5)}):*\n   ⏰ ${timesStr}`);
    }

    const lines = [
      `✨ *AGENDA DA SEMANA — MAYRA FONTES NAIL STUDIO* ✨`,
      `💅 Procedimento: *${targetService?.name || 'Atendimento'}* (${duration / 60}h)`,
      ``,
      ...(weekBlocks.length > 0
        ? weekBlocks
        : ['• Agenda da semana completa no momento! Consulte a próxima semana pelo link abaixo.']),
      ``,
      `📲 Reserve online em 1 minuto: ${siteUrl}`,
      `Ou me responda por aqui qual dia e horário prefere! 💕`
    ];
    return lines.join('\n');
  };

  const previewSlotsMessage = buildAvailableSlotsMessage();

  const handleCopyStoriesText = () => {
    navigator.clipboard?.writeText(previewSlotsMessage);
    setCopiedStory(true);
    setTimeout(() => setCopiedStory(false), 2500);
  };

  const handleSendWhatsappSlots = () => {
    const cleanDigits = sharePhone.replace(/\D/g, '');
    const waBase =
      cleanDigits.length >= 10
        ? `https://wa.me/55${cleanDigits}?text=${encodeURIComponent(previewSlotsMessage)}`
        : `https://wa.me/?text=${encodeURIComponent(previewSlotsMessage)}`;
    window.open(waBase, '_blank', 'noopener,noreferrer');
  };

  const handleCopyClientReminder = (appt) => {
    const text = [
      `Olá ${appt.clientName}! Lembrando seu horário no *Mayra Fontes Nail Studio* 💕`,
      `📅 *Data:* ${formatDateBR(appt.date)}`,
      `⏰ *Horário:* ${appt.timeLabel}`,
      `💅 *Serviço:* ${appt.serviceName}`,
      `📍 *Endereço:* ${STUDIO_INFO.address}`,
      `⚠️ Tolerância máxima de 15 min de atraso e atendimento exclusivo sem acompanhantes.`
    ].join('\n');
    navigator.clipboard?.writeText(text);
    setCopiedReminderId(appt.id);
    setTimeout(() => setCopiedReminderId(''), 2500);
  };

  const handleCreateEncaixe = async (e) => {
    e.preventDefault();
    const srv = services.find((s) => s.id === encaixeForm.serviceId) || services[0];
    const [hh, mm] = encaixeForm.startTime.split(':').map(Number);
    const startMinutes = hh * 60 + mm;
    const newAppt = {
      id: `encaixe-${Date.now()}`,
      serviceId: srv.id,
      serviceName: srv.name,
      date: encaixeForm.date,
      startMinutes,
      durationMinutes: srv.duration,
      timeLabel: `${formatMinutes(startMinutes)} às ${formatMinutes(startMinutes + srv.duration)}`,
      clientName: encaixeForm.clientName.trim(),
      clientPhone: encaixeForm.clientPhone.trim(),
      anamnesis: {
        firstTime: 'Encaixe manual',
        allergies: 'Verificado presencialmente',
        nailCondition: 'Normal'
      },
      finalPrice: srv.price,
      status: 'confirmed',
      createdAt: new Date().toISOString()
    };
    const res = await onCreateAppointment(newAppt);
    if (!res.ok) {
      setPanelBannerMsg(`Salvo localmente. Erro Supabase: ${res.error}`);
      setTimeout(() => setPanelBannerMsg(''), 6000);
    } else {
      setPanelBannerMsg('Encaixe salvo na nuvem com sucesso!');
      setTimeout(() => setPanelBannerMsg(''), 4000);
    }
    setSelectedDayKey(encaixeForm.date);
    setShowEncaixeModal(false);
    setEncaixeForm({ ...encaixeForm, clientName: '', clientPhone: '' });
  };

  const handleMediaUpload = async (field, file) => {
    if (!file) return;
    try {
      setMediaSavedMsg('Enviando para a nuvem...');
      const isLogo = field === 'logo';
      const compressed = await compressImageFile(file, isLogo ? 320 : 850, isLogo ? 0.85 : 0.74);
      const nextMedia =
        field === 'gallery'
          ? { ...media, gallery: [compressed, ...(media.gallery || [])] }
          : { ...media, [field]: compressed };
      const res = await onSaveMedia(nextMedia);
      setMediaSavedMsg(
        res.ok
          ? 'Salvo na nuvem! Já aparece no site e no celular.'
          : `Erro Supabase: ${res.error || 'verifique permissões'}`
      );
      setTimeout(() => setMediaSavedMsg(''), 6000);
    } catch (err) {
      setMediaSavedMsg(err?.message || 'Erro ao enviar imagem. Tente uma foto menor.');
    }
  };

  const handleRemoveGalleryPhoto = async (indexToRemove) => {
    const nextGallery = (media.gallery || []).filter((_, idx) => idx !== indexToRemove);
    setMediaSavedMsg('Removendo foto da galeria...');
    const res = await onSaveMedia({ ...media, gallery: nextGallery });
    setMediaSavedMsg(
      res.ok ? 'Foto removida da galeria na nuvem!' : `Erro Supabase: ${res.error}`
    );
    setTimeout(() => setMediaSavedMsg(''), 5000);
  };

  const handleUpdateDraftService = (id, patch) => {
    setDraftServices((prev) =>
      prev.map((srv) => {
        if (srv.id !== id) return srv;
        const updated = { ...srv, ...patch };
        if (typeof patch.duration === 'number' && !Number.isNaN(patch.duration)) {
          const hrs = patch.duration / 60;
          updated.durationLabel =
            Number.isInteger(hrs) ? `${hrs} ${hrs === 1 ? 'hora' : 'horas'}` : `${hrs}h`;
        }
        return updated;
      })
    );
  };

  const handleServicePhotoUpload = async (serviceId, file) => {
    if (!file) return;
    try {
      setServicesSavedMsg('Comprimindo foto do serviço...');
      const compressed = await compressImageFile(file, 850, 0.74);
      const updatedList = draftServices.map((srv) =>
        srv.id === serviceId ? { ...srv, image: compressed } : srv
      );
      setDraftServices(updatedList);
      const res = await onSaveServices(updatedList);
      setServicesSavedMsg(
        res.ok
          ? 'Foto do serviço atualizada na nuvem!'
          : `Salvo localmente. Erro Supabase: ${res.error}`
      );
      setTimeout(() => setServicesSavedMsg(''), 6000);
    } catch (err) {
      setServicesSavedMsg(err?.message || 'Erro ao processar foto do serviço.');
    }
  };

  const handleAddNewService = async (e) => {
    e.preventDefault();
    const cleanName = newServiceForm.name.trim();
    if (!cleanName) return;
    const numericPrice = Math.max(0, Number(newServiceForm.price) || 0);
    const numericDuration = Math.max(30, Number(newServiceForm.duration) || 120);
    const hrs = numericDuration / 60;
    const slugBase = cleanName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const created = {
      id: `${slugBase || 'servico'}-${Date.now().toString().slice(-4)}`,
      name: cleanName,
      shortDesc:
        newServiceForm.shortDesc.trim() ||
        'Atendimento personalizado com acabamento impecável e biossegurança rigorosa.',
      price: numericPrice,
      duration: numericDuration,
      durationLabel: Number.isInteger(hrs) ? `${hrs} ${hrs === 1 ? 'hora' : 'horas'}` : `${hrs}h`,
      image: newServiceForm.image || DEFAULT_MEDIA.heroMain,
      badge: newServiceForm.badge.trim() || 'Exclusivo'
    };

    const nextList = [...draftServices, created];
    setDraftServices(nextList);
    const res = await onSaveServices(nextList);
    setServicesSavedMsg(
      res.ok
        ? `Serviço "${created.name}" adicionado e salvo na nuvem!`
        : `Serviço adicionado. Erro Supabase: ${res.error}`
    );
    setNewServiceForm({
      name: '',
      price: '120',
      duration: '120',
      badge: 'Novo',
      shortDesc: '',
      image: DEFAULT_MEDIA.heroMain
    });
    setTimeout(() => setServicesSavedMsg(''), 6000);
  };

  const handleSaveAllServicesChanges = async () => {
    setServicesSavedMsg('Salvando serviços e tabela de manutenção na nuvem...');
    const [resServices, resTiers] = await Promise.all([
      onSaveServices(draftServices),
      onSaveMaintenanceTiers(draftTiers)
    ]);
    setServicesSavedMsg(
      resServices.ok && resTiers.ok
        ? 'Serviços, preços, durações, descrições e tabela de manutenção salvos na nuvem!'
        : `Aviso: ${resServices.error || resTiers.error || 'verifique permissões'}`
    );
    setTimeout(() => setServicesSavedMsg(''), 6000);
  };

  const confirmedAppointmentsCount = appointments.filter((a) => a.status !== 'cancelled').length;
  const estimatedRevenue = appointments
    .filter((a) => a.status !== 'cancelled')
    .reduce((acc, item) => acc + Number(item.finalPrice || 0), 0);
  const activeCouponsCount = coupons.filter((c) => c.active).length;

  const adminNavItems = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'clientes', label: 'Clientes & Agenda' },
    { id: 'agenda', label: 'Agenda & Horários' },
    { id: 'servicos', label: 'Serviços & Produtos' },
    { id: 'fotos', label: 'Fotos & Logo' },
    { id: 'cupons', label: 'Cupons & Indicação' },
    { id: 'avaliacoes', label: 'Avaliações & Retorno' },
    { id: 'seguranca', label: 'Segurança & Banco' }
  ];

  const renderStatusBadge = (status) => {
    if (status === 'paid') {
      return (
        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
          PIX Confirmado
        </span>
      );
    }
    if (status === 'completed') {
      return (
        <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
          Concluído
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
        Agendado
      </span>
    );
  };

  return (
    <div className="py-8 bg-[#FAF6F5] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {panelBannerMsg && (
          <div className="bg-white border border-[#C86D84]/35 text-[#23171C] px-5 py-3 rounded-2xl text-xs font-semibold flex items-center justify-between shadow-sm">
            <span>{panelBannerMsg}</span>
            <button
              type="button"
              onClick={() => setPanelBannerMsg('')}
              className="text-[#23171C]/50 hover:text-[#23171C] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#23171C]/10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandMonogram logoUrl={media.logo} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-serif-editorial text-2xl sm:text-3xl text-[#23171C]">
                  Painel Administrativo — Mayra Fontes
                </h1>
                {cloudStatus === 'connected' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                    <Cloud className="w-3.5 h-3.5" /> Nuvem Conectada • Salvo Automático
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                    <CloudOff className="w-3.5 h-3.5" /> Modo Local {cloudError ? `(${cloudError})` : ''}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#23171C]/65 mt-0.5">
                Gestão exclusiva do estúdio — use o menu lateral para navegar entre os tópicos
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={async () => {
                setSyncing(true);
                await onManualSync();
                setSyncing(false);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-[#FAF6F5] border border-[#23171C]/15 text-xs font-medium hover:border-[#C86D84] cursor-pointer"
              title="Atualizar agenda da nuvem"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Atualizar
            </button>

            <button
              type="button"
              onClick={() => setShowEncaixeModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#C86D84] text-white text-xs font-semibold hover:bg-[#B45970] cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Novo Encaixe
            </button>

            <button
              type="button"
              onClick={() => onToggleVacationMode(!vacationMode)}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold border cursor-pointer ${
                vacationMode
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white text-[#23171C] border-[#23171C]/15 hover:border-amber-500'
              }`}
            >
              {vacationMode ? 'Modo Férias ATIVO (Retomar)' : 'Pausar Agenda / Folga'}
            </button>

            <button
              type="button"
              onClick={revokeSession}
              className="p-2.5 rounded-full border border-[#23171C]/15 text-[#23171C]/70 hover:text-red-600 cursor-pointer"
              title="Sair"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-3 bg-white rounded-3xl p-4 border border-[#23171C]/10 shadow-sm space-y-1.5 lg:sticky lg:top-6">
            <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#9E5B6B]">
              Menu do Painel
            </p>
            {adminNavItems.map((tab) => {
              const isActive = activeAdminTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveAdminTab(tab.id)}
                  className={`w-full text-left px-4 py-3 rounded-2xl text-xs font-semibold transition-all flex items-center justify-between cursor-pointer ${
                    isActive
                      ? 'bg-[#23171C] text-white shadow-sm'
                      : 'text-[#23171C]/75 hover:bg-[#FAF6F5] hover:text-[#C86D84]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <ChevronRight className={`w-3.5 h-3.5 ${isActive ? 'text-[#E6C79C]' : 'opacity-40'}`} />
                </button>
              );
            })}
          </aside>

          <div className="lg:col-span-9 space-y-6">
            {activeAdminTab === 'dashboard' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <div className="bg-white rounded-3xl p-5 border border-[#C86D84]/20 shadow-sm">
                    <span className="text-[11px] uppercase tracking-wider text-[#9E5B6B] font-semibold">
                      Agendamentos Ativos
                    </span>
                    <p className="font-serif-editorial text-3xl font-bold text-[#23171C] mt-1">
                      {confirmedAppointmentsCount}
                    </p>
                  </div>
                  <div className="bg-white rounded-3xl p-5 border border-[#C86D84]/25 shadow-sm">
                    <span className="text-[11px] uppercase tracking-wider text-[#9E5B6B] font-semibold">
                      Faturamento Previsto
                    </span>
                    <p className="font-serif-editorial text-3xl font-bold text-[#C86D84] mt-1">
                      {formatBRL(estimatedRevenue)}
                    </p>
                  </div>
                  <div className="bg-white rounded-3xl p-5 border border-[#C86D84]/20 shadow-sm">
                    <span className="text-[11px] uppercase tracking-wider text-[#9E5B6B] font-semibold">
                      Indicações Ativas
                    </span>
                    <p className="font-serif-editorial text-3xl font-bold text-[#23171C] mt-1">
                      {referrals.length}
                    </p>
                  </div>
                  <div className="bg-white rounded-3xl p-5 border border-[#C86D84]/20 shadow-sm">
                    <span className="text-[11px] uppercase tracking-wider text-[#9E5B6B] font-semibold">
                      Cupons Ativos
                    </span>
                    <p className="font-serif-editorial text-3xl font-bold text-[#23171C] mt-1">
                      {activeCouponsCount}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                  <div className="xl:col-span-8 bg-white rounded-3xl p-6 border border-[#C86D84]/20 shadow-sm space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] uppercase tracking-[0.2em] text-[#C86D84] font-bold">
                          Tempo Real • Próximos 7 Dias
                        </span>
                        <h2 className="font-serif-editorial text-2xl text-[#23171C]">
                          Faturamento & Clientes por Dia
                        </h2>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FDF2F5] border border-[#F5C6D3] text-[#9E5B6B] text-[11px] font-semibold">
                        <span className="w-2 h-2 rounded-full bg-[#C86D84] animate-pulse" />
                        Atualizado ao vivo
                      </span>
                    </div>

                    <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-52 pt-6 pb-2 px-2 rounded-2xl bg-gradient-to-b from-[#FDF4F7] to-[#FAF6F5] border border-[#F5C6D3]/60">
                      {realtimeChartDays.map((day) => (
                        <button
                          key={day.key}
                          type="button"
                          onClick={() => {
                            setSelectedDayKey(day.key);
                            setActiveAdminTab('clientes');
                          }}
                          title={`${day.shortLabel}: ${day.count} cliente(s) • ${formatBRL(day.revenue)}`}
                          className="h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer"
                        >
                          <span className="text-[10px] font-bold text-[#9E5B6B]">
                            {day.count > 0 ? `${day.count}x` : '0'}
                          </span>
                          <div className="w-full max-w-[36px] flex-1 flex items-end justify-center">
                            <div
                              style={{ height: `${day.revenuePct}%` }}
                              className="w-full rounded-t-xl bg-gradient-to-t from-[#C86D84] via-[#E496AC] to-[#F5C6D3] shadow-sm transition-all duration-500 group-hover:brightness-95"
                            />
                          </div>
                          <span className="text-[10px] font-semibold text-[#23171C]/75 truncate max-w-full">
                            {day.shortLabel}
                          </span>
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#23171C]/65 pt-1">
                      <span>Clique em qualquer barra para abrir as clientes do dia</span>
                      <span className="font-semibold text-[#C86D84]">
                        Total 7 dias:{' '}
                        {formatBRL(
                          realtimeChartDays.reduce((acc, item) => acc + item.revenue, 0)
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="xl:col-span-4 bg-white rounded-3xl p-6 border border-[#C86D84]/20 shadow-sm space-y-4">
                    <div>
                      <span className="text-[10px] uppercase tracking-[0.2em] text-[#C86D84] font-bold">
                        Desempenho em Tempo Real
                      </span>
                      <h3 className="font-serif-editorial text-2xl text-[#23171C]">
                        Procedimentos Agendados
                      </h3>
                    </div>

                    {serviceBreakdownChart.length === 0 ? (
                      <p className="text-xs text-[#23171C]/55 py-10 text-center">
                        Ainda não há agendamentos ativos para exibir no gráfico.
                      </p>
                    ) : (
                      <div className="space-y-3.5">
                        {serviceBreakdownChart.map((srv) => (
                          <div key={srv.label} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-[#23171C] truncate pr-2">
                                {srv.label} ({srv.count})
                              </span>
                              <span className="font-bold text-[#C86D84] shrink-0">
                                {formatBRL(srv.total)}
                              </span>
                            </div>
                            <div className="w-full h-2.5 rounded-full bg-[#FDF2F5] overflow-hidden border border-[#F5C6D3]/60">
                              <div
                                style={{ width: `${srv.pct}%` }}
                                className="h-full rounded-full bg-gradient-to-r from-[#E496AC] to-[#C86D84] transition-all duration-500"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeAdminTab === 'clientes' && (
              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#C86D84]/20 shadow-sm space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#23171C]/10 pb-4">
                  <div>
                    <span className="text-xs uppercase tracking-[0.2em] text-[#C86D84] font-semibold">
                      Lista Completa de Clientes
                    </span>
                    <h2 className="font-serif-editorial text-2xl sm:text-3xl text-[#23171C]">
                      Clientes Agendadas ({filteredClientsList.length})
                    </h2>
                  </div>

                  <div className="relative w-full sm:w-72">
                    <Search className="w-3.5 h-3.5 text-[#23171C]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      placeholder="Buscar por nome, telefone ou serviço..."
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#23171C]/15 bg-[#FAF6F5] text-xs focus:bg-white focus:outline-none focus:border-[#C86D84]"
                    />
                  </div>
                </div>

                {filteredClientsList.length === 0 ? (
                  <p className="text-sm text-[#23171C]/55 py-10 text-center">
                    Nenhuma cliente agendada encontrada no momento.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#23171C]/10 text-[11px] uppercase tracking-wider text-[#9E5B6B]">
                          <th className="py-3 px-3">Cliente</th>
                          <th className="py-3 px-3">Telefone / WhatsApp</th>
                          <th className="py-3 px-3">O que vai fazer</th>
                          <th className="py-3 px-3">Dia</th>
                          <th className="py-3 px-3">Horário</th>
                          <th className="py-3 px-3">Valor & Status</th>
                          <th className="py-3 px-3 text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#23171C]/8">
                        {filteredClientsList.map((appt) => {
                          const phoneDigits = String(appt.clientPhone || '').replace(/\D/g, '');
                          return (
                            <tr key={appt.id} className="hover:bg-[#FDF4F7]/70 transition-colors">
                              <td className="py-3.5 px-3 font-semibold text-[#23171C]">
                                {appt.clientName}
                              </td>
                              <td className="py-3.5 px-3 text-[#23171C]/80">
                                {appt.clientPhone ? (
                                  phoneDigits.length >= 10 ? (
                                    <a
                                      href={`https://wa.me/55${phoneDigits}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:underline"
                                    >
                                      <Phone className="w-3.5 h-3.5" />
                                      {appt.clientPhone}
                                    </a>
                                  ) : (
                                    appt.clientPhone
                                  )
                                ) : (
                                  <span className="text-[#23171C]/40">Não informado</span>
                                )}
                              </td>
                              <td className="py-3.5 px-3 text-[#23171C]/85">{appt.serviceName}</td>
                              <td className="py-3.5 px-3 font-medium text-[#23171C]">
                                {formatDateBR(appt.date)}
                              </td>
                              <td className="py-3.5 px-3 font-semibold text-[#C86D84]">
                                {appt.timeLabel}
                              </td>
                              <td className="py-3.5 px-3">
                                <div className="flex flex-col gap-1">
                                  <span className="font-bold text-[#23171C]">
                                    {formatBRL(appt.finalPrice)}
                                  </span>
                                  {renderStatusBadge(appt.status)}
                                </div>
                              </td>
                              <td className="py-3.5 px-3 text-right whitespace-nowrap space-x-2">
                                {appt.status !== 'paid' && (
                                  <button
                                    type="button"
                                    onClick={() => onUpdateAppointmentStatus(appt.id, 'paid')}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-semibold cursor-pointer"
                                  >
                                    PIX OK
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleCopyClientReminder(appt)}
                                  className="px-2.5 py-1 rounded-lg bg-[#FAF6F5] border border-[#23171C]/15 text-[#23171C] text-[10px] font-semibold cursor-pointer"
                                >
                                  {copiedReminderId === appt.id ? 'Copiado!' : 'Resumo'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onCancelAppointment(appt.id)}
                                  className="text-[11px] text-red-600 hover:underline cursor-pointer"
                                >
                                  Cancelar
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeAdminTab === 'agenda' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                  <div className="xl:col-span-7 bg-white rounded-3xl p-6 border border-[#23171C]/10 shadow-sm">
                    <div className="flex items-center justify-between mb-5">
                      <button
                        type="button"
                        onClick={() => setCalMonth(new Date(year, month - 1, 1))}
                        className="p-2 rounded-full hover:bg-[#FAF6F5] cursor-pointer"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <h2 className="font-serif-editorial text-2xl capitalize text-[#23171C]">
                        {calMonth.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
                      </h2>
                      <button
                        type="button"
                        onClick={() => setCalMonth(new Date(year, month + 1, 1))}
                        className="p-2 rounded-full hover:bg-[#FAF6F5] cursor-pointer"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-[#23171C]/50 mb-2">
                      {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((d) => (
                        <div key={d}>{d}</div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-2">
                      {calendarCells.map((cell, idx) => {
                        if (!cell) return <div key={`empty-${idx}`} />;
                        const isSelected = selectedDayKey === cell.key;
                        return (
                          <button
                            key={cell.key}
                            type="button"
                            onClick={() => setSelectedDayKey(cell.key)}
                            className={`p-2.5 rounded-2xl border text-center transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-[#23171C] text-white border-[#23171C] shadow-md'
                                : cell.isBlocked
                                ? 'bg-red-50 border-red-200 text-red-700'
                                : 'bg-[#FAF6F5] border-transparent hover:border-[#C86D84]'
                            }`}
                          >
                            <span className="block text-sm font-bold">{cell.day}</span>
                            {cell.isBlocked ? (
                              <span className="block text-[9px] uppercase font-bold mt-0.5">Folga</span>
                            ) : cell.count > 0 ? (
                              <span
                                className={`block text-[10px] mt-0.5 font-medium ${
                                  isSelected ? 'text-[#E6C79C]' : 'text-[#C86D84]'
                                }`}
                              >
                                {cell.count} {cell.count === 1 ? 'cliente' : 'clientes'}
                              </span>
                            ) : (
                              <span className="block text-[10px] opacity-40 mt-0.5">Livre</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="xl:col-span-5 bg-white rounded-3xl p-6 border border-[#23171C]/10 shadow-sm space-y-4">
                    <div>
                      <span className="text-xs uppercase tracking-wider text-[#9E5B6B] font-semibold">
                        Agenda do Dia
                      </span>
                      <h3 className="font-serif-editorial text-2xl text-[#23171C]">
                        {formatDateBR(selectedDayKey)} ({selectedDayAppointments.length}{' '}
                        {selectedDayAppointments.length === 1 ? 'pessoa' : 'pessoas'})
                      </h3>
                    </div>

                    <div className="bg-[#FAF6F5] rounded-2xl p-4 border border-[#C86D84]/25 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#9E5B6B]">
                          Enviar Horários Livres
                        </span>
                        <div className="inline-flex rounded-xl bg-white p-0.5 border border-[#23171C]/12 text-[11px] font-semibold">
                          <button
                            type="button"
                            onClick={() => setShareScope('week')}
                            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                              shareScope === 'week'
                                ? 'bg-[#C86D84] text-white'
                                : 'text-[#23171C]/70 hover:text-[#23171C]'
                            }`}
                          >
                            Semana (7 dias)
                          </button>
                          <button
                            type="button"
                            onClick={() => setShareScope('day')}
                            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                              shareScope === 'day'
                                ? 'bg-[#C86D84] text-white'
                                : 'text-[#23171C]/70 hover:text-[#23171C]'
                            }`}
                          >
                            Só {formatDateBR(selectedDayKey).slice(0, 5)}
                          </button>
                        </div>
                      </div>

                      <select
                        value={shareServiceId}
                        onChange={(e) => setShareServiceId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#23171C]/15 bg-white text-xs font-medium text-[#23171C]"
                      >
                        {services.map((s) => (
                          <option key={s.id} value={s.id}>
                            Procedimento: {s.name} ({s.duration / 60}h)
                          </option>
                        ))}
                      </select>

                      <div className="bg-white rounded-xl p-3 border border-[#23171C]/10 text-[11px] text-[#23171C]/80 whitespace-pre-line max-h-36 overflow-y-auto leading-relaxed font-mono">
                        {previewSlotsMessage}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="tel"
                          value={sharePhone}
                          onChange={(e) => setSharePhone(formatPhoneMask(e.target.value))}
                          placeholder="WhatsApp da cliente (opcional)"
                          className="flex-1 min-w-[140px] px-3 py-2 rounded-xl border border-[#23171C]/15 bg-white text-xs"
                        />
                        <button
                          type="button"
                          onClick={handleSendWhatsappSlots}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Enviar WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyStoriesText}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#23171C]/15 text-xs font-semibold text-[#23171C] hover:border-[#C86D84] cursor-pointer"
                        >
                          {copiedStory ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-[#C86D84]" />
                          )}
                          {copiedStory ? 'Copiado!' : 'Copiar'}
                        </button>
                      </div>
                    </div>

                    {selectedDayAppointments.length === 0 ? (
                      <p className="text-sm text-[#23171C]/50 py-8 text-center">
                        Nenhuma cliente agendada para este dia.
                      </p>
                    ) : (
                      <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                        {selectedDayAppointments.map((appt) => (
                          <div
                            key={appt.id}
                            className="p-4 rounded-2xl bg-[#FAF6F5] border border-[#23171C]/10 space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="text-xs font-bold text-[#C86D84]">{appt.timeLabel}</span>
                                <h4 className="font-serif-editorial text-xl font-semibold text-[#23171C]">
                                  {appt.clientName}
                                </h4>
                                <p className="text-xs text-[#23171C]/75">{appt.serviceName}</p>
                              </div>
                              <span className="font-serif-editorial text-lg font-bold text-[#23171C]">
                                {formatBRL(appt.finalPrice)}
                              </span>
                            </div>

                            <div className="flex items-center justify-between pt-1">
                              {appt.clientPhone && appt.clientPhone.replace(/\D/g, '').length >= 10 && (
                                <a
                                  href={`https://wa.me/55${appt.clientPhone.replace(/\D/g, '')}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                                >
                                  <Phone className="w-3.5 h-3.5" /> Chamar
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => onCancelAppointment(appt.id)}
                                className="text-xs text-red-600 hover:underline cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-white rounded-3xl p-6 border border-[#23171C]/10 space-y-4">
                  <h3 className="font-serif-editorial text-2xl text-[#23171C]">Bloquear Horário / Folga</h3>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs items-center">
                    <input
                      type="date"
                      value={blockForm.date}
                      onChange={(e) => setBlockForm({ ...blockForm, date: e.target.value })}
                      className="px-3.5 py-2.5 rounded-xl border border-[#23171C]/15"
                    />
                    <label className="flex items-center gap-2 font-medium">
                      <input
                        type="checkbox"
                        checked={blockForm.fullDay}
                        onChange={(e) => setBlockForm({ ...blockForm, fullDay: e.target.checked })}
                        className="accent-[#C86D84]"
                      />
                      Bloquear dia inteiro (Folga)
                    </label>
                    {!blockForm.fullDay && (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="time"
                          value={blockForm.startTime}
                          onChange={(e) => setBlockForm({ ...blockForm, startTime: e.target.value })}
                          className="px-3 py-2 rounded-xl border border-[#23171C]/15"
                        />
                        <input
                          type="time"
                          value={blockForm.endTime}
                          onChange={(e) => setBlockForm({ ...blockForm, endTime: e.target.value })}
                          className="px-3 py-2 rounded-xl border border-[#23171C]/15"
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        const [sh, sm] = blockForm.startTime.split(':').map(Number);
                        const [eh, em] = blockForm.endTime.split(':').map(Number);
                        setBlockSavedMsg('Salvando bloqueio...');
                        const res = await onAddBlockedSlot({
                          id: `blk-${Date.now()}`,
                          date: blockForm.date,
                          fullDay: blockForm.fullDay,
                          startMinutes: sh * 60 + sm,
                          endMinutes: eh * 60 + em
                        });
                        setBlockSavedMsg(
                          res.ok
                            ? 'Bloqueio salvo na nuvem!'
                            : `Erro ao salvar: ${res.error || 'verifique permissões SQL'}`
                        );
                        setTimeout(() => setBlockSavedMsg(''), 6000);
                      }}
                      className="py-2.5 px-4 rounded-xl bg-[#23171C] text-white font-semibold hover:bg-[#C86D84] transition-colors cursor-pointer"
                    >
                      Salvar Bloqueio
                    </button>
                  </div>
                  {blockSavedMsg && (
                    <p className="text-xs font-semibold text-[#C86D84]">{blockSavedMsg}</p>
                  )}

                  {blockedSlots.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-2 border-t border-[#23171C]/10">
                      {blockedSlots.map((b) => (
                        <div
                          key={b.id}
                          className="flex items-center justify-between text-xs bg-[#FAF6F5] px-3 py-2 rounded-xl"
                        >
                          <span>
                            {formatDateBR(b.date)} •{' '}
                            {b.fullDay
                              ? 'Dia inteiro'
                              : `${formatMinutes(b.startMinutes)}-${formatMinutes(b.endMinutes)}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteBlockedSlot(b.id)}
                            className="text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeAdminTab === 'servicos' && (
              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#23171C]/10 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#23171C]/10 pb-4">
                  <div>
                    <span className="text-xs uppercase tracking-[0.2em] text-[#9E5B6B] font-semibold">
                      Catálogo de Serviços & Produtos
                    </span>
                    <h3 className="font-serif-editorial text-2xl sm:text-3xl text-[#23171C]">
                      Editar Serviços, Preços, Descrições & Fotos
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveAllServicesChanges}
                    className="px-5 py-2.5 rounded-full bg-[#C86D84] hover:bg-[#B45970] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                  >
                    Salvar Alterações dos Serviços
                  </button>
                </div>

                {servicesSavedMsg && (
                  <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-4 py-2.5 rounded-2xl">
                    {servicesSavedMsg}
                  </p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {draftServices.map((srv) => (
                    <div
                      key={srv.id}
                      className="p-4 rounded-2xl bg-[#FAF6F5] border border-[#23171C]/10 space-y-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className="relative w-20 h-20 rounded-2xl overflow-hidden border border-[#23171C]/15 shrink-0 bg-white">
                          <img src={srv.image} alt={srv.name} className="w-full h-full object-cover" />
                          <label
                            title="Trocar foto do serviço"
                            className="absolute inset-0 bg-black/45 text-white text-[10px] font-semibold flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity cursor-pointer"
                          >
                            Trocar Foto
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleServicePhotoUpload(srv.id, e.target.files?.[0])}
                            />
                          </label>
                        </div>

                        <div className="flex-1 space-y-2">
                          <input
                            type="text"
                            value={srv.name}
                            onChange={(e) => handleUpdateDraftService(srv.id, { name: e.target.value })}
                            placeholder="Nome do procedimento"
                            className="w-full px-3 py-1.5 rounded-xl border border-[#23171C]/15 bg-white text-xs font-semibold"
                          />
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[10px] text-[#23171C]/60">Preço (R$)</label>
                              <input
                                type="number"
                                value={srv.price}
                                onChange={(e) =>
                                  handleUpdateDraftService(srv.id, { price: Number(e.target.value) })
                                }
                                className="w-full px-2.5 py-1 rounded-lg border border-[#23171C]/15 bg-white text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[#23171C]/60">Duração (min)</label>
                              <input
                                type="number"
                                step="30"
                                value={srv.duration}
                                onChange={(e) =>
                                  handleUpdateDraftService(srv.id, { duration: Number(e.target.value) })
                                }
                                className="w-full px-2.5 py-1 rounded-lg border border-[#23171C]/15 bg-white text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[#23171C]/60">Selo</label>
                              <input
                                type="text"
                                value={srv.badge || ''}
                                onChange={(e) => handleUpdateDraftService(srv.id, { badge: e.target.value })}
                                className="w-full px-2.5 py-1 rounded-lg border border-[#23171C]/15 bg-white text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-[#23171C]/70 mb-1">
                          Descrição do Serviço
                        </label>
                        <textarea
                          rows={2}
                          value={srv.shortDesc}
                          onChange={(e) => handleUpdateDraftService(srv.id, { shortDesc: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#23171C]/15 bg-white text-xs"
                        />
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#9E5B6B] cursor-pointer hover:underline">
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>Trocar foto deste serviço</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleServicePhotoUpload(srv.id, e.target.files?.[0])}
                          />
                        </label>

                        {draftServices.length > 1 && (
                          <button
                            type="button"
                            onClick={async () => {
                              const filtered = draftServices.filter((item) => item.id !== srv.id);
                              setDraftServices(filtered);
                              await onSaveServices(filtered);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] text-red-600 hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Excluir
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleAddNewService}
                  className="p-5 rounded-2xl bg-[#FAF6F5] border border-dashed border-[#C86D84] space-y-3"
                >
                  <h4 className="font-serif-editorial text-xl font-semibold text-[#23171C]">
                    + Adicionar Novo Procedimento / Serviço
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <input
                      type="text"
                      required
                      placeholder="Nome do novo serviço (Ex: Banho de Gel)"
                      value={newServiceForm.name}
                      onChange={(e) => setNewServiceForm({ ...newServiceForm, name: e.target.value })}
                      className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-[#23171C]/15 bg-white"
                    />
                    <input
                      type="number"
                      required
                      placeholder="Preço (R$)"
                      value={newServiceForm.price}
                      onChange={(e) => setNewServiceForm({ ...newServiceForm, price: e.target.value })}
                      className="px-3.5 py-2.5 rounded-xl border border-[#23171C]/15 bg-white"
                    />
                    <input
                      type="number"
                      step="30"
                      required
                      placeholder="Duração (min, ex: 120)"
                      value={newServiceForm.duration}
                      onChange={(e) => setNewServiceForm({ ...newServiceForm, duration: e.target.value })}
                      className="px-3.5 py-2.5 rounded-xl border border-[#23171C]/15 bg-white"
                    />
                  </div>

                  <textarea
                    rows={2}
                    placeholder="Descrição detalhada do novo procedimento..."
                    value={newServiceForm.shortDesc}
                    onChange={(e) => setNewServiceForm({ ...newServiceForm, shortDesc: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#23171C]/15 bg-white text-xs"
                  />

                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#23171C] hover:bg-[#C86D84] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Adicionar Serviço ao Site
                  </button>
                </form>
              </div>
            )}

            {activeAdminTab === 'fotos' && (
              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#23171C]/10 space-y-5">
                <h3 className="font-serif-editorial text-2xl text-[#23171C]">Todas as Fotos & Logo</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  {[
                    { key: 'logo', label: 'Logo Oficial' },
                    { key: 'heroMain', label: 'Foto Principal (Capa)' },
                    { key: 'mayraPrimary', label: 'Foto da Mayra 1' },
                    { key: 'mayraSecondary', label: 'Foto da Mayra 2' },
                    { key: 'beforeImg', label: 'Foto Antes (Comparador)' },
                    { key: 'afterImg', label: 'Foto Depois (Comparador)' },
                    { key: 'gallery', label: '+ Adicionar na Galeria' }
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-center gap-2 p-3.5 rounded-2xl border border-dashed border-[#C86D84] bg-[#FAF6F5] hover:bg-[#C86D84]/10 cursor-pointer font-medium text-center"
                    >
                      <ImageIcon className="w-4 h-4 text-[#C86D84] shrink-0" />
                      <span>{item.label}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleMediaUpload(item.key, e.target.files?.[0])}
                      />
                    </label>
                  ))}
                </div>
                {mediaSavedMsg && (
                  <p className="text-xs text-emerald-700 font-semibold">{mediaSavedMsg}</p>
                )}

                {(media.gallery || []).length > 0 && (
                  <div className="pt-3 border-t border-[#23171C]/10 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9E5B6B]">
                      Fotos da Galeria ({media.gallery.length})
                    </p>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {media.gallery.map((gImg, idx) => (
                        <div
                          key={idx}
                          className="relative group rounded-xl overflow-hidden aspect-square border border-[#23171C]/10"
                        >
                          <img src={gImg} alt={`Galeria ${idx + 1}`} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => handleRemoveGalleryPhoto(idx)}
                            title="Remover foto"
                            className="absolute top-1 right-1 p-1 rounded-full bg-red-600 text-white opacity-90 hover:opacity-100 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeAdminTab === 'cupons' && (
              <div className="space-y-6">
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#C86D84]/25 shadow-sm space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-xs uppercase tracking-[0.2em] text-[#C86D84] font-semibold">
                        Programa Indique & Ganhe
                      </span>
                      <h3 className="font-serif-editorial text-2xl text-[#23171C]">
                        Indicações & Desconto Configurável
                      </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <label className="flex items-center gap-1.5">
                        <span>Desconto indicação (%):</span>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={referralConfig?.referrerRewardPercent ?? 0}
                          onChange={(e) =>
                            onSaveReferralConfig({
                              ...referralConfig,
                              referrerRewardPercent: Math.max(0, Number(e.target.value) || 0)
                            })
                          }
                          className="w-16 px-2 py-1 rounded-lg border border-[#23171C]/15"
                        />
                      </label>
                      <label className="flex items-center gap-1.5">
                        <span>Teto (%):</span>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={referralConfig?.maxStackedPercent ?? 0}
                          onChange={(e) =>
                            onSaveReferralConfig({
                              ...referralConfig,
                              maxStackedPercent: Math.max(0, Number(e.target.value) || 0)
                            })
                          }
                          className="w-16 px-2 py-1 rounded-lg border border-[#23171C]/15"
                        />
                      </label>
                    </div>
                  </div>

                  {referrals.length === 0 ? (
                    <p className="text-xs text-[#23171C]/55 py-4 text-center">
                      Nenhuma indicação registrada ainda.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {referrals.map((ref) => (
                        <div
                          key={ref.id}
                          className="p-4 rounded-2xl bg-[#FAF6F5] border border-[#23171C]/10 flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#23171C]">
                              Indicou: {ref.referrerName}{' '}
                              {ref.referrerPhone ? `(${ref.referrerPhone})` : ''} • Código:{' '}
                              <span className="font-mono text-[#C86D84]">{ref.referralCode}</span>
                            </p>
                            <p className="text-[#23171C]/70">
                              Amiga indicada: <strong>{ref.referredName}</strong>{' '}
                              {ref.referredPhone ? `(${ref.referredPhone})` : ''} • Desconto:{' '}
                              <strong>
                                {Number(ref.rewardPercent ?? referralConfig?.referrerRewardPercent ?? 0) > 0
                                  ? `${Number(ref.rewardPercent ?? referralConfig?.referrerRewardPercent ?? 0)}%`
                                  : 'Sob regra do estúdio'}
                              </strong>
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                ref.status === 'confirmed'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {ref.status === 'confirmed' ? 'Confirmada' : 'Pendente'}
                            </span>
                            {ref.status !== 'confirmed' && (
                              <button
                                type="button"
                                onClick={() => onUpdateReferralStatus(ref.id, 'confirmed')}
                                className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-semibold cursor-pointer"
                              >
                                Aprovar Indicação
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#23171C]/10 space-y-5">
                  <h3 className="font-serif-editorial text-2xl text-[#23171C]">Cupons & Campanha</h3>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      placeholder="Código do cupom"
                      value={newCoupon.code}
                      onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                      className="flex-1 min-w-[140px] px-3.5 py-2.5 rounded-xl border border-[#23171C]/15 text-xs uppercase"
                    />
                    <input
                      type="number"
                      placeholder="% OFF"
                      value={newCoupon.discountPercent}
                      onChange={(e) =>
                        setNewCoupon({ ...newCoupon, discountPercent: Number(e.target.value) })
                      }
                      className="w-28 px-3.5 py-2.5 rounded-xl border border-[#23171C]/15 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newCoupon.code.trim()) return;
                        onAddCoupon({
                          code: newCoupon.code.trim().toUpperCase(),
                          discountPercent: newCoupon.discountPercent || 10,
                          label: newCoupon.label || 'Cupom Promocional',
                          active: true
                        });
                        setNewCoupon({ code: '', discountPercent: 10, label: '' });
                      }}
                      className="px-6 py-2.5 rounded-xl bg-[#C86D84] text-white text-xs font-semibold cursor-pointer"
                    >
                      Criar Cupom
                    </button>
                  </div>

                  <div className="space-y-2">
                    {coupons.map((c) => (
                      <div
                        key={c.code}
                        className="flex items-center justify-between text-xs bg-[#FAF6F5] px-4 py-2.5 rounded-xl"
                      >
                        <span>
                          <strong>{c.code}</strong> ({c.discountPercent}% OFF)
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteCoupon(c.code)}
                          className="text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeAdminTab === 'avaliacoes' && (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="bg-white rounded-3xl p-6 border border-[#23171C]/10 space-y-4">
                  <h3 className="font-serif-editorial text-2xl text-[#23171C]">
                    Avaliações na Página Inicial
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <input
                      type="text"
                      placeholder="Nome da cliente"
                      value={newTestimonial.name}
                      onChange={(e) => setNewTestimonial({ ...newTestimonial, name: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-[#23171C]/15"
                    />
                    <input
                      type="text"
                      placeholder="Bairro"
                      value={newTestimonial.neighborhood}
                      onChange={(e) =>
                        setNewTestimonial({ ...newTestimonial, neighborhood: e.target.value })
                      }
                      className="px-3 py-2 rounded-xl border border-[#23171C]/15"
                    />
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Depoimento da cliente..."
                    value={newTestimonial.text}
                    onChange={(e) => setNewTestimonial({ ...newTestimonial, text: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#23171C]/15 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newTestimonial.name.trim() || !newTestimonial.text.trim()) return;
                      onSaveTestimonials([
                        ...testimonials,
                        { id: `t-${Date.now()}`, ...newTestimonial, rating: 5 }
                      ]);
                      setNewTestimonial({
                        name: '',
                        neighborhood: '',
                        procedure: 'Aplicação Molde F1 na Mão',
                        text: ''
                      });
                    }}
                    className="px-5 py-2 rounded-xl bg-[#23171C] text-white text-xs font-semibold cursor-pointer"
                  >
                    Adicionar Avaliação
                  </button>

                  <div className="space-y-2 pt-2">
                    {testimonials.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between text-xs bg-[#FAF6F5] px-3 py-2 rounded-xl"
                      >
                        <span className="truncate pr-2">
                          <strong>{t.name}:</strong> {t.text}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSaveTestimonials(testimonials.filter((x) => x.id !== t.id))}
                          className="text-red-600 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-3xl p-6 border border-[#23171C]/10 space-y-4">
                  <h3 className="font-serif-editorial text-2xl text-[#23171C]">
                    Lembretes de Retorno
                  </h3>
                  <p className="text-xs text-[#23171C]/65">
                    Clientes entre 18 e 35 dias do último atendimento:
                  </p>
                  {returnReminders.length === 0 ? (
                    <p className="text-xs text-[#23171C]/50 py-8 text-center">
                      Nenhuma cliente na janela de retorno hoje.
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-64 overflow-y-auto">
                      {returnReminders.map((r) => {
                        const msg = `Oi ${r.clientName}, tudo bem? ✨ Já faz ${r.diffDays} dias desde seu último atendimento no Mayra Fontes Nail Studio! Vamos agendar sua manutenção para manter suas unhas saudáveis e impecáveis?`;
                        return (
                          <div
                            key={r.id}
                            className="p-3 rounded-2xl bg-[#FAF6F5] flex items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <p className="font-semibold">{r.clientName}</p>
                              <p className="text-[#C86D84]">{r.diffDays} dias atrás</p>
                            </div>
                            <a
                              href={`https://wa.me/55${r.clientPhone.replace(/\D/g, '')}?text=${encodeURIComponent(
                                msg
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-1.5 rounded-full bg-emerald-600 text-white font-medium"
                            >
                              Lembrar
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeAdminTab === 'seguranca' && (
              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#23171C]/10 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-serif-editorial text-2xl text-[#23171C]">
                      Segurança & Diagnóstico do Banco
                    </h3>
                    <p className="text-xs text-[#23171C]/65">
                      Altere sua senha administrativa ou teste a gravação nas 4 tabelas da nuvem
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={diagLoading}
                    onClick={async () => {
                      setDiagLoading(true);
                      const r = await runCloudDiagnostics();
                      setDiagResults(r);
                      setDiagLoading(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FAF6F5] border border-[#23171C]/15 text-xs font-semibold hover:border-[#C86D84] cursor-pointer"
                  >
                    <Database className="w-3.5 h-3.5 text-[#C86D84]" />
                    {diagLoading ? 'Testando...' : 'Testar Banco'}
                  </button>
                </div>

                {diagResults && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    {diagResults.map((d) => (
                      <div
                        key={d.table}
                        className={`p-3 rounded-2xl border ${
                          d.ok
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-red-50 border-red-200 text-red-800'
                        }`}
                      >
                        <p className="font-bold">{d.table}</p>
                        <p className="mt-0.5">{d.ok ? '✅ Gravando 100% na nuvem' : `❌ ${d.error}`}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-3 border-t border-[#23171C]/10 max-w-lg">
                  <label className="block text-xs font-semibold mb-1.5">
                    Alterar Senha da Mayra (mín. 8 caracteres)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      placeholder="Nova senha forte"
                      value={newPinInput}
                      onChange={(e) => setNewPinInput(e.target.value)}
                      className="flex-1 px-3.5 py-2 rounded-xl border border-[#23171C]/15 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (newPinInput.trim().length < 8) {
                          setPinSavedMsg('Use pelo menos 8 caracteres.');
                          return;
                        }
                        const activeEmail = 'mayrafontesnail2@gmail.com';
                        const hashed = await hashSecretSHA256(`${activeEmail}::${newPinInput.trim()}`);
                        setPinHashStorage(hashed);
                        safeSetLocalStorage('mf_admin_pin_hash', hashed);
                        const cloudRes = await saveStudioSettingCloud('admin_pin_hash', {
                          hash: hashed,
                          ownerEmail: activeEmail
                        });
                        setNewPinInput('');
                        setPinSavedMsg(
                          cloudRes.ok
                            ? 'Senha atualizada e sincronizada na nuvem!'
                            : `Erro Supabase: ${cloudRes.error}`
                        );
                        setTimeout(() => setPinSavedMsg(''), 6000);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#23171C] text-white text-xs font-semibold cursor-pointer"
                    >
                      Salvar Senha
                    </button>
                  </div>
                  {pinSavedMsg && <p className="text-xs text-[#C86D84] mt-1.5 font-medium">{pinSavedMsg}</p>}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showEncaixeModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateEncaixe}
            className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif-editorial text-2xl text-[#23171C]">Novo Encaixe Manual</h3>
              <button
                type="button"
                onClick={() => setShowEncaixeModal(false)}
                className="p-1.5 rounded-full hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Nome da cliente"
              value={encaixeForm.clientName}
              onChange={(e) => setEncaixeForm({ ...encaixeForm, clientName: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-[#23171C]/15 text-sm"
            />
            <input
              type="tel"
              placeholder="WhatsApp (opcional)"
              value={encaixeForm.clientPhone}
              onChange={(e) =>
                setEncaixeForm({ ...encaixeForm, clientPhone: formatPhoneMask(e.target.value) })
              }
              className="w-full px-4 py-2.5 rounded-xl border border-[#23171C]/15 text-sm"
            />
            <select
              value={encaixeForm.serviceId}
              onChange={(e) => setEncaixeForm({ ...encaixeForm, serviceId: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-[#23171C]/15 text-sm"
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                required
                value={encaixeForm.date}
                onChange={(e) => setEncaixeForm({ ...encaixeForm, date: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl border border-[#23171C]/15 text-sm"
              />
              <input
                type="time"
                required
                value={encaixeForm.startTime}
                onChange={(e) => setEncaixeForm({ ...encaixeForm, startTime: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl border border-[#23171C]/15 text-sm"
              />
            </div>
            <LuxuryButton type="submit" className="w-full">
              <span>Salvar Encaixe</span>
            </LuxuryButton>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// COMPONENTE PRINCIPAL (ROTEAMENTO PUSHSTATE + SINCRONIZAÇÃO NUVEM + ?ref=)
// ============================================================================
const VALID_ROUTES = [
  '/',
  '/procedimentos',
  '/antes-e-depois',
  '/galeria',
  '/indicacoes',
  '/sobre',
  '/experiencia',
  '/duvidas',
  '/painel'
];

function resolveInitialRoute() {
  if (typeof window === 'undefined') return '/';
  const pathname = window.location.pathname || '/';
  if (VALID_ROUTES.includes(pathname)) return pathname;
  const hashRoute = window.location.hash.replace(/^#/, '');
  if (VALID_ROUTES.includes(hashRoute)) return hashRoute;
  return '/';
}

export default function App() {
  const [currentPath, setCurrentPath] = useState(resolveInitialRoute);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingPreService, setBookingPreService] = useState(null);
  const [bookingPreCoupon, setBookingPreCoupon] = useState(null);
  const [cloudStatus, setCloudStatus] = useState('connecting');
  const [cloudError, setCloudError] = useState('');

  const [services, setServices] = useState(() => {
    try {
      const saved = localStorage.getItem('mf_services');
      return saved ? JSON.parse(saved) : DEFAULT_SERVICES;
    } catch {
      return DEFAULT_SERVICES;
    }
  });

  const [maintenanceTiers, setMaintenanceTiers] = useState(() => {
    try {
      const saved = localStorage.getItem('mf_maintenance_tiers');
      return saved ? JSON.parse(saved) : DEFAULT_MAINTENANCE_TIERS;
    } catch {
      return DEFAULT_MAINTENANCE_TIERS;
    }
  });

  const [appointments, setAppointments] = useState(() => {
    try {
      const saved = localStorage.getItem('mf_appointments');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [blockedSlots, setBlockedSlots] = useState(() => {
    try {
      const saved = localStorage.getItem('mf_blocked_slots');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [coupons, setCoupons] = useState(() => {
    try {
      const saved = localStorage.getItem('mf_coupons');
      return saved ? JSON.parse(saved) : DEFAULT_COUPONS;
    } catch {
      return DEFAULT_COUPONS;
    }
  });

  const [referrals, setReferrals] = useState(() => {
    try {
      const saved = localStorage.getItem('mf_referrals');
      return saved ? JSON.parse(saved) : DEFAULT_REFERRALS;
    } catch {
      return DEFAULT_REFERRALS;
    }
  });

  const [referralConfig, setReferralConfig] = useState(() => {
    try {
      const saved = localStorage.getItem('mf_referral_config');
      return saved ? JSON.parse(saved) : DEFAULT_REFERRAL_CONFIG;
    } catch {
      return DEFAULT_REFERRAL_CONFIG;
    }
  });

  const [testimonials, setTestimonials] = useState(() => {
    try {
      const saved = localStorage.getItem('mf_testimonials');
      return saved ? JSON.parse(saved) : DEFAULT_TESTIMONIALS;
    } catch {
      return DEFAULT_TESTIMONIALS;
    }
  });

  const [campaign, setCampaign] = useState(() => {
    try {
      const saved = localStorage.getItem('mf_campaign');
      return saved ? JSON.parse(saved) : DEFAULT_CAMPAIGN;
    } catch {
      return DEFAULT_CAMPAIGN;
    }
  });

  const [media, setMedia] = useState(() => {
    try {
      const saved = localStorage.getItem('mf_media');
      return saved ? JSON.parse(saved) : DEFAULT_MEDIA;
    } catch {
      return DEFAULT_MEDIA;
    }
  });

  const [vacationMode, setVacationMode] = useState(() => {
    try {
      return localStorage.getItem('mf_vacation') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const refCode = params.get('ref');
      if (refCode && refCode.trim()) {
        setBookingPreCoupon(refCode.trim().toUpperCase());
        setBookingOpen(true);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#1D1418"/><circle cx="32" cy="32" r="27" fill="none" stroke="#E6C79C" stroke-width="1.5"/><path d="M21 26 C26 16, 36 16, 34 27 C32 32, 26 33, 21 31 Z" fill="#F5C6D3"/><path d="M36 27 C42 20, 48 25, 43 33 C40 37, 36 35, 36 31 Z" fill="#E496AC"/><rect x="29" y="34" width="6" height="12" rx="1.5" fill="#E6C79C"/><text x="32" y="55" text-anchor="middle" font-family="Georgia,serif" font-size="9" font-style="italic" fill="#FAF6F5">MF</text></svg>`;
      const iconHref = media.logo || `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgIcon)}`;
      let linkEl = document.querySelector("link[rel~='icon']");
      if (!linkEl) {
        linkEl = document.createElement('link');
        linkEl.rel = 'icon';
        document.head.appendChild(linkEl);
      }
      linkEl.href = iconHref;
    } catch {}
  }, [media.logo]);

  const syncFromSupabase = useCallback(async () => {
    const { url, key } = getSupabaseConfig();
    if (!url || !key) {
      setCloudStatus('local');
      setCloudError('Chaves ausentes');
      return [];
    }
    try {
      const [apptsRows, blocksRows, couponsRows, settingsRows] = await Promise.all([
        supabaseRequest('appointments?select=*&order=date.asc,start_minutes.asc'),
        supabaseRequest('blocked_slots?select=*'),
        supabaseRequest('coupons?select=*'),
        supabaseRequest('studio_settings?select=*')
      ]);

      let mappedAppts = [];
      if (Array.isArray(apptsRows)) {
        mappedAppts = apptsRows.map((row) => ({
          id: row.id,
          serviceId: row.service_id,
          serviceName: row.service_name,
          date: row.date,
          startMinutes: Number(row.start_minutes),
          durationMinutes: Number(row.duration_minutes),
          timeLabel:
            row.time_label ||
            `${formatMinutes(Number(row.start_minutes))} às ${formatMinutes(
              Number(row.start_minutes) + Number(row.duration_minutes)
            )}`,
          clientName: row.client_name,
          clientPhone: row.client_phone,
          anamnesis: row.anamnesis || {},
          originalPrice: Number(row.original_price ?? row.final_price),
          discountAmount: Number(row.discount_amount ?? 0),
          finalPrice: Number(row.final_price),
          couponCode: row.coupon_code || null,
          pixPayload: row.pix_payload || '',
          status: row.status || 'confirmed',
          createdAt: row.created_at
        }));
        setAppointments(mappedAppts);
      }

      if (Array.isArray(blocksRows)) {
        setBlockedSlots(
          blocksRows.map((b) => ({
            id: b.id,
            date: b.date,
            fullDay: Boolean(b.full_day),
            startMinutes: Number(b.start_minutes || 0),
            endMinutes: Number(b.end_minutes || 0)
          }))
        );
      }

      if (Array.isArray(couponsRows) && couponsRows.length > 0) {
        setCoupons(
          couponsRows.map((c) => ({
            code: c.code,
            discountPercent: Number(c.discount_percent),
            label: c.label || '',
            active: Boolean(c.active)
          }))
        );
      }

      if (Array.isArray(settingsRows)) {
        for (const item of settingsRows) {
          if (item.key === 'testimonials' && Array.isArray(item.value)) {
            setTestimonials(item.value);
          } else if (item.key === 'campaign' && item.value) {
            setCampaign(item.value);
          } else if (item.key === 'media' && item.value) {
            setMedia((prev) => ({ ...prev, ...item.value }));
          } else if (item.key === 'services' && Array.isArray(item.value) && item.value.length > 0) {
            setServices(item.value);
          } else if (
            item.key === 'maintenance_tiers' &&
            Array.isArray(item.value) &&
            item.value.length > 0
          ) {
            setMaintenanceTiers(item.value);
          } else if (item.key === 'referrals' && Array.isArray(item.value)) {
            setReferrals(item.value);
          } else if (item.key === 'referral_config' && item.value) {
            setReferralConfig((prev) => ({ ...prev, ...item.value }));
          } else if (item.key === 'vacation_mode' && typeof item.value?.active === 'boolean') {
            setVacationMode(item.value.active);
          }
        }
      }

      await pingSupabaseHeartbeat();
      setCloudStatus('connected');
      setCloudError('');
      return mappedAppts;
    } catch (err) {
      setCloudStatus('local');
      setCloudError(err?.message || 'Erro de conexão');
      return [];
    }
  }, []);

  useEffect(() => {
    syncFromSupabase();
  }, [syncFromSupabase]);

  useEffect(() => {
    const syncRoute = () => {
      setCurrentPath(resolveInitialRoute());
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  useEffect(() => {
    safeSetLocalStorage('mf_appointments', JSON.stringify(appointments));
  }, [appointments]);

  useEffect(() => {
    safeSetLocalStorage('mf_blocked_slots', JSON.stringify(blockedSlots));
  }, [blockedSlots]);

  useEffect(() => {
    safeSetLocalStorage('mf_coupons', JSON.stringify(coupons));
  }, [coupons]);

  useEffect(() => {
    safeSetLocalStorage('mf_referrals', JSON.stringify(referrals));
  }, [referrals]);

  useEffect(() => {
    safeSetLocalStorage('mf_referral_config', JSON.stringify(referralConfig));
  }, [referralConfig]);

  useEffect(() => {
    safeSetLocalStorage('mf_testimonials', JSON.stringify(testimonials));
  }, [testimonials]);

  useEffect(() => {
    safeSetLocalStorage('mf_campaign', JSON.stringify(campaign));
  }, [campaign]);

  useEffect(() => {
    safeSetLocalStorage('mf_media', JSON.stringify(media));
  }, [media]);

  useEffect(() => {
    safeSetLocalStorage('mf_services', JSON.stringify(services));
  }, [services]);

  useEffect(() => {
    safeSetLocalStorage('mf_maintenance_tiers', JSON.stringify(maintenanceTiers));
  }, [maintenanceTiers]);

  useEffect(() => {
    safeSetLocalStorage('mf_vacation', String(vacationMode));
  }, [vacationMode]);

  const handleBeforeConfirmSync = async (dateStr, startMinutes, durationMinutes) => {
    const latestAppts = await syncFromSupabase();
    const listToCheck = latestAppts.length > 0 ? latestAppts : appointments;
    const endMinutes = startMinutes + durationMinutes;
    const conflict = listToCheck.some(
      (a) =>
        a.date === dateStr &&
        a.status !== 'cancelled' &&
        startMinutes < a.startMinutes + a.durationMinutes &&
        endMinutes > a.startMinutes
    );
    return { conflict };
  };

  const handleCreateAppointment = async (newAppt) => {
    setAppointments((prev) => [...prev, newAppt]);
    try {
      await supabaseRequest('appointments', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          id: newAppt.id,
          service_id: newAppt.serviceId,
          service_name: newAppt.serviceName,
          date: newAppt.date,
          start_minutes: newAppt.startMinutes,
          duration_minutes: newAppt.durationMinutes,
          time_label: newAppt.timeLabel,
          client_name: newAppt.clientName,
          client_phone: newAppt.clientPhone,
          anamnesis: newAppt.anamnesis || {},
          original_price: newAppt.originalPrice ?? newAppt.finalPrice,
          discount_amount: newAppt.discountAmount ?? 0,
          final_price: newAppt.finalPrice,
          coupon_code: newAppt.couponCode || null,
          pix_payload: newAppt.pixPayload || '',
          status: newAppt.status || 'confirmed'
        })
      });
      setCloudStatus('connected');
      setCloudError('');
      return { ok: true };
    } catch (err) {
      const msg = err?.message || 'Erro ao salvar agendamento';
      setCloudStatus('local');
      setCloudError(msg);
      return { ok: false, error: msg };
    }
  };

  const handleUpdateAppointmentStatus = async (apptId, nextStatus) => {
    setAppointments((prev) =>
      prev.map((item) => (item.id === apptId ? { ...item, status: nextStatus } : item))
    );
    try {
      await supabaseRequest(
        `appointments?id=eq.${encodeURIComponent(apptId)}`,
        {
          method: 'PATCH',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ status: nextStatus })
        },
        true
      );
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message };
    }
  };

  const handleCancelAppointment = async (apptId) => {
    return await handleUpdateAppointmentStatus(apptId, 'cancelled');
  };

  const handleAddBlockedSlot = async (block) => {
    setBlockedSlots((prev) => [...prev, block]);
    try {
      await supabaseRequest(
        'blocked_slots',
        {
          method: 'POST',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({
            id: block.id,
            date: block.date,
            full_day: block.fullDay,
            start_minutes: block.startMinutes,
            end_minutes: block.endMinutes
          })
        },
        true
      );
      setCloudStatus('connected');
      setCloudError('');
      return { ok: true };
    } catch (err) {
      const msg = err?.message || 'Erro desconhecido';
      setCloudStatus('local');
      setCloudError(msg);
      return { ok: false, error: msg };
    }
  };

  const handleDeleteBlockedSlot = async (blockId) => {
    setBlockedSlots((prev) => prev.filter((x) => x.id !== blockId));
    try {
      await supabaseRequest(
        `blocked_slots?id=eq.${encodeURIComponent(blockId)}`,
        {
          method: 'DELETE',
          headers: { Prefer: 'return=minimal' }
        },
        true
      );
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message };
    }
  };

  const handleAddCoupon = async (couponObj) => {
    setCoupons((prev) => [...prev.filter((c) => c.code !== couponObj.code), couponObj]);
    try {
      await supabaseRequest(
        'coupons?on_conflict=code',
        {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify({
            code: couponObj.code,
            discount_percent: couponObj.discountPercent,
            label: couponObj.label,
            active: couponObj.active
          })
        },
        true
      );
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message };
    }
  };

  const handleDeleteCoupon = async (code) => {
    setCoupons((prev) => prev.filter((x) => x.code !== code));
    try {
      await supabaseRequest(
        `coupons?code=eq.${encodeURIComponent(code)}`,
        {
          method: 'DELETE',
          headers: { Prefer: 'return=minimal' }
        },
        true
      );
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message };
    }
  };

  const handleRegisterReferral = async (entry) => {
    const nextList = [entry, ...referrals];
    setReferrals(nextList);
    safeSetLocalStorage('mf_referrals', JSON.stringify(nextList));
    return await saveStudioSettingCloud('referrals', nextList);
  };

  const handleUpdateReferralStatus = async (refId, nextStatus) => {
    const nextList = referrals.map((r) => (r.id === refId ? { ...r, status: nextStatus } : r));
    setReferrals(nextList);
    safeSetLocalStorage('mf_referrals', JSON.stringify(nextList));
    return await saveStudioSettingCloud('referrals', nextList);
  };

  const handleSaveReferralConfig = async (nextConfig) => {
    setReferralConfig(nextConfig);
    safeSetLocalStorage('mf_referral_config', JSON.stringify(nextConfig));
    return await saveStudioSettingCloud('referral_config', nextConfig);
  };

  const handleSaveTestimonials = async (nextList) => {
    setTestimonials(nextList);
    return await saveStudioSettingCloud('testimonials', nextList);
  };

  const handleSaveCampaign = async (nextCamp) => {
    setCampaign(nextCamp);
    return await saveStudioSettingCloud('campaign', nextCamp);
  };

  const handleSaveMedia = async (nextMedia) => {
    setMedia(nextMedia);
    const res = await saveStudioSettingCloud('media', nextMedia);
    if (res.ok) {
      setCloudStatus('connected');
      setCloudError('');
    } else {
      setCloudStatus('local');
      setCloudError(res.error || '');
    }
    return res;
  };

  const handleSaveServices = async (nextServices) => {
    setServices(nextServices);
    const res = await saveStudioSettingCloud('services', nextServices);
    if (res.ok) {
      setCloudStatus('connected');
      setCloudError('');
    } else {
      setCloudStatus('local');
      setCloudError(res.error || '');
    }
    return res;
  };

  const handleSaveMaintenanceTiers = async (nextTiers) => {
    setMaintenanceTiers(nextTiers);
    return await saveStudioSettingCloud('maintenance_tiers', nextTiers);
  };

  const handleToggleVacationMode = async (nextVal) => {
    const resolvedVal = typeof nextVal === 'boolean' ? nextVal : !vacationMode;
    setVacationMode(resolvedVal);
    safeSetLocalStorage('mf_vacation', String(resolvedVal));
    const res = await saveStudioSettingCloud('vacation_mode', { active: resolvedVal });
    if (res.ok) {
      setCloudStatus('connected');
      setCloudError('');
    } else {
      setCloudStatus('local');
      setCloudError(res.error || '');
    }
    return res;
  };

  const navigate = (path) => {
    const targetPath = VALID_ROUTES.includes(path) ? path : '/';
    setCurrentPath(targetPath);
    try {
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ path: targetPath }, '', targetPath);
      }
    } catch {
      try {
        window.location.hash = targetPath;
      } catch {}
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenBooking = (serviceId = null, couponCode = null) => {
    setBookingPreService(serviceId);
    setBookingPreCoupon(couponCode);
    setBookingOpen(true);
  };

  const weeklyFreeSlots = useMemo(
    () => countWeeklyFreeSlots(appointments, blockedSlots, vacationMode),
    [appointments, blockedSlots, vacationMode]
  );

  const activeTopCoupon = useMemo(() => coupons.find((c) => c.active), [coupons]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6F5] text-[#23171C] selection:bg-[#C86D84]/25">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=Plus+Jakarta+Sans:wght@300;400;500;600;700&display=swap');
        body {
          font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
        }
        .font-serif-editorial {
          font-family: 'Cormorant Garamond', Georgia, serif;
        }
        @keyframes floatSlow {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
        .animate-float {
          animation: floatSlow 4.5s ease-in-out infinite;
        }
      `}</style>

      {currentPath !== '/painel' && (
        <Header
          currentPath={currentPath}
          navigate={navigate}
          onOpenBooking={handleOpenBooking}
          media={media}
          activeCoupon={activeTopCoupon}
        />
      )}

      <main className="flex-1">
        {currentPath === '/procedimentos' && (
          <ProceduresPage
            services={services}
            maintenanceTiers={maintenanceTiers}
            onOpenBooking={handleOpenBooking}
          />
        )}
        {currentPath === '/antes-e-depois' && (
          <BeforeAfterPage media={media} onOpenBooking={handleOpenBooking} />
        )}
        {currentPath === '/galeria' && (
          <GalleryPage media={media} onOpenBooking={handleOpenBooking} />
        )}
        {currentPath === '/indicacoes' && (
          <ReferralProgramPage
            referralConfig={referralConfig}
            referrals={referrals}
            activeReferralCode={bookingPreCoupon}
            onRegisterReferral={handleRegisterReferral}
            onOpenBooking={handleOpenBooking}
          />
        )}
        {currentPath === '/sobre' && (
          <AboutPage media={media} onOpenBooking={handleOpenBooking} />
        )}
        {currentPath === '/experiencia' && (
          <ExperiencePage onOpenBooking={handleOpenBooking} />
        )}
        {currentPath === '/duvidas' && (
          <FaqPage referralConfig={referralConfig} onOpenBooking={handleOpenBooking} />
        )}
        {currentPath === '/painel' && (
          <AdminPanelPage
            appointments={appointments}
            onCreateAppointment={handleCreateAppointment}
            onUpdateAppointmentStatus={handleUpdateAppointmentStatus}
            onCancelAppointment={handleCancelAppointment}
            blockedSlots={blockedSlots}
            onAddBlockedSlot={handleAddBlockedSlot}
            onDeleteBlockedSlot={handleDeleteBlockedSlot}
            coupons={coupons}
            onAddCoupon={handleAddCoupon}
            onDeleteCoupon={handleDeleteCoupon}
            referrals={referrals}
            referralConfig={referralConfig}
            onUpdateReferralStatus={handleUpdateReferralStatus}
            onSaveReferralConfig={handleSaveReferralConfig}
            testimonials={testimonials}
            onSaveTestimonials={handleSaveTestimonials}
            campaign={campaign}
            onSaveCampaign={handleSaveCampaign}
            media={media}
            onSaveMedia={handleSaveMedia}
            services={services}
            onSaveServices={handleSaveServices}
            maintenanceTiers={maintenanceTiers}
            onSaveMaintenanceTiers={handleSaveMaintenanceTiers}
            vacationMode={vacationMode}
            onToggleVacationMode={handleToggleVacationMode}
            cloudStatus={cloudStatus}
            cloudError={cloudError}
            onManualSync={syncFromSupabase}
          />
        )}
        {![
          '/procedimentos',
          '/antes-e-depois',
          '/galeria',
          '/indicacoes',
          '/sobre',
          '/experiencia',
          '/duvidas',
          '/painel'
        ].includes(currentPath) && (
          <HomePage
            services={services}
            media={media}
            testimonials={testimonials}
            campaign={campaign}
            weeklyFreeSlots={weeklyFreeSlots}
            onOpenBooking={handleOpenBooking}
            navigate={navigate}
          />
        )}
      </main>

      {currentPath !== '/painel' && (
        <Footer navigate={navigate} onOpenBooking={handleOpenBooking} media={media} />
      )}

      <BookingWizardModal
        isOpen={bookingOpen}
        onClose={() => setBookingOpen(false)}
        services={services}
        maintenanceTiers={maintenanceTiers}
        appointments={appointments}
        blockedSlots={blockedSlots}
        coupons={coupons}
        referrals={referrals}
        referralConfig={referralConfig}
        vacationMode={vacationMode}
        initialServiceId={bookingPreService}
        initialCouponCode={bookingPreCoupon}
        onConfirmBooking={handleCreateAppointment}
        onBeforeConfirmSync={handleBeforeConfirmSync}
      />
    </div>
  );
}

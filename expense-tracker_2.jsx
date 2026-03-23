import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  PieChart, Pie, Cell, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area
} from "recharts";

/* ===================== GLOBAL STYLES ===================== */
const GLOBAL_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=Space+Mono:wght@400;700&family=DM+Sans:wght@300;400;500;600&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #060B18; font-family: 'DM Sans', sans-serif; color: #E2E8F0; }
  ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: #1E3A5F; border-radius: 4px; }
  .mono { font-family: 'Space Mono', monospace; }
  .syne { font-family: 'Syne', sans-serif; }
  @keyframes fadeUp { from { opacity:0; transform: translateY(12px); } to { opacity:1; transform: translateY(0); } }
  @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:0.4; } }
  @keyframes shimmer { from { background-position: -200% 0; } to { background-position: 200% 0; } }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes slideIn { from { opacity:0; transform: translateX(20px); } to { opacity:1; transform: translateX(0); } }
  @keyframes blink { 0%,100% { opacity:1; } 50% { opacity:0; } }
  .fade-up { animation: fadeUp 0.4s ease forwards; }
  .slide-in { animation: slideIn 0.3s ease forwards; }
  .typing-dot { display:inline-block; width:6px; height:6px; border-radius:50%; background:#22D3EE; animation: pulse 1s ease infinite; }
  .typing-dot:nth-child(2) { animation-delay: 0.2s; } .typing-dot:nth-child(3) { animation-delay: 0.4s; }
`;

/* ===================== CONSTANTS ===================== */
const CATS = {
  Food: { color: '#F59E0B', bg: '#F59E0B22', icon: '🍕' },
  Transport: { color: '#3B82F6', bg: '#3B82F622', icon: '🚗' },
  Entertainment: { color: '#A78BFA', bg: '#A78BFA22', icon: '🎬' },
  Bills: { color: '#F87171', bg: '#F8717122', icon: '📄' },
  Shopping: { color: '#F472B6', bg: '#F472B622', icon: '🛍️' },
  Healthcare: { color: '#34D399', bg: '#34D39922', icon: '💊' },
  Education: { color: '#22D3EE', bg: '#22D3EE22', icon: '📚' },
  Travel: { color: '#FB923C', bg: '#FB923C22', icon: '✈️' },
  Other: { color: '#94A3B8', bg: '#94A3B822', icon: '💰' },
};

const PAY_METHODS = ['Cash', 'Credit Card', 'Debit Card', 'UPI', 'Bank Transfer'];
const VIEWS = ['dashboard', 'transactions', 'analytics', 'budgets'];
const VIEW_ICONS = { dashboard: '⊞', transactions: '≡', analytics: '◎', budgets: '⬡' };
const VIEW_LABELS = { dashboard: 'Dashboard', transactions: 'Transactions', analytics: 'Analytics', budgets: 'Budgets' };

const AI_TOOLS = [
  {
    name: "add_expense",
    description: "Add one or more expenses when user mentions spending money. Infer category from context.",
    input_schema: {
      type: "object",
      properties: {
        expenses: {
          type: "array",
          items: {
            type: "object",
            properties: {
              amount: { type: "number", description: "Amount in dollars" },
              category: { type: "string", enum: Object.keys(CATS), description: "Inferred category" },
              description: { type: "string", description: "What the expense was for" },
              date: { type: "string", description: "YYYY-MM-DD, or 'today', 'yesterday'" },
              merchant: { type: "string" },
              paymentMethod: { type: "string" }
            },
            required: ["amount", "category", "description", "date"]
          }
        }
      },
      required: ["expenses"]
    }
  },
  {
    name: "get_expenses",
    description: "Query expenses to answer questions about spending amounts, history, or patterns.",
    input_schema: {
      type: "object",
      properties: {
        period: { type: "string", enum: ["today", "this_week", "this_month", "last_month", "last_week", "all"] },
        category: { type: "string", enum: Object.keys(CATS) },
        limit: { type: "number" },
        sortBy: { type: "string", enum: ["amount_desc", "amount_asc", "date_desc", "date_asc"] },
        startDate: { type: "string" },
        endDate: { type: "string" }
      }
    }
  },
  {
    name: "update_expense",
    description: "Modify an existing expense. Use selector='last_added' to update the most recent expense.",
    input_schema: {
      type: "object",
      properties: {
        id: { type: "string" },
        selector: { type: "string", enum: ["last_added"], description: "Use last_added to target the most recent expense" },
        updates: {
          type: "object",
          properties: {
            amount: { type: "number" },
            category: { type: "string", enum: Object.keys(CATS) },
            description: { type: "string" },
            date: { type: "string" },
            merchant: { type: "string" }
          }
        }
      },
      required: ["updates"]
    }
  },
  {
    name: "delete_expense",
    description: "Delete expenses. Use selector='last_added' to delete the most recent expense.",
    input_schema: {
      type: "object",
      properties: {
        ids: { type: "array", items: { type: "string" } },
        selector: { type: "string", enum: ["last_added"] }
      }
    }
  },
  {
    name: "get_analytics",
    description: "Get spending analytics, budget status, and financial insights.",
    input_schema: {
      type: "object",
      properties: {
        type: { type: "string", enum: ["summary", "by_category", "comparison", "budget_status", "insights"] },
        period: { type: "string", enum: ["today", "this_week", "this_month", "last_month", "all"], default: "this_month" }
      },
      required: ["type"]
    }
  }
];

/* ===================== UTILITIES ===================== */
const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const fmt = (n) => '$' + Math.abs(+n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const parseDate = (d) => {
  if (!d || d === 'today') return new Date().toISOString().split('T')[0];
  if (d === 'yesterday') { const y = new Date(); y.setDate(y.getDate() - 1); return y.toISOString().split('T')[0]; }
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  return new Date().toISOString().split('T')[0];
};

const monthRange = (ago = 0) => {
  const d = new Date();
  const s = new Date(d.getFullYear(), d.getMonth() - ago, 1);
  const e = new Date(d.getFullYear(), d.getMonth() - ago + 1, 0);
  return { start: s.toISOString().split('T')[0], end: e.toISOString().split('T')[0] };
};

const byPeriod = (list, period) => {
  const today = new Date(), ts = today.toISOString().split('T')[0];
  if (period === 'today') return list.filter(e => e.date === ts);
  if (period === 'this_week') { const d = new Date(today); d.setDate(today.getDate() - 7); return list.filter(e => new Date(e.date) >= d); }
  if (period === 'this_month') { const r = monthRange(0); return list.filter(e => e.date >= r.start && e.date <= r.end); }
  if (period === 'last_month') { const r = monthRange(1); return list.filter(e => e.date >= r.start && e.date <= r.end); }
  if (period === 'last_week') { const a = new Date(today); a.setDate(today.getDate() - 7); const b = new Date(today); b.setDate(today.getDate() - 14); return list.filter(e => new Date(e.date) >= b && new Date(e.date) < a); }
  return list;
};

const total = (arr) => arr.reduce((s, e) => s + (+e.amount), 0);

const groupByCategory = (arr) => arr.reduce((acc, e) => { acc[e.category] = (acc[e.category] || 0) + (+e.amount); return acc; }, {});

const formatShortDate = (s) => {
  const d = new Date(s + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

/* ===================== STORAGE HELPERS ===================== */
const store = {
  async get(k) { try { const r = await window.storage.get(k); return r ? JSON.parse(r.value) : null; } catch { return null; } },
  async set(k, v) { try { await window.storage.set(k, JSON.stringify(v)); } catch {} }
};

/* ===================== STAT CARD ===================== */
const StatCard = ({ label, value, sub, accent }) => (
  <div className="fade-up" style={{ background: 'linear-gradient(135deg, #0D1826 0%, #0A1020 100%)', border: '1px solid #1A2940', borderRadius: 16, padding: '20px 24px', flex: 1 }}>
    <div style={{ fontSize: 11, letterSpacing: 2, color: '#4A6080', textTransform: 'uppercase', marginBottom: 8, fontFamily: 'DM Sans', fontWeight: 600 }}>{label}</div>
    <div className="mono" style={{ fontSize: 28, fontWeight: 700, color: accent || '#22D3EE', letterSpacing: -1 }}>{value}</div>
    {sub && <div style={{ fontSize: 12, color: '#4A6080', marginTop: 4 }}>{sub}</div>}
  </div>
);

/* ===================== AUTH SCREEN ===================== */
const AuthScreen = ({ onAuth }) => {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState('');

  const handleSubmit = async () => {
    setErr('');
    if (!email || !pass) { setErr('Please fill all fields'); return; }
    if (mode === 'signup' && !name) { setErr('Please enter your name'); return; }

    if (mode === 'login') {
      const users = (await store.get('users')) || {};
      if (!users[email] || users[email].pass !== btoa(pass)) { setErr('Invalid credentials'); return; }
      const user = { name: users[email].name, email };
      await store.set('currentUser', user);
      onAuth(user);
    } else {
      const users = (await store.get('users')) || {};
      if (users[email]) { setErr('Email already registered'); return; }
      users[email] = { name, pass: btoa(pass) };
      await store.set('users', users);
      const user = { name, email };
      await store.set('currentUser', user);
      onAuth(user);
    }
  };

  const demoLogin = async () => {
    const users = (await store.get('users')) || {};
    if (!users['demo@spend.ai']) {
      users['demo@spend.ai'] = { name: 'Alex Chen', pass: btoa('demo123') };
      await store.set('users', users);
    }
    // Seed demo expenses
    const existing = await store.get('expenses_demo@spend.ai');
    if (!existing) {
      const now = new Date();
      const demos = [];
      const cats = ['Food', 'Transport', 'Entertainment', 'Bills', 'Shopping', 'Healthcare'];
      const descs = [['Whole Foods', 45], ['Netflix', 15], ['Uber', 18], ['Electric Bill', 89], ['Zara', 65], ['CVS', 32],
        ['Starbucks', 6.5], ['Chipotle', 12], ['Gas', 55], ['Amazon', 78], ['Gym', 45], ['Restaurant', 42]];
      for (let i = 0; i < 12; i++) {
        const d = new Date(now); d.setDate(now.getDate() - Math.floor(Math.random() * 30));
        demos.push({ id: genId(), amount: descs[i][1], category: cats[i % cats.length], description: descs[i][0], merchant: descs[i][0], date: d.toISOString().split('T')[0], paymentMethod: 'Credit Card', createdAt: d.toISOString() });
      }
      await store.set('expenses_demo@spend.ai', demos);
    }
    const user = { name: 'Alex Chen', email: 'demo@spend.ai' };
    await store.set('currentUser', user);
    onAuth(user);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#060B18', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
      <style>{GLOBAL_CSS}</style>
      {/* Background orbs */}
      <div style={{ position: 'absolute', width: 500, height: 500, borderRadius: '50%', background: 'radial-gradient(circle, #22D3EE08, transparent 70%)', top: '-20%', right: '-10%', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', width: 400, height: 400, borderRadius: '50%', background: 'radial-gradient(circle, #F59E0B06, transparent 70%)', bottom: '-10%', left: '-5%', pointerEvents: 'none' }} />

      <div className="fade-up" style={{ background: 'linear-gradient(145deg, #0D1826, #0A1020)', border: '1px solid #1A2940', borderRadius: 24, padding: 40, width: 400, position: 'relative', zIndex: 1 }}>
        <div className="syne" style={{ fontSize: 28, fontWeight: 800, color: '#E2E8F0', marginBottom: 4 }}>SpendAI<span style={{ color: '#22D3EE' }}>.</span></div>
        <div style={{ fontSize: 13, color: '#4A6080', marginBottom: 32 }}>Intelligent expense tracking</div>

        {/* Mode toggle */}
        <div style={{ display: 'flex', background: '#070B14', borderRadius: 10, padding: 4, marginBottom: 24, border: '1px solid #1A2940' }}>
          {['login', 'signup'].map(m => (
            <button key={m} onClick={() => setMode(m)} style={{ flex: 1, padding: '8px 0', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600, fontFamily: 'DM Sans', transition: 'all 0.2s', background: mode === m ? '#1A3A5C' : 'transparent', color: mode === m ? '#22D3EE' : '#4A6080' }}>
              {m === 'login' ? 'Sign In' : 'Sign Up'}
            </button>
          ))}
        </div>

        {mode === 'signup' && <Input label="Full Name" value={name} onChange={setName} placeholder="Alex Chen" />}
        <Input label="Email" value={email} onChange={setEmail} placeholder="you@email.com" type="email" />
        <Input label="Password" value={pass} onChange={setPass} placeholder="••••••••" type="password" />

        {err && <div style={{ fontSize: 12, color: '#F87171', marginBottom: 16, padding: '8px 12px', background: '#F8717110', borderRadius: 8 }}>{err}</div>}

        <button onClick={handleSubmit} style={{ width: '100%', padding: '12px', background: 'linear-gradient(135deg, #22D3EE, #0891B2)', border: 'none', borderRadius: 10, color: '#060B18', fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: 'Syne, sans-serif', letterSpacing: 0.5, transition: 'opacity 0.2s' }} onMouseEnter={e => e.target.style.opacity = '0.9'} onMouseLeave={e => e.target.style.opacity = '1'}>
          {mode === 'login' ? 'Sign In' : 'Create Account'}
        </button>

        <div style={{ textAlign: 'center', margin: '16px 0', color: '#2A3A50', fontSize: 12 }}>— or —</div>

        <button onClick={demoLogin} style={{ width: '100%', padding: '11px', background: 'transparent', border: '1px solid #1A3A5C', borderRadius: 10, color: '#22D3EE', fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'DM Sans', transition: 'all 0.2s' }} onMouseEnter={e => { e.target.style.background = '#1A3A5C22'; }} onMouseLeave={e => { e.target.style.background = 'transparent'; }}>
          Try Demo Account
        </button>
      </div>
    </div>
  );
};

const Input = ({ label, value, onChange, placeholder, type = 'text' }) => (
  <div style={{ marginBottom: 16 }}>
    <div style={{ fontSize: 11, color: '#4A6080', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 6, fontWeight: 600 }}>{label}</div>
    <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      style={{ width: '100%', padding: '10px 14px', background: '#070B14', border: '1px solid #1A2940', borderRadius: 10, color: '#E2E8F0', fontSize: 14, fontFamily: 'DM Sans', outline: 'none', transition: 'border-color 0.2s' }}
      onFocus={e => e.target.style.borderColor = '#22D3EE'} onBlur={e => e.target.style.borderColor = '#1A2940'} />
  </div>
);

/* ===================== EXPENSE MODAL ===================== */
const ExpenseModal = ({ expense, onSave, onClose }) => {
  const [form, setForm] = useState(expense || { amount: '', category: 'Food', description: '', date: new Date().toISOString().split('T')[0], merchant: '', paymentMethod: 'Credit Card' });
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#060B18CC', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, backdropFilter: 'blur(4px)' }}>
      <div className="fade-up" style={{ background: '#0D1826', border: '1px solid #1A2940', borderRadius: 20, padding: 32, width: 440 }}>
        <div className="syne" style={{ fontSize: 18, fontWeight: 700, color: '#E2E8F0', marginBottom: 24 }}>{expense ? 'Edit Expense' : 'Add Expense'}</div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div style={{ gridColumn: '1 / -1' }}>
            <FieldLabel>Amount ($)</FieldLabel>
            <input value={form.amount} onChange={e => set('amount', e.target.value)} placeholder="0.00" type="number"
              style={{ width: '100%', padding: '10px 14px', background: '#070B14', border: '1px solid #1A2940', borderRadius: 10, color: '#22D3EE', fontSize: 20, fontFamily: 'Space Mono, monospace', fontWeight: 700, outline: 'none' }}
              onFocus={e => e.target.style.borderColor = '#22D3EE'} onBlur={e => e.target.style.borderColor = '#1A2940'} />
          </div>
          <div>
            <FieldLabel>Category</FieldLabel>
            <select value={form.category} onChange={e => set('category', e.target.value)}
              style={{ width: '100%', padding: '10px 14px', background: '#070B14', border: '1px solid #1A2940', borderRadius: 10, color: '#E2E8F0', fontSize: 13, fontFamily: 'DM Sans', outline: 'none' }}>
              {Object.keys(CATS).map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <FieldLabel>Date</FieldLabel>
            <input type="date" value={form.date} onChange={e => set('date', e.target.value)}
              style={{ width: '100%', padding: '10px 14px', background: '#070B14', border: '1px solid #1A2940', borderRadius: 10, color: '#E2E8F0', fontSize: 13, fontFamily: 'DM Sans', outline: 'none' }} />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <FieldLabel>Description</FieldLabel>
            <input value={form.description} onChange={e => set('description', e.target.value)} placeholder="What was this for?"
              style={{ width: '100%', padding: '10px 14px', background: '#070B14', border: '1px solid #1A2940', borderRadius: 10, color: '#E2E8F0', fontSize: 13, fontFamily: 'DM Sans', outline: 'none' }}
              onFocus={e => e.target.style.borderColor = '#22D3EE'} onBlur={e => e.target.style.borderColor = '#1A2940'} />
          </div>
          <div>
            <FieldLabel>Merchant</FieldLabel>
            <input value={form.merchant} onChange={e => set('merchant', e.target.value)} placeholder="Optional"
              style={{ width: '100%', padding: '10px 14px', background: '#070B14', border: '1px solid #1A2940', borderRadius: 10, color: '#E2E8F0', fontSize: 13, fontFamily: 'DM Sans', outline: 'none' }}
              onFocus={e => e.target.style.borderColor = '#22D3EE'} onBlur={e => e.target.style.borderColor = '#1A2940'} />
          </div>
          <div>
            <FieldLabel>Payment</FieldLabel>
            <select value={form.paymentMethod} onChange={e => set('paymentMethod', e.target.value)}
              style={{ width: '100%', padding: '10px 14px', background: '#070B14', border: '1px solid #1A2940', borderRadius: 10, color: '#E2E8F0', fontSize: 13, fontFamily: 'DM Sans', outline: 'none' }}>
              {PAY_METHODS.map(p => <option key={p}>{p}</option>)}
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
          <button onClick={onClose} style={{ flex: 1, padding: '11px', background: 'transparent', border: '1px solid #1A2940', borderRadius: 10, color: '#4A6080', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'DM Sans' }}>Cancel</button>
          <button onClick={() => { if (!form.amount || !form.description) return; onSave({ ...form, amount: parseFloat(form.amount) }); }} style={{ flex: 2, padding: '11px', background: 'linear-gradient(135deg, #22D3EE, #0891B2)', border: 'none', borderRadius: 10, color: '#060B18', fontWeight: 700, fontSize: 13, cursor: 'pointer', fontFamily: 'Syne, sans-serif' }}>Save Expense</button>
        </div>
      </div>
    </div>
  );
};

const FieldLabel = ({ children }) => (
  <div style={{ fontSize: 11, color: '#4A6080', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 6, fontWeight: 600 }}>{children}</div>
);

/* ===================== DASHBOARD ===================== */
const Dashboard = ({ expenses, budgets, onAddExpense }) => {
  const thisMonth = useMemo(() => byPeriod(expenses, 'this_month'), [expenses]);
  const lastMonth = useMemo(() => byPeriod(expenses, 'last_month'), [expenses]);
  const thisTotal = total(thisMonth);
  const lastTotal = total(lastMonth);
  const change = lastTotal > 0 ? ((thisTotal - lastTotal) / lastTotal * 100).toFixed(1) : null;

  const catData = useMemo(() => {
    const g = groupByCategory(thisMonth);
    return Object.entries(g).map(([name, value]) => ({ name, value: +value.toFixed(2) })).sort((a, b) => b.value - a.value);
  }, [thisMonth]);

  const trendData = useMemo(() => {
    const days = {};
    const now = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now); d.setDate(now.getDate() - i);
      const key = d.toISOString().split('T')[0];
      days[key] = 0;
    }
    expenses.forEach(e => { if (days[e.date] !== undefined) days[e.date] += +e.amount; });
    return Object.entries(days).map(([date, amount]) => ({ date: formatShortDate(date), amount: +amount.toFixed(2) }));
  }, [expenses]);

  const recent = useMemo(() => [...expenses].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5), [expenses]);

  return (
    <div style={{ padding: '28px 32px', maxWidth: 900, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
        <div>
          <div className="syne" style={{ fontSize: 24, fontWeight: 800, color: '#E2E8F0' }}>Dashboard</div>
          <div style={{ fontSize: 13, color: '#4A6080', marginTop: 2 }}>
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </div>
        </div>
        <button onClick={onAddExpense} style={{ padding: '10px 20px', background: 'linear-gradient(135deg, #22D3EE, #0891B2)', border: 'none', borderRadius: 10, color: '#060B18', fontWeight: 700, fontSize: 13, cursor: 'pointer', fontFamily: 'Syne, sans-serif' }}>
          + Add Expense
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
        <StatCard label="This Month" value={fmt(thisTotal)} sub={change ? `${change > 0 ? '↑' : '↓'} ${Math.abs(change)}% vs last month` : 'First month'} />
        <StatCard label="Last Month" value={fmt(lastTotal)} sub={`${lastMonth.length} transactions`} accent="#94A3B8" />
        <StatCard label="Total Expenses" value={expenses.length.toString()} sub="All time" accent="#A78BFA" />
        <StatCard label="Top Category" value={catData[0]?.name || '—'} sub={catData[0] ? fmt(catData[0].value) + ' this month' : 'No data'} accent={catData[0] ? CATS[catData[0].name]?.color : '#22D3EE'} />
      </div>

      {/* Charts Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16, marginBottom: 24 }}>
        {/* Trend */}
        <div style={{ background: '#0D1826', border: '1px solid #1A2940', borderRadius: 16, padding: '20px 24px' }}>
          <div className="syne" style={{ fontSize: 13, fontWeight: 700, color: '#94A3B8', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 16 }}>30-Day Spending</div>
          <ResponsiveContainer width="100%" height={160}>
            <AreaChart data={trendData}>
              <defs>
                <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#22D3EE" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="date" tick={{ fill: '#4A6080', fontSize: 10 }} tickLine={false} axisLine={false} interval={6} />
              <YAxis tick={{ fill: '#4A6080', fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={v => '$' + v} />
              <Tooltip contentStyle={{ background: '#0D1826', border: '1px solid #1A2940', borderRadius: 10, color: '#E2E8F0', fontSize: 12 }} formatter={v => [fmt(v), 'Spent']} />
              <Area type="monotone" dataKey="amount" stroke="#22D3EE" strokeWidth={2} fill="url(#cg)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Pie */}
        <div style={{ background: '#0D1826', border: '1px solid #1A2940', borderRadius: 16, padding: '20px 24px' }}>
          <div className="syne" style={{ fontSize: 13, fontWeight: 700, color: '#94A3B8', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 16 }}>By Category</div>
          {catData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={130}>
                <PieChart>
                  <Pie data={catData} cx="50%" cy="50%" innerRadius={38} outerRadius={60} dataKey="value" strokeWidth={0}>
                    {catData.map((entry) => <Cell key={entry.name} fill={CATS[entry.name]?.color || '#94A3B8'} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: '#0D1826', border: '1px solid #1A2940', borderRadius: 8, fontSize: 11 }} formatter={v => [fmt(v)]} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {catData.slice(0, 3).map(c => (
                  <div key={c.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: CATS[c.name]?.color }} />
                      <span style={{ fontSize: 11, color: '#94A3B8' }}>{c.name}</span>
                    </div>
                    <span className="mono" style={{ fontSize: 11, color: '#E2E8F0' }}>{fmt(c.value)}</span>
                  </div>
                ))}
              </div>
            </>
          ) : <div style={{ textAlign: 'center', color: '#4A6080', paddingTop: 40, fontSize: 13 }}>No data</div>}
        </div>
      </div>

      {/* Recent Transactions */}
      <div style={{ background: '#0D1826', border: '1px solid #1A2940', borderRadius: 16, padding: '20px 24px' }}>
        <div className="syne" style={{ fontSize: 13, fontWeight: 700, color: '#94A3B8', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 16 }}>Recent Transactions</div>
        {recent.length === 0
          ? <div style={{ textAlign: 'center', color: '#4A6080', padding: '24px 0', fontSize: 13 }}>No transactions yet. Try adding one or ask the AI chatbot!</div>
          : recent.map(e => <TxRow key={e.id} expense={e} />)
        }
      </div>
    </div>
  );
};

const TxRow = ({ expense: e, onEdit, onDelete }) => (
  <div style={{ display: 'flex', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid #0D1826' }}>
    <div style={{ width: 38, height: 38, borderRadius: 10, background: CATS[e.category]?.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, marginRight: 12, flexShrink: 0 }}>
      {CATS[e.category]?.icon}
    </div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 13, color: '#E2E8F0', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.description}{e.merchant && e.merchant !== e.description ? ` · ${e.merchant}` : ''}</div>
      <div style={{ fontSize: 11, color: '#4A6080', marginTop: 2 }}>{formatShortDate(e.date)} · {e.category}{e.paymentMethod ? ` · ${e.paymentMethod}` : ''}</div>
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <div className="mono" style={{ fontSize: 14, fontWeight: 700, color: '#F87171' }}>-{fmt(e.amount)}</div>
      {onEdit && <button onClick={() => onEdit(e)} style={{ background: 'none', border: 'none', color: '#4A6080', cursor: 'pointer', fontSize: 16 }}>✎</button>}
      {onDelete && <button onClick={() => onDelete(e.id)} style={{ background: 'none', border: 'none', color: '#4A6080', cursor: 'pointer', fontSize: 16 }}>✕</button>}
    </div>
  </div>
);

/* ===================== TRANSACTIONS ===================== */
const Transactions = ({ expenses, onAdd, onEdit, onDelete }) => {
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('');
  const [period, setPeriod] = useState('all');
  const [sort, setSort] = useState('date_desc');
  const [page, setPage] = useState(1);
  const PER_PAGE = 15;

  const filtered = useMemo(() => {
    let list = byPeriod(expenses, period);
    if (cat) list = list.filter(e => e.category === cat);
    if (search) list = list.filter(e => `${e.description} ${e.merchant || ''}`.toLowerCase().includes(search.toLowerCase()));
    if (sort === 'amount_desc') list = [...list].sort((a, b) => b.amount - a.amount);
    else if (sort === 'amount_asc') list = [...list].sort((a, b) => a.amount - b.amount);
    else if (sort === 'date_desc') list = [...list].sort((a, b) => new Date(b.date) - new Date(a.date));
    else list = [...list].sort((a, b) => new Date(a.date) - new Date(b.date));
    return list;
  }, [expenses, search, cat, period, sort]);

  const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const pages = Math.ceil(filtered.length / PER_PAGE);

  const selStyle = { padding: '8px 12px', background: '#070B14', border: '1px solid #1A2940', borderRadius: 8, color: '#94A3B8', fontSize: 12, fontFamily: 'DM Sans', outline: 'none', cursor: 'pointer' };

  return (
    <div style={{ padding: '28px 32px', maxWidth: 900, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div className="syne" style={{ fontSize: 24, fontWeight: 800, color: '#E2E8F0' }}>Transactions</div>
        <button onClick={onAdd} style={{ padding: '10px 20px', background: 'linear-gradient(135deg, #22D3EE, #0891B2)', border: 'none', borderRadius: 10, color: '#060B18', fontWeight: 700, fontSize: 13, cursor: 'pointer', fontFamily: 'Syne, sans-serif' }}>+ Add</button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="🔍 Search expenses..."
          style={{ flex: 1, minWidth: 180, padding: '8px 14px', background: '#070B14', border: '1px solid #1A2940', borderRadius: 8, color: '#E2E8F0', fontSize: 13, fontFamily: 'DM Sans', outline: 'none' }}
          onFocus={e => e.target.style.borderColor = '#22D3EE'} onBlur={e => e.target.style.borderColor = '#1A2940'} />
        <select value={cat} onChange={e => { setCat(e.target.value); setPage(1); }} style={selStyle}>
          <option value="">All Categories</option>
          {Object.keys(CATS).map(c => <option key={c}>{c}</option>)}
        </select>
        <select value={period} onChange={e => { setPeriod(e.target.value); setPage(1); }} style={selStyle}>
          {[['all', 'All Time'], ['today', 'Today'], ['this_week', 'This Week'], ['this_month', 'This Month'], ['last_month', 'Last Month']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select value={sort} onChange={e => setSort(e.target.value)} style={selStyle}>
          <option value="date_desc">Newest First</option>
          <option value="date_asc">Oldest First</option>
          <option value="amount_desc">Highest Amount</option>
          <option value="amount_asc">Lowest Amount</option>
        </select>
      </div>

      <div style={{ background: '#0D1826', border: '1px solid #1A2940', borderRadius: 16, padding: '4px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid #1A2940' }}>
          <span style={{ fontSize: 11, color: '#4A6080', letterSpacing: 1, textTransform: 'uppercase' }}>{filtered.length} transactions · {fmt(total(filtered))}</span>
        </div>
        {paginated.length === 0
          ? <div style={{ textAlign: 'center', color: '#4A6080', padding: '32px 0' }}>No transactions match your filters</div>
          : paginated.map(e => <TxRow key={e.id} expense={e} onEdit={onEdit} onDelete={onDelete} />)
        }
        {pages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, padding: '16px 0' }}>
            {Array.from({ length: pages }, (_, i) => i + 1).map(p => (
              <button key={p} onClick={() => setPage(p)} style={{ width: 32, height: 32, borderRadius: 8, border: 'none', background: page === p ? '#22D3EE' : '#1A2940', color: page === p ? '#060B18' : '#94A3B8', cursor: 'pointer', fontSize: 12, fontWeight: page === p ? 700 : 400 }}>{p}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* ===================== ANALYTICS ===================== */
const Analytics = ({ expenses }) => {
  const [period, setPeriod] = useState('this_month');

  const curr = useMemo(() => byPeriod(expenses, period), [expenses, period]);
  const prev = useMemo(() => byPeriod(expenses, period === 'this_month' ? 'last_month' : 'all'), [expenses, period]);

  const catData = useMemo(() => {
    const g = groupByCategory(curr);
    return Object.entries(g).map(([name, value]) => ({ name, value: +value.toFixed(2), color: CATS[name]?.color })).sort((a, b) => b.value - a.value);
  }, [curr]);

  const monthlyData = useMemo(() => {
    const months = {};
    expenses.forEach(e => {
      const key = e.date.slice(0, 7);
      months[key] = (months[key] || 0) + +e.amount;
    });
    return Object.entries(months).sort().slice(-6).map(([month, amount]) => ({
      month: new Date(month + '-01').toLocaleDateString('en-US', { month: 'short' }),
      amount: +amount.toFixed(2)
    }));
  }, [expenses]);

  const currTotal = total(curr);
  const prevTotal = total(prev);
  const change = prevTotal > 0 ? ((currTotal - prevTotal) / prevTotal * 100).toFixed(1) : null;

  const selStyle = { padding: '8px 14px', background: '#070B14', border: '1px solid #1A2940', borderRadius: 8, color: '#94A3B8', fontSize: 12, fontFamily: 'DM Sans', outline: 'none', cursor: 'pointer' };

  return (
    <div style={{ padding: '28px 32px', maxWidth: 900, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div className="syne" style={{ fontSize: 24, fontWeight: 800, color: '#E2E8F0' }}>Analytics</div>
        <select value={period} onChange={e => setPeriod(e.target.value)} style={selStyle}>
          {[['this_month', 'This Month'], ['last_month', 'Last Month'], ['this_week', 'This Week'], ['all', 'All Time']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>

      {/* Summary Cards */}
      <div style={{ display: 'flex', gap: 14, marginBottom: 20, flexWrap: 'wrap' }}>
        <StatCard label="Period Total" value={fmt(currTotal)} sub={change ? `${+change > 0 ? '↑' : '↓'} ${Math.abs(change)}% change` : undefined} />
        <StatCard label="Avg per Transaction" value={curr.length > 0 ? fmt(currTotal / curr.length) : '$0.00'} sub={`${curr.length} transactions`} accent="#A78BFA" />
        <StatCard label="Highest Expense" value={curr.length > 0 ? fmt(Math.max(...curr.map(e => +e.amount))) : '$0.00'} sub="Single transaction" accent="#F59E0B" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
        {/* Monthly Bar */}
        <div style={{ background: '#0D1826', border: '1px solid #1A2940', borderRadius: 16, padding: '20px 24px' }}>
          <div className="syne" style={{ fontSize: 13, fontWeight: 700, color: '#94A3B8', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 16 }}>Monthly Trend</div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={monthlyData}>
              <XAxis dataKey="month" tick={{ fill: '#4A6080', fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fill: '#4A6080', fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={v => '$' + v} />
              <Tooltip contentStyle={{ background: '#0D1826', border: '1px solid #1A2940', borderRadius: 10, color: '#E2E8F0', fontSize: 12 }} formatter={v => [fmt(v), 'Spent']} />
              <Bar dataKey="amount" fill="#22D3EE" radius={[6, 6, 0, 0]} opacity={0.85} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Category Breakdown */}
        <div style={{ background: '#0D1826', border: '1px solid #1A2940', borderRadius: 16, padding: '20px 24px' }}>
          <div className="syne" style={{ fontSize: 13, fontWeight: 700, color: '#94A3B8', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 16 }}>Category Breakdown</div>
          {catData.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {catData.map(c => (
                <div key={c.name}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: 12, color: '#94A3B8' }}>{CATS[c.name]?.icon} {c.name}</span>
                    <span className="mono" style={{ fontSize: 12, color: '#E2E8F0' }}>{fmt(c.value)}</span>
                  </div>
                  <div style={{ height: 4, background: '#1A2940', borderRadius: 4 }}>
                    <div style={{ height: '100%', width: `${(c.value / currTotal * 100).toFixed(1)}%`, background: c.color, borderRadius: 4, transition: 'width 0.5s ease' }} />
                  </div>
                </div>
              ))}
            </div>
          ) : <div style={{ textAlign: 'center', color: '#4A6080', paddingTop: 40 }}>No data for this period</div>}
        </div>
      </div>
    </div>
  );
};

/* ===================== BUDGETS ===================== */
const Budgets = ({ expenses, budgets, onSaveBudget }) => {
  const [editing, setEditing] = useState(null);
  const [val, setVal] = useState('');

  const thisMonth = useMemo(() => byPeriod(expenses, 'this_month'), [expenses]);
  const spent = useMemo(() => groupByCategory(thisMonth), [thisMonth]);

  const allCats = Object.keys(CATS);

  return (
    <div style={{ padding: '28px 32px', maxWidth: 900, margin: '0 auto' }}>
      <div className="syne" style={{ fontSize: 24, fontWeight: 800, color: '#E2E8F0', marginBottom: 8 }}>Budgets</div>
      <div style={{ fontSize: 13, color: '#4A6080', marginBottom: 24 }}>Set monthly spending limits per category</div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
        {allCats.map(cat => {
          const budget = budgets[cat] || 0;
          const spentAmt = spent[cat] || 0;
          const pct = budget > 0 ? Math.min((spentAmt / budget) * 100, 100) : 0;
          const over = spentAmt > budget && budget > 0;
          const barColor = pct > 90 ? '#F87171' : pct > 70 ? '#F59E0B' : '#22D3EE';

          return (
            <div key={cat} style={{ background: '#0D1826', border: `1px solid ${over ? '#F8717130' : '#1A2940'}`, borderRadius: 14, padding: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 18, marginBottom: 4 }}>{CATS[cat].icon}</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#E2E8F0' }}>{cat}</div>
                </div>
                <button onClick={() => { setEditing(cat); setVal(budget || ''); }}
                  style={{ fontSize: 11, color: '#22D3EE', background: '#22D3EE10', border: '1px solid #22D3EE30', borderRadius: 6, padding: '4px 10px', cursor: 'pointer' }}>
                  {budget ? 'Edit' : 'Set'}
                </button>
              </div>

              {editing === cat ? (
                <div style={{ display: 'flex', gap: 8 }}>
                  <input type="number" value={val} onChange={e => setVal(e.target.value)} placeholder="Monthly limit"
                    style={{ flex: 1, padding: '7px 10px', background: '#070B14', border: '1px solid #22D3EE', borderRadius: 8, color: '#E2E8F0', fontSize: 13, fontFamily: 'Space Mono', outline: 'none' }} />
                  <button onClick={() => { onSaveBudget(cat, parseFloat(val) || 0); setEditing(null); }}
                    style={{ padding: '7px 12px', background: '#22D3EE', border: 'none', borderRadius: 8, color: '#060B18', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>✓</button>
                  <button onClick={() => setEditing(null)} style={{ padding: '7px 10px', background: '#1A2940', border: 'none', borderRadius: 8, color: '#94A3B8', cursor: 'pointer', fontSize: 12 }}>✕</button>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span className="mono" style={{ fontSize: 13, color: over ? '#F87171' : '#E2E8F0' }}>{fmt(spentAmt)}</span>
                    <span className="mono" style={{ fontSize: 13, color: '#4A6080' }}>/ {budget > 0 ? fmt(budget) : 'No limit'}</span>
                  </div>
                  {budget > 0 && (
                    <>
                      <div style={{ height: 6, background: '#1A2940', borderRadius: 6 }}>
                        <div style={{ height: '100%', width: pct + '%', background: barColor, borderRadius: 6, transition: 'width 0.5s' }} />
                      </div>
                      <div style={{ fontSize: 11, color: over ? '#F87171' : '#4A6080', marginTop: 6 }}>
                        {over ? `⚠ ${fmt(spentAmt - budget)} over budget` : `${fmt(budget - spentAmt)} remaining`}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ===================== AI CHAT PANEL ===================== */
const ChatPanel = ({ expenses, budgets, onToolResult }) => {
  const [msgs, setMsgs] = useState([
    { role: 'assistant', text: "Hi! I'm your AI spending assistant 🤖\n\nI can help you:\n• **Add expenses** — \"I spent $45 on groceries at Whole Foods\"\n• **Query data** — \"How much did I spend on food this month?\"\n• **Update expenses** — \"Change my last expense to $50\"\n• **Delete expenses** — \"Remove that last entry\"\n• **Get insights** — \"Give me a spending analysis\"\n\nWhat would you like to do?" }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);
  const expRef = useRef(expenses);
  const budgetsRef = useRef(budgets);

  useEffect(() => { expRef.current = expenses; }, [expenses]);
  useEffect(() => { budgetsRef.current = budgets; }, [budgets]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, loading]);

  const executeTool = useCallback(async (name, input) => {
    const expenses = expRef.current;
    const budgets = budgetsRef.current;

    const sortList = (list, s) => {
      if (s === 'amount_desc') return [...list].sort((a, b) => b.amount - a.amount);
      if (s === 'amount_asc') return [...list].sort((a, b) => a.amount - b.amount);
      if (s === 'date_asc') return [...list].sort((a, b) => new Date(a.date) - new Date(b.date));
      return [...list].sort((a, b) => new Date(b.date) - new Date(a.date));
    };

    switch (name) {
      case 'add_expense': {
        const added = input.expenses.map(e => ({ ...e, id: genId(), date: parseDate(e.date), createdAt: new Date().toISOString() }));
        await onToolResult('add', added);
        return { success: true, added, count: added.length, totalAmount: added.reduce((s, e) => s + +e.amount, 0) };
      }

      case 'get_expenses': {
        let list = expenses;
        if (input.period) list = byPeriod(list, input.period);
        if (input.startDate) list = list.filter(e => e.date >= input.startDate);
        if (input.endDate) list = list.filter(e => e.date <= input.endDate);
        if (input.category) list = list.filter(e => e.category?.toLowerCase() === input.category?.toLowerCase());
        list = sortList(list, input.sortBy);
        if (input.limit) list = list.slice(0, input.limit);
        return { expenses: list, count: list.length, totalAmount: total(list) };
      }

      case 'update_expense': {
        let target;
        if (input.selector === 'last_added') {
          target = [...expenses].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
        } else if (input.id) {
          target = expenses.find(e => e.id === input.id);
        }
        if (!target) return { success: false, error: 'No matching expense found' };
        const updates = { ...input.updates };
        if (updates.date) updates.date = parseDate(updates.date);
        await onToolResult('update', { id: target.id, updates });
        return { success: true, updated: { ...target, ...updates } };
      }

      case 'delete_expense': {
        let ids = input.ids || [];
        if (input.selector === 'last_added') {
          const last = [...expenses].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
          if (last) ids = [last.id];
        }
        if (ids.length === 0) return { success: false, error: 'No expenses found to delete' };
        const deleted = expenses.filter(e => ids.includes(e.id));
        await onToolResult('delete', ids);
        return { success: true, deleted, count: deleted.length };
      }

      case 'get_analytics': {
        const p = input.period || 'this_month';
        const curr = byPeriod(expenses, p);
        const currTotal = total(curr);
        const byCat = groupByCategory(curr);

        if (input.type === 'budget_status') {
          const status = Object.entries(budgets).map(([cat, budget]) => ({
            category: cat, budget, spent: byCat[cat] || 0,
            remaining: budget - (byCat[cat] || 0),
            percentage: +((byCat[cat] || 0) / budget * 100).toFixed(1)
          }));
          return { budgetStatus: status, period: p };
        }

        if (input.type === 'comparison') {
          const prev = byPeriod(expenses, 'last_month');
          const prevTotal = total(prev);
          const prevByCat = groupByCategory(prev);
          return {
            current: { total: currTotal, byCategory: byCat, count: curr.length },
            previous: { total: prevTotal, byCategory: prevByCat, count: prev.length },
            changePercent: prevTotal > 0 ? +((currTotal - prevTotal) / prevTotal * 100).toFixed(1) : null
          };
        }

        return { total: currTotal, count: curr.length, byCategory: byCat, period: p, avgPerTransaction: curr.length > 0 ? +(currTotal / curr.length).toFixed(2) : 0 };
      }

      default: return { error: 'Unknown tool' };
    }
  }, [onToolResult]);

  const send = useCallback(async () => {
    if (!input.trim() || loading) return;
    const userText = input.trim();
    setInput('');
    setMsgs(prev => [...prev, { role: 'user', text: userText }]);
    setLoading(true);

    try {
      // Build API message history (last 12 messages to keep context)
      const history = msgs.slice(-12).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.text }));
      history.push({ role: 'user', content: userText });

      const today = new Date();
      const thisMonthExpenses = byPeriod(expRef.current, 'this_month');
      const system = `You are SpendAI, an intelligent expense tracking assistant. Be concise and friendly.

Today: ${today.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}

User's data:
- Total expenses: ${expRef.current.length}
- This month total: ${fmt(total(thisMonthExpenses))} (${thisMonthExpenses.length} transactions)
- Categories: ${Object.keys(CATS).join(', ')}

Instructions:
- Use tools to perform actual CRUD operations — don't just describe what you'd do
- Infer categories intelligently from context (coffee/food → Food, uber/gas/taxi → Transport, netflix/movies → Entertainment, electricity/rent → Bills)
- For dates: accept "today", "yesterday", or YYYY-MM-DD
- Parse multiple expenses from one message and add them all at once
- After tool execution, confirm what was done with amounts
- For "make that $X" or "actually, change to $X" — use selector: last_added to update
- Be conversational and helpful with insights`;

      let apiMessages = history;
      let maxLoops = 5;

      while (maxLoops-- > 0) {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: 'claude-sonnet-4-20250514', max_tokens: 1000, system, tools: AI_TOOLS, messages: apiMessages })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message || 'API error');

        const toolBlocks = data.content.filter(b => b.type === 'tool_use');
        const textBlocks = data.content.filter(b => b.type === 'text');

        if (toolBlocks.length === 0 || data.stop_reason === 'end_turn') {
          const finalText = textBlocks.map(b => b.text).join('');
          if (finalText) setMsgs(prev => [...prev, { role: 'assistant', text: finalText }]);
          break;
        }

        // Execute tools
        const toolResults = [];
        for (const tb of toolBlocks) {
          const result = await executeTool(tb.name, tb.input);
          toolResults.push({ type: 'tool_result', tool_use_id: tb.id, content: JSON.stringify(result) });
        }

        apiMessages = [...apiMessages, { role: 'assistant', content: data.content }, { role: 'user', content: toolResults }];
      }
    } catch (err) {
      setMsgs(prev => [...prev, { role: 'assistant', text: `Sorry, I ran into an error: ${err.message}. Please try again.` }]);
    }

    setLoading(false);
  }, [input, loading, msgs, executeTool]);

  const renderText = (text) => {
    // Simple markdown-ish rendering
    const lines = text.split('\n');
    return lines.map((line, i) => {
      if (line.startsWith('**') && line.endsWith('**')) return <strong key={i} style={{ color: '#22D3EE', display: 'block' }}>{line.slice(2, -2)}</strong>;
      const rendered = line.replace(/\*\*(.*?)\*\*/g, '<strong style="color:#22D3EE">$1</strong>');
      if (line.startsWith('•') || line.startsWith('-')) {
        return <div key={i} style={{ paddingLeft: 8, borderLeft: '2px solid #1A3A5C', margin: '2px 0' }} dangerouslySetInnerHTML={{ __html: rendered }} />;
      }
      return <div key={i} dangerouslySetInnerHTML={{ __html: rendered }} style={{ lineHeight: 1.6 }} />;
    });
  };

  const suggestions = ["How much did I spend this month?", "Add coffee $6 today", "Show my biggest expenses this week", "Compare this month vs last month", "Delete my last expense", "What are my spending insights?"];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#070B14' }}>
      {/* Header */}
      <div style={{ padding: '16px 20px', borderBottom: '1px solid #1A2940', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 34, height: 34, borderRadius: 10, background: 'linear-gradient(135deg, #22D3EE30, #22D3EE10)', border: '1px solid #22D3EE40', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>🤖</div>
        <div>
          <div className="syne" style={{ fontSize: 13, fontWeight: 700, color: '#E2E8F0' }}>SpendAI Assistant</div>
          <div style={{ fontSize: 10, color: '#22D3EE', display: 'flex', alignItems: 'center', gap: 4 }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#22D3EE', animation: 'pulse 2s infinite' }} />
            <span>Claude-powered · Full CRUD</span>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 16px 8px' }}>
        {msgs.map((m, i) => (
          <div key={i} className="slide-in" style={{ marginBottom: 14, display: 'flex', flexDirection: m.role === 'user' ? 'row-reverse' : 'row', gap: 8, alignItems: 'flex-start' }}>
            {m.role === 'assistant' && (
              <div style={{ width: 28, height: 28, borderRadius: 8, background: '#22D3EE15', border: '1px solid #22D3EE30', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, flexShrink: 0, marginTop: 2 }}>🤖</div>
            )}
            <div style={{
              maxWidth: '80%', padding: '10px 14px', borderRadius: m.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
              background: m.role === 'user' ? 'linear-gradient(135deg, #1A3A5C, #0D2540)' : '#0D1826',
              border: `1px solid ${m.role === 'user' ? '#22D3EE30' : '#1A2940'}`,
              fontSize: 13, lineHeight: 1.6, color: '#D1D5DB'
            }}>
              {renderText(m.text)}
            </div>
          </div>
        ))}

        {loading && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 14, alignItems: 'center' }}>
            <div style={{ width: 28, height: 28, borderRadius: 8, background: '#22D3EE15', border: '1px solid #22D3EE30', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13 }}>🤖</div>
            <div style={{ background: '#0D1826', border: '1px solid #1A2940', borderRadius: '14px 14px 14px 4px', padding: '12px 16px', display: 'flex', gap: 4, alignItems: 'center' }}>
              <span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" />
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Suggestions */}
      {msgs.length <= 2 && (
        <div style={{ padding: '0 12px 8px', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {suggestions.map((s, i) => (
            <button key={i} onClick={() => { setInput(s); }} style={{ fontSize: 11, padding: '5px 10px', background: '#0D1826', border: '1px solid #1A2940', borderRadius: 20, color: '#4A6080', cursor: 'pointer', fontFamily: 'DM Sans', transition: 'all 0.2s' }} onMouseEnter={e => { e.target.style.borderColor = '#22D3EE'; e.target.style.color = '#22D3EE'; }} onMouseLeave={e => { e.target.style.borderColor = '#1A2940'; e.target.style.color = '#4A6080'; }}>
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div style={{ padding: '12px 16px', borderTop: '1px solid #1A2940', display: 'flex', gap: 8 }}>
        <input
          value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
          placeholder="Ask me anything about your expenses..."
          style={{ flex: 1, padding: '10px 14px', background: '#0D1826', border: '1px solid #1A2940', borderRadius: 10, color: '#E2E8F0', fontSize: 13, fontFamily: 'DM Sans', outline: 'none', resize: 'none' }}
          onFocus={e => e.target.style.borderColor = '#22D3EE'} onBlur={e => e.target.style.borderColor = '#1A2940'}
        />
        <button onClick={send} disabled={loading || !input.trim()}
          style={{ width: 40, height: 40, background: loading || !input.trim() ? '#1A2940' : 'linear-gradient(135deg, #22D3EE, #0891B2)', border: 'none', borderRadius: 10, cursor: loading || !input.trim() ? 'not-allowed' : 'pointer', fontSize: 16, transition: 'all 0.2s', flexShrink: 0 }}>
          {loading ? <span style={{ animation: 'spin 1s linear infinite', display: 'inline-block' }}>⟳</span> : '↑'}
        </button>
      </div>
    </div>
  );
};

/* ===================== MAIN APP ===================== */
export default function App() {
  const [user, setUser] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [budgets, setBudgets] = useState({});
  const [view, setView] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // null | 'add' | expense_obj
  const [chatOpen, setChatOpen] = useState(true);

  useEffect(() => {
    (async () => {
      const u = await store.get('currentUser');
      if (u) {
        setUser(u);
        const exps = await store.get(`expenses_${u.email}`);
        const buds = await store.get(`budgets_${u.email}`);
        if (exps) setExpenses(exps);
        if (buds) setBudgets(buds);
      }
      setLoading(false);
    })();
  }, []);

  const saveExpenses = async (list) => {
    setExpenses(list);
    if (user) await store.set(`expenses_${user.email}`, list);
  };

  const saveBudgets = async (buds) => {
    setBudgets(buds);
    if (user) await store.set(`budgets_${user.email}`, buds);
  };

  const handleAdd = async (exp) => {
    const newExp = { ...exp, id: genId(), createdAt: new Date().toISOString() };
    await saveExpenses([...expenses, newExp]);
    setModal(null);
  };

  const handleEdit = async (exp) => {
    await saveExpenses(expenses.map(e => e.id === exp.id ? { ...e, ...exp } : e));
    setModal(null);
  };

  const handleDelete = async (id) => {
    await saveExpenses(expenses.filter(e => e.id !== id));
  };

  const handleBudget = async (cat, amount) => {
    const updated = { ...budgets, [cat]: amount };
    await saveBudgets(updated);
  };

  // Called by AI chatbot for CRUD ops
  const handleToolResult = useCallback(async (op, data) => {
    if (op === 'add') {
      setExpenses(prev => {
        const updated = [...prev, ...data];
        store.set(`expenses_${user?.email}`, updated);
        return updated;
      });
    } else if (op === 'update') {
      setExpenses(prev => {
        const updated = prev.map(e => e.id === data.id ? { ...e, ...data.updates } : e);
        store.set(`expenses_${user?.email}`, updated);
        return updated;
      });
    } else if (op === 'delete') {
      setExpenses(prev => {
        const updated = prev.filter(e => !data.includes(e.id));
        store.set(`expenses_${user?.email}`, updated);
        return updated;
      });
    }
  }, [user]);

  const handleAuth = async (u) => {
    setUser(u);
    const exps = await store.get(`expenses_${u.email}`);
    const buds = await store.get(`budgets_${u.email}`);
    if (exps) setExpenses(exps);
    if (buds) setBudgets(buds);
  };

  const handleLogout = async () => {
    await store.set('currentUser', null);
    setUser(null);
    setExpenses([]);
    setBudgets({});
  };

  if (loading) return (
    <div style={{ minHeight: '100vh', background: '#060B18', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <style>{GLOBAL_CSS}</style>
      <div style={{ textAlign: 'center' }}>
        <div className="syne" style={{ fontSize: 28, fontWeight: 800, color: '#E2E8F0', marginBottom: 12 }}>SpendAI<span style={{ color: '#22D3EE' }}>.</span></div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}><span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" /></div>
      </div>
    </div>
  );

  if (!user) return <AuthScreen onAuth={handleAuth} />;

  return (
    <div style={{ minHeight: '100vh', background: '#060B18', display: 'flex' }}>
      <style>{GLOBAL_CSS}</style>

      {/* Sidebar Nav */}
      <div style={{ width: 220, background: '#0A0F1E', borderRight: '1px solid #1A2940', display: 'flex', flexDirection: 'column', flexShrink: 0, position: 'fixed', top: 0, bottom: 0, left: 0, zIndex: 10 }}>
        {/* Logo */}
        <div style={{ padding: '24px 20px 16px', borderBottom: '1px solid #1A2940' }}>
          <div className="syne" style={{ fontSize: 22, fontWeight: 800, color: '#E2E8F0' }}>SpendAI<span style={{ color: '#22D3EE' }}>.</span></div>
          <div style={{ fontSize: 11, color: '#4A6080', marginTop: 4 }}>Smart Expense Tracking</div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '12px 10px' }}>
          {VIEWS.map(v => (
            <button key={v} onClick={() => setView(v)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, border: 'none', cursor: 'pointer', marginBottom: 2, background: view === v ? '#1A3A5C' : 'transparent', color: view === v ? '#22D3EE' : '#4A6080', fontSize: 13, fontWeight: view === v ? 600 : 400, fontFamily: 'DM Sans', transition: 'all 0.2s', textAlign: 'left' }}
              onMouseEnter={e => { if (view !== v) e.currentTarget.style.background = '#0D1826'; }}
              onMouseLeave={e => { if (view !== v) e.currentTarget.style.background = 'transparent'; }}>
              <span style={{ fontSize: 16 }}>{VIEW_ICONS[v]}</span>
              {VIEW_LABELS[v]}
            </button>
          ))}
        </nav>

        {/* User */}
        <div style={{ padding: '16px 16px', borderTop: '1px solid #1A2940' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <div style={{ width: 32, height: 32, borderRadius: 10, background: 'linear-gradient(135deg, #22D3EE, #0891B2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: '#060B18', fontFamily: 'Syne, sans-serif' }}>
              {user.name[0].toUpperCase()}
            </div>
            <div>
              <div style={{ fontSize: 12, color: '#E2E8F0', fontWeight: 600 }}>{user.name}</div>
              <div style={{ fontSize: 10, color: '#4A6080', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</div>
            </div>
          </div>
          <button onClick={handleLogout} style={{ width: '100%', padding: '7px', background: 'transparent', border: '1px solid #1A2940', borderRadius: 8, color: '#4A6080', fontSize: 12, cursor: 'pointer', fontFamily: 'DM Sans', transition: 'all 0.2s' }}
            onMouseEnter={e => { e.target.style.borderColor = '#F87171'; e.target.style.color = '#F87171'; }}
            onMouseLeave={e => { e.target.style.borderColor = '#1A2940'; e.target.style.color = '#4A6080'; }}>
            Sign Out
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div style={{ marginLeft: 220, flex: 1, display: 'flex', flexDirection: 'column', minHeight: '100vh', marginRight: chatOpen ? 360 : 0, transition: 'margin-right 0.3s ease' }}>
        {/* Top bar */}
        <div style={{ padding: '12px 24px', borderBottom: '1px solid #1A2940', display: 'flex', justifyContent: 'flex-end', background: '#070B14', position: 'sticky', top: 0, zIndex: 5 }}>
          <button onClick={() => setChatOpen(!chatOpen)} style={{ padding: '7px 14px', background: chatOpen ? '#22D3EE15' : 'transparent', border: `1px solid ${chatOpen ? '#22D3EE50' : '#1A2940'}`, borderRadius: 8, color: chatOpen ? '#22D3EE' : '#4A6080', fontSize: 12, cursor: 'pointer', fontFamily: 'DM Sans', transition: 'all 0.2s' }}>
            🤖 {chatOpen ? 'Hide AI Chat' : 'Open AI Chat'}
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto' }}>
          {view === 'dashboard' && <Dashboard expenses={expenses} budgets={budgets} onAddExpense={() => setModal('add')} />}
          {view === 'transactions' && <Transactions expenses={expenses} onAdd={() => setModal('add')} onEdit={e => setModal(e)} onDelete={handleDelete} />}
          {view === 'analytics' && <Analytics expenses={expenses} />}
          {view === 'budgets' && <Budgets expenses={expenses} budgets={budgets} onSaveBudget={handleBudget} />}
        </div>
      </div>

      {/* AI Chat Panel */}
      <div style={{ width: chatOpen ? 360 : 0, background: '#070B14', borderLeft: '1px solid #1A2940', position: 'fixed', top: 0, right: 0, bottom: 0, overflow: 'hidden', transition: 'width 0.3s ease', zIndex: 8 }}>
        {chatOpen && <ChatPanel expenses={expenses} budgets={budgets} onToolResult={handleToolResult} />}
      </div>

      {/* Expense Modal */}
      {modal && (
        <ExpenseModal
          expense={modal === 'add' ? null : modal}
          onSave={modal === 'add' ? handleAdd : handleEdit}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}

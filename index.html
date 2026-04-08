<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>x-dape</title>
<link rel="icon" href="/img/logo.png" type="image/png" />
<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
<script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/exceljs@4.3.0/dist/exceljs.min.js"></script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Google+Sans:ital,opsz,wght@0,17..18,100..900;1,17..18,100..900&display=swap" rel="stylesheet">
<style>
:root {
  --bg:       #0a0a0a;
  --surface:  #111111;
  --raised:   #181818;
  --border:   rgba(255,255,255,0.07);
  --border-2: rgba(255,255,255,0.12);
  --text:     #ffffff;
  --sub:      #aaaaaa;
  --muted:    #666666;
  --green:    #4ade80;
  --red:      #f87171;
  --amber:    #fbbf24;
  --accent:   #e8e8e8;
  --r:        12px;
  --r-lg:     20px;
  --nav-h:    64px;
  --sidebar:  240px;
  --font: 'Google Sans', Arial, sans-serif;
  --font-num: 'Google Sans', Arial, sans-serif;
}

*, *::before, *::after { margin:0; padding:0; box-sizing:border-box; -webkit-tap-highlight-color:transparent; }
/* Pastikan semua elemen inherit warna teks dari body */
button, input, select, textarea { color: inherit; }
html { scroll-behavior:smooth; }
body {
  background: var(--bg);
  color: var(--text);
  font-family: var(--font);
  font-size: 20px;
  min-height: 100vh;
  overflow-x: hidden;
  -webkit-font-smoothing: antialiased;
}

/* Subtle grid overlay */
body::before {
  content: '';
  position: fixed;
  inset: 0;
  background-image:
    linear-gradient(rgba(255,255,255,.015) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,.015) 1px, transparent 1px);
  background-size: 48px 48px;
  pointer-events: none;
  z-index: 0;
}

::-webkit-scrollbar { width: 3px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: var(--raised); border-radius: 2px; }

/* ─── PIN SCREEN ─────────────────────── */
#pin-screen {
  position: fixed; inset: 0;
  background: var(--bg);
  z-index: 1000;
  display: flex;
  flex-direction: column;
  align-items: center; justify-content: center;
  gap: 20px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.3s ease;
}
#pin-screen.visible {
  opacity: 1;
  pointer-events: all;
}
.pin-logo {
  font-family: var(--font);
  font-size: 28px;
  font-weight: 300;
  letter-spacing: 2px;
  color: var(--text);
}
.pin-logo em { color: var(--sub); font-style: normal; }
.pin-title { font-size: 14px; color: var(--muted); letter-spacing: .5px; }

.login-form {
  display: flex; flex-direction: column;
  gap: 12px; width: 300px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 28px 24px;
  box-shadow: 0 32px 80px rgba(0,0,0,.4);
}
.login-field { display: flex; flex-direction: column; gap: 5px; }
.login-label { font-size: 12px; color: var(--muted); letter-spacing: 1px; text-transform: uppercase; }
.login-input {
  background: var(--raised);
  border: 1px solid var(--border);
  border-radius: var(--r);
  color: var(--text);
  font-family: var(--font);
  font-size: 16px;
  padding: 12px 14px;
  outline: none;
  transition: border .15s, box-shadow .15s;
}
.login-input:focus { border-color: var(--border-2); box-shadow: 0 0 0 3px rgba(255,255,255,.04); }
.login-error {
  font-size: 13px; color: var(--red);
  text-align: center; min-height: 14px;
}
.login-btn {
  background: var(--text); color: var(--bg);
  border: none; border-radius: var(--r);
  font-family: var(--font); font-size: 16px;
  font-weight: 600;
  padding: 13px; cursor: pointer;
  margin-top: 4px;
  transition: opacity .15s, transform .1s;
}
.login-btn:hover { opacity: .88; }
.login-btn:active { transform: scale(.98); }


/* ─── LAYOUT ─────────────────────────── */

/* App hidden until JS unlocks it — JS sets display via class, not inline style */
#app { display: none; min-height: 100vh; position: relative; z-index: 1; }
#app.visible { display: block; }

/* Mobile defaults */
.sidebar      { display: none; }
.main-content { width: 100%; min-height: 100vh; padding-bottom: calc(var(--nav-h) + 12px); }
.page         { padding: 16px; }
.page-title   { font-family: var(--font); font-size: 28px; font-weight: normal; margin-bottom: 18px; color: var(--text); }

/* Desktop */
@media(min-width:900px) {
  #app.visible  { display: flex; }

  .sidebar {
    display: flex; flex-direction: column;
    width: var(--sidebar); min-height: 100vh;
    background: var(--surface);
    border-right: 1px solid var(--border);
    padding: 24px 0;
    position: sticky; top: 0; height: 100vh;
    flex-shrink: 0;
  }
  .sidebar-logo {
    padding: 0 20px 32px;
    font-family: var(--font); font-size: 20px;
    color: var(--text);
  }
  .sidebar-logo em { color: var(--sub); font-style: normal; }
  .sidebar-nav  { display: flex; flex-direction: column; gap: 2px; padding: 0 10px; flex: 1; }
  .sidebar-item {
    display: flex; align-items: center; gap: 10px;
    padding: 14px 16px; border-radius: var(--r);
    cursor: pointer; color: var(--text);
    font-size: 17px; transition: all .15s;
  }
  .sidebar-item:hover  { color: var(--sub); background: var(--raised); }
  .sidebar-item.active { color: var(--text); background: var(--raised); }
  .s-icon { font-size: 22px; width: 28px; text-align: center; }
  .sidebar-foot { padding: 12px; border-top: 1px solid var(--border); margin-top: auto; }
  .sync-pill {
    display: flex; align-items: center; gap: 8px;
    padding: 9px 12px; border-radius: var(--r);
    background: var(--raised); font-size: 17px;
    cursor: pointer; color: var(--sub);
  }

  .main-content { flex: 1; overflow-y: auto; padding-bottom: 0; }
  .bottom-nav   { display: none !important; }
  .topbar       { display: none !important; }
  .fab          { left: calc(var(--sidebar) + min(960px, 100vw - var(--sidebar)) + 40px); right: auto; bottom: 32px; }
  .page         { padding: 32px 36px; max-width: 960px; }
  .page-title   { font-size: 26px; margin-bottom: 24px; }

  .two-col   { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
  .three-col { display: grid; grid-template-columns: repeat(3,1fr); gap: 20px; }
}

/* ─── TOPBAR ─────────────────────────── */
.topbar {
  display: flex; align-items: center; justify-content: space-between;
  padding: 18px 16px 10px;
  position: sticky; top: 0; z-index: 10;
  background: linear-gradient(to bottom, var(--bg) 70%, transparent);
}
.tlogo { font-family: var(--font); font-size: 20px; font-weight: 300; letter-spacing: 1px; }
.tlogo em { color: var(--sub); font-style: normal; }
.topbar-right { display: flex; align-items: center; gap: 12px; }
.avatar { 
  width: 32px; height: 32px; border-radius: 50%; 
  background: var(--raised); border: 1px solid var(--border-2); 
  display: flex; align-items: center; justify-content: center; 
  font-size: 13px; font-weight: 600; cursor: pointer;
  transition: all .15s;
}
.avatar:hover { border-color: var(--sub); }

/* ─── SCREENS ────────────────────────── */
.screen { display: none; }
.screen.active { display: block; animation: fadeUp .2s ease; }
@keyframes fadeUp { from { opacity:0; transform: translateY(8px); } to { opacity:1; transform: translateY(0); } }

/* ─── BOTTOM NAV ─────────────────────── */
.bottom-nav {
  position: fixed; bottom: 0; left: 0; right: 0;
  height: var(--nav-h);
  background: rgba(8,8,8,.97);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  display: flex; justify-content: space-around; align-items: center;
  z-index: 100;
}
.nav-item { 
  display: flex; flex-direction: column; align-items: center; gap: 3px; 
  cursor: pointer; padding: 6px 10px; border-radius: 10px; 
  transition: all .15s; flex: 1;
  opacity: 0.5;
}
.nav-item.active { opacity: 1; }
.nav-item:active { transform: scale(.92); }
.nav-icon { font-size: 20px; }
.nav-label { font-size: 10px; color: var(--text); letter-spacing: .3px; text-transform: uppercase; transition: color .15s; }

/* ─── FAB ────────────────────────────── */
.fab {
  position: fixed; bottom: 76px; right: 16px;
  width: 48px; height: 48px; border-radius: 50%;
  background: var(--text); color: var(--bg);
  display: flex; align-items: center; justify-content: center;
  font-size: 22px; cursor: pointer; border: none;
  box-shadow: 0 4px 24px rgba(0,0,0,.5), 0 1px 4px rgba(0,0,0,.3);
  transition: all .2s; z-index: 50;
}
.fab:hover  { transform: scale(1.08); box-shadow: 0 8px 32px rgba(0,0,0,.5); }
.fab:active { transform: scale(.93); }

/* ─── CARDS ──────────────────────────── */
.card   { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); padding: 20px; }
.card-sm{ background: var(--surface); border: 1px solid var(--border); border-radius: var(--r); padding: 16px; }

/* ─── BALANCE HERO ───────────────────── */
.balance-hero {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  padding: 22px 20px 18px;
  margin-bottom: 16px;
  position: relative; overflow: hidden;
}
@media(min-width:600px) { .balance-hero { padding: 28px 28px 22px; } }
.balance-hero::after {
  content: '';
  position: absolute; inset: 0;
  background: radial-gradient(ellipse at top right, rgba(255,255,255,.04), transparent 55%);
  pointer-events: none;
}
.bal-eyerow { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.bal-label  { font-size: 12px; color: var(--muted); letter-spacing: 1.5px; text-transform: uppercase; }
.eye-btn    { background: none; border: none; color: var(--muted); cursor: pointer; font-size: 14px; line-height: 1; padding: 2px 4px; border-radius: 4px; transition: all .15s; }
.eye-btn:hover { color: var(--sub); background: var(--raised); }
.bal-amount {
  font-family: var(--font-num);
  font-size: 40px; font-weight: 300;
  line-height: 1.1; margin-bottom: 4px;
  transition: filter .2s;
  letter-spacing: -1px;
}
@media(min-width:900px) { .bal-amount { font-size: 44px; } }
.bal-amount.hidden-val { filter: blur(14px); user-select: none; }
.bal-stats { display: flex; gap: 20px; flex-wrap: wrap; margin-top: 16px; }
.bal-stat  { display: flex; flex-direction: column; gap: 3px; }
.bs-label  { font-size: 11px; color: var(--muted); letter-spacing: .8px; text-transform: uppercase; }
.bs-val    { font-family: var(--font-num); font-size: 16px; font-weight: 500; }
.bs-val.inc { color: var(--green); }
.bs-val.exp { color: var(--red); }
.bs-val.hidden-val { filter: blur(6px); }
.period-row { display: flex; gap: 6px; margin-top: 18px; }
.period-pill {
  padding: 5px 13px; border-radius: 100px;
  font-size: 12px; cursor: pointer;
  background: transparent; border: 1px solid var(--border);
  color: var(--muted); transition: all .15s;
}
.period-pill.active { background: var(--raised); border-color: var(--border-2); color: var(--text); }
.period-pill:hover:not(.active) { border-color: var(--border-2); color: var(--sub); }

/* ─── QUICK ACTIONS ──────────────────── */
.quick-grid {
  display: grid;
  grid-template-columns: repeat(2,1fr);
  gap: 8px; margin-bottom: 20px;
}
@media(min-width:600px) { .quick-grid { grid-template-columns: repeat(4,1fr); } }
.quick-btn {
  background: var(--surface); border: 1px solid var(--border);
  border-radius: var(--r); padding: 14px 12px;
  cursor: pointer; transition: all .15s; text-align: left;
}
.quick-btn:hover { background: var(--raised); border-color: var(--border-2); transform: translateY(-1px); }
.quick-btn:active { transform: translateY(0) scale(.98); }
.qb-icon  { font-size: 22px; margin-bottom: 8px; }
.qb-label { font-size: 11px; color: var(--muted); letter-spacing: .8px; text-transform: uppercase; display: block; margin-bottom: 2px; }
.qb-text  { font-size: 16px; font-weight: 500; color: var(--text); }

/* ─── SECTION ────────────────────────── */
.sec    { margin-bottom: 22px; }
.sec-hd { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.sec-title { font-size: 12px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 1px; }
.sec-link  { font-size: 13px; color: var(--muted); cursor: pointer; transition: color .15s; }
.sec-link:hover { color: var(--text); }

/* ─── CHART ──────────────────────────── */
.chart-wrap { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); padding: 18px; }
.chart-wrap canvas { max-height: 190px; }
@media(min-width:900px) { .chart-wrap canvas { max-height: 170px; } }
.chart-tabs { display: flex; gap: 4px; margin-bottom: 14px; }
.chart-tab  {
  padding: 6px 14px; border-radius: 100px;
  font-size: 13px; cursor: pointer;
  color: var(--muted); border: 1px solid transparent;
  transition: all .15s;
}
.chart-tab.active { color: var(--text); background: var(--raised); border-color: var(--border); }
.chart-tab:hover:not(.active) { color: var(--sub); }

/* ─── TRANSACTIONS ───────────────────── */
.tx-list { display: flex; flex-direction: column; }
.tx-item {
  background: transparent;
  border-bottom: 1px solid var(--border);
  padding: 11px 4px;
  display: flex; align-items: center; gap: 12px;
  cursor: pointer; transition: all .12s;
  position: relative;
}
.tx-item:last-child { border-bottom: none; }
.tx-item:hover { background: var(--surface); border-radius: var(--r); border-bottom-color: transparent; padding: 11px 10px; margin: 0 -6px; }
.tx-item:active { transform: scale(.99); }
.tx-ico  { width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0; background: var(--raised); }
.tx-meta { flex: 1; min-width: 0; }
.tx-name { font-size: 16px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tx-sub  { font-size: 12px; color: var(--muted); margin-top: 2px; }
.tx-right { text-align: right; flex-shrink: 0; }
.tx-amt  { font-family: var(--font-num); font-size: 16px; font-weight: 600; }
.tx-amt.plus  { color: var(--green); }
.tx-amt.minus { color: var(--red); }
.tx-amt.hidden-val { filter: blur(5px); }
@media(min-width:900px) { .tx-amt { font-size: 17px; } }
.tx-sync { font-size: 9px; color: var(--text); margin-top: 2px; }
.tx-sync.ok { color: #333; }

.tx-empty { text-align: center; color: var(--muted); padding: 40px 0; font-size: 17px; }

/* ─── BUDGET ─────────────────────────── */
.budget-item { margin-bottom: 14px; padding-bottom: 14px; border-bottom: 1px solid var(--border); }
.budget-item:last-child { border-bottom: none; margin-bottom: 0; padding-bottom: 0; }
.budget-row  { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 8px; }
.budget-name { font-size: 18px; font-weight: 500; color: var(--text); }
.budget-nums { font-family: var(--font-num); font-size: 17px; color: #f0f0f0 !important; font-weight: 500; }
.budget-pct  { font-family: var(--font-num); font-size: 22px; color: #4ade80 !important; font-weight: 600; }
.budget-track { height: 5px; background: var(--raised); border-radius: 2px; overflow: hidden; }
.budget-fill  { height: 100%; border-radius: 2px; transition: width 1s ease; }

/* ─── GOALS ──────────────────────────── */
.goal-item  { margin-bottom: 20px; padding-bottom: 20px; border-bottom: 1px solid var(--border); }
.goal-item:last-child { border-bottom: none; margin-bottom: 0; padding-bottom: 0; }
.goal-row   { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px; }
.goal-info  { display: flex; align-items: center; gap: 10px; }
.goal-name  { font-size: 19px; font-weight: 500; color: var(--text); }
.goal-dead  { font-size: 16px; color: var(--muted); margin-top: 2px; }
.goal-pct   { font-family: var(--font-num); font-size: 26px; color: #4ade80 !important; font-weight: 700; }
.goal-track { height: 2px; background: var(--raised); border-radius: 2px; overflow: hidden; margin-bottom: 8px; }
.goal-fill  { height: 100%; border-radius: 2px; }
.goal-vals  { display: flex; justify-content: space-between; font-family: var(--font-num); font-size: 17px; color: #f0f0f0 !important; font-weight: 500; }

/* ─── SETTINGS ───────────────────────── */
.settings-section { margin-bottom: 28px; }
.settings-head { font-size: 17px; color: var(--text); letter-spacing: 1px; text-transform: uppercase; margin-bottom: 8px; }
.settings-item {
  display: flex; align-items: center; justify-content: space-between;
  padding: 13px 0; border-bottom: 1px solid var(--border);
  cursor: pointer; transition: all .12s;
}
.settings-item:last-child { border-bottom: none; }
.settings-left { display: flex; align-items: center; gap: 12px; }
.s-item-ico { font-size: 20px; width: 24px; text-align: center; }
.s-item-text { font-size: 18px; color: var(--text); }
.s-item-sub  { font-size: 15px; color: var(--text); opacity: 0.65; margin-top: 1px; }
.s-arrow { color: var(--muted); font-size: 16px; }
.toggle {
  width: 40px; height: 22px; border-radius: 11px;
  background: var(--raised); border: 1px solid var(--border);
  position: relative; cursor: pointer; transition: background .2s;
  flex-shrink: 0;
}
.toggle.on { background: var(--text); border-color: var(--text); }
.toggle::after {
  content: ''; position: absolute; top: 3px; left: 3px;
  width: 14px; height: 14px; border-radius: 50%;
  background: var(--muted); transition: all .2s;
}
.toggle.on::after { transform: translateX(18px); background: var(--bg); }

.gs-input {
  width: 100%; background: var(--raised); border: 1px solid var(--border);
  border-radius: var(--r); padding: 11px 13px;
  color: var(--text); font-size: 16px; font-family: var(--font-num);
  outline: none; transition: border .15s; margin-top: 8px;
}
.gs-input:focus { border-color: var(--border-2); }
.gs-note { font-size: 16px; color: var(--text); opacity: 0.65; margin-top: 8px; line-height: 1.7; }
code { font-family: var(--font-num); background: var(--raised); padding: 1px 5px; border-radius: 4px; font-size: 11px; color: var(--sub); }

pre.script-block {
  background: var(--raised); padding: 14px; border-radius: var(--r);
  font-family: var(--font-num); font-size: 10px;
  overflow-x: auto; white-space: pre-wrap; color: var(--sub);
  line-height: 1.7; margin-top: 10px; border: 1px solid var(--border);
}

/* ─── RECAP ──────────────────────────── */
.recap-tabs   { display: flex; gap: 6px; margin-bottom: 12px; overflow-x: auto; scrollbar-width: none; padding-bottom: 4px; flex-wrap: nowrap; }
.recap-tabs::-webkit-scrollbar { display: none; }
.recap-tab    { padding: 10px 20px; border-radius: 100px; font-size: 16px; cursor: pointer; background: transparent; border: 1px solid var(--border); color: var(--muted); transition: all .15s; }
.recap-tab.active { color: var(--text); background: var(--raised); border-color: var(--border-2); }

.recap-summary {
  display: grid;
  grid-template-columns: repeat(2,1fr);
  gap: 8px; margin-bottom: 20px;
}
@media(min-width:480px) { .recap-summary { grid-template-columns: repeat(4,1fr); } }
.recap-box { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r); padding: 14px; }
.recap-box-label { font-size: 14px; color: var(--muted); text-transform: uppercase; letter-spacing: .5px; margin-bottom: 4px; }
.recap-box-val { font-family: var(--font-num); font-size: 18px; font-weight: 500; color: #f0f0f0 !important; }

/* Donut chart container — batasi tinggi supaya tidak melar */
.donut-wrap { position: relative; height: 340px; }
.donut-wrap canvas { max-height: 340px; }

/* 2 kolom di desktop */
.recap-grid { display: grid; grid-template-columns: 1fr; gap: 16px; margin-bottom: 20px; }
@media(min-width:900px) { .recap-grid { grid-template-columns: 1fr 1fr; gap: 20px; } }

.recap-group-row { background: var(--raised) !important; }
.recap-group-row td { font-weight:700; color:var(--sub); padding:10px 8px !important; letter-spacing:.3px; }

/* ── Chip Picker ── */
.rc-picker-wrap   { padding: 4px 0 12px; }
.rc-picker-label  { font-size: 15px; color: var(--muted); text-transform: uppercase; letter-spacing: .8px; margin-bottom: 10px; }
.rc-chips         { display: flex; flex-wrap: wrap; gap: 8px; }

.rc-chip {
  display: flex; align-items: center; justify-content: center;
  padding: 9px 18px; border-radius: 100px; cursor: pointer;
  border: 1.5px solid var(--border); background: var(--surface);
  transition: all .15s; white-space: nowrap;
}
.rc-chip:hover { border-color: var(--sub); background: var(--raised); }
.rc-chip.active {
  border-color: var(--sub); background: var(--raised);
  box-shadow: 0 0 0 1px var(--subDark);
}
.rc-chip .rc-chip-month { font-size: 16px; font-weight: 600; color: var(--text); }
.rc-chip.active .rc-chip-month { color: var(--sub); }

.rc-chip-year-only {
  font-size: 18px; font-weight: 700; color: var(--text);
  padding: 12px 24px; min-width: 80px;
}
.rc-chip-year-only.active { color: var(--sub); }
.recap-table { width: 100%; border-collapse: collapse; font-size: 17px; }
.recap-table th { text-align: left; padding: 12px 8px; color: var(--muted); font-weight: 600; border-bottom: 1px solid var(--border); font-size: 17px; text-transform: uppercase; letter-spacing: .5px; }
.recap-table th:nth-child(2), .recap-table td:nth-child(2) { padding-left: 12px; }
@media(max-width:600px) {
  .recap-table th:nth-child(3), .recap-table td:nth-child(3) { display: none; }
  .recap-table th, .recap-table td { padding: 12px 6px; }
}
.recap-table td { padding: 14px 8px; border-bottom: 1px solid var(--border); color: var(--text); vertical-align: middle; }
.recap-table tr:last-child td { border-bottom: none; }

/* ─── SEARCH / FILTER ────────────────── */
.search-wrap    { position: relative; margin-bottom: 10px; }
.search-input   { width: 100%; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r); padding: 12px 14px 12px 40px; color: var(--text); font-size: 15px; font-family: var(--font); outline: none; transition: border .15s; }
.search-input:focus { border-color: var(--border-2); }
.search-ico     { position: absolute; left: 13px; top: 50%; transform: translateY(-50%); color: var(--muted); font-size: 15px; pointer-events: none; }
.filter-row     { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 12px; }
.filter-pill    { padding: 6px 14px; border-radius: 100px; font-size: 13px; background: transparent; border: 1px solid var(--border); cursor: pointer; color: var(--muted); transition: all .15s; }
.filter-pill.active { background: var(--raised); border-color: var(--border-2); color: var(--text); }
.filter-pill:hover:not(.active) { border-color: var(--border-2); color: var(--sub); }

/* ─── OFFLINE BAR ────────────────────── */
.offline-bar { background: rgba(251,191,36,.07); border-bottom: 1px solid rgba(251,191,36,.15); padding: 6px 20px; font-size: 13px; color: var(--amber); text-align: center; display: none; }
.offline-bar.show { display: block; }

/* ─── SYNC BADGE ─────────────────────── */
.sync-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--green); flex-shrink: 0; }
.sync-dot.offline { background: var(--amber); }
.sync-dot.syncing { background: var(--sub); animation: pulse .8s infinite; }
@keyframes pulse { 0%,100%{opacity:1;} 50%{opacity:.3;} }

.sync-banner { display: flex; align-items: center; gap: 8px; background: rgba(251,191,36,.05); border: 1px solid rgba(251,191,36,.12); border-radius: var(--r); padding: 9px 13px; margin-bottom: 14px; font-size: 13px; cursor: pointer; color: var(--amber); }
.sync-banner.hidden { display: none; }

/* ─── MODAL ──────────────────────────── */
.overlay {
  position: fixed; inset: 0;
  background: rgba(0,0,0,.75); backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  z-index: 200; display: flex; align-items: flex-end; justify-content: center;
  opacity: 0; pointer-events: none; transition: opacity .25s;
  overflow: hidden;
}
@media(min-width:900px) { .overlay { align-items: center; } }
.overlay.open { opacity: 1; pointer-events: all; }

.modal {
  background: var(--surface); border: 1px solid var(--border-2);
  border-top-left-radius: 24px; border-top-right-radius: 24px;
  width: 100%; max-width: 480px; padding: 20px 20px 32px;
  transform: translateY(100%); transition: transform .3s cubic-bezier(.2,.8,.3,1);
  box-shadow: 0 -8px 40px rgba(0,0,0,.4);
}
.overlay.open .modal { transform: translateY(0); }
@media(min-width:900px) {
  .modal { border-radius: 20px; border-top: 1px solid var(--border); transform: scale(.97) translateY(6px); max-height: 90vh; overflow-y: auto; padding-bottom: 20px; box-shadow: 0 32px 80px rgba(0,0,0,.5); }
}
.overlay.open .modal { transform: none; }

.modal-handle { width: 36px; height: 4px; background: var(--raised); border-radius: 2px; margin: 0 auto 18px; }
@media(min-width:900px) { .modal-handle { display: none; } }
.modal-title { font-family: var(--font); font-size: 22px; font-weight: 500; margin-bottom: 18px; letter-spacing: -.2px; }

.type-row { display: flex; gap: 8px; margin-bottom: 16px; }
.type-btn {
  flex: 1; padding: 10px; border-radius: var(--r);
  font-size: 15px; font-weight: 500; cursor: pointer;
  border: 1px solid var(--border); background: var(--raised);
  color: var(--muted); transition: all .15s; font-family: var(--font);
}
.type-btn.expense.on { border-color: rgba(248,113,113,.4); color: var(--red); background: rgba(248,113,113,.07); }
.type-btn.income.on  { border-color: rgba(74,222,128,.4); color: var(--green); background: rgba(74,222,128,.07); }

.form-group { margin-bottom: 12px; }
.form-label { font-size: 11px; color: var(--muted); opacity: 1; letter-spacing: 1px; text-transform: uppercase; display: block; margin-bottom: 5px; }
.form-input {
  width: 100%; background: var(--raised); border: 1px solid var(--border);
  border-radius: var(--r); padding: 11px 13px;
  color: var(--text); font-size: 16px; outline: none; transition: border .15s, box-shadow .15s;
  -webkit-appearance: none; font-family: var(--font);
}
.form-input:focus { border-color: var(--border-2); box-shadow: 0 0 0 3px rgba(255,255,255,.03); }
select.form-input { cursor: pointer; }
select.form-input option { background: var(--raised); }

.big-amt {
  font-family: var(--font-num);
  font-size: 32px; font-weight: normal;
  width: 100%; background: transparent; border: none;
  border-bottom: 1px solid var(--border);
  border-radius: 0; color: var(--text);
  padding: 8px 0; text-align: center;
  outline: none; transition: border .15s;
}
.big-amt:focus { border-bottom-color: var(--border-2); }
.big-amt::placeholder { color: var(--muted); }

.emoji-row { display: grid; grid-template-columns: repeat(6,1fr); gap: 6px; }
.emoji-btn {
  height: 40px; border-radius: var(--r); background: var(--raised);
  border: 1.5px solid transparent; font-size: 16px;
  cursor: pointer; display: flex; align-items: center; justify-content: center;
  transition: all .12s;
}
.emoji-btn:hover { background: var(--bg); }
.emoji-btn.on { border-color: var(--border-2); background: var(--bg); }

.submit-btn {
  width: 100%; padding: 13px; background: var(--text); border: none;
  border-radius: var(--r); color: var(--bg);
  font-family: var(--font); font-size: 18px; font-weight: 600;
  cursor: pointer; margin-top: 10px; transition: all .15s;
}
.submit-btn:hover { opacity: .9; }
.submit-btn:active { transform: scale(.99); }

/* ─── COPY SCRIPT BTN ────────────────── */
.copy-btn {
  display: inline-flex; align-items: center; gap: 6px;
  margin-top: 8px; padding: 10px 16px;
  border-radius: var(--r); background: var(--raised);
  border: 1px solid var(--border); color: var(--sub);
  font-size: 15px; cursor: pointer; transition: all .15s;
}
.copy-btn:hover { border-color: var(--border-2); color: var(--text); }

/* ─── TOAST ──────────────────────────── */
.toast {
  position: fixed; top: 20px; left: 50%;
  transform: translateX(-50%) translateY(-70px);
  opacity: 0;
  background: var(--raised); border: 1px solid var(--border-2);
  padding: 10px 18px; border-radius: var(--r);
  font-size: 15px; z-index: 999;
  /* Muncul: slide down + fade in. Hilang: slide up + fade out bersamaan */
  transition: transform .3s cubic-bezier(.2,.8,.3,1), opacity .3s ease;
  box-shadow: 0 8px 24px rgba(0,0,0,.5);
  white-space: normal; max-width: calc(100vw - 40px);
  text-align: center; color: var(--text);
  pointer-events: none;
}
/* Saat muncul: turun ke posisi + opacity penuh */
.toast.show {
  transform: translateX(-50%) translateY(0);
  opacity: 1;
  pointer-events: auto;
}
/* Saat hilang: naik + fade out — class .show dihapus, langsung balik ke state awal
   yaitu translateY(-70px) + opacity:0, sehingga saat naik sudah transparan */

@media(min-width:900px) {
  .two-col   { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
  .three-col { display: grid; grid-template-columns: repeat(3,1fr); gap: 20px; }
}
/* ─── BUDGET ALERT ────────────────────── */
.budget-alert-item {
  padding: 10px 14px;
  border-radius: var(--r);
  font-size: 14px;
  cursor: pointer;
  line-height: 1.5;
  transition: opacity .15s;
  animation: fadeUp .3s ease;
}
.budget-alert-item:hover { opacity: .85; }
#budget-alert-bar { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; }

/* ─── ADD ITEM BUTTON ─────────────────── */
.add-item-btn {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 9px 16px; border-radius: var(--r);
  background: var(--surface); border: 1px solid var(--border);
  color: var(--sub); font-family: var(--font);
  font-size: 14px; cursor: pointer; transition: all .15s;
}
.add-item-btn:hover { background: var(--raised); border-color: var(--border-2); color: var(--text); }

/* ─── HISTORY DATE FILTER ─────────────── */
.hist-date-row {
  display: flex; gap: 8px; align-items: center;
  margin-bottom: 10px; flex-wrap: wrap;
}
.hist-date-row label { font-size: 13px; color: var(--muted); white-space: nowrap; }
.hist-date-row input[type="date"] {
  background: var(--surface); border: 1px solid var(--border);
  border-radius: var(--r); padding: 7px 10px;
  color: var(--text); font-size: 14px; outline: none;
  color-scheme: dark; font-family: var(--font);
  flex: 1; min-width: 130px;
  transition: border .15s;
}
.hist-date-row input[type="date"]:focus { border-color: var(--border-2); }
.hist-date-row input[type="date"]::-webkit-calendar-picker-indicator { filter: invert(0.7); cursor: pointer; }
.hist-date-clear {
  padding: 7px 10px; border-radius: var(--r);
  background: none; border: 1px solid var(--border);
  color: var(--muted); font-size: 13px; cursor: pointer; transition: all .15s;
}
.hist-date-clear:hover { border-color: var(--red); color: var(--red); }
.history-summary-bar { 
  min-height: 20px; margin-bottom: 8px; 
  display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
}

/* ─── GOAL DELETE ────────────────────── */
.goal-del {
  font-size: 11px; color: var(--muted); background: none;
  border: none; cursor: pointer; padding: 2px 6px;
  border-radius: 4px; transition: color .15s;
  font-family: var(--font);
}
.goal-del:hover { color: var(--red); }

/* ─── GOAL SETORAN ───────────────────── */
.goal-deposit {
  flex: 1; font-size: 14px; color: var(--sub); background: var(--raised);
  border: 1px solid var(--border); cursor: pointer;
  padding: 8px 12px; border-radius: var(--r);
  transition: all .15s; font-family: var(--font);
  text-align: center;
}
.goal-deposit:hover { border-color: var(--border-2); color: var(--text); background: var(--surface); }

/* ─── GOAL TRACK COLORS ──────────────── */
.goal-fill-low    { background: var(--green) !important; }
.goal-fill-mid    { background: var(--amber) !important; }
.goal-fill-high   { background: var(--sub)   !important; }
.goal-fill-done   { background: var(--green) !important; }

/* ─── AMOUNT DISPLAY + KALKULATOR ────── */
.amount-display {
  font-family: var(--font-num);
  font-size: 28px; text-align: center;
  padding: 12px 0; border-bottom: 1px solid var(--border);
  color: var(--text); cursor: pointer;
  transition: border .15s; margin-bottom: 10px;
  letter-spacing: 1px;
}
.amount-display:hover { border-bottom-color: var(--border-2); }

.calc-wrap {
  background: var(--raised);
  border: 1px solid var(--border);
  border-radius: var(--r); overflow: hidden;
}
.calc-expr {
  font-family: var(--font-num);
  font-size: 13px; color: var(--muted);
  padding: 8px 12px; text-align: right;
  min-height: 32px; border-bottom: 1px solid var(--border);
  letter-spacing: .5px;
}
.calc-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1px; background: var(--border);
}
.calc-btn {
  background: var(--raised); color: var(--text);
  font-family: var(--font-num); font-size: 16px;
  padding: 14px 0; text-align: center;
  cursor: pointer; transition: background .1s;
  user-select: none;
}
.calc-btn:hover  { background: var(--surface); }
.calc-btn:active { background: var(--bg); }
.calc-op  { color: var(--sub); font-size: 18px; }
.calc-zero { grid-column: span 1; }
.calc-eq  {
  background: var(--text); color: var(--bg);
  font-size: 18px; font-weight: bold;
}
.calc-eq:hover { opacity: .9; }

/* ─── GS URL DISPLAY ─── */
.gs-url-display {
  display: flex; justify-content: space-between; align-items: center;
  background: var(--raised); border: 1px solid var(--border);
  border-radius: var(--r); padding: 12px 14px;
  cursor: pointer; transition: border .15s;
  margin-bottom: 8px;
}
.gs-url-display:hover { border-color: var(--sub); }
#gs-url-text {
  font-size: 12px; color: var(--muted);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  max-width: 80%;
}
.gs-edit-btn { font-size: 15px; color: var(--sub); white-space: nowrap; }
.gs-save-btn {
  flex: 1; background: var(--sub); color: var(--bg);
  border: none; border-radius: var(--r); padding: 10px;
  font-family: var(--font); font-size: 17px; cursor: pointer;
}
.gs-save-btn:hover { opacity: .85; }
.gs-cancel-btn {
  flex: 1; background: var(--surface); color: var(--text);
  border: 1px solid var(--border); border-radius: var(--r); padding: 10px;
  font-family: var(--font); font-size: 17px; cursor: pointer;
}
.gs-cancel-btn:hover { border-color: var(--red); color: var(--red); }


/* ── Tombol hapus transaksi ── */
.tx-item         { position: relative; }
.tx-del-btn {
  position: absolute; right: 0; top: 50%; transform: translateY(-50%);
  background: none; border: none; cursor: pointer;
  font-size: 20px; font-weight: 900; letter-spacing: 2px; line-height: 1;
  color: var(--muted); padding: 4px 8px; border-radius: 6px;
  opacity: 0; transition: opacity .15s, color .15s;
}
.tx-item:hover .tx-del-btn   { opacity: 1; }
.tx-del-btn:hover             { color: var(--red); }
.tx-item:hover .tx-right      { margin-right: 40px; }
@media (max-width:600px) {
  .tx-del-btn { opacity: 0.4; }
}

/* ── Tombol hapus tabungan ── */
.goal-del-btn {
  background: none; border: none; cursor: pointer;
  font-size: 24px; font-weight: 900; letter-spacing: 2px; line-height: 1;
  color: var(--muted); padding: 4px 8px; border-radius: 6px;
  opacity: 0.4; transition: opacity .15s, color .15s;
}
.goal-del-btn:hover { opacity: 1; color: var(--red); }

/* ── Login button loading state ── */
.login-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* ── Loading Screen ── */
#loading-screen {
  position: fixed; inset: 0;
  background: var(--bg);
  z-index: 2000;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 28px;
  transition: opacity 0.4s ease;
}
#loading-screen.hide {
  opacity: 0;
  pointer-events: none;
}
.loading-logo {
  font-family: var(--font);
  font-size: 32px;
  font-weight: 700;
  color: var(--text);
  letter-spacing: 1px;
}
.loading-logo em {
  color: var(--sub);
  font-style: italic;
}
.loader {
  font-weight: bold;
  font-family: monospace;
  font-size: 30px;
  color: var(--text);
  display: inline-grid;
  overflow: hidden;
}
.loader:before,
.loader:after {
  content: "Loading...";
  grid-area: 1/1;
  clip-path: inset(0 -200% 50%);
  text-shadow: -10ch 0 0;
  animation: l13 2s infinite;
}
.loader:after {
  clip-path: inset(50% -200% 0%);
  text-shadow: 10ch 0 0;
  --s: -1;
  animation-delay: 1s;
}
@keyframes l13 {25%,100%{transform: translateX(calc(var(--s,1)*100%));}}

/* ─── DATE INPUT DARK MODE ─── */
:root {
  color-scheme: dark;
}
input[type="date"].form-input {
  color-scheme: dark;
  padding: 11px 13px;
  border-radius: var(--r);
  background: var(--raised);
  border: 1px solid var(--border);
  color: var(--text);
}
input[type="date"].form-input::-webkit-calendar-picker-indicator {
  filter: invert(0.7);
  cursor: pointer;
  opacity: 0.7;
}
input[type="date"].form-input:focus {
  border-color: var(--border-2);
}
</style>

  <!-- Firebase -->
  <script type="module">
    import { initializeApp } from "https://www.gstatic.com/firebasejs/12.10.0/firebase-app.js";
    import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged, EmailAuthProvider, reauthenticateWithCredential, updatePassword }
      from "https://www.gstatic.com/firebasejs/12.10.0/firebase-auth.js";
    import { getFirestore, doc, getDoc, setDoc }
      from "https://www.gstatic.com/firebasejs/12.10.0/firebase-firestore.js";

    const firebaseConfig = {
      apiKey: "AIzaSyDjWdcxbVXw1YMCFYYdFyxSR0k_ioTZ4oM",
      authDomain: "x-dape.firebaseapp.com",
      projectId: "x-dape",
      storageBucket: "x-dape.firebasestorage.app",
      messagingSenderId: "549046151109",
      appId: "1:549046151109:web:8b826f5a706f163b8ccdac",
      measurementId: "G-3JTPSLHZ3G"
    };

    const app  = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const db   = getFirestore(app);

    window._fbAuth    = auth;
    window._fbSignIn  = (email, pass) => signInWithEmailAndPassword(auth, email, pass);
    window._fbSignOut = () => signOut(auth);

    // Firestore helpers
    window._fsGetDoc = async (uid) => {
      const snap = await getDoc(doc(db, 'users', uid));
      return snap.exists() ? snap.data() : null;
    };
    window._fsSetDoc = async (uid, data) => {
      await setDoc(doc(db, 'users', uid), data, { merge: true });
    };

    // Change password (re-auth required)
    window._fbChangePass = async (oldPass, newPass) => {
      const user = auth.currentUser;
      if (!user) throw new Error('Tidak ada sesi login');
      const cred = EmailAuthProvider.credential(user.email, oldPass);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, newPass);
    };

    function masukApp(user) {
      // WAJIB set _fbUid dulu sebelum bootApp, karena load() pakai userStorageKey(_fbUid)
      window._fbUid   = user.uid;
      window._fbEmail = user.email;
      document.getElementById('pin-screen').style.display = 'none';
      document.getElementById('app').classList.add('visible');
      if (!window._appBooted) {
        window._appBooted = true;
        // Pastikan app.js sudah loaded
        if (typeof bootApp === 'function') {
          bootApp();
        } else {
          window.addEventListener('load', () => { if(typeof bootApp === 'function') bootApp(); });
        }
      }
    }

    onAuthStateChanged(auth, user => {
      const loading = document.getElementById('loading-screen');
      setTimeout(() => {
        loading.classList.add('hide');
        setTimeout(() => loading.style.display = 'none', 400);

        if (user) {
          localStorage.setItem('xdape_session', '1');
          masukApp(user);
        } else {
          localStorage.removeItem('xdape_session');
          window._appBooted = false;
          window._fbUid     = null;
          window._fbEmail   = null;
          const pin = document.getElementById('pin-screen');
          pin.classList.add('visible');
          document.getElementById('app').classList.remove('visible');
          setTimeout(() => document.getElementById('login-user')?.focus(), 300);
        }
      }, 2000);
    });
  </script>
</head>
<body>

<!-- LOADING SCREEN -->
<div id="loading-screen">
  <div class="loader"></div>
</div>

<!-- LOGIN SCREEN -->
<div id="pin-screen">
  <div class="pin-logo">x-<em>dape</em></div>
  <div class="pin-title">Silakan masuk untuk melanjutkan</div>
  <div class="login-form">
    <div class="login-field">
      <label class="login-label">Username</label>
      <input class="login-input" id="login-user" type="text" placeholder="Username" autocomplete="username"/>
    </div>
    <div class="login-field">
      <label class="login-label">Password</label>
      <input class="login-input" id="login-pass" type="password" placeholder="Password" autocomplete="current-password" onkeydown="if(event.key==='Enter') doLogin()"/>
    </div>
    <div id="login-error" class="login-error"></div>
    <button class="login-btn" onclick="doLogin()">Masuk</button>
  </div>
</div>

<!-- APP -->
<div id="app">

  <!-- SIDEBAR -->
  <nav class="sidebar">
    <div class="sidebar-logo">x-<em>dape</em></div>
    <div class="sidebar-nav">
      <div class="sidebar-item active" id="snav-home"     onclick="goScreen('home')">    <span class="s-icon">🏠</span> Beranda</div>
      <div class="sidebar-item"        id="snav-recap"    onclick="goScreen('recap')">   <span class="s-icon">📊</span> Rekap</div>
      <div class="sidebar-item"        id="snav-history"  onclick="goScreen('history')"> <span class="s-icon">📋</span> Riwayat</div>
      <div class="sidebar-item"        id="snav-budget"   onclick="goScreen('budget')">  <span class="s-icon">🎯</span> Budget</div>
      <div class="sidebar-item"        id="snav-goals"     onclick="goScreen('goals')">     <span class="s-icon">💰</span> Tabungan</div>
      <div class="sidebar-item"        id="snav-recurring" onclick="goScreen('recurring')">  <span class="s-icon">🔁</span> Rutin</div>
      <div class="sidebar-item"        id="snav-data"      onclick="goScreen('data')">      <span class="s-icon">📁</span> Data</div>
      <div class="sidebar-item"        id="snav-settings"  onclick="goScreen('settings')">  <span class="s-icon">⚙️</span> Pengaturan</div>
    </div>
    <div class="sidebar-foot">
      <div class="sync-pill" onclick="manualSync()">
        <div class="sync-dot" id="sidebar-sync-dot"></div>
        <span id="sidebar-sync-label" style="font-size:17px;color:var(--sub);">Tersinkron</span>
      </div>
    </div>
  </nav>

  <div class="main-content">
    <div class="offline-bar" id="offline-bar">📡 Offline — data akan disinkron saat online</div>

    <!-- TOPBAR mobile -->
    <div class="topbar">
      <div class="tlogo">x-<em>dape</em></div>
      <div class="topbar-right">
        <span style="font-size:16px;cursor:pointer;color:var(--muted);" id="mob-sync-icon" onclick="manualSync()">🔄</span>
        <div class="avatar" onclick="goScreen('settings')">?</div>
      </div>
    </div>

    <!-- HOME -->
    <div class="screen active" id="screen-home">
      <div class="page">
        <div class="sync-banner hidden" id="sync-banner" onclick="manualSync()">
          ⚠ <span id="sync-banner-txt">Ada data yang belum tersinkron.</span>
        </div>

        <!-- Budget Alert Bar -->
        <div id="budget-alert-bar"></div>

        <div class="balance-hero">
          <div class="bal-eyerow">
            <span class="bal-label">Total Saldo</span>
            <button class="eye-btn" id="eye-btn" onclick="toggleBalance()">●</button>
          </div>
          <div class="bal-amount" id="bal-display"><span id="bal-num">Rp 0</span></div>
          <div style="margin-bottom:16px;">
            <span id="savings-rate" style="display:none;font-size:13px;background:rgba(74,222,128,.08);padding:3px 10px;border-radius:100px;border:1px solid rgba(74,222,128,.15);"></span>
          </div>
          <div class="bal-stats">
            <div class="bal-stat">
              <span class="bs-label">↑ Pemasukan</span>
              <span class="bs-val inc" id="total-inc">Rp 0</span>
            </div>
            <div class="bal-stat">
              <span class="bs-label">↓ Pengeluaran</span>
              <span class="bs-val exp" id="total-exp">Rp 0</span>
            </div>
            <div class="bal-stat">
              <span class="bs-label">⏳ Pending</span>
              <span class="bs-val" id="pending-count" style="color:var(--amber)">0</span>
            </div>
          </div>
          <div class="period-row">
            <div class="period-pill"        onclick="setPeriod(this,'week')">7 Hari</div>
            <div class="period-pill"        onclick="setPeriod(this,'month')">Bulan Ini</div>
            <div class="period-pill"        onclick="setPeriod(this,'prev')">Bln Lalu</div>
            <div class="period-pill active" onclick="setPeriod(this,'all')">Semua</div>
          </div>
        </div>

        <div class="quick-grid">
          <div class="quick-btn" onclick="openModal()">
            <div class="qb-icon">➕</div>
            <span class="qb-label">Tambah</span>
            <div class="qb-text">Transaksi</div>
          </div>
          <div class="quick-btn" onclick="goScreen('recap')">
            <div class="qb-icon">📊</div>
            <span class="qb-label">Lihat</span>
            <div class="qb-text">Rekap</div>
          </div>
          <div class="quick-btn" onclick="goScreen('goals')">
            <div class="qb-icon">💰</div>
            <span class="qb-label">Lihat</span>
            <div class="qb-text">Tabungan</div>
          </div>
          <div class="quick-btn" onclick="openScanModal()">
            <div class="qb-icon">📸</div>
            <span class="qb-label">Scan</span>
            <div class="qb-text">Struk / Nota</div>
          </div>
        </div>

        <div class="sec">
          <div class="sec-hd"><span class="sec-title">Arus Kas</span></div>
          <div class="chart-wrap">
            <div class="chart-tabs">
              <div class="chart-tab active" onclick="switchChartPeriod(this,'week')">7 Hari</div>
              <div class="chart-tab"        onclick="switchChartPeriod(this,'month')">30 Hari</div>
              <div class="chart-tab"        onclick="switchChartPeriod(this,'year')">12 Bulan</div>
            </div>
            <canvas id="main-chart" height="130"></canvas>
          </div>
        </div>

        <div class="sec">
          <div class="sec-hd">
            <span class="sec-title">Terbaru</span>
            <span class="sec-link" onclick="goScreen('history')">Semua →</span>
          </div>
          <div class="tx-list" id="home-tx"></div>
        </div>
      </div>
    </div>

    <!-- RECAP -->
    <div class="screen" id="screen-recap">
      <div class="page">
        <div class="page-title">Rekap</div>
        <div class="recap-tabs">
          <div class="recap-tab active" onclick="setRecapPeriod(this,'week')">Minggu Ini</div>
          <div class="recap-tab"        onclick="setRecapPeriod(this,'month')">Bulan Ini</div>
          <div class="recap-tab"        onclick="setRecapPeriod(this,'prev')">Bulan Lalu</div>
          <div class="recap-tab"        onclick="setRecapPeriod(this,'pilih-bulan')">Per Bulan</div>
          <div class="recap-tab"        onclick="setRecapPeriod(this,'pilih-tahun')">Per Tahun</div>
        </div>
        <div id="recap-month-select" style="display:none;padding:0 0 8px;"></div>
        <div id="recap-year-select"  style="display:none;padding:0 0 8px;"></div>

        <div class="recap-summary" id="recap-summary"></div>

        <div class="recap-grid">
          <div class="sec">
            <div class="sec-hd"><span class="sec-title">Per Kategori</span></div>
            <div class="chart-wrap donut-wrap">
              <canvas id="donut-chart"></canvas>
            </div>
          </div>
          <div class="sec">
            <div class="sec-hd"><span class="sec-title" id="trend-chart-title">Tren Harian</span></div>
            <div class="chart-wrap">
              <canvas id="trend-chart" height="180"></canvas>
            </div>
          </div>
        </div>

        <div class="sec">
          <div class="sec-hd"><span class="sec-title">Detail Transaksi</span></div>
          <div style="overflow-x:auto;">
            <table class="recap-table"><thead><tr><th>Tanggal</th><th>Keterangan</th><th>Kategori</th><th style="text-align:right;">Jumlah</th></tr></thead><tbody id="recap-tbody"></tbody></table>
          </div>
        </div>
      </div>
    </div>

    <!-- HISTORY -->
    <div class="screen" id="screen-history">
      <div class="page">
        <div class="page-title">Riwayat</div>
        <div class="search-wrap">
          <span class="search-ico">⌕</span>
          <input class="search-input" id="search-input" placeholder="Cari transaksi..." oninput="renderHistory()"/>
        </div>
        <div class="hist-date-row">
          <label>Dari</label>
          <input type="date" id="hist-date-from" onchange="applyHistoryDateFilter()"/>
          <label>s/d</label>
          <input type="date" id="hist-date-to" onchange="applyHistoryDateFilter()"/>
          <button class="hist-date-clear" onclick="clearHistoryDateFilter()" title="Reset tanggal">✕</button>
        </div>
        <div class="filter-row">
          <div class="filter-pill active" onclick="setFilter(this,'all')">Semua</div>
          <div class="filter-pill"        onclick="setFilter(this,'income')">Pemasukan</div>
          <div class="filter-pill"        onclick="setFilter(this,'expense')">Pengeluaran</div>
          <div class="filter-pill"        onclick="setFilter(this,'pending')">Pending</div>
        </div>
        <div class="history-summary-bar" id="history-summary"></div>
        <div class="tx-list" id="history-tx"></div>
      </div>
    </div>

    <!-- BUDGET -->
    <div class="screen" id="screen-budget">
      <div class="page">
        <div class="page-title">Budget</div>
        <div id="budget-summary" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;"></div>
        <button class="add-item-btn" onclick="openAddBudgetModal()" style="margin-bottom:14px;">+ Tambah Kategori</button>
        <div class="card" id="budget-list"></div>
      </div>
    </div>

    <!-- GOALS -->
    <div class="screen" id="screen-goals">
      <div class="page">
        <div class="page-title">Tabungan</div>
        <button class="add-item-btn" onclick="openGoalModal()">+ Tambah Tabungan</button>
        <div id="goals-list" style="margin-top:14px;"></div>
      </div>
    </div>

    <!-- GOAL MODAL -->
    <div class="overlay" id="goal-overlay" onclick="closeOverlay(event,'goal-overlay')">
      <div class="modal">
        <div class="modal-handle"></div>
        <div class="modal-title">Tambah Tabungan</div>
        <div class="form-group">
          <label class="form-label">Nama Tabungan</label>
          <input class="form-input" id="goal-name" placeholder="Contoh: Laptop Baru"/>
        </div>
        <div class="form-group">
          <label class="form-label">Ikon</label>
          <div class="emoji-row" id="goal-emoji-row"></div>
        </div>
        <div class="form-group">
          <label class="form-label">Target (Rp)</label>
          <input type="text" class="form-input" id="goal-target" placeholder="0" inputmode="numeric" oninput="fmtInput(this)" style="text-align:right;font-size:18px;font-weight:bold;"/>
        </div>
        <div class="form-group">
          <label class="form-label">Sudah Terkumpul (Rp)</label>
          <input type="text" class="form-input" id="goal-current" placeholder="0" inputmode="numeric" oninput="fmtInput(this)" style="text-align:right;font-size:18px;font-weight:bold;"/>
        </div>
        <div class="form-group">
          <label class="form-label">Deadline</label>
          <input class="form-input" id="goal-deadline" type="date" onclick="this.showPicker && this.showPicker()"/>
        </div>
        <button class="submit-btn" onclick="saveGoal()">Simpan Tabungan</button>
      </div>
    </div>

    <!-- RECURRING TRANSACTIONS -->
    <div class="screen" id="screen-recurring">
      <div class="page">
        <div class="page-title">Terjadwal</div>
        <button class="add-item-btn" onclick="openRecurModal()" style="margin-bottom:14px;">+ Tambah Terjadwal</button>
        <div id="recurring-list" style="margin-top:4px;"></div>
      </div>
    </div>

    <!-- DATA -->
    <div class="screen" id="screen-data">
      <div class="page">
        <div class="page-title">Data</div>
        <div class="settings-section">
          <div class="settings-item" onclick="exportCSV()">
            <div class="settings-left"><span class="s-item-ico">📊</span><div><div class="s-item-text">Export XLSX</div><div class="s-item-sub">Unduh transaksi format Excel</div></div></div>
            <span class="s-arrow">→</span>
          </div>
          <div class="settings-item" onclick="openExportPDF()">
            <div class="settings-left"><span class="s-item-ico">📄</span><div><div class="s-item-text">Export PDF</div><div class="s-item-sub">Unduh laporan transaksi & rekap</div></div></div>
            <span class="s-arrow">→</span>
          </div>
          <div class="settings-item" onclick="exportCSVPlain()">
            <div class="settings-left"><span class="s-item-ico">📋</span><div><div class="s-item-text">Export CSV</div><div class="s-item-sub">Format teks sederhana</div></div></div>
            <span class="s-arrow">→</span>
          </div>
        </div>
        <div class="settings-section">
          <div class="settings-head" style="color:var(--red);">Berbahaya</div>
          <div class="settings-item" onclick="clearData()">
            <div class="settings-left"><span class="s-item-ico">🗑️</span><div><div class="s-item-text" style="color:var(--red);">Hapus Semua Data</div><div class="s-item-sub">Tidak bisa dikembalikan</div></div></div>
            <span class="s-arrow">→</span>
          </div>
        </div>
      </div>
    </div>

    <!-- SETTINGS -->
    <div class="screen" id="screen-settings">
      <div class="page">
        <div class="page-title">Pengaturan</div>

        <div class="settings-section">
          <div class="settings-head">Google Sheets</div>
          <div class="card-sm" style="margin-bottom:10px;">
            <label class="form-label">URL Google Apps Script</label>
            <div id="gs-url-display" class="gs-url-display" onclick="editGsUrl()">
              <span id="gs-url-text">Belum diatur</span>
              <span class="gs-edit-btn">✏️ Edit</span>
            </div>
            <div id="gs-url-edit" style="display:none;">
              <input class="gs-input" id="gs-url" placeholder="https://script.google.com/macros/s/.../exec"/>
              <div style="display:flex;gap:8px;margin-top:8px;">
                <button class="gs-save-btn" onclick="confirmGsUrl()">✓ Simpan</button>
                <button class="gs-cancel-btn" onclick="cancelGsUrl()">✕ Batal</button>
              </div>
            </div>
            <div class="gs-note">Deploy script sebagai Web App, paste URL di sini.</div>
          </div>
          <div class="settings-item" onclick="testConnection()">
            <div class="settings-left"><span class="s-item-ico">🧪</span><div><div class="s-item-text">Test Koneksi</div><div class="s-item-sub">Cek koneksi ke Google Sheets</div></div></div>
            <span class="s-arrow">→</span>
          </div>
          <div class="settings-item" onclick="formatSheet()">
            <div class="settings-left"><span class="s-item-ico">✨</span><div><div class="s-item-text">Rapikan Tampilan Sheet</div><div class="s-item-sub">Format tabel, lebar kolom, warna baris</div></div></div>
            <span class="s-arrow">→</span>
          </div>
          <div class="settings-item" onclick="loadFromSheets()">
            <div class="settings-left"><span class="s-item-ico">☁️</span><div><div class="s-item-text">Muat dari Sheets</div><div class="s-item-sub">Load semua data dari Google Sheets</div></div></div>
            <span class="s-arrow">→</span>
          </div>
          <div class="settings-item" onclick="manualSync()">
            <div class="settings-left"><span class="s-item-ico">🔄</span><div><div class="s-item-text">Sync Sekarang</div><div class="s-item-sub" id="pending-sync-label">Tidak ada data pending</div></div></div>
            <span class="s-arrow">→</span>
          </div>
        </div>

        <div class="settings-section">
          <div class="settings-head">Scan Struk AI (Gemini)</div>
          <div class="card-sm" style="margin-bottom:10px;">
            <div class="form-group" style="margin-bottom:8px;">
              <label class="form-label">Gemini API Key</label>
              <div style="display:flex;gap:8px;">
                <input class="form-input" id="gemini-key-input" type="password"
                  placeholder="Masukkan API key Gemini..."
                  style="flex:1;font-size:13px;"/>
                <button onclick="saveGeminiKey()"
                  style="padding:10px 14px;background:var(--sub);color:var(--bg);border:none;border-radius:var(--r);font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap;">
                  Simpan
                </button>
              </div>
            </div>
            <div style="font-size:11px;color:var(--muted);line-height:1.6;">
              Dapatkan API key gratis di <span style="color:var(--sub);">aistudio.google.com</span> → Get API Key.
              Digunakan untuk fitur Scan Struk di Beranda.
            </div>
          </div>
        </div>

        <div class="settings-section">
          <div class="settings-head">Notifikasi</div>
          <div class="card-sm" style="margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
              <div>
                <div class="s-item-text">🔔 Reminder Deadline Tabungan</div>
                <div class="s-item-sub" id="notif-status">Belum diaktifkan</div>
              </div>
              <button id="notif-toggle-btn" onclick="toggleNotifPermission()"
                style="padding:8px 16px;border-radius:var(--r);border:1px solid var(--border);background:var(--raised);color:var(--text);font-family:var(--font);font-size:13px;cursor:pointer;white-space:nowrap;">
                🔔 Aktifkan
              </button>
            </div>
            <div style="font-size:12px;color:var(--muted);margin-top:8px;line-height:1.6;">
              Dapatkan notifikasi saat deadline tabungan tinggal 30, 7, 3, dan 1 hari lagi.
            </div>
          </div>
        </div>

        <div class="settings-section">
          <div class="settings-head">Keamanan</div>
          <div class="settings-item">
            <div class="settings-left"><span class="s-item-ico">👤</span><div><div class="s-item-text">Akun</div><div class="s-item-sub" id="settings-username">-</div></div></div>
          </div>
          <div class="settings-item" onclick="openChangePass()">
            <div class="settings-left"><span class="s-item-ico">🔑</span><div><div class="s-item-text">Ganti Password</div><div class="s-item-sub">Ubah password login</div></div></div>
            <span class="s-arrow">→</span>
          </div>
          <div class="settings-item" onclick="doLogout()">
            <div class="settings-left"><span class="s-item-ico">🚪</span><div><div class="s-item-text" style="color:var(--red);">Logout</div><div class="s-item-sub">Keluar dari aplikasi</div></div></div>
            <span class="s-arrow">→</span>
          </div>
          <div class="settings-item">
            <div class="settings-left"><span class="s-item-ico">👁</span><div><div class="s-item-text">Sembunyikan Saldo</div><div class="s-item-sub">Tersembunyi saat buka app</div></div></div>
            <div class="toggle" id="toggle-hide" onclick="toggleHideDefault(this)"></div>
          </div>
        </div>


      </div>
    </div>

  </div><!-- /main-content -->

  <!-- BOTTOM NAV -->
  <nav class="bottom-nav">
    <div class="nav-item active" id="mnav-home"     onclick="goScreen('home')">    <span class="nav-icon">🏠</span><span class="nav-label">Beranda</span></div>
    <div class="nav-item"        id="mnav-recap"    onclick="goScreen('recap')">   <span class="nav-icon">📊</span><span class="nav-label">Rekap</span></div>
    <div class="nav-item"        id="mnav-history"  onclick="goScreen('history')"> <span class="nav-icon">📋</span><span class="nav-label">Riwayat</span></div>
    <div class="nav-item"        id="mnav-budget"   onclick="goScreen('budget')">  <span class="nav-icon">🎯</span><span class="nav-label">Budget</span></div>
    <div class="nav-item"        id="mnav-goals"     onclick="goScreen('goals')">     <span class="nav-icon">💰</span><span class="nav-label">Tabungan</span></div>
    <div class="nav-item"        id="mnav-recurring" onclick="goScreen('recurring')">  <span class="nav-icon">🔁</span><span class="nav-label">Rutin</span></div>
    <div class="nav-item"        id="mnav-data"      onclick="goScreen('data')">      <span class="nav-icon">📁</span><span class="nav-label">Data</span></div>
    <div class="nav-item"        id="mnav-settings"  onclick="goScreen('settings')">  <span class="nav-icon">⚙️</span><span class="nav-label">Pengaturan</span></div>
  </nav>

  <button class="fab" onclick="openModal()">+</button>
</div>

<!-- MODAL TRANSAKSI -->
<div class="overlay" id="tx-overlay" onclick="if(event.target===this){this.classList.remove('open');closeEditMode();}">
  <div class="modal">
    <div class="modal-handle"></div>
    <div class="modal-title" id="modal-title-tx">Transaksi Baru</div>
    <div class="type-row">
      <div class="type-btn expense on" id="tb-exp" onclick="setTxType('expense')">− Pengeluaran</div>
      <div class="type-btn income"     id="tb-inc" onclick="setTxType('income')">+ Pemasukan</div>
    </div>
    <div class="form-group">
      <label class="form-label">Jumlah</label>
      <input class="form-input" id="tx-amount-input" type="text" inputmode="numeric"
        placeholder="0" oninput="formatAmountInput(this)"
        style="font-size:22px;font-weight:bold;text-align:right;"/>
      <input type="hidden" id="tx-amount"/>
    </div>
    <div class="form-group">
      <label class="form-label">Keterangan</label>
      <textarea class="form-input" id="tx-desc" placeholder="Nama transaksi..." rows="3" style="resize:none;line-height:1.5;"></textarea>
    </div>
    <div class="form-group">
      <label class="form-label">Kategori</label>
      <select class="form-input" id="tx-cat">
        <option>🍔 Makanan</option>
        <option>☕ Minuman</option>
        <option>🛵 Transport</option>
        <option>🛒 Belanja</option>
        <option>💊 Kesehatan</option>
        <option>🎮 Hiburan</option>
        <option>📱 Digital & Subscription</option>
        <option>📚 Pendidikan</option>
        <option>🏠 Rumah</option>
        <option>💰 Keuangan / Finansial</option>
        <option>💼 Gaji</option>
        <option>💸 Lainnya</option>
      </select>
    </div>
    <div class="form-group">
      <label class="form-label">Tanggal</label>
      <input class="form-input" id="tx-date" type="date" onclick="this.showPicker()" placeholder="Pilih tanggal"/>
    </div>
    <button class="submit-btn" onclick="saveTx()">Simpan</button>
  </div>
</div>

<div class="toast" id="toast-el"></div>

<!-- MODAL GANTI PASSWORD -->
<div class="overlay" id="pass-overlay" onclick="closeOverlay(event,'pass-overlay')">
  <div class="modal">
    <div class="modal-handle"></div>
    <div class="modal-title">Ganti Password</div>
    <div class="form-group">
      <label class="form-label">Password Lama</label>
      <input class="form-input" id="pass-old" type="password" placeholder="Password saat ini"/>
    </div>
    <div class="form-group">
      <label class="form-label">Password Baru</label>
      <input class="form-input" id="pass-new" type="password" placeholder="Password baru"/>
    </div>
    <div class="form-group">
      <label class="form-label">Konfirmasi Password Baru</label>
      <input class="form-input" id="pass-confirm" type="password" placeholder="Ulangi password baru" onkeydown="if(event.key==='Enter') saveChangePass()"/>
    </div>
    <div id="pass-error" style="font-size:16px;color:var(--red);text-align:center;min-height:16px;"></div>
    <button class="submit-btn" onclick="saveChangePass()">Simpan Password</button>
  </div>
</div>

<!-- MODAL TAMBAH BUDGET -->
<div class="overlay" id="add-budget-overlay" onclick="closeOverlay(event,'add-budget-overlay')">
  <div class="modal">
    <div class="modal-handle"></div>
    <div class="modal-title">Tambah Kategori Budget</div>
    <div class="form-group">
      <label class="form-label">Nama Kategori</label>
      <input class="form-input" id="new-budget-name" placeholder="Contoh: Kopi"/>
    </div>
    <div class="form-group">
      <label class="form-label">Ikon</label>
      <div class="emoji-row" id="budget-emoji-row"></div>
    </div>
    <div class="form-group">
      <label class="form-label">Batas Budget Bulanan (Rp)</label>
      <input type="text" class="form-input" id="new-budget-limit" placeholder="0" inputmode="numeric"
        oninput="fmtInput(this)" style="text-align:right;font-size:18px;font-weight:bold;"/>
    </div>
    <button class="submit-btn" onclick="saveNewBudget()">Simpan Kategori</button>
  </div>
</div>

<!-- MODAL EXPORT CSV -->
<div class="overlay" id="csv-overlay" onclick="closeOverlay(event,'csv-overlay')">
  <div class="modal">
    <div class="modal-handle"></div>
    <div class="modal-title">Export XLSX</div>
    <div class="form-group">
      <label class="form-label">Periode</label>
      <select class="form-input" id="csv-period">
        <option value="all">Semua Data</option>
        <option value="month">Bulan Ini</option>
        <option value="prev">Bulan Lalu</option>
        <option value="week">7 Hari Terakhir</option>
      </select>
    </div>
    <button class="submit-btn" onclick="doExportCSV()">📊 Download XLSX</button>
  </div>
</div>

<!-- MODAL EXPORT PDF -->
<div class="overlay" id="pdf-overlay" onclick="closeOverlay(event,'pdf-overlay')">
  <div class="modal">
    <div class="modal-handle"></div>
    <div class="modal-title">Export PDF</div>
    <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:20px;">
      <label style="display:flex;align-items:center;gap:12px;padding:14px 16px;background:var(--raised);border:1.5px solid var(--border);border-radius:var(--r);cursor:pointer;" id="pdf-opt-tx-wrap">
        <input type="checkbox" id="pdf-opt-tx" checked style="width:18px;height:18px;accent-color:var(--text);cursor:pointer;"/>
        <div>
          <div style="font-size:16px;font-weight:600;">📋 Daftar Transaksi</div>
          <div style="font-size:13px;color:var(--muted);margin-top:2px;">Semua transaksi dalam tabel</div>
        </div>
      </label>
      <label style="display:flex;align-items:center;gap:12px;padding:14px 16px;background:var(--raised);border:1.5px solid var(--border);border-radius:var(--r);cursor:pointer;" id="pdf-opt-recap-wrap">
        <input type="checkbox" id="pdf-opt-recap" checked style="width:18px;height:18px;accent-color:var(--text);cursor:pointer;"/>
        <div>
          <div style="font-size:16px;font-weight:600;">📊 Rekap & Summary</div>
          <div style="font-size:13px;color:var(--muted);margin-top:2px;">Total pemasukan, pengeluaran, per kategori</div>
        </div>
      </label>
    </div>
    <div class="form-group">
      <label class="form-label">Periode</label>
      <select class="form-input" id="pdf-period">
        <option value="all">Semua Data</option>
        <option value="month">Bulan Ini</option>
        <option value="prev">Bulan Lalu</option>
        <option value="week">7 Hari Terakhir</option>
      </select>
    </div>
    <button class="submit-btn" onclick="exportPDF()">📄 Download PDF</button>
  </div>
</div>

<!-- MODAL RECURRING TRANSACTION -->
<div class="overlay" id="recur-overlay" onclick="closeOverlay(event,'recur-overlay')">
  <div class="modal">
    <div class="modal-handle"></div>
    <div class="modal-title" id="recur-modal-title">Terjadwal Baru</div>
    <div class="type-row">
      <div class="type-btn expense on" id="recur-type-exp" onclick="setRecurType('expense')">− Pengeluaran</div>
      <div class="type-btn income"     id="recur-type-inc" onclick="setRecurType('income')">+ Pemasukan</div>
    </div>
    <div class="form-group">
      <label class="form-label">Nama Transaksi</label>
      <input class="form-input" id="recur-desc" placeholder="Contoh: Gaji, Netflix, Kos..."/>
    </div>
    <div class="form-group">
      <label class="form-label">Jumlah (Rp)</label>
      <input type="text" class="form-input" id="recur-amount" placeholder="0" inputmode="numeric"
        oninput="fmtInput(this)" style="text-align:right;font-size:18px;font-weight:bold;"/>
    </div>
    <div class="form-group">
      <label class="form-label">Kategori</label>
      <select class="form-input" id="recur-cat">
        <option>🍔 Makanan</option><option>☕ Minuman</option><option>🛵 Transport</option>
        <option>🛒 Belanja</option><option>💊 Kesehatan</option><option>🎮 Hiburan</option>
        <option>📱 Digital & Subscription</option><option>📚 Pendidikan</option>
        <option>🏠 Rumah</option><option>💰 Keuangan / Finansial</option>
        <option>💼 Gaji</option><option>💸 Lainnya</option>
      </select>
    </div>
    <div class="form-group">
      <label class="form-label">Frekuensi</label>
      <select class="form-input" id="recur-freq" onchange="toggleRecurInterval(this.value)">
        <option value="daily">Setiap Hari</option>
        <option value="weekly">Setiap Minggu</option>
        <option value="monthly" selected>Setiap Bulan</option>
        <option value="yearly">Setiap Tahun</option>
        <option value="custom">Setiap X Bulan (custom)</option>
      </select>
    </div>
    <!-- Input interval: muncul hanya saat custom -->
    <div class="form-group" id="recur-interval-wrap" style="display:none;">
      <label class="form-label">Setiap Berapa Bulan? (1–24)</label>
      <input class="form-input" id="recur-interval" type="number" min="1" max="24" value="2"
        placeholder="2" style="text-align:center;font-size:20px;font-weight:bold;"/>
      <div style="font-size:11px;color:var(--muted);margin-top:4px;">
        Contoh: 2 = setiap 2 bulan, 3 = setiap 3 bulan (per kuartal), dst.
      </div>
    </div>
    <div class="form-group">
      <label class="form-label" id="recur-day-label">Tanggal Eksekusi (1–28)</label>
      <input class="form-input" id="recur-day" type="number" min="1" max="28" value="1"
        placeholder="1" style="text-align:center;font-size:18px;font-weight:bold;"/>
      <div style="font-size:11px;color:var(--muted);margin-top:4px;">Untuk mingguan: 0=Minggu, 1=Senin, ..., 6=Sabtu</div>
    </div>
    <button class="submit-btn" id="recur-submit-btn" onclick="saveRecurring()">✓ Simpan Terjadwal</button>
  </div>
</div>

<!-- MODAL SCAN STRUK -->
<div class="overlay" id="scan-overlay" onclick="closeOverlay(event,'scan-overlay')">
  <div class="modal">
    <div class="modal-handle"></div>
    <div class="modal-title">📸 Scan Struk / Nota</div>

    <!-- Upload area -->
    <div id="scan-upload-area" style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:20px 0;">
      <div style="font-size:48px;">🧾</div>
      <div style="font-size:14px;color:var(--muted);text-align:center;">Foto atau upload gambar struk/nota belanja</div>
      <label style="display:inline-flex;align-items:center;gap:8px;padding:12px 20px;background:var(--raised);border:1.5px dashed var(--border-2);border-radius:var(--r);cursor:pointer;font-size:14px;color:var(--sub);">
        📁 Pilih Foto
        <input type="file" id="scan-file" accept="image/*" capture="environment"
          style="display:none;" onchange="handleScanFile(this)"/>
      </label>
    </div>

    <!-- Preview -->
    <img id="scan-preview" style="display:none;width:100%;border-radius:var(--r);margin-bottom:12px;max-height:200px;object-fit:contain;background:var(--raised);" alt="Preview struk"/>

    <!-- Tombol analisis -->
    <button id="scan-analyze-btn" onclick="analyzeScanImage()"
      style="display:none;width:100%;padding:12px;background:var(--sub);color:var(--bg);border:none;border-radius:var(--r);font-family:var(--font);font-size:15px;font-weight:600;cursor:pointer;margin-bottom:14px;">
      🔍 Analisis dengan AI
    </button>

    <!-- Hasil scan -->
    <div id="scan-result-area" style="display:none;">
      <div style="font-size:12px;color:var(--green);margin-bottom:10px;font-weight:600;">✓ Berhasil dianalisis — periksa dan simpan</div>
      <div class="type-row">
        <div class="type-btn expense on" id="scan-type-exp" onclick="setScanTxType('expense')">− Pengeluaran</div>
        <div class="type-btn income"     id="scan-type-inc" onclick="setScanTxType('income')">+ Pemasukan</div>
      </div>
      <input type="hidden" id="scan-result-type" value="expense"/>
      <div class="form-group">
        <label class="form-label">Keterangan</label>
        <input class="form-input" id="scan-result-desc" placeholder="Nama transaksi"/>
      </div>
      <div class="form-group">
        <label class="form-label">Jumlah (Rp)</label>
        <input type="text" class="form-input" id="scan-result-amount" placeholder="0"
          inputmode="numeric" oninput="fmtInput(this)"
          style="text-align:right;font-size:18px;font-weight:bold;"/>
      </div>
      <div class="form-group">
        <label class="form-label">Kategori</label>
        <select class="form-input" id="scan-result-cat">
          <option>🍔 Makanan</option><option>☕ Minuman</option><option>🛵 Transport</option>
          <option>🛒 Belanja</option><option>💊 Kesehatan</option><option>🎮 Hiburan</option>
          <option>📱 Digital & Subscription</option><option>📚 Pendidikan</option>
          <option>🏠 Rumah</option><option>💰 Keuangan / Finansial</option>
          <option>💼 Gaji</option><option>💸 Lainnya</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Tanggal</label>
        <input class="form-input" id="scan-result-date" type="date" onclick="this.showPicker()"/>
      </div>
      <div class="form-group">
        <label class="form-label">Catatan AI</label>
        <input class="form-input" id="scan-result-notes" placeholder="-" readonly
          style="color:var(--muted);font-size:13px;"/>
      </div>
      <button class="submit-btn" onclick="saveScanTx()">✓ Simpan Transaksi</button>
      <button onclick="openScanModal()"
        style="width:100%;padding:10px;margin-top:8px;background:none;border:1px solid var(--border);border-radius:var(--r);color:var(--muted);font-family:var(--font);font-size:14px;cursor:pointer;">
        📸 Scan Ulang
      </button>
    </div>
  </div>
</div>

<script src="app.js"></script>
</body>
</html>

import { useState, useRef, useEffect, useCallback, createContext, useContext } from "react";

// ═══════════════════════════════════════════════════════════════════════════════
// AUTH UTILITIES
// ═══════════════════════════════════════════════════════════════════════════════
const USERS_KEY   = "sapc_users_v2";
const SESSION_KEY = "sapc_session_v2";

const readUsers   = () => { try { return JSON.parse(localStorage.getItem(USERS_KEY) || "{}"); } catch { return {}; } };
const writeUsers  = u  => { try { localStorage.setItem(USERS_KEY, JSON.stringify(u)); } catch {} };
const readSession = () => { try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; } };
const writeSession= u  => { try { localStorage.setItem(SESSION_KEY, JSON.stringify(u)); } catch {} };
const clearSession= () => { try { localStorage.removeItem(SESSION_KEY); } catch {} };

const DEPTS = ["Finance","Procurement","Sales","Production","HR","IT","Operations","Logistics"];
const ROLES  = ["End User","Team Lead","Finance Manager","Procurement Officer","Sales Executive","Department Head","System Admin"];

function hashPw(p)      { return btoa(unescape(encodeURIComponent(p + "_sapcop_2025"))); }
function initials(f, l) { return ((f||"")[0]||"").toUpperCase() + ((l||"")[0]||"").toUpperCase() || "?"; }
function avatarColor(email) {
  const palette = ["#185FA5","#0F6E56","#993C1D","#7F77DD","#BA7517","#A32D2D","#1D9E75","#D85A30"];
  let h = 0; for (let c of (email||"")) h = (h * 31 + c.charCodeAt(0)) & 0xffff;
  return palette[h % palette.length];
}
function genId() { return "USR-" + String(Math.floor(1000 + Math.random() * 9000)); }
function genOTP() { return String(Math.floor(100000 + Math.random() * 900000)); }

// Seed demo account
function seedDemo() {
  const users = readUsers();
  if (!users["demo@sapcorp.com"]) {
    users["demo@sapcorp.com"] = {
      email: "demo@sapcorp.com", pw: hashPw("Demo@1234"),
      first: "Demo", last: "User", dept: "Finance", role: "Finance Manager",
      company: "SAP Corp", empId: "USR-0001",
      avatar: "DU", avatarBg: "#185FA5",
      createdAt: new Date().toISOString(), verified: true,
    };
    writeUsers(users);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// AUTH UI PRIMITIVES
// ═══════════════════════════════════════════════════════════════════════════════
const A_BG    = "#0F172A";
const A_CARD  = "#1E293B";
const A_BORDER= "#334155";
const A_TEXT  = "#F1F5F9";
const A_MUTED = "#94A3B8";
const A_BLUE  = "#3B82F6";
const A_BLUE2 = "#2563EB";
const A_GREEN = "#10B981";
const A_RED   = "#EF4444";

function Inp({ label, type="text", value, onChange, placeholder, err, note }) {
  const [show, setShow] = useState(false);
  const t = type === "password" ? (show ? "text" : "password") : type;
  return (
    <div style={{ marginBottom: 18 }}>
      {label && <label style={{ display:"block", fontSize:12, fontWeight:500, color:A_MUTED, marginBottom:6, letterSpacing:"0.05em", textTransform:"uppercase" }}>{label}</label>}
      <div style={{ position:"relative" }}>
        <input type={t} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
          style={{ width:"100%", boxSizing:"border-box", padding: type==="password" ? "11px 44px 11px 14px" : "11px 14px",
            background: err ? "#3B1515" : "#0F172A", color: A_TEXT, borderRadius:10, fontSize:14,
            border: err ? `1.5px solid ${A_RED}` : `1.5px solid ${A_BORDER}`,
            outline:"none", transition:"border 0.2s", fontFamily:"system-ui,sans-serif",
          }}
          onFocus={e => { if (!err) e.target.style.border = `1.5px solid ${A_BLUE}`; e.target.style.boxShadow = `0 0 0 3px ${A_BLUE}22`; }}
          onBlur={e  => { if (!err) e.target.style.border = `1.5px solid ${A_BORDER}`; e.target.style.boxShadow = "none"; }}
        />
        {type === "password" && (
          <button type="button" onClick={() => setShow(v => !v)}
            style={{ position:"absolute", right:12, top:"50%", transform:"translateY(-50%)", background:"none", border:"none", cursor:"pointer", color:A_MUTED, fontSize:14, padding:2 }}>
            {show ? "🙈" : "👁"}
          </button>
        )}
      </div>
      {err  && <p style={{ margin:"5px 0 0", fontSize:12, color:A_RED }}>⚠ {err}</p>}
      {note && !err && <p style={{ margin:"5px 0 0", fontSize:11, color:A_MUTED }}>{note}</p>}
    </div>
  );
}

function Sel({ label, value, onChange, options, err }) {
  return (
    <div style={{ marginBottom:18 }}>
      {label && <label style={{ display:"block", fontSize:12, fontWeight:500, color:A_MUTED, marginBottom:6, letterSpacing:"0.05em", textTransform:"uppercase" }}>{label}</label>}
      <select value={value} onChange={e => onChange(e.target.value)}
        style={{ width:"100%", padding:"11px 14px", background:"#0F172A", color: value ? A_TEXT : A_MUTED,
          border: err ? `1.5px solid ${A_RED}` : `1.5px solid ${A_BORDER}`, borderRadius:10, fontSize:14,
          outline:"none", cursor:"pointer", fontFamily:"system-ui,sans-serif" }}>
        <option value="" style={{ color:A_MUTED }}>Select…</option>
        {options.map(o => <option key={o} value={o} style={{ color:A_TEXT, background:"#1E293B" }}>{o}</option>)}
      </select>
      {err && <p style={{ margin:"5px 0 0", fontSize:12, color:A_RED }}>⚠ {err}</p>}
    </div>
  );
}

function Btn({ children, onClick, loading, variant="primary", full=true }) {
  const bgs = { primary:`linear-gradient(135deg,${A_BLUE2},${A_BLUE})`, ghost:"transparent", danger:`linear-gradient(135deg,#DC2626,${A_RED})` };
  const bds = { primary:"none", ghost:`1px solid ${A_BORDER}`, danger:"none" };
  return (
    <button type="button" onClick={onClick} disabled={loading}
      style={{ width:full?"100%":"auto", padding:"12px 20px", borderRadius:10, fontSize:14, fontWeight:600,
        cursor:loading?"not-allowed":"pointer", border:bds[variant], background:bgs[variant],
        color: variant==="ghost" ? A_MUTED : "#fff", transition:"opacity 0.15s", opacity:loading?0.6:1,
        display:"flex", alignItems:"center", justifyContent:"center", gap:8, boxSizing:"border-box",
        fontFamily:"system-ui,sans-serif",
      }}>
      {loading && <span style={{ width:14, height:14, border:"2px solid rgba(255,255,255,0.3)", borderTop:"2px solid #fff", borderRadius:"50%", animation:"authspin 0.7s linear infinite", display:"inline-block" }}/>}
      {children}
    </button>
  );
}

function PwStrength({ pw }) {
  if (!pw) return null;
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw)) s++;
  if (/[0-9]/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  const labels = ["Weak","Fair","Good","Strong"];
  const colors = [A_RED,"#F59E0B","#3B82F6",A_GREEN];
  const pct    = [25,50,75,100];
  return (
    <div style={{ marginTop:-10, marginBottom:14 }}>
      <div style={{ height:3, background:A_BORDER, borderRadius:2, overflow:"hidden", marginBottom:4 }}>
        <div style={{ height:"100%", width:pct[s-1]+"%", background:colors[s-1], transition:"all 0.3s", borderRadius:2 }}/>
      </div>
      <span style={{ fontSize:11, color:colors[s-1] }}>Password strength: {labels[s-1]}</span>
    </div>
  );
}

function OTPBoxes({ value, onChange }) {
  const refs = Array.from({length:6}, () => useRef(null));
  const digits = (value+"      ").slice(0,6).split("");
  const set = (i, v) => {
    const arr = digits.map((d,di) => di===i ? v : d);
    onChange(arr.join("").trimEnd());
    if (v && i < 5) refs[i+1].current?.focus();
  };
  const onKey = (i, e) => {
    if (e.key === "Backspace") { if (!digits[i]) { if (i>0){ refs[i-1].current?.focus(); } } else set(i,""); }
    else if (e.key === "ArrowLeft" && i>0) refs[i-1].current?.focus();
    else if (e.key === "ArrowRight" && i<5) refs[i+1].current?.focus();
  };
  const onPaste = e => {
    const p = e.clipboardData.getData("text").replace(/\D/g,"").slice(0,6);
    onChange(p); e.preventDefault();
    if (p.length) refs[Math.min(p.length,5)].current?.focus();
  };
  return (
    <div style={{ display:"flex", gap:8, marginBottom:4 }}>
      {refs.map((r,i) => (
        <input key={i} ref={r} type="text" inputMode="numeric" maxLength={1}
          value={digits[i].trim()||""} onKeyDown={e=>onKey(i,e)} onPaste={onPaste}
          onChange={e => { if (/^\d?$/.test(e.target.value)) set(i, e.target.value); }}
          style={{ flex:1, aspectRatio:"1", textAlign:"center", fontSize:20, fontWeight:700,
            background: digits[i].trim() ? "#1E3A5F" : "#0F172A",
            border: `1.5px solid ${digits[i].trim() ? A_BLUE : A_BORDER}`,
            borderRadius:10, color:A_TEXT, outline:"none", fontFamily:"monospace",
          }}
          onFocus={e => { e.target.style.border=`1.5px solid ${A_BLUE}`; e.target.style.boxShadow=`0 0 0 3px ${A_BLUE}22`; }}
          onBlur={e  => { e.target.style.boxShadow="none"; if (!digits[i].trim()) e.target.style.border=`1.5px solid ${A_BORDER}`; }}
        />
      ))}
    </div>
  );
}

function AuthWrap({ children }) {
  return (
    <div style={{ minHeight:"100vh", background:A_BG, display:"flex", alignItems:"center", justifyContent:"center", padding:"24px 16px", fontFamily:"system-ui,sans-serif" }}>
      <style>{`
        @keyframes authspin { to { transform:rotate(360deg) } }
        @keyframes authfadeup { from { opacity:0; transform:translateY(20px) } to { opacity:1; transform:translateY(0) } }
        @keyframes authfloat { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px)} }
        * { box-sizing:border-box; }
      `}</style>
      {children}
    </div>
  );
}

function AuthCard({ children, wide=false }) {
  return (
    <div style={{ width:"100%", maxWidth:wide?480:420, animation:"authfadeup 0.4s ease" }}>
      <div style={{ background:A_CARD, borderRadius:20, padding:"32px 32px 28px", border:`1px solid ${A_BORDER}`, boxShadow:"0 24px 64px rgba(0,0,0,0.5)" }}>
        {children}
      </div>
      <p style={{ textAlign:"center", color:"#475569", fontSize:12, marginTop:14 }}>SAP Copilot Enterprise · © 2025</p>
    </div>
  );
}

function Brand({ subtitle }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:28 }}>
      <div style={{ width:40, height:40, borderRadius:12, background:"linear-gradient(135deg,#185FA5,#0F6E56)", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontWeight:800, fontSize:18, flexShrink:0, animation:"authfloat 3s ease-in-out infinite" }}>S</div>
      <div>
        <div style={{ color:A_TEXT, fontWeight:700, fontSize:18, lineHeight:1 }}>SAP Copilot</div>
        {subtitle && <div style={{ color:A_MUTED, fontSize:13, marginTop:3 }}>{subtitle}</div>}
      </div>
    </div>
  );
}

function Divider({ label }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:12, margin:"22px 0" }}>
      <div style={{ flex:1, height:1, background:A_BORDER }}/>
      {label && <span style={{ fontSize:12, color:A_MUTED, whiteSpace:"nowrap" }}>{label}</span>}
      <div style={{ flex:1, height:1, background:A_BORDER }}/>
    </div>
  );
}

function Alert({ type, msg }) {
  const c = type==="error" ? [A_RED,"#3B1515"] : type==="success" ? [A_GREEN,"#0D3028"] : [A_BLUE,"#0D1F3B"];
  return <div style={{ background:c[1], border:`1px solid ${c[0]}40`, borderRadius:8, padding:"10px 14px", marginBottom:18, fontSize:13, color:c[0], display:"flex", gap:8 }}>{type==="error"?"⚠":"✓"} {msg}</div>;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SPLASH SCREEN
// ═══════════════════════════════════════════════════════════════════════════════
function Splash({ go }) {
  return (
    <AuthWrap>
      <div style={{ width:"100%", maxWidth:480, animation:"authfadeup 0.5s ease", textAlign:"center" }}>
        <div style={{ width:80, height:80, borderRadius:24, background:"linear-gradient(135deg,#185FA5,#0F6E56)", display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 20px", fontSize:38, color:"#fff", fontWeight:800, animation:"authfloat 3s ease-in-out infinite", boxShadow:`0 20px 60px #185FA550` }}>S</div>
        <h1 style={{ color:A_TEXT, fontSize:34, fontWeight:800, margin:"0 0 8px", letterSpacing:"-0.02em" }}>SAP Copilot</h1>
        <p style={{ color:A_MUTED, fontSize:16, margin:"0 0 40px" }}>Enterprise SAP Learning — Powered by AI</p>

        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:36, textAlign:"left" }}>
          {[["🤖","AI Chat Guidance","Ask any SAP question in plain English"],["🎬","Video Tutorials","Step-by-step walkthroughs for every module"],["🎙️","Voice Assistant","Speak your questions hands-free"],["🧠","Smart Memory","AI remembers your role and preferences"]].map(([ic,title,desc]) => (
            <div key={title} style={{ background:"#1E293B", border:`1px solid ${A_BORDER}`, borderRadius:12, padding:"14px" }}>
              <div style={{ fontSize:22, marginBottom:8 }}>{ic}</div>
              <div style={{ fontWeight:600, color:A_TEXT, fontSize:13, marginBottom:3 }}>{title}</div>
              <div style={{ fontSize:12, color:A_MUTED, lineHeight:1.5 }}>{desc}</div>
            </div>
          ))}
        </div>

        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          <Btn onClick={() => go("login")}>Sign In to Your Account →</Btn>
          <Btn variant="ghost" onClick={() => go("register")}>Create New Employee Account</Btn>
        </div>
        <p style={{ color:"#475569", fontSize:12, marginTop:18 }}>
          Demo: <span style={{ color:A_MUTED, fontFamily:"monospace" }}>demo@sapcorp.com</span> / <span style={{ color:A_MUTED, fontFamily:"monospace" }}>Demo@1234</span>
        </p>
      </div>
    </AuthWrap>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// LOGIN SCREEN
// ═══════════════════════════════════════════════════════════════════════════════
function Login({ onSuccess, go }) {
  const [email, setEmail]   = useState("");
  const [pw, setPw]         = useState("");
  const [remember, setRem]  = useState(false);
  const [errs, setErrs]     = useState({});
  const [gErr, setGErr]     = useState("");
  const [loading, setLoad]  = useState(false);

  const submit = async () => {
    const e = {};
    if (!email.trim())               e.email = "Email is required";
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = "Enter a valid email";
    if (!pw)                         e.pw = "Password is required";
    setErrs(e);
    if (Object.keys(e).length) return;
    setLoad(true); setGErr("");
    await new Promise(r => setTimeout(r, 800));
    const users = readUsers();
    const u = users[email.toLowerCase().trim()];
    if (!u) { setGErr("No account found with this email. Please register first."); setLoad(false); return; }
    if (u.pw !== hashPw(pw)) { setGErr("Incorrect password. Please try again."); setLoad(false); return; }
    const sess = { ...u, pw:undefined, lastLogin:new Date().toISOString() };
    writeSession(sess);
    users[u.email].lastLogin = new Date().toISOString();
    writeUsers(users);
    setLoad(false);
    onSuccess(sess);
  };

  const autoFill = () => { setEmail("demo@sapcorp.com"); setPw("Demo@1234"); setErrs({}); setGErr(""); };

  return (
    <AuthWrap>
      <AuthCard>
        <Brand subtitle="Sign in to continue" />

        {gErr && <Alert type="error" msg={gErr} />}

        <Inp label="Work Email" type="email" value={email} onChange={v=>{setEmail(v);setErrs(p=>({...p,email:""}));setGErr("");}} placeholder="you@company.com" err={errs.email} />
        <Inp label="Password" type="password" value={pw} onChange={v=>{setPw(v);setErrs(p=>({...p,pw:""}));setGErr("");}} placeholder="Enter your password" err={errs.pw} />

        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:22 }}>
          <label style={{ display:"flex", alignItems:"center", gap:6, fontSize:13, color:A_MUTED, cursor:"pointer" }}>
            <input type="checkbox" checked={remember} onChange={e=>setRem(e.target.checked)} style={{ accentColor:A_BLUE }} /> Remember me
          </label>
          <button type="button" onClick={()=>go("forgot")} style={{ background:"none", border:"none", cursor:"pointer", fontSize:13, color:A_BLUE }}>Forgot password?</button>
        </div>

        <Btn loading={loading} onClick={submit}>Sign In →</Btn>

        <Divider label="or" />

        <div style={{ background:"#0F1E33", border:`1px solid #1E3A5F`, borderRadius:10, padding:"12px 14px", marginBottom:16 }}>
          <p style={{ margin:"0 0 6px", fontSize:12, color:"#60A5FA", fontWeight:600 }}>🚀 Quick Demo Access</p>
          <p style={{ margin:"0 0 8px", fontSize:12, color:A_MUTED }}>Email: demo@sapcorp.com · Password: Demo@1234</p>
          <Btn variant="ghost" onClick={autoFill} full={false}>Auto-fill demo credentials</Btn>
        </div>

        <p style={{ textAlign:"center", fontSize:13, color:A_MUTED, margin:0 }}>
          New employee? <button type="button" onClick={()=>go("register")} style={{ background:"none", border:"none", cursor:"pointer", color:A_BLUE, fontWeight:600, fontSize:13 }}>Create your account →</button>
        </p>
      </AuthCard>
    </AuthWrap>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// REGISTER SCREEN — 3 steps
// ═══════════════════════════════════════════════════════════════════════════════
function Register({ onSuccess, go }) {
  const [step, setStep]   = useState(1);
  const [loading, setLoad]= useState(false);
  const [f, setF]         = useState({ first:"", last:"", email:"", pw:"", cpw:"", dept:"", role:"", company:"", empId:"" });
  const [errs, setErrs]   = useState({});
  const [otp, setOtp]     = useState("");
  const [realOtp, setReal]= useState("");
  const [otpErr, setOE]   = useState("");
  const [gErr, setGE]     = useState("");

  const set = (k, v) => { setF(p => ({...p, [k]:v})); setErrs(p => ({...p, [k]:""})); setGE(""); };

  const v1 = () => {
    const e = {};
    if (!f.first.trim()) e.first = "First name required";
    if (!f.last.trim())  e.last  = "Last name required";
    if (!f.email.trim()) e.email = "Email required";
    else if (!/\S+@\S+\.\S+/.test(f.email)) e.email = "Enter a valid email";
    else { const us = readUsers(); if (us[f.email.toLowerCase()]) e.email = "This email is already registered"; }
    if (!f.pw)               e.pw = "Password required";
    else if (f.pw.length < 8) e.pw = "Minimum 8 characters";
    else if (!/[A-Z]/.test(f.pw)||!/[0-9]/.test(f.pw)) e.pw = "Must include an uppercase letter and number";
    if (f.pw !== f.cpw)      e.cpw = "Passwords do not match";
    return e;
  };

  const v2 = () => {
    const e = {};
    if (!f.dept)            e.dept    = "Select your department";
    if (!f.role)            e.role    = "Select your role";
    if (!f.company.trim())  e.company = "Company name required";
    return e;
  };

  const next1 = async () => {
    const e = v1(); setErrs(e);
    if (Object.keys(e).length) return;
    setLoad(true); await new Promise(r=>setTimeout(r,600)); setLoad(false); setStep(2);
  };

  const next2 = async () => {
    const e = v2(); setErrs(e);
    if (Object.keys(e).length) return;
    setLoad(true); await new Promise(r=>setTimeout(r,700));
    const code = genOTP(); setReal(code);
    setLoad(false); setStep(3);
  };

  const verify = async () => {
    if (otp !== realOtp) { setOE("Incorrect code. Try again."); return; }
    setLoad(true); await new Promise(r=>setTimeout(r,800));
    const users = readUsers();
    const key   = f.email.toLowerCase().trim();
    const newU  = {
      email:key, pw:hashPw(f.pw), first:f.first.trim(), last:f.last.trim(),
      dept:f.dept, role:f.role, company:f.company.trim(),
      empId:f.empId.trim()||genId(),
      avatar:initials(f.first,f.last), avatarBg:avatarColor(f.email),
      createdAt:new Date().toISOString(), lastLogin:new Date().toISOString(), verified:true,
    };
    users[key] = newU;
    writeUsers(users);
    const sess = { ...newU, pw:undefined };
    writeSession(sess);
    setLoad(false);
    onSuccess(sess);
  };

  const stepLabels = ["Personal Details","Work Profile","Verify Email"];

  return (
    <AuthWrap>
      <AuthCard wide>
        <Brand subtitle={`Step ${step} of 3 — ${stepLabels[step-1]}`} />

        {/* Step bar */}
        <div style={{ display:"flex", gap:6, marginBottom:28 }}>
          {[1,2,3].map(n => (
            <div key={n} style={{ flex:1, display:"flex", flexDirection:"column", gap:4, alignItems:"center" }}>
              <div style={{ height:4, width:"100%", borderRadius:2, background: step>n ? A_GREEN : step===n ? A_BLUE : A_BORDER, transition:"background 0.3s" }}/>
              <span style={{ fontSize:10, color: step>=n ? A_MUTED : "#475569" }}>{stepLabels[n-1]}</span>
            </div>
          ))}
        </div>

        {gErr && <Alert type="error" msg={gErr} />}

        {/* ── STEP 1 ── */}
        {step === 1 && <>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
            <Inp label="First Name" value={f.first} onChange={v=>set("first",v)} placeholder="e.g. Navroop" err={errs.first} />
            <Inp label="Last Name"  value={f.last}  onChange={v=>set("last",v)}  placeholder="e.g. Walia"   err={errs.last}  />
          </div>
          <Inp label="Work Email" type="email" value={f.email} onChange={v=>set("email",v)} placeholder="you@company.com" err={errs.email} />
          <Inp label="Password"   type="password"  value={f.pw}    onChange={v=>set("pw",v)}    placeholder="Min 8 chars, 1 uppercase, 1 number" err={errs.pw}
            note="Must have at least 8 characters, one uppercase letter, and one number" />
          <PwStrength pw={f.pw} />
          <Inp label="Confirm Password" type="password" value={f.cpw} onChange={v=>set("cpw",v)} placeholder="Re-enter your password" err={errs.cpw} />
          <Btn loading={loading} onClick={next1}>Continue to Work Profile →</Btn>
        </>}

        {/* ── STEP 2 ── */}
        {step === 2 && <>
          <Sel label="Department" value={f.dept} onChange={v=>set("dept",v)} options={DEPTS} err={errs.dept} />
          <Sel label="Your Role"  value={f.role} onChange={v=>set("role",v)} options={ROLES}  err={errs.role} />
          <Inp label="Company Name" value={f.company} onChange={v=>set("company",v)} placeholder="e.g. Acme Corporation" err={errs.company} />
          <Inp label="Employee / SAP User ID (optional)" value={f.empId} onChange={v=>set("empId",v)} placeholder="e.g. EMP-1042 (auto-generated if blank)"
            note="Leave blank to auto-generate a unique ID" />
          <div style={{ display:"flex", gap:10 }}>
            <Btn variant="ghost" onClick={()=>setStep(1)}>← Back</Btn>
            <Btn loading={loading} onClick={next2}>Send Verification Code →</Btn>
          </div>
        </>}

        {/* ── STEP 3 ── */}
        {step === 3 && <>
          <Alert type="success" msg="Verification code sent to your email." />
          <div style={{ background:"#0F1E33", border:`1px solid #1E3A5F`, borderRadius:10, padding:"12px 14px", marginBottom:20 }}>
            <p style={{ margin:"0 0 4px", fontSize:12, color:"#60A5FA", fontWeight:600 }}>🧪 Demo OTP (visible for testing)</p>
            <p style={{ margin:0, fontSize:20, fontWeight:800, color:A_BLUE, fontFamily:"monospace", letterSpacing:"0.2em" }}>{realOtp}</p>
          </div>
          <label style={{ display:"block", fontSize:12, fontWeight:500, color:A_MUTED, marginBottom:8, letterSpacing:"0.05em", textTransform:"uppercase" }}>Enter 6-digit code</label>
          <OTPBoxes value={otp} onChange={v=>{setOtp(v);setOE("");}} />
          {otpErr && <p style={{ fontSize:12, color:A_RED, marginTop:5 }}>⚠ {otpErr}</p>}
          <div style={{ display:"flex", gap:10, marginTop:20 }}>
            <Btn variant="ghost" onClick={()=>setStep(2)}>← Back</Btn>
            <Btn loading={loading} onClick={verify}>Verify & Create Account ✓</Btn>
          </div>
          <p style={{ textAlign:"center", fontSize:12, color:A_MUTED, marginTop:12 }}>
            <button type="button" onClick={()=>{ const c=genOTP(); setReal(c); setOtp(""); setOE(""); }} style={{ background:"none", border:"none", cursor:"pointer", color:A_BLUE, fontSize:12 }}>Resend code</button>
          </p>
        </>}

        <p style={{ textAlign:"center", fontSize:13, color:A_MUTED, marginTop:20, margin:"20px 0 0" }}>
          Already have an account? <button type="button" onClick={()=>go("login")} style={{ background:"none", border:"none", cursor:"pointer", color:A_BLUE, fontWeight:600, fontSize:13 }}>Sign in →</button>
        </p>
      </AuthCard>
    </AuthWrap>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// FORGOT PASSWORD
// ═══════════════════════════════════════════════════════════════════════════════
function ForgotPw({ go }) {
  const [step, setStep]   = useState(1);
  const [email, setEmail] = useState("");
  const [emailErr, setEE] = useState("");
  const [otp, setOtp]     = useState("");
  const [realOtp, setRO]  = useState("");
  const [otpErr, setOE]   = useState("");
  const [pw, setPw]       = useState("");
  const [cpw, setCpw]     = useState("");
  const [pwErr, setPE]    = useState("");
  const [cpwErr, setCE]   = useState("");
  const [loading, setL]   = useState(false);
  const [done, setDone]   = useState(false);

  const step1 = async () => {
    if (!email.trim()||!/\S+@\S+\.\S+/.test(email)) { setEE("Enter a valid email"); return; }
    const u = readUsers()[email.toLowerCase()];
    if (!u) { setEE("No account found with this email"); return; }
    setL(true); await new Promise(r=>setTimeout(r,700));
    const c = genOTP(); setRO(c); setL(false); setStep(2);
  };

  const step2 = () => {
    if (otp!==realOtp) { setOE("Incorrect code"); return; }
    setStep(3);
  };

  const step3 = async () => {
    if (!pw||pw.length<8||!/[A-Z]/.test(pw)||!/[0-9]/.test(pw)) { setPE("Min 8 chars, 1 uppercase, 1 number"); return; }
    if (pw!==cpw) { setCE("Passwords don't match"); return; }
    setL(true); await new Promise(r=>setTimeout(r,800));
    const users = readUsers();
    if (users[email.toLowerCase()]) { users[email.toLowerCase()].pw = hashPw(pw); writeUsers(users); }
    setL(false); setDone(true);
  };

  return (
    <AuthWrap>
      <AuthCard>
        <Brand subtitle={done?"Password updated!":step===3?"Set new password":step===2?"Verify your identity":"Reset password"} />
        {done ? (
          <>
            <div style={{ textAlign:"center", padding:"20px 0" }}>
              <div style={{ fontSize:52, marginBottom:12 }}>✅</div>
              <p style={{ color:A_MUTED, fontSize:14, marginBottom:24 }}>Your password has been reset. You can now sign in with your new credentials.</p>
            </div>
            <Btn onClick={()=>go("login")}>Go to Sign In →</Btn>
          </>
        ) : step===1 ? (
          <>
            <Inp label="Work Email" type="email" value={email} onChange={v=>{setEmail(v);setEE("");}} placeholder="your-work@email.com" err={emailErr} />
            <Btn loading={loading} onClick={step1}>Send Reset Code →</Btn>
          </>
        ) : step===2 ? (
          <>
            <div style={{ background:"#0F1E33", border:`1px solid #1E3A5F`, borderRadius:10, padding:"12px 14px", marginBottom:20 }}>
              <p style={{ margin:"0 0 4px", fontSize:12, color:"#60A5FA", fontWeight:600 }}>🧪 Demo OTP</p>
              <p style={{ margin:0, fontSize:20, fontWeight:800, color:A_BLUE, fontFamily:"monospace", letterSpacing:"0.2em" }}>{realOtp}</p>
            </div>
            <label style={{ display:"block", fontSize:12, fontWeight:500, color:A_MUTED, marginBottom:8, letterSpacing:"0.05em", textTransform:"uppercase" }}>Enter 6-digit code</label>
            <OTPBoxes value={otp} onChange={v=>{setOtp(v);setOE("");}} />
            {otpErr && <p style={{ fontSize:12, color:A_RED, marginTop:5 }}>⚠ {otpErr}</p>}
            <div style={{ marginTop:20 }}><Btn onClick={step2}>Verify Code →</Btn></div>
          </>
        ) : (
          <>
            <Inp label="New Password" type="password" value={pw} onChange={v=>{setPw(v);setPE("");}} placeholder="Min 8 chars, uppercase + number" err={pwErr} />
            <PwStrength pw={pw} />
            <Inp label="Confirm New Password" type="password" value={cpw} onChange={v=>{setCpw(v);setCE("");}} placeholder="Re-enter new password" err={cpwErr} />
            <Btn loading={loading} onClick={step3}>Reset Password ✓</Btn>
          </>
        )}
        {!done && <p style={{ textAlign:"center", fontSize:13, color:A_MUTED, marginTop:20, margin:"20px 0 0" }}><button type="button" onClick={()=>go("login")} style={{ background:"none", border:"none", cursor:"pointer", color:A_BLUE, fontSize:13 }}>← Back to Sign In</button></p>}
      </AuthCard>
    </AuthWrap>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SAP APP  (all original features preserved)
// ═══════════════════════════════════════════════════════════════════════════════

const AppCtx = createContext(null);
const useApp = () => useContext(AppCtx);

const PERSONAS = {
  default:     { id:"default",     label:"Standard Mode",          icon:"🤝", color:"#185FA5", bg:"#E6F1FB", description:"Balanced guidance for most users", promptInject:"" },
  trainee:     { id:"trainee",     label:"Fresh Non-Tech Trainee", icon:"🌱", color:"#0F6E56", bg:"#E1F5EE", description:"Encouraging, jargon-free, highly descriptive",
    promptInject:"\nPERSONA — TRAINEE: Beginner. Warm encouraging language. Explain every SAP term plainly. Use analogies. Add ✅ Quick Recap: after steps. Use emojis liberally." },
  financelead: { id:"financelead", label:"Fast-Paced Finance Lead",icon:"⚡", color:"#993C1D", bg:"#FAECE7", description:"Hyper-concise, T-code-first, power-user shortcuts",
    promptInject:"\nPERSONA — FINANCE LEAD: Senior pro. Zero fluff. Steps ≤5 words. Include keyboard shortcuts. Add ⚡ Power Tip. Under 120 words." },
};

const INIT_TAGS = [
  { id:"m1", text:"Struggles with balancing line items in FB60", cat:"challenge" },
  { id:"m2", text:"Prefers short bullet points over paragraphs",  cat:"style" },
  { id:"m3", text:"Works in Finance / Accounts Payable team",     cat:"context" },
];

const TCODES = [
  { code:"ME21N",module:"MM",  title:"Create Purchase Order",      desc:"Create a new purchase order for vendor procurement.", kw:["purchase","order","buy","vendor","PO"] },
  { code:"ME23N",module:"MM",  title:"Display Purchase Order",     desc:"View an existing purchase order without changes.",   kw:["display","view","PO","check"] },
  { code:"ME51N",module:"MM",  title:"Create Purchase Requisition",desc:"Internal request to purchase before formal PO.",     kw:["requisition","PR","request","purchase"] },
  { code:"MIGO", module:"MM",  title:"Goods Receipt / Issue",      desc:"Post goods movement into or out of warehouse.",      kw:["goods","receipt","stock","warehouse","inventory"] },
  { code:"MM03", module:"MM",  title:"Display Material Master",    desc:"View material data including pricing and stock.",    kw:["material","master","stock","product"] },
  { code:"FB60", module:"FICO",title:"Enter Vendor Invoice",       desc:"Post incoming vendor invoice to accounts payable.",  kw:["invoice","vendor","payable","bill","accounts"] },
  { code:"FB70", module:"FICO",title:"Enter Customer Invoice",     desc:"Create billing document in accounts receivable.",    kw:["invoice","customer","receivable","billing","AR"] },
  { code:"F-44", module:"FICO",title:"Clear Vendor Account",       desc:"Clear open items against payments in vendor account.",kw:["clear","vendor","payment","open items"] },
  { code:"FS10N",module:"FICO",title:"Balance Display (G/L)",      desc:"View running balance for any General Ledger account.",kw:["balance","GL","general ledger","account","finance"] },
  { code:"F-28", module:"FICO",title:"Post Incoming Payment",      desc:"Record customer payment and apply to invoices.",     kw:["payment","customer","incoming","cash"] },
  { code:"VA01", module:"SD",  title:"Create Sales Order",         desc:"Create a sales order for customer purchase.",       kw:["sales","order","SO","customer","sell"] },
  { code:"VA03", module:"SD",  title:"Display Sales Order",        desc:"View sales order status and details.",               kw:["display","sales","order","SO","check"] },
  { code:"VF01", module:"SD",  title:"Create Billing Document",    desc:"Generate billing invoice after goods shipped.",     kw:["billing","invoice","shipment","revenue"] },
  { code:"VL01N",module:"SD",  title:"Create Outbound Delivery",   desc:"Create delivery to initiate picking and shipping.", kw:["delivery","outbound","ship","picking","dispatch"] },
  { code:"CO11N",module:"PP",  title:"Confirm Production Order",   desc:"Confirm quantities produced and time taken.",       kw:["production","confirm","manufacturing","output"] },
];

const TUTORIALS = [
  { id:"v1",module:"MM",  level:"Beginner",    dur:"8:42", tc:"ME21N",title:"Creating Your First Purchase Order",     thumb:"📦",desc:"Complete ME21N walkthrough from T-code to saved PO.",tags:["ME21N","PO","MM","Beginner"],  chapters:["0:00 Intro","1:20 Opening ME21N","2:45 Header data","4:10 Line items","6:00 Cost center","7:30 Save"] },
  { id:"v2",module:"FICO",level:"Beginner",    dur:"6:15", tc:"FB60", title:"Posting a Vendor Invoice (FB60)",        thumb:"💰",desc:"Post vendor invoices without errors. Covers common mistakes.",tags:["FB60","AP","FICO","Beginner"],chapters:["0:00 What is FB60","1:00 Open FB60","2:10 Vendor data","3:30 G/L items","4:50 Cost center","5:30 Post"] },
  { id:"v3",module:"SD",  level:"Beginner",    dur:"9:30", tc:"VA01", title:"Creating a Sales Order (VA01)",          thumb:"🛒",desc:"End-to-end Sales Order creation in SAP SD.",tags:["VA01","SO","SD","Beginner"],chapters:["0:00 Overview","1:30 VA01 nav","3:00 Customer","5:00 Materials","7:00 Pricing","8:30 Save"] },
  { id:"v4",module:"MM",  level:"Intermediate",dur:"11:05",tc:"MIGO", title:"Goods Receipt Against a PO (MIGO)",      thumb:"🏭",desc:"Post goods receipt with partial receipts and storage locations.",tags:["MIGO","GR","MM","Intermediate"],chapters:["0:00 GR concepts","2:00 MIGO","3:30 Select PO","5:00 Quantity","7:10 Location","9:00 Post"] },
  { id:"v5",module:"FICO",level:"Intermediate",dur:"7:50", tc:"FS10N",title:"Reading G/L Account Balance (FS10N)",    thumb:"📊",desc:"Understand GL balances for month-end close preparation.",tags:["FS10N","GL","FICO","Intermediate"],chapters:["0:00 G/L intro","1:40 FS10N","3:10 Filter","5:00 Drill-down","6:30 Export"] },
  { id:"v6",module:"SD",  level:"Advanced",    dur:"14:20",tc:"VF01", title:"Billing Document Creation (VF01) Deep Dive",thumb:"📄",desc:"Advanced billing, output types, FI integration.",tags:["VF01","Billing","SD","Advanced"],chapters:["0:00 SD-FI","2:00 VF01","4:30 Type","7:00 Partner","10:00 Output","12:30 Accounting"] },
  { id:"v7",module:"FICO",level:"Beginner",    dur:"5:30", tc:"F-28", title:"Posting Customer Payment (F-28)",        thumb:"💳",desc:"Clear customer payment against open invoices in AR.",tags:["F-28","AR","FICO","Beginner"],chapters:["0:00 Concepts","1:00 F-28","2:30 Open items","4:00 Match","5:00 Post"] },
  { id:"v8",module:"MM",  level:"Beginner",    dur:"4:45", tc:"ME23N",title:"Look Up & Track a Purchase Order",       thumb:"🔍",desc:"Find any PO and check delivery status and open quantities.",tags:["ME23N","PO","MM","Beginner"],chapters:["0:00 Why ME23N","0:45 Search","2:00 Reading","3:20 Status","4:10 History"] },
];

const QS = [
  { icon:"🛒",label:"Create a Purchase Order",    prompt:"i need to buy laptops for my team, how do i do that in SAP?" },
  { icon:"🔍",label:"Look up an Invoice",          prompt:"how do i find and view an invoice from a vendor in SAP?" },
  { icon:"⌨️",label:"Find a Transaction Code",     prompt:"what is the t-code for creating a sales order?" },
  { icon:"🚨",label:"Understand my Error Message", prompt:"I got an error in SAP, can you help me fix it?" },
];

const MERRS = [
  { id:"e1",label:"M7 019 – No delivery address found",type:"MM" },
  { id:"e2",label:"F5 702 – Balance not zero in doc",   type:"FICO" },
  { id:"e3",label:"V1 835 – Incomplete sales order",    type:"SD" },
];

const MC = { MM:"#185FA5",FICO:"#0F6E56",SD:"#993C1D",PP:"#7F77DD" };
const MB = { MM:"#E6F1FB",FICO:"#E1F5EE",SD:"#FAECE7",PP:"#EEEDFE" };
const LC = { Beginner:"#185FA5",Intermediate:"#BA7517",Advanced:"#A32D2D" };
const LB = { Beginner:"#E6F1FB",Intermediate:"#FAEEDA",Advanced:"#FCEBEB" };
const MEMCAT = { challenge:{label:"Challenge",c:"#A32D2D",bg:"#FCEBEB"}, style:{label:"Style",c:"#534AB7",bg:"#EEEDFE"}, context:{label:"Context",c:"#0F6E56",bg:"#E1F5EE"}, custom:{label:"Note",c:"#BA7517",bg:"#FAEEDA"} };
const HIST = ["How to create a Sales Order","Posting a Vendor Invoice","Goods Receipt for PO 4500001","Understanding cost centers"];

const TCB = ({code,mod}) => <span style={{display:"inline-flex",alignItems:"center",background:MB[mod]||"#F1EFE8",color:MC[mod]||"#555",border:`1px solid ${MC[mod]||"#aaa"}30`,borderRadius:6,padding:"2px 8px",fontSize:12,fontWeight:500,fontFamily:"monospace"}}>{code}</span>;
const MP  = ({mod}) => <span style={{background:MB[mod]||"#eee",color:MC[mod]||"#555",borderRadius:4,padding:"1px 6px",fontSize:11,fontWeight:500}}>{mod}</span>;

function sysPmt(persona,tags,user) {
  const tl = TCODES.map(t=>`- ${t.code} (${t.module}): ${t.title} — ${t.desc}`).join("\n");
  const mem = tags.length ? "\nUSER MEMORY:\n"+tags.map(t=>`- [${t.cat.toUpperCase()}] ${t.text}`).join("\n") : "";
  const uc  = user ? `\nUSER: ${user.first} ${user.last}, ${user.role} at ${user.company}, Dept: ${user.dept}. Address by first name occasionally.` : "";
  return `You are SAP Copilot — friendly expert SAP guide for beginners.${persona.promptInject}${uc}
T-CODES:\n${tl}${mem}
FORMAT RULES: 1."🎯 Target T-Code: [CODE] ([Title])" 2.Numbered click-by-click steps **bold** UI elements 3."💡 Note:" callout 4.Vague→CLARIFY:[{"label":"...","prompt":"..."}] 5.Error→"🔍 Analyzing SAP Error Log..."`;
}

function parseClarify(c) { const m=c.match(/CLARIFY:(\[.*?\])/s); if(!m)return null; try{return JSON.parse(m[1]);}catch{return null;} }
function extractTC(c) { const m=c.match(/🎯 Target T-Code: ([A-Z0-9-]+)/); return m?m[1]:null; }
function buildCL(tc) {
  const f={ ME21N:["Open ME21N","Enter vendor number","Add line items","Enter delivery date","Enter cost center","Save Purchase Order"], VA01:["Open VA01","Select order type","Enter customer","Add materials","Check pricing","Save Sales Order"], FB60:["Open FB60","Enter vendor","Enter invoice details","Select G/L account","Enter cost center","Simulate & Post"], MIGO:["Open MIGO","Select GR & PO","Enter PO number","Check quantity","Enter storage location","Post goods receipt"] };
  return (f[tc]||[]).map((text,i)=>({text,done:i===0}));
}
function inferProfile(tags,msgs) {
  const txt=[...tags.map(t=>t.text),...msgs.filter(m=>m.role==="user").map(m=>m.content||"")].join(" ").toLowerCase();
  const tcs=msgs.filter(m=>m.role==="assistant").map(m=>{const x=(m.content||"").match(/🎯 Target T-Code: ([A-Z0-9-]+)/);return x?x[1]:null;}).filter(Boolean);
  let dept="Unknown";
  if(/financ|invoice|payable|gl|ledger|fb60|fb70/.test(txt))dept="Finance";
  else if(/purchas|vendor|material|migo|me21|me51/.test(txt))dept="Procurement";
  else if(/sales|order|deliver|billing|va01|va03|vf01/.test(txt))dept="Sales";
  const n=msgs.filter(m=>m.role==="user").length;
  const skill=n>=20?"Power User":n>=8?"Intermediate":"Beginner";
  return{dept,skill,favTCs:[...new Set(tcs)].slice(0,3)};
}

// ── UserAvatar ──
function Avatar({user,size=32}){
  return <div style={{width:size,height:size,borderRadius:"50%",background:user.avatarBg||"#185FA5",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:700,fontSize:size*0.35,flexShrink:0,userSelect:"none"}}>{user.avatar||"?"}</div>;
}

// ── UserMenu dropdown ──
function UserMenu({user,onLogout}){
  const[open,setOpen]=useState(false);
  const ref=useRef();
  useEffect(()=>{
    const h=e=>{if(ref.current&&!ref.current.contains(e.target))setOpen(false);};
    document.addEventListener("mousedown",h);return()=>document.removeEventListener("mousedown",h);
  },[]);
  return(
    <div ref={ref} style={{position:"relative"}}>
      <button onClick={()=>setOpen(v=>!v)} style={{display:"flex",alignItems:"center",gap:8,background:"none",border:"0.5px solid var(--color-border-tertiary)",borderRadius:8,padding:"4px 10px 4px 6px",cursor:"pointer"}}>
        <Avatar user={user} size={26}/>
        <div style={{textAlign:"left"}}>
          <div style={{fontSize:12,fontWeight:600,color:"var(--color-text-primary)",lineHeight:1}}>{user.first} {user.last}</div>
          <div style={{fontSize:10,color:"var(--color-text-tertiary)",lineHeight:1.4}}>{user.dept}</div>
        </div>
        <span style={{fontSize:10,color:"var(--color-text-tertiary)"}}>▼</span>
      </button>
      {open&&(
        <div style={{position:"absolute",top:"calc(100% + 8px)",right:0,background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-secondary)",borderRadius:12,minWidth:230,boxShadow:"0 8px 32px rgba(0,0,0,0.15)",zIndex:500,overflow:"hidden"}}>
          <div style={{padding:"14px 16px",borderBottom:"0.5px solid var(--color-border-tertiary)",display:"flex",gap:10,alignItems:"center"}}>
            <Avatar user={user} size={42}/>
            <div>
              <div style={{fontWeight:600,fontSize:14,color:"var(--color-text-primary)"}}>{user.first} {user.last}</div>
              <div style={{fontSize:11,color:"var(--color-text-secondary)"}}>{user.email}</div>
              <div style={{fontSize:11,color:"var(--color-text-tertiary)",marginTop:2}}>{user.role} · {user.company}</div>
            </div>
          </div>
          <div style={{padding:"10px 16px",borderBottom:"0.5px solid var(--color-border-tertiary)"}}>
            {[["🏢","Company",user.company],["🏷","Department",user.dept],["🔑","Employee ID",user.empId||"—"],["📅","Member since",user.createdAt?new Date(user.createdAt).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}):"—"]].map(([ic,k,v])=>(
              <div key={k} style={{display:"flex",justifyContent:"space-between",marginBottom:6,fontSize:12}}>
                <span style={{color:"var(--color-text-tertiary)"}}>{ic} {k}</span>
                <span style={{color:"var(--color-text-primary)",fontWeight:500}}>{v}</span>
              </div>
            ))}
          </div>
          <div style={{padding:"8px"}}>
            <button onClick={()=>{setOpen(false);onLogout();}} style={{width:"100%",padding:"7px 10px",borderRadius:7,background:"none",border:"none",cursor:"pointer",textAlign:"left",fontSize:13,color:"#EF4444",display:"flex",gap:8,fontWeight:500}}>🚪 Sign Out</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── SimBar ──
function SimBar({activeTab,setActiveTab}){
  const{persona,setPersona}=useApp();const[open,setOpen]=useState(false);const cur=PERSONAS[persona];
  return(
    <div style={{background:"#0a0a0a",display:"flex",alignItems:"center",padding:"0 16px",gap:12,flexShrink:0,position:"relative",zIndex:100,borderBottom:`2px solid ${cur.color}`,height:44,fontFamily:"system-ui,sans-serif"}}>
      <span style={{fontSize:11,fontWeight:600,color:"#555",letterSpacing:"0.1em",textTransform:"uppercase",userSelect:"none"}}>Simulation Dashboard</span>
      <div style={{width:1,height:18,background:"#333"}}/>
      <div style={{position:"relative"}}>
        <button onClick={()=>setOpen(v=>!v)} style={{display:"flex",alignItems:"center",gap:8,background:cur.bg+"22",border:`1px solid ${cur.color}50`,borderRadius:6,padding:"5px 10px",cursor:"pointer",color:cur.color,fontSize:12,fontWeight:500}}>
          {cur.icon} {cur.label} <span style={{fontSize:10,opacity:0.7}}>▼</span>
        </button>
        {open&&(<div style={{position:"absolute",top:"calc(100% + 6px)",left:0,background:"#1a1a1a",border:"1px solid #333",borderRadius:10,overflow:"hidden",zIndex:200,minWidth:280,boxShadow:"0 8px 32px rgba(0,0,0,0.5)"}}>
          {Object.values(PERSONAS).map(p=>(<button key={p.id} onClick={()=>{setPersona(p.id);setOpen(false);}} style={{width:"100%",padding:"10px 14px",background:persona===p.id?p.bg+"18":"transparent",border:"none",borderBottom:"1px solid #2a2a2a",cursor:"pointer",display:"flex",alignItems:"flex-start",gap:10,textAlign:"left"}}><span style={{fontSize:18,flexShrink:0}}>{p.icon}</span><div><div style={{fontSize:12,fontWeight:500,color:persona===p.id?p.color:"#ccc"}}>{p.label}</div><div style={{fontSize:11,color:"#666",marginTop:2}}>{p.description}</div></div>{persona===p.id&&<span style={{marginLeft:"auto",color:p.color,fontSize:14}}>✓</span>}</button>))}
        </div>)}
      </div>
      <div style={{marginLeft:"auto",display:"flex",gap:2,background:"#1a1a1a",borderRadius:8,padding:3}}>
        {[{id:"chat",icon:"💬",label:"Chat"},{id:"tutorials",icon:"🎬",label:"Tutorials"}].map(t=>(
          <button key={t.id} onClick={()=>setActiveTab(t.id)} style={{display:"flex",alignItems:"center",gap:5,padding:"4px 12px",borderRadius:6,border:"none",cursor:"pointer",fontSize:12,fontWeight:500,background:activeTab===t.id?cur.color:"transparent",color:activeTab===t.id?"#fff":"#888",transition:"all 0.15s"}}>{t.icon} {t.label}</button>
        ))}
      </div>
    </div>
  );
}

// ── Voice Button ──
function VBtn({onT,disabled}){
  const{persona}=useApp();const cur=PERSONAS[persona];const[on,setOn]=useState(false);const[ok,setOk]=useState(true);const r=useRef(null);
  useEffect(()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){setOk(false);return;}const rec=new SR();rec.continuous=false;rec.interimResults=false;rec.lang="en-US";rec.onresult=e=>{onT(e.results[0][0].transcript);setOn(false);};rec.onerror=()=>setOn(false);rec.onend=()=>setOn(false);r.current=rec;},[onT]);
  const toggle=()=>{if(!ok)return;if(on){r.current?.stop();setOn(false);}else{r.current?.start();setOn(true);}};
  return(<button onClick={toggle} disabled={disabled||!ok} title={ok?(on?"Stop":"Speak"):"Voice not supported"} style={{background:on?cur.color:"none",border:"none",cursor:ok&&!disabled?"pointer":"not-allowed",fontSize:18,padding:"4px 6px",flexShrink:0,borderRadius:6,transition:"all 0.2s",color:on?"#fff":ok?"var(--color-text-tertiary)":"#ccc",opacity:!ok||disabled?0.4:1}}>{on?"🔴":"🎙️"}</button>);
}

// ── Voice Panel ──
function VPanel({open,onClose,onSend}){
  const{persona}=useApp();const cur=PERSONAS[persona];const[on,setOn]=useState(false);const[tr,setTr]=useState("");const[st,setSt]=useState("idle");const[ok,setOk]=useState(true);const r=useRef(null);
  useEffect(()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){setOk(false);return;}const rec=new SR();rec.continuous=false;rec.interimResults=true;rec.lang="en-US";rec.onstart=()=>{setSt("listening");setTr("");};rec.onresult=e=>{const t=Array.from(e.results).map(x=>x[0].transcript).join("");setTr(t);if(e.results[e.results.length-1].isFinal)setSt("done");};rec.onerror=()=>setSt("error");rec.onend=()=>setOn(false);r.current=rec;},[]);
  if(!open)return null;
  return(<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:2000,padding:20}} onClick={onClose}><div style={{background:"var(--color-background-primary)",borderRadius:20,width:"100%",maxWidth:440,padding:28,boxShadow:"0 24px 80px rgba(0,0,0,0.25)"}} onClick={e=>e.stopPropagation()}>
    <div style={{display:"flex",justifyContent:"space-between",marginBottom:20}}><div style={{display:"flex",alignItems:"center",gap:10}}><div style={{width:36,height:36,borderRadius:10,background:cur.color,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18}}>🎙️</div><div><div style={{fontWeight:600,fontSize:15}}>Voice Assistant</div><div style={{fontSize:11,color:"var(--color-text-tertiary)"}}>Speak your SAP question</div></div></div><button onClick={onClose} style={{background:"none",border:"none",cursor:"pointer",fontSize:20,color:"var(--color-text-tertiary)"}}>✕</button></div>
    {!ok?(<div style={{textAlign:"center",padding:"20px 0"}}><div style={{fontSize:40,marginBottom:12}}>🌐</div><p>Voice not supported in this browser</p></div>):(
      <><div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:4,height:60,marginBottom:20}}>{Array.from({length:16}).map((_,i)=>(<div key={i} style={{width:4,borderRadius:2,background:st==="listening"?cur.color:st==="done"?"#0F6E56":"var(--color-border-secondary)",height:st==="listening"?`${20+Math.sin(i*0.8)*18}px`:"8px",transition:"height 0.1s"}}/>))}</div>
      <div style={{textAlign:"center",marginBottom:18}}>
        {st==="idle"&&<p style={{color:"var(--color-text-secondary)",fontSize:14}}>Press start and speak your question</p>}
        {st==="listening"&&<p style={{color:cur.color,fontWeight:500}}>🔴 Listening…</p>}
        {st==="done"&&<p style={{color:"#0F6E56",fontWeight:500}}>✅ Got it! Review below</p>}
        {st==="error"&&<p style={{color:"#A32D2D"}}>⚠️ Couldn't hear. Try again.</p>}
      </div>
      {tr&&<div style={{background:"var(--color-background-secondary)",borderRadius:10,padding:"12px 14px",marginBottom:16,fontSize:14,lineHeight:1.6,border:`1px solid ${cur.color}30`,fontStyle:st==="listening"?"italic":"normal"}}>"{tr}"</div>}
      <div style={{display:"flex",gap:10}}>
        {!on?(<button onClick={()=>{setTr("");setSt("listening");setOn(true);r.current?.start();}} style={{flex:1,padding:"12px",borderRadius:12,background:cur.color,color:"#fff",border:"none",cursor:"pointer",fontWeight:600,fontSize:14}}>🎙️ {st==="done"?"Record Again":"Start Speaking"}</button>)
        :(<button onClick={()=>{r.current?.stop();setOn(false);}} style={{flex:1,padding:"12px",borderRadius:12,background:"#A32D2D",color:"#fff",border:"none",cursor:"pointer",fontWeight:600,fontSize:14}}>⬛ Stop</button>)}
        {st==="done"&&tr&&<button onClick={()=>{onSend(tr.trim());onClose();setTr("");setSt("idle");}} style={{flex:1,padding:"12px",borderRadius:12,background:"#0F6E56",color:"#fff",border:"none",cursor:"pointer",fontWeight:600,fontSize:14}}>Send →</button>}
      </div></>
    )}
  </div></div>);
}

// ── Video Modal ──
function VidModal({vid,onClose}){
  const{persona}=useApp();const cur=PERSONAS[persona];
  if(!vid)return null;
  return(<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.75)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:2000,padding:20}} onClick={onClose}><div style={{background:"var(--color-background-primary)",borderRadius:16,width:"100%",maxWidth:740,overflow:"hidden"}} onClick={e=>e.stopPropagation()}>
    <div style={{background:"#000",aspectRatio:"16/9",display:"flex",alignItems:"center",justifyContent:"center",position:"relative"}}>
      <div style={{textAlign:"center",color:"#fff"}}><div style={{fontSize:60,marginBottom:16}}>{vid.thumb}</div><div style={{fontSize:17,fontWeight:600,marginBottom:8}}>{vid.title}</div><div style={{fontSize:13,opacity:0.5,marginBottom:20}}>⏱ {vid.dur} · {vid.module} Module</div><div style={{display:"inline-flex",alignItems:"center",gap:8,background:cur.color,borderRadius:10,padding:"10px 20px",fontSize:14,fontWeight:500}}>▶ Demo Player</div></div>
      <button onClick={onClose} style={{position:"absolute",top:12,right:12,background:"rgba(0,0,0,0.6)",border:"none",borderRadius:"50%",width:32,height:32,cursor:"pointer",color:"#fff",fontSize:16}}>✕</button>
    </div>
    <div style={{padding:"16px 20px"}}><h2 style={{margin:"0 0 6px",fontSize:16,fontWeight:600}}>{vid.title}</h2><div style={{display:"flex",gap:8,alignItems:"center",marginBottom:12}}><MP mod={vid.module}/><span style={{fontSize:11,background:LB[vid.level],color:LC[vid.level],borderRadius:4,padding:"1px 6px",fontWeight:500}}>{vid.level}</span><TCB code={vid.tc} mod={vid.module}/><span style={{fontSize:11,color:"var(--color-text-tertiary)"}}>⏱ {vid.dur}</span></div><p style={{margin:"0 0 12px",fontSize:13,color:"var(--color-text-secondary)",lineHeight:1.6}}>{vid.desc}</p><div style={{background:"var(--color-background-secondary)",borderRadius:8,padding:"10px 14px"}}><p style={{margin:"0 0 6px",fontSize:11,fontWeight:600,color:"var(--color-text-tertiary)",textTransform:"uppercase",letterSpacing:"0.06em"}}>Chapter Markers</p>{vid.chapters.map((c,i)=><div key={i} style={{fontSize:12,padding:"3px 0",color:"var(--color-text-secondary)",borderBottom:"0.5px solid var(--color-border-tertiary)"}}>🎯 {c}</div>)}</div></div>
  </div></div>);
}

// ── Tutorial Library ──
function TutLib({onAsk}){
  const{persona}=useApp();const cur=PERSONAS[persona];
  const[mf,setMF]=useState("All");const[lf,setLF]=useState("All");const[q,setQ]=useState("");const[sel,setSel]=useState(null);
  const list=TUTORIALS.filter(v=>(mf==="All"||v.module===mf)&&(lf==="All"||v.level===lf)&&(!q||v.title.toLowerCase().includes(q.toLowerCase())||v.tags.some(t=>t.toLowerCase().includes(q.toLowerCase()))));
  return(<div style={{flex:1,overflowY:"auto",padding:"20px 24px"}}>
    {sel&&<VidModal vid={sel} onClose={()=>setSel(null)}/>}
    <div style={{maxWidth:900,margin:"0 auto"}}>
      <div style={{marginBottom:20}}><h1 style={{margin:"0 0 4px",fontSize:22,fontWeight:700}}>🎬 SAP Tutorial Library</h1><p style={{margin:0,color:"var(--color-text-secondary)",fontSize:14}}>Step-by-step video walkthroughs for every SAP process.</p></div>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:20}}>
        <input value={q} onChange={e=>setQ(e.target.value)} placeholder="🔍 Search tutorials…" style={{flex:"1 1 200px",padding:"8px 12px",borderRadius:8,border:"0.5px solid var(--color-border-secondary)",background:"var(--color-background-secondary)",color:"var(--color-text-primary)",fontSize:13}}/>
        <div style={{display:"flex",gap:4,background:"var(--color-background-secondary)",borderRadius:8,padding:3}}>
          {["All","FICO","MM","SD","PP"].map(m=>(<button key={m} onClick={()=>setMF(m)} style={{padding:"5px 10px",borderRadius:6,border:"none",cursor:"pointer",fontSize:12,fontWeight:500,background:mf===m?(MC[m]||cur.color):"transparent",color:mf===m?"#fff":"var(--color-text-secondary)",transition:"all 0.15s"}}>{m}</button>))}
        </div>
        <div style={{display:"flex",gap:4,background:"var(--color-background-secondary)",borderRadius:8,padding:3}}>
          {["All","Beginner","Intermediate","Advanced"].map(l=>(<button key={l} onClick={()=>setLF(l)} style={{padding:"5px 10px",borderRadius:6,border:"none",cursor:"pointer",fontSize:12,fontWeight:500,background:lf===l?LC[l]||cur.color:"transparent",color:lf===l?"#fff":"var(--color-text-secondary)",transition:"all 0.15s"}}>{l}</button>))}
        </div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:16}}>
        {list.map(v=>(<div key={v.id} onClick={()=>setSel(v)} style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-secondary)",borderRadius:14,overflow:"hidden",cursor:"pointer",transition:"all 0.18s"}} onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-3px)";e.currentTarget.style.boxShadow="0 8px 24px rgba(0,0,0,0.12)";}} onMouseLeave={e=>{e.currentTarget.style.transform="";e.currentTarget.style.boxShadow="";}}>
          <div style={{height:110,background:`linear-gradient(135deg,${MB[v.module]||"#eee"},${MC[v.module]||"#999"}22)`,display:"flex",alignItems:"center",justifyContent:"center",position:"relative"}}>
            <span style={{fontSize:40}}>{v.thumb}</span>
            <div style={{position:"absolute",bottom:8,right:10,background:"rgba(0,0,0,0.65)",borderRadius:4,padding:"2px 7px",fontSize:11,color:"#fff"}}>⏱ {v.dur}</div>
            <div style={{position:"absolute",top:8,left:10,display:"flex",gap:5}}><MP mod={v.module}/><span style={{fontSize:11,background:LB[v.level],color:LC[v.level],borderRadius:4,padding:"1px 6px",fontWeight:500}}>{v.level}</span></div>
          </div>
          <div style={{padding:"12px 14px"}}><div style={{marginBottom:6}}><TCB code={v.tc} mod={v.module}/></div><h3 style={{margin:"0 0 6px",fontSize:13,fontWeight:600,lineHeight:1.4,color:"var(--color-text-primary)"}}>{v.title}</h3><p style={{margin:"0 0 10px",fontSize:12,color:"var(--color-text-secondary)",lineHeight:1.5}}>{v.desc.substring(0,85)}…</p><div style={{display:"flex",gap:6,marginTop:8}}><button onClick={e=>{e.stopPropagation();setSel(v);}} style={{flex:1,padding:"6px 0",borderRadius:6,background:MC[v.module]||cur.color,color:"#fff",border:"none",cursor:"pointer",fontSize:12,fontWeight:500}}>▶ Watch</button><button onClick={e=>{e.stopPropagation();onAsk(v);}} style={{flex:1,padding:"6px 0",borderRadius:6,background:"var(--color-background-secondary)",color:"var(--color-text-primary)",border:"0.5px solid var(--color-border-secondary)",cursor:"pointer",fontSize:12}}>💬 Ask AI</button></div></div>
        </div>))}
        {list.length===0&&<div style={{gridColumn:"1/-1",textAlign:"center",padding:"40px 0",color:"var(--color-text-tertiary)"}}><div style={{fontSize:40,marginBottom:12}}>🎬</div><p>No tutorials match your filters</p></div>}
      </div>
    </div>
  </div>);
}

// ── Message ──
function Msg({msg}){
  const{persona}=useApp();const cur=PERSONAS[persona];const[speaking,setSp]=useState(false);
  const speak=t=>{if(!window.speechSynthesis)return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t.replace(/[🎯💡⚠️✅🔍⚡]/gu,"").replace(/\*\*(.*?)\*\*/g,"$1").substring(0,500));u.rate=0.95;u.onstart=()=>setSp(true);u.onend=()=>setSp(false);window.speechSynthesis.speak(u);};
  if(msg.role==="user")return(<div style={{display:"flex",justifyContent:"flex-end",marginBottom:16}}><div style={{maxWidth:540,background:"var(--color-background-secondary)",color:"var(--color-text-primary)",borderRadius:"16px 16px 4px 16px",padding:"10px 14px",fontSize:14,lineHeight:1.6,border:"0.5px solid var(--color-border-tertiary)"}}>{msg.content}</div></div>);
  if(msg.loading)return(<div style={{display:"flex",gap:10,marginBottom:16,alignItems:"flex-start"}}><div style={{width:30,height:30,borderRadius:"50%",background:cur.color,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,fontSize:14,color:"#fff"}}>{cur.icon}</div><div style={{background:"var(--color-background-secondary)",borderRadius:"4px 16px 16px 16px",padding:"12px 16px",display:"flex",gap:5,alignItems:"center"}}>{[0,1,2].map(i=>(<div key={i} style={{width:7,height:7,borderRadius:"50%",background:cur.color,opacity:0.7,animation:`sapbounce 1.2s ease-in-out ${i*0.2}s infinite`}}/>))}</div></div>);
  return(<div style={{display:"flex",gap:10,marginBottom:16,alignItems:"flex-start"}}><div style={{width:30,height:30,borderRadius:"50%",background:cur.color,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,fontSize:14,color:"#fff",fontWeight:700}}>{cur.icon}</div><div style={{flex:1,maxWidth:640}}>{persona!=="default"&&<div style={{marginBottom:4}}><span style={{fontSize:10,color:cur.color,background:cur.bg+"80",borderRadius:4,padding:"1px 6px",fontWeight:500}}>{cur.icon} {cur.label}</span></div>}<div style={{background:"var(--color-background-primary)",border:`0.5px solid ${persona!=="default"?cur.color+"40":"var(--color-border-tertiary)"}`,borderRadius:"4px 16px 16px 16px",padding:"14px 16px",fontSize:14,lineHeight:1.7,color:"var(--color-text-primary)"}}><FmtResp content={msg.content} clarify={msg.clarify} onClarify={msg.onClarify}/></div><div style={{display:"flex",gap:6,marginTop:5}}>{window.speechSynthesis&&(speaking?<button onClick={()=>{window.speechSynthesis.cancel();setSp(false);}} style={{background:"none",border:"none",cursor:"pointer",fontSize:11,color:cur.color,padding:"2px 6px"}}>⏹ Stop</button>:<button onClick={()=>speak(msg.content)} style={{background:"none",border:"none",cursor:"pointer",fontSize:11,color:"var(--color-text-tertiary)",padding:"2px 6px"}}>🔊 Read aloud</button>)}</div></div></div>);
}

// ── FormattedResponse ──
function FmtResp({content,clarify,onClarify}){
  const{persona}=useApp();const cur=PERSONAS[persona];
  const lines=content.split("\n");const els=[];let i=0;
  while(i<lines.length){const ln=lines[i];
    if(ln.startsWith("🎯")){els.push(<div key={i} style={{background:cur.bg,border:`1.5px solid ${cur.color}30`,borderLeft:`4px solid ${cur.color}`,borderRadius:8,padding:"10px 14px",marginBottom:12,fontWeight:500}}>{ln}</div>);}
    else if(["💡","⚠️","✅","🔍","⚡"].some(p=>ln.startsWith(p))){const m={"💡":["#BA7517","#FAEEDA"],"⚠️":["#A32D2D","#FCEBEB"],"✅":["#0F6E56","#E1F5EE"],"🔍":["#534AB7","#EEEDFE"],"⚡":["#993C1D","#FAECE7"]};const k=Object.keys(m).find(p=>ln.startsWith(p))||"💡";els.push(<div key={i} style={{background:m[k][1],borderLeft:`3px solid ${m[k][0]}`,borderRadius:"0 6px 6px 0",padding:"8px 12px",marginBottom:10,fontSize:13,color:m[k][0],fontStyle:"italic"}}>{ln}</div>);}
    else if(/^\d+\.\s/.test(ln)){const st=[];while(i<lines.length&&/^\d+\.\s/.test(lines[i])){st.push(lines[i].replace(/^\d+\.\s/,""));i++;}els.push(<ol key={`ol${i}`} style={{paddingLeft:0,margin:"8px 0 12px",listStyle:"none"}}>{st.map((s,si)=>(<li key={si} style={{display:"flex",gap:10,marginBottom:8}}><span style={{minWidth:24,height:24,borderRadius:"50%",background:cur.color,color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,flexShrink:0,marginTop:1}}>{si+1}</span><span dangerouslySetInnerHTML={{__html:s.replace(/\*\*(.*?)\*\*/g,"<strong>$1</strong>")}}/></li>))}</ol>);continue;}
    else if(ln.startsWith("**")&&ln.endsWith("**")){els.push(<p key={i} style={{fontWeight:600,margin:"12px 0 4px"}}>{ln.replace(/\*\*/g,"")}</p>);}
    else if(ln.trim()){els.push(<p key={i} style={{margin:"0 0 8px"}} dangerouslySetInnerHTML={{__html:ln.replace(/\*\*(.*?)\*\*/g,"<strong>$1</strong>")}}/>);}
    i++;
  }
  return(<div>{els}{clarify&&(<div style={{marginTop:12}}><p style={{fontSize:13,color:"var(--color-text-secondary)",marginBottom:8}}>Are you trying to:</p><div style={{display:"flex",flexWrap:"wrap",gap:8}}>{clarify.map((o,idx)=>(<button key={idx} onClick={()=>onClarify(o.prompt)} style={{background:"var(--color-background-secondary)",border:"0.5px solid var(--color-border-secondary)",borderRadius:8,padding:"6px 14px",fontSize:13,cursor:"pointer",color:"var(--color-text-primary)"}}>{o.label} →</button>))}</div></div>)}</div>);
}

// ── T-Code Search ──
function TCSrch({onClose}){
  const[q,setQ]=useState("");
  const list=q.length<1?TCODES:TCODES.filter(t=>t.code.toLowerCase().includes(q.toLowerCase())||t.title.toLowerCase().includes(q.toLowerCase())||t.kw.some(k=>k.toLowerCase().includes(q.toLowerCase()))||t.module.toLowerCase().includes(q.toLowerCase()));
  return(<div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.4)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:1000,padding:20}} onClick={onClose}><div style={{background:"var(--color-background-primary)",borderRadius:16,width:"100%",maxWidth:600,maxHeight:"80vh",display:"flex",flexDirection:"column",overflow:"hidden"}} onClick={e=>e.stopPropagation()}>
    <div style={{padding:"16px 20px",borderBottom:"0.5px solid var(--color-border-tertiary)"}}><div style={{display:"flex",alignItems:"center",gap:10,marginBottom:4}}><span style={{fontSize:18}}>⌨️</span><h2 style={{margin:0,fontSize:16,fontWeight:600}}>T-Code Search</h2><button onClick={onClose} style={{marginLeft:"auto",background:"none",border:"none",cursor:"pointer",fontSize:18,color:"var(--color-text-secondary)"}}>✕</button></div><input autoFocus value={q} onChange={e=>setQ(e.target.value)} placeholder="Search keyword, module, or T-code…" style={{width:"100%",padding:"10px 14px",borderRadius:8,fontSize:14,border:"1px solid var(--color-border-secondary)",background:"var(--color-background-secondary)",color:"var(--color-text-primary)",boxSizing:"border-box"}}/></div>
    <div style={{overflowY:"auto",padding:"12px 20px"}}>{list.length===0&&<p style={{textAlign:"center",padding:20,color:"var(--color-text-secondary)"}}>No results for "{q}"</p>}{list.map(t=>(<div key={t.code} style={{padding:"12px 0",borderBottom:"0.5px solid var(--color-border-tertiary)",display:"flex",gap:12}}><TCB code={t.code} mod={t.module}/><div style={{flex:1}}><div style={{display:"flex",alignItems:"center",gap:8,marginBottom:2}}><span style={{fontWeight:500,fontSize:13}}>{t.title}</span><MP mod={t.module}/></div><p style={{margin:0,fontSize:12,color:"var(--color-text-secondary)",lineHeight:1.5}}>{t.desc}</p></div></div>))}</div>
  </div></div>);
}

// ── Right Panel ──
function RPanel({tc,cl,isOpen,msgs}){
  const{memTags,setMemTags}=useApp();const[memSec,setMS]=useState(true);const[newT,setNT]=useState("");const[adding,setAdding]=useState(false);const[newCat,setNC]=useState("custom");
  if(!isOpen)return null;
  const tInfo=TCODES.find(t=>t.code===tc);const profile=inferProfile(memTags,msgs);
  const addTag=()=>{if(!newT.trim())return;setMemTags(p=>[...p,{id:`m${Date.now()}`,text:newT.trim(),cat:newCat}]);setNT("");setAdding(false);};
  const sk={Beginner:"#185FA5",Intermediate:"#BA7517","Power User":"#0F6E56"};const skb={Beginner:"#E6F1FB",Intermediate:"#FAEEDA","Power User":"#E1F5EE"};
  return(<div style={{width:264,borderLeft:"0.5px solid var(--color-border-tertiary)",background:"var(--color-background-secondary)",overflowY:"auto",flexShrink:0}}>
    <div style={{padding:"14px 14px 0"}}><div style={{display:"flex",alignItems:"center",gap:6,marginBottom:12}}><span>🧠</span><p style={{fontSize:11,fontWeight:700,color:"var(--color-text-primary)",letterSpacing:"0.06em",margin:0,textTransform:"uppercase"}}>AI Memory & Context</p></div></div>
    <div style={{padding:"0 14px 14px"}}><div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:10}}>
      <div style={{padding:"10px 12px",borderBottom:"0.5px solid var(--color-border-tertiary)",display:"flex",justifyContent:"space-between"}}><span style={{fontSize:12,fontWeight:600,color:"var(--color-text-secondary)"}}>👤 User Profile</span><span style={{fontSize:10,color:"var(--color-text-tertiary)"}}>auto-detected</span></div>
      <div style={{padding:"10px 12px"}}>{[["Department",profile.dept],["Skill Level",profile.skill]].map(([k,v])=>(<div key={k} style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}><span style={{fontSize:11,color:"var(--color-text-secondary)"}}>{k}</span><span style={{fontSize:12,fontWeight:500,color:k==="Skill Level"?sk[v]:"var(--color-text-primary)",background:k==="Skill Level"?skb[v]:"transparent",borderRadius:k==="Skill Level"?20:0,padding:k==="Skill Level"?"2px 8px":"0"}}>{v}</span></div>))}
      <div style={{borderTop:"0.5px solid var(--color-border-tertiary)",paddingTop:8}}><span style={{fontSize:11,color:"var(--color-text-secondary)",display:"block",marginBottom:5}}>Favourite T-Codes</span>{profile.favTCs.length>0?<div style={{display:"flex",flexWrap:"wrap",gap:4}}>{profile.favTCs.map(c=><TCB key={c} code={c} mod={TCODES.find(t=>t.code===c)?.module||"MM"}/>)}</div>:<span style={{fontSize:11,color:"var(--color-text-tertiary)",fontStyle:"italic"}}>Ask questions to build profile</span>}</div></div>
    </div></div>
    <div style={{padding:"0 14px 14px"}}><div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:10,overflow:"hidden"}}>
      <button onClick={()=>setMS(v=>!v)} style={{width:"100%",padding:"10px 12px",background:"none",border:"none",borderBottom:memSec?"0.5px solid var(--color-border-tertiary)":"none",cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"center"}}><span style={{fontSize:12,fontWeight:600,color:"var(--color-text-secondary)"}}>💾 What the AI Remembers</span><span style={{fontSize:10,color:"var(--color-text-tertiary)"}}>{memSec?"▼":"▶"}</span></button>
      {memSec&&<div style={{padding:"10px 12px"}}>
        <div style={{display:"flex",flexWrap:"wrap",gap:5,marginBottom:8}}>{memTags.map(tag=>{const c=MEMCAT[tag.cat]||MEMCAT.custom;return(<div key={tag.id} style={{display:"flex",alignItems:"flex-start",gap:4,background:c.bg,border:`1px solid ${c.c}30`,borderRadius:6,padding:"4px 6px 4px 8px",fontSize:11,lineHeight:1.4,color:c.c}}><span style={{flex:1,wordBreak:"break-word"}}>{tag.text}</span><button onClick={()=>setMemTags(p=>p.filter(m=>m.id!==tag.id))} style={{background:"none",border:"none",cursor:"pointer",color:c.c,fontSize:12,padding:"0 0 0 3px",opacity:0.6}}>×</button></div>);})}
        {memTags.length===0&&<p style={{fontSize:11,color:"var(--color-text-tertiary)",fontStyle:"italic",margin:"2px 0 6px"}}>No memory tags yet.</p>}</div>
        {adding?(<div style={{padding:"0 12px 10px",borderTop:"0.5px solid var(--color-border-tertiary)",paddingTop:8}}><select value={newCat} onChange={e=>setNC(e.target.value)} style={{width:"100%",marginBottom:5,fontSize:11,padding:"4px 6px",borderRadius:5,border:"0.5px solid var(--color-border-secondary)",background:"var(--color-background-secondary)",color:"var(--color-text-primary)"}}>{Object.entries(MEMCAT).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}</select><textarea value={newT} onChange={e=>setNT(e.target.value)} placeholder="e.g. Always needs cost center reminders" rows={2} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();addTag();}}} style={{width:"100%",fontSize:11,padding:"6px 8px",borderRadius:5,border:"0.5px solid var(--color-border-secondary)",resize:"none",background:"var(--color-background-secondary)",color:"var(--color-text-primary)",boxSizing:"border-box",fontFamily:"system-ui,sans-serif"}}/><div style={{display:"flex",gap:5,marginTop:5}}><button onClick={addTag} style={{flex:1,padding:"5px",borderRadius:5,background:"#185FA5",color:"#fff",border:"none",cursor:"pointer",fontSize:11,fontWeight:500}}>Add</button><button onClick={()=>{setAdding(false);setNT("");}} style={{padding:"5px 8px",borderRadius:5,background:"none",border:"0.5px solid var(--color-border-secondary)",cursor:"pointer",fontSize:11}}>Cancel</button></div></div>)
        :<div style={{padding:"0 12px 10px"}}><button onClick={()=>setAdding(true)} style={{width:"100%",padding:"5px 8px",borderRadius:5,background:"none",border:"1px dashed var(--color-border-secondary)",cursor:"pointer",fontSize:11,color:"var(--color-text-secondary)"}}>+ Add memory tag</button></div>}
      </div>}
    </div></div>
    <div style={{margin:"0 14px 10px",height:1,background:"var(--color-border-tertiary)"}}/>
    <p style={{fontSize:11,fontWeight:600,color:"var(--color-text-tertiary)",letterSpacing:"0.08em",margin:"0 14px 10px",textTransform:"uppercase"}}>Workflow Context</p>
    <div style={{padding:"0 14px 14px"}}>
      <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:10,padding:"12px 14px",marginBottom:14}}>
        <p style={{margin:"0 0 8px",fontSize:12,fontWeight:600,color:"var(--color-text-secondary)"}}>🎯 Active T-Code</p>
        {tInfo?(<><TCB code={tInfo.code} mod={tInfo.module}/><p style={{margin:"8px 0 4px",fontWeight:500,fontSize:13}}>{tInfo.title}</p><p style={{margin:0,fontSize:12,color:"var(--color-text-secondary)",lineHeight:1.5}}>{tInfo.desc}</p>{TUTORIALS.find(t=>t.tc===tInfo.code)&&<div style={{marginTop:10,background:"#E6F1FB",borderRadius:6,padding:"7px 10px",fontSize:11,color:"#185FA5"}}>🎬 Tutorial available</div>}</>):<p style={{margin:0,fontSize:12,color:"var(--color-text-tertiary)"}}>Ask a question to see active T-code.</p>}
      </div>
      <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:10,padding:"12px 14px"}}>
        <p style={{margin:"0 0 10px",fontSize:12,fontWeight:600,color:"var(--color-text-secondary)"}}>📋 SOP Checklist</p>
        {cl.length===0?<p style={{margin:0,fontSize:12,color:"var(--color-text-tertiary)"}}>Steps appear here during tasks.</p>:<ol style={{margin:0,padding:0,listStyle:"none"}}>{cl.map((s,idx)=>(<li key={idx} style={{display:"flex",gap:8,marginBottom:8,fontSize:12}}><span style={{minWidth:18,height:18,borderRadius:"50%",background:s.done?"#E1F5EE":"var(--color-background-secondary)",border:`1px solid ${s.done?"#0F6E56":"var(--color-border-secondary)"}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,color:s.done?"#0F6E56":"var(--color-text-tertiary)",flexShrink:0}}>{s.done?"✓":idx+1}</span><span style={{color:s.done?"var(--color-text-tertiary)":"var(--color-text-primary)",textDecoration:s.done?"line-through":"none"}}>{s.text}</span></li>))}</ol>}
      </div>
    </div>
  </div>);
}

// ── Main SAP App ──
function SAPApp({ user, onLogout }) {
  const [persona, setPersona]         = useState("default");
  const [memTags, setMemTags]         = useState(INIT_TAGS);
  const [messages, setMessages]       = useState([]);
  const [input, setInput]             = useState("");
  const [loading, setLoading]         = useState(false);
  const [showTC, setShowTC]           = useState(false);
  const [showUpload, setShowUpload]   = useState(false);
  const [showVoice, setShowVoice]     = useState(false);
  const [rOpen, setROpen]             = useState(true);
  const [activeMod, setActiveMod]     = useState(null);
  const [activeTc, setActiveTc]       = useState(null);
  const [checklist, setChecklist]     = useState([]);
  const [sidebar, setSidebar]         = useState(true);
  const [tab, setTab]                 = useState("chat");
  const bottomRef = useRef(null);
  const inputRef  = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:"smooth" }); }, [messages]);

  const send = useCallback(async (text) => {
    if (!text.trim() || loading) return;
    setTab("chat");
    setMessages(p => [...p, { role:"user", content:text.trim() }]);
    setInput(""); setLoading(true);
    const lid = Date.now();
    setMessages(p => [...p, { role:"assistant", loading:true, id:lid }]);
    const hist = messages.filter(m=>!m.loading).map(m=>({ role:m.role, content:typeof m.content==="string"?m.content:JSON.stringify(m.content) }));
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ model:"claude-sonnet-4-6", max_tokens:1000, system:sysPmt(PERSONAS[persona],memTags,user), messages:[...hist,{role:"user",content:text.trim()}] }) });
      const data = await res.json();
      const raw  = data.content?.[0]?.text || "Sorry, please try again.";
      const clarify = parseClarify(raw);
      const clean   = clarify ? raw.replace(/CLARIFY:\[.*?\]/s,"").trim() : raw;
      const tc      = extractTC(clean);
      if (tc) { setActiveTc(tc); setChecklist(buildCL(tc)); }
      setMessages(p => p.map(m => m.id===lid ? { role:"assistant", content:clean, clarify, onClarify:q=>send(q) } : m));
    } catch {
      setMessages(p => p.map(m => m.id===lid ? { role:"assistant", content:"⚠️ Connection error. Please try again." } : m));
    } finally { setLoading(false); }
  }, [messages, loading, persona, memTags, user]);

  const handleErr = err => { setShowUpload(false); send(`I got this SAP error: "${err.label}" — can you help?`); };
  const newSess   = () => { setMessages([]); setActiveTc(null); setChecklist([]); setActiveMod(null); inputRef.current?.focus(); };
  const has = messages.length > 0;
  const cur = PERSONAS[persona] || PERSONAS.default;

  return (
    <AppCtx.Provider value={{ persona, setPersona, memTags, setMemTags }}>
      <div style={{ display:"flex", flexDirection:"column", height:"100vh", background:"var(--color-background-primary)", fontFamily:"system-ui,sans-serif", overflow:"hidden" }}>
        <style>{`
          @keyframes sapbounce{0%,80%,100%{transform:translateY(0)}40%{transform:translateY(-6px)}}
          @keyframes sappulse{0%,100%{opacity:1}50%{opacity:0.35}}
          @keyframes sapslide{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:translateY(0)}}
          ::-webkit-scrollbar{width:4px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:var(--color-border-secondary);border-radius:2px}
          .sb-mod:hover{background:var(--color-background-secondary)!important}
          .qcard:hover{border-color:var(--color-border-primary)!important;transform:translateY(-1px)}
          .nb:hover{background:var(--color-background-secondary)!important}
        `}</style>

        <SimBar activeTab={tab} setActiveTab={setTab} />

        <div style={{ display:"flex", flex:1, overflow:"hidden" }}>
          {/* SIDEBAR */}
          {sidebar && (
            <div style={{ width:236, borderRight:"0.5px solid var(--color-border-tertiary)", background:"var(--color-background-secondary)", display:"flex", flexDirection:"column", flexShrink:0 }}>
              <div style={{ padding:"16px 14px", borderBottom:"0.5px solid var(--color-border-tertiary)" }}>
                <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:14 }}>
                  <div style={{ width:28, height:28, borderRadius:6, background:cur.color, display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontWeight:700, fontSize:14 }}>{cur.icon}</div>
                  <span style={{ fontWeight:600, fontSize:15 }}>SAP Copilot</span>
                </div>
                <button onClick={newSess} style={{ width:"100%", padding:"8px 12px", borderRadius:8, background:cur.color, color:"#fff", border:"none", fontSize:13, fontWeight:500, cursor:"pointer" }}>+ New Training Session</button>
              </div>

              <div style={{ padding:"14px", borderBottom:"0.5px solid var(--color-border-tertiary)" }}>
                <p style={{ margin:"0 0 8px", fontSize:11, fontWeight:600, color:"var(--color-text-tertiary)", letterSpacing:"0.08em", textTransform:"uppercase" }}>SAP Modules</p>
                {[{mod:"FICO",label:"Finance (FICO)",icon:"💰"},{mod:"MM",label:"Materials Mgmt",icon:"📦"},{mod:"SD",label:"Sales & Distrib.",icon:"🛒"},{mod:"PP",label:"Production",icon:"🏭"}].map(m=>(
                  <button key={m.mod} className="sb-mod" onClick={()=>{setActiveMod(m.mod);send(`What are the most important tasks in SAP ${m.mod} module?`);}} style={{ width:"100%", padding:"7px 10px", borderRadius:6, marginBottom:2, background:activeMod===m.mod?MB[m.mod]:"transparent", border:"none", cursor:"pointer", display:"flex", alignItems:"center", gap:8, textAlign:"left", transition:"background 0.15s" }}>
                    <span style={{ fontSize:14 }}>{m.icon}</span>
                    <span style={{ fontSize:13, color:activeMod===m.mod?MC[m.mod]:"var(--color-text-primary)", fontWeight:activeMod===m.mod?500:400 }}>{m.label}</span>
                  </button>
                ))}
              </div>

              <div style={{ padding:"14px", borderBottom:"0.5px solid var(--color-border-tertiary)" }}>
                <p style={{ margin:"0 0 8px", fontSize:11, fontWeight:600, color:"var(--color-text-tertiary)", letterSpacing:"0.08em", textTransform:"uppercase" }}>Quick Tutorials</p>
                {TUTORIALS.slice(0,3).map(v=>(
                  <button key={v.id} onClick={()=>setTab("tutorials")} style={{ width:"100%", padding:"7px 10px", borderRadius:6, marginBottom:2, background:"transparent", border:"none", cursor:"pointer", textAlign:"left", display:"flex", gap:6, alignItems:"center" }} className="nb">
                    <span style={{ fontSize:13 }}>{v.thumb}</span>
                    <div style={{ overflow:"hidden" }}>
                      <div style={{ fontSize:11, fontWeight:500, color:"var(--color-text-primary)", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", maxWidth:140 }}>{v.title.substring(0,26)}…</div>
                      <div style={{ fontSize:10, color:"var(--color-text-tertiary)" }}>{v.dur} · {v.level}</div>
                    </div>
                  </button>
                ))}
                <button onClick={()=>setTab("tutorials")} style={{ width:"100%", padding:"6px 10px", borderRadius:6, marginTop:4, background:cur.bg, color:cur.color, border:`0.5px solid ${cur.color}30`, fontSize:11, fontWeight:500, cursor:"pointer" }}>🎬 All {TUTORIALS.length} tutorials →</button>
              </div>

              <div style={{ padding:"14px", flex:1, overflowY:"auto" }}>
                <p style={{ margin:"0 0 8px", fontSize:11, fontWeight:600, color:"var(--color-text-tertiary)", letterSpacing:"0.08em", textTransform:"uppercase" }}>Recent Sessions</p>
                {HIST.map((s,i)=>(<button key={i} onClick={()=>send(s)} style={{ width:"100%", padding:"7px 10px", borderRadius:6, marginBottom:2, background:"transparent", border:"none", cursor:"pointer", textAlign:"left", fontSize:12, color:"var(--color-text-secondary)", display:"flex", gap:6, alignItems:"center" }} className="nb"><span>🕐</span>{s}</button>))}
              </div>

              <div style={{ padding:"12px 14px", borderTop:"0.5px solid var(--color-border-tertiary)", display:"flex", flexDirection:"column", gap:6 }}>
                <button onClick={()=>setShowTC(true)} style={{ width:"100%", padding:"8px 12px", borderRadius:8, background:"var(--color-background-primary)", border:"0.5px solid var(--color-border-secondary)", fontSize:13, cursor:"pointer", color:"var(--color-text-primary)", display:"flex", alignItems:"center", gap:6 }} className="nb">⌨️ T-Code Search</button>
                <button onClick={()=>setShowVoice(true)} style={{ width:"100%", padding:"8px 12px", borderRadius:8, background:cur.bg, border:`0.5px solid ${cur.color}30`, fontSize:13, cursor:"pointer", color:cur.color, fontWeight:500, display:"flex", alignItems:"center", gap:6 }}>🎙️ Voice Assistant</button>
              </div>
            </div>
          )}

          {/* MAIN */}
          <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden" }}>
            {/* Nav bar */}
            <div style={{ padding:"10px 16px", borderBottom:"0.5px solid var(--color-border-tertiary)", display:"flex", alignItems:"center", gap:10, background:"var(--color-background-primary)", flexShrink:0 }}>
              <button onClick={()=>setSidebar(v=>!v)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:18, color:"var(--color-text-secondary)", padding:4 }}>☰</button>
              <span style={{ fontWeight:500, fontSize:14 }}>{tab==="tutorials"?"Tutorial Library":has?"Training Session":"Welcome"}</span>
              {activeTc && tab==="chat" && <div style={{ display:"flex", alignItems:"center", gap:6, marginLeft:8 }}><span style={{ fontSize:12, color:"var(--color-text-tertiary)" }}>Active:</span><TCB code={activeTc} mod={TCODES.find(t=>t.code===activeTc)?.module||"MM"}/></div>}
              {persona!=="default" && <div style={{ display:"flex", alignItems:"center", gap:5, fontSize:11, background:cur.bg, border:`1px solid ${cur.color}40`, borderRadius:20, padding:"3px 10px", color:cur.color, marginLeft:4 }}>{cur.icon} {cur.label}</div>}
              <div style={{ marginLeft:"auto", display:"flex", gap:8, alignItems:"center" }}>
                <button onClick={()=>setShowVoice(true)} style={{ background:cur.bg, border:`0.5px solid ${cur.color}30`, borderRadius:6, padding:"5px 10px", fontSize:12, cursor:"pointer", color:cur.color, fontWeight:500 }}>🎙️ Voice</button>
                <button onClick={()=>setShowTC(true)} style={{ background:"none", border:"0.5px solid var(--color-border-tertiary)", borderRadius:6, padding:"5px 10px", fontSize:12, cursor:"pointer", color:"var(--color-text-secondary)" }} className="nb">⌨️ T-Codes</button>
                <button onClick={()=>setROpen(v=>!v)} style={{ background:"none", border:"0.5px solid var(--color-border-tertiary)", borderRadius:6, padding:"5px 10px", fontSize:12, cursor:"pointer", color:rOpen?cur.color:"var(--color-text-secondary)" }} className="nb">🧠 Memory</button>
                <UserMenu user={user} onLogout={onLogout} />
              </div>
            </div>

            {tab==="tutorials" && <TutLib onAsk={v=>{setTab("chat");send(`Can you explain how to do "${v.title}" in SAP? I'm looking at the ${v.tc} transaction.`);}}/>}

            {tab==="chat" && (
              <>
                <div style={{ flex:1, overflowY:"auto", padding:has?"20px 24px":"0" }}>
                  {!has ? (
                    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", minHeight:"100%", padding:"40px 24px" }}>
                      <div style={{ width:56, height:56, borderRadius:16, background:cur.color, display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontWeight:800, fontSize:28, margin:"0 auto 14px" }}>{cur.icon}</div>
                      <h1 style={{ margin:"0 0 4px", fontSize:22, fontWeight:700, textAlign:"center" }}>Welcome back, {user.first}! 👋</h1>
                      <p style={{ margin:"0 0 4px", color:"var(--color-text-secondary)", fontSize:13, textAlign:"center" }}>{user.role} · {user.company} · {user.dept}</p>
                      <p style={{ margin:"0 0 20px", color:"var(--color-text-tertiary)", fontSize:13, textAlign:"center" }}>What are you trying to do in SAP today?</p>
                      {persona!=="default" && <div style={{ display:"flex", alignItems:"center", gap:6, fontSize:12, background:cur.bg, color:cur.color, borderRadius:20, padding:"4px 12px", marginBottom:20, border:`1px solid ${cur.color}30` }}>{cur.icon} Responding in <strong style={{ marginLeft:3 }}>{cur.label}</strong> mode</div>}
                      {persona==="default" && <div style={{ marginBottom:8 }}/>}
                      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, width:"100%", maxWidth:560, marginBottom:16 }}>
                        {QS.map((s,i)=>(<button key={i} className="qcard" onClick={()=>send(s.prompt)} style={{ background:"var(--color-background-primary)", border:"0.5px solid var(--color-border-secondary)", borderRadius:12, padding:"14px 16px", cursor:"pointer", textAlign:"left", transition:"all 0.15s", display:"flex", gap:10, alignItems:"flex-start" }}><span style={{ fontSize:22, flexShrink:0 }}>{s.icon}</span><span style={{ fontSize:13, fontWeight:500, color:"var(--color-text-primary)", lineHeight:1.4 }}>{s.label}</span></button>))}
                      </div>
                      <button onClick={()=>setShowVoice(true)} style={{ display:"flex", alignItems:"center", gap:8, background:cur.bg, border:`1px solid ${cur.color}30`, borderRadius:12, padding:"10px 20px", cursor:"pointer", color:cur.color, fontWeight:500, fontSize:13, marginBottom:14 }}>🎙️ Or speak your question</button>
                      <p style={{ fontSize:12, color:"var(--color-text-tertiary)" }}><button onClick={()=>setTab("tutorials")} style={{ background:"none", border:"none", cursor:"pointer", fontSize:12, color:cur.color, padding:0, textDecoration:"underline" }}>Browse {TUTORIALS.length} video tutorials →</button></p>
                    </div>
                  ) : (
                    <div style={{ maxWidth:740, margin:"0 auto" }}>
                      {messages.map((m,i) => <Msg key={i} msg={m}/>)}
                      <div ref={bottomRef}/>
                    </div>
                  )}
                </div>

                <div style={{ padding:"12px 20px 16px", borderTop:has?"0.5px solid var(--color-border-tertiary)":"none", background:"var(--color-background-primary)", flexShrink:0 }}>
                  <div style={{ maxWidth:740, margin:"0 auto" }}>
                    {showUpload && (
                      <div style={{ background:"var(--color-background-secondary)", border:"0.5px solid var(--color-border-secondary)", borderRadius:10, padding:14, marginBottom:10 }}>
                        <p style={{ margin:"0 0 8px", fontSize:13, fontWeight:500 }}>📸 Select SAP error to analyze:</p>
                        {MERRS.map(e=>(<button key={e.id} onClick={()=>handleErr(e)} style={{ display:"block", width:"100%", padding:"8px 12px", marginBottom:6, background:"var(--color-background-primary)", border:"0.5px solid var(--color-border-secondary)", borderRadius:6, cursor:"pointer", textAlign:"left", fontSize:12, color:"var(--color-text-primary)" }} className="nb"><span style={{ color:"#A32D2D" }}>[{e.type}]</span> {e.label}</button>))}
                        <button onClick={()=>setShowUpload(false)} style={{ background:"none", border:"none", fontSize:11, color:"var(--color-text-tertiary)", cursor:"pointer", marginTop:4 }}>Cancel</button>
                      </div>
                    )}
                    <div style={{ display:"flex", gap:8, alignItems:"flex-end", background:"var(--color-background-secondary)", border:"0.5px solid var(--color-border-secondary)", borderRadius:12, padding:"8px 10px" }}>
                      <button onClick={()=>setShowUpload(v=>!v)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:18, padding:"4px 6px", flexShrink:0, color:showUpload?cur.color:"var(--color-text-tertiary)", borderRadius:6, transition:"color 0.15s" }} title="Upload SAP Screenshot">📎</button>
                      <VBtn onT={t=>{setInput(t);setTimeout(()=>inputRef.current?.focus(),50);}} disabled={loading}/>
                      <textarea ref={inputRef} value={input}
                        onChange={e=>{setInput(e.target.value);e.target.style.height="auto";e.target.style.height=Math.min(e.target.scrollHeight,120)+"px";}}
                        onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send(input);}}}
                        placeholder="Ask anything, or click 🎙️ to speak…" rows={1}
                        style={{ flex:1, resize:"none", border:"none", background:"transparent", fontSize:14, lineHeight:1.5, color:"var(--color-text-primary)", outline:"none", fontFamily:"system-ui,sans-serif", minHeight:24, maxHeight:120 }}/>
                      <button onClick={()=>send(input)} disabled={loading||!input.trim()} style={{ background:input.trim()&&!loading?cur.color:"var(--color-background-secondary)", border:"none", borderRadius:8, padding:"6px 12px", color:input.trim()&&!loading?"#fff":"var(--color-text-tertiary)", cursor:input.trim()&&!loading?"pointer":"default", fontSize:16, flexShrink:0, transition:"all 0.15s" }}>↑</button>
                    </div>
                    <p style={{ margin:"6px 0 0", fontSize:11, color:"var(--color-text-tertiary)", textAlign:"center" }}>Enter to send · 🎙️ mic to speak · <button onClick={()=>setShowTC(true)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:11, color:cur.color, padding:0 }}>Browse T-Codes ↗</button></p>
                  </div>
                </div>
              </>
            )}
          </div>

          <RPanel tc={activeTc} cl={checklist} isOpen={rOpen} msgs={messages}/>
        </div>

        {showTC && <TCSrch onClose={()=>setShowTC(false)}/>}
        <VPanel open={showVoice} onClose={()=>setShowVoice(false)} onSend={send}/>
      </div>
    </AppCtx.Provider>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// ROOT ROUTER
// ═══════════════════════════════════════════════════════════════════════════════
export default function App() {
  const [screen, setScreen] = useState("init");
  const [user, setUser]     = useState(null);

  useEffect(() => {
    seedDemo();
    const sess = readSession();
    if (sess) { setUser(sess); setScreen("app"); }
    else setScreen("splash");
  }, []);

  const login = u => { setUser(u); setScreen("app"); };
  const logout= () => { clearSession(); setUser(null); setScreen("splash"); };

  if (screen === "init")    return <div style={{ height:"100vh", background:"#0F172A", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:20 }}>Loading…</div>;
  if (screen === "splash")  return <Splash go={setScreen}/>;
  if (screen === "login")   return <Login onSuccess={login} go={setScreen}/>;
  if (screen === "register")return <Register onSuccess={login} go={setScreen}/>;
  if (screen === "forgot")  return <ForgotPw go={setScreen}/>;
  if (screen === "app" && user) return <SAPApp user={user} onLogout={logout}/>;
  return <Splash go={setScreen}/>;
}

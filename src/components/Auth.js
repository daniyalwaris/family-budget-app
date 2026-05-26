import { useState } from 'react'
import { supabase } from '../supabaseClient'

export default function Auth() {
  const [mode, setMode]       = useState('login')
  const [email, setEmail]     = useState('')
  const [password, setPass]   = useState('')
  const [name, setName]       = useState('')
  const [inviteCode, setInvite] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')
  const [info, setInfo]       = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError(''); setInfo(''); setLoading(true)

    if (mode === 'register') {
      // Pass invite_code in metadata so the DB trigger can handle household linking
      const { error: signUpErr } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name,
            invite_code: inviteCode.trim().toUpperCase() || null,
          }
        }
      })

      if (signUpErr) {
        setError(signUpErr.message)
        setLoading(false)
        return
      }

      setInfo('Account created! You can now sign in.')
      setMode('login')

    } else {
      const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password })
      if (signInErr) setError(signInErr.message)
    }
    setLoading(false)
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.logo}>💰</div>
        <h1 style={styles.title}>Family Budget</h1>
        <p style={styles.sub}>Household finances, together</p>

        <div style={styles.tabs}>
          {['login','register'].map(m => (
            <button key={m} onClick={() => { setMode(m); setError(''); setInfo('') }}
              style={{ ...styles.tab, ...(mode === m ? styles.tabActive : {}) }}>
              {m === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          ))}
        </div>

        {error && <div style={styles.error}>{error}</div>}
        {info  && <div style={styles.info}>{info}</div>}

        <form onSubmit={handleSubmit} style={styles.form}>
          {mode === 'register' && (
            <label style={styles.label}>
              Your Name
              <input style={styles.input} value={name} onChange={e => setName(e.target.value)}
                placeholder="e.g. Daniyal" required />
            </label>
          )}

          <label style={styles.label}>
            Email
            <input style={styles.input} type="email" value={email}
              onChange={e => setEmail(e.target.value)} placeholder="you@email.com" required />
          </label>

          <label style={styles.label}>
            Password
            <input style={styles.input} type="password" value={password}
              onChange={e => setPass(e.target.value)} placeholder="Min 6 characters" required />
          </label>

          {mode === 'register' && (
            <label style={styles.label}>
              Household Invite Code <span style={styles.optional}>(optional)</span>
              <input style={styles.input} value={inviteCode}
                onChange={e => setInvite(e.target.value)}
                placeholder="Leave blank to create new household" />
              <span style={styles.hint}>
                Enter your husband/wife's invite code to share their budget. Leave blank for your own private budget.
              </span>
            </label>
          )}

          <button type="submit" style={styles.btn} disabled={loading}>
            {loading ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  )
}

const styles = {
  page:      { minHeight:'100vh', background:'#070d1a', display:'flex', alignItems:'center', justifyContent:'center', fontFamily:"'DM Sans',system-ui,sans-serif", padding:16 },
  card:      { background:'#0f1f38', border:'1px solid #1e3a5f', borderRadius:18, padding:'36px 32px', width:'100%', maxWidth:420, textAlign:'center' },
  logo:      { fontSize:48, marginBottom:8 },
  title:     { color:'#e2e8f0', fontSize:24, fontWeight:700, margin:'0 0 4px' },
  sub:       { color:'#475569', fontSize:13, marginBottom:24 },
  tabs:      { display:'flex', background:'#070d1a', borderRadius:10, padding:4, marginBottom:24, gap:4 },
  tab:       { flex:1, padding:'8px 0', border:'none', borderRadius:8, cursor:'pointer', fontFamily:'inherit', fontSize:13, fontWeight:600, background:'transparent', color:'#475569', transition:'all .2s' },
  tabActive: { background:'#1e3a5f', color:'#93c5fd' },
  form:      { textAlign:'left', display:'flex', flexDirection:'column', gap:16 },
  label:     { display:'flex', flexDirection:'column', gap:5, fontSize:13, fontWeight:600, color:'#94a3b8' },
  input:     { background:'#070d1a', border:'1px solid #1e3a5f', borderRadius:9, padding:'10px 14px', fontFamily:'inherit', fontSize:14, color:'#e2e8f0', outline:'none' },
  btn:       { background:'#4F46E5', color:'#fff', border:'none', borderRadius:10, padding:'12px', fontFamily:'inherit', fontSize:15, fontWeight:700, cursor:'pointer', marginTop:4 },
  error:     { background:'#2d0a0f', border:'1px solid #f43f5e44', borderRadius:8, padding:'10px 14px', color:'#f43f5e', fontSize:13, marginBottom:8, textAlign:'left' },
  info:      { background:'#071a10', border:'1px solid #10b98144', borderRadius:8, padding:'10px 14px', color:'#10b981', fontSize:13, marginBottom:8, textAlign:'left' },
  optional:  { color:'#334155', fontWeight:400 },
  hint:      { color:'#334155', fontSize:11, fontWeight:400, marginTop:2 },
}
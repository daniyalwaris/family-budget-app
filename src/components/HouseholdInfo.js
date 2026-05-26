import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'

export default function HouseholdInfo({ householdId, onSignOut }) {
  const [code, setCode]       = useState('')
  const [copied, setCopied]   = useState(false)
  const [members, setMembers] = useState([])

  useEffect(() => {
    if (!householdId) return
    supabase.from('households').select('invite_code, name').eq('id', householdId).single()
      .then(({ data }) => data && setCode(data.invite_code))

    supabase.from('household_members')
      .select('user_id')
      .eq('household_id', householdId)
      .then(async ({ data }) => {
        if (!data) return
        // Fetch profiles separately to avoid FK relationship error
        const ids = data.map(m => m.user_id)
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', ids)
        setMembers(profiles || [])
      })
  }, [householdId])

  function copy() {
    navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div style={s.wrap}>
      <div style={s.left}>
        <span style={s.label}>Household invite code:</span>
        <span style={s.code}>{code}</span>
        <button style={s.copyBtn} onClick={copy}>{copied ? '✓ Copied' : 'Copy'}</button>
        <span style={s.hint}>Share this code with your wife so she can join your household</span>
      </div>
      <div style={s.right}>
        {members.map((m, i) => (
          <span key={i} style={s.member}>
            👤 {m.full_name || m.email || 'Member'}
          </span>
        ))}
        <button style={s.signOut} onClick={onSignOut}>Sign Out</button>
      </div>
    </div>
  )
}

const s = {
  wrap:    { display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:10, padding:'8px 20px', background:'#0a1628', borderBottom:'1px solid #1e3a5f', fontSize:12 },
  left:    { display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' },
  label:   { color:'#475569' },
  code:    { background:'#1e3a5f', color:'#93c5fd', fontFamily:'monospace', padding:'3px 10px', borderRadius:6, fontWeight:700, letterSpacing:2 },
  copyBtn: { background:'transparent', border:'1px solid #1e3a5f', color:'#64748b', borderRadius:6, padding:'3px 10px', cursor:'pointer', fontFamily:'inherit', fontSize:11 },
  hint:    { color:'#334155', fontStyle:'italic' },
  right:   { display:'flex', alignItems:'center', gap:10 },
  member:  { color:'#64748b', fontSize:11 },
  signOut: { background:'transparent', border:'1px solid #1e3a5f', color:'#64748b', borderRadius:6, padding:'4px 12px', cursor:'pointer', fontFamily:'inherit', fontSize:11 },
}
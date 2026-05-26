import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import Auth from './components/Auth'
import BudgetApp from './components/BudgetApp'
import HouseholdInfo from './components/HouseholdInfo'

export default function App() {
  const [session,     setSession]     = useState(null)
  const [householdId, setHouseholdId] = useState(null)
  const [loading,     setLoading]     = useState(true)
  const [hhLoading,   setHhLoading]   = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session) loadHousehold(session.user.id)
      else setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (session) loadHousehold(session.user.id)
      else { setHouseholdId(null); setLoading(false) }
    })

    return () => subscription.unsubscribe()
  }, [])

  async function loadHousehold(userId) {
    setHhLoading(true)
    // Retry up to 5 times with delay — handles signup race condition
    for (let i = 0; i < 5; i++) {
      const { data } = await supabase
        .from('household_members')
        .select('household_id')
        .eq('user_id', userId)
        .single()

      if (data?.household_id) {
        setHouseholdId(data.household_id)
        setLoading(false)
        setHhLoading(false)
        return
      }
      // Wait 800ms before retrying
      await new Promise(r => setTimeout(r, 800))
    }
    setLoading(false)
    setHhLoading(false)
  }

  async function signOut() {
    await supabase.auth.signOut()
  }

  const Spinner = ({ message }) => (
    <div style={{minHeight:"100vh",background:"#070d1a",display:"flex",alignItems:"center",justifyContent:"center",color:"#475569",fontFamily:"system-ui",fontSize:14,flexDirection:"column",gap:12}}>
      <div style={{fontSize:32,animation:"spin 1s linear infinite"}}>⏳</div>
      <div>{message}</div>
    </div>
  )

  if (loading || hhLoading) return <Spinner message="Loading your budget…" />
  if (!session) return <Auth />

  if (!householdId) return (
    <div style={{minHeight:"100vh",background:"#070d1a",display:"flex",alignItems:"center",justifyContent:"center",color:"#f43f5e",fontFamily:"system-ui",fontSize:14,flexDirection:"column",gap:12}}>
      <div>⚠️ No household found for your account.</div>
      <div style={{fontSize:12,color:"#475569"}}>Please contact support or try signing out and back in.</div>
      <button onClick={signOut} style={{background:"#1e3a5f",color:"#93c5fd",border:"none",borderRadius:8,padding:"8px 20px",cursor:"pointer",fontFamily:"inherit",marginTop:8}}>Sign Out</button>
    </div>
  )

  return (
    <div style={{background:"#070d1a",minHeight:"100vh"}}>
      <HouseholdInfo householdId={householdId} onSignOut={signOut} />
      <BudgetApp householdId={householdId} userId={session.user.id} />
    </div>
  )
}
import { useState, useEffect, Component } from 'react'
import { supabase } from './supabaseClient'
import Auth from './components/Auth'
import BudgetApp from './components/BudgetApp'
import HouseholdInfo from './components/HouseholdInfo'


class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null } }
  static getDerivedStateFromError(error) { return { error } }
  render() {
    if (this.state.error) {
      return (
        <div style={{minHeight:'100vh',background:'#070d1a',display:'flex',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:16,padding:20,fontFamily:'system-ui',color:'#e2e8f0'}}>
          <div style={{fontSize:32}}>⚠️</div>
          <div style={{fontSize:16,fontWeight:700}}>Something went wrong</div>
          <div style={{fontSize:12,color:'#f43f5e',background:'#1a0a0f',padding:'12px 16px',borderRadius:8,maxWidth:500,wordBreak:'break-all'}}>
            {this.state.error.toString()}
          </div>
          <button onClick={()=>window.location.reload()} style={{background:'#4F46E5',color:'#fff',border:'none',borderRadius:8,padding:'8px 20px',cursor:'pointer',fontFamily:'inherit'}}>
            Reload
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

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
    <ErrorBoundary>
    <div style={{background:"#070d1a",minHeight:"100vh"}}>
      <HouseholdInfo householdId={householdId} onSignOut={signOut} />
      <BudgetApp householdId={householdId} userId={session.user.id} />
    </div>
    </ErrorBoundary>
  )
}
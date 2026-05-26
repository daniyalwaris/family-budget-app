import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { supabase } from '../supabaseClient'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts'

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"]

const CAT_META = [
  { id:"housing",       icon:"🏠", name:"Housing",              color:"#4F46E5" },
  { id:"car",           icon:"🚗", name:"Car & Transport",       color:"#0891B2" },
  { id:"subscriptions", icon:"📱", name:"Subscriptions",         color:"#7C3AED" },
  { id:"groceries",     icon:"🛒", name:"Groceries & Food",      color:"#059669" },
  { id:"utilities",     icon:"⚡", name:"Utilities",              color:"#D97706" },
  { id:"loans",         icon:"💳", name:"Loans / Installments",  color:"#DC2626" },
  { id:"entertainment", icon:"🎉", name:"Entertainment",         color:"#EC4899" },
  { id:"medical",       icon:"🏥", name:"Medical",               color:"#10B981" },
  { id:"savings",       icon:"💰", name:"Savings / Investments", color:"#6366F1" },
  { id:"social",        icon:"🤝", name:"Social Benefits (used)",color:"#8B5CF6" },
  { id:"other",         icon:"📦", name:"Other",                 color:"#64748B" },
]

const CURRENCIES = [
  { code:"SEK", label:"SEK kr",    locale:"sv-SE" },
  { code:"EUR", label:"EUR €",     locale:"de-DE" },
  { code:"PKR", label:"PKR ₨",     locale:"ur-PK" },
  { code:"USD", label:"USD $",     locale:"en-US" },
  { code:"GBP", label:"GBP £",     locale:"en-GB" },
]

function makeFmt(currencyCode) {
  const cur = CURRENCIES.find(c => c.code === currencyCode) || CURRENCIES[0]
  return n => new Intl.NumberFormat(cur.locale, {style:"currency", currency:cur.code, maximumFractionDigits:0}).format(n||0)
}
const PIE_COLORS = ["#10b981","#f43f5e"]

function NInput({ value, onChange }) {
  return (
    <input type="number" min="0" value={value||""} placeholder="0"
      onChange={e => onChange(Number(e.target.value)||0)}
      style={{width:"100%",background:"transparent",border:"none",outline:"none",
        textAlign:"right",fontFamily:"inherit",fontSize:"inherit",color:"#93c5fd"}} />
  )
}

export default function BudgetApp({ householdId, userId }) {
  const now = new Date()
  const [month, setMonth]   = useState(now.getMonth())
  const [year,  setYear]    = useState(now.getFullYear())
  const [tab,   setTab]     = useState("dashboard")
  const [incTab,setIncTab]  = useState("mine")
  const [openCat,setOpen]   = useState(null)
  const [newName,setNew]    = useState("")
  const [saving, setSaving] = useState(false)
  const [currency, setCurrency] = useState("SEK")
  const [myName, setMyName] = useState("Me")
  const [members, setMembers] = useState([]) // [{user_id, full_name}]
  const membersRef = useRef([])

  // Data state
  const [myIncome,  setMyInc]  = useState([])
  const [wifeInc,   setWifeInc]= useState([])
  const [expenses,  setExp]    = useState({})
  const [loaded,    setLoaded] = useState(false)

  // Load current user's name and household members
  useEffect(() => {
    if (!userId || !householdId) return

    // Get current user profile
    supabase.from('profiles').select('full_name').eq('id', userId).single()
      .then(({ data }) => { if (data?.full_name) setMyName(data.full_name) })

    // Get all household members
    supabase.from('household_members')
      .select('user_id')
      .eq('household_id', householdId)
      .then(async ({ data }) => {
        if (!data) return
        const ids = data.map(m => m.user_id)
        const { data: profiles } = await supabase
          .from('profiles').select('id, full_name').in('id', ids)
        setMembers(profiles || [])
        membersRef.current = profiles || []
      })
  }, [userId, householdId])

  // Figure out the OTHER member's name for labeling
  const otherMember = members.find(m => m.id !== userId)
  const otherName   = otherMember?.full_name || "Partner"

  // Income labels from current user's perspective
  // Stamp owner ONLY on rows that truly have no owner yet (brand new rows)
  // Uses a ref to track if we already stamped, so it only happens once per session
  const stampedRef = useRef(false)
  useEffect(() => {
    if (myName === "Me" || otherName === "Partner") return
    if (stampedRef.current) return
    stampedRef.current = true
    // Only fill in missing owners - NEVER overwrite existing ones
    setMyInc(p => p.map(i => ({...i, owner: i.owner || myName})))
    setWifeInc(p => p.map(i => ({...i, owner: i.owner || otherName})))
  }, [myName, otherName]) // eslint-disable-line

  const loadData = useCallback(async () => {
    setLoaded(false)
    const period = `${year}-${String(month+1).padStart(2,'0')}`
    const { data } = await supabase
      .from('budget_data')
      .select('*')
      .eq('household_id', householdId)
      .eq('period', period)
      .single()

    if (data?.payload) {
      const p = data.payload
      // New format: incomeByUser keyed by userId
      if (p.incomeByUser) {
        const myData = p.incomeByUser[userId] || defaultMyIncome()
        // Find the other user's income (any key that isn't userId)
        const otherKey = Object.keys(p.incomeByUser).find(k => k !== userId)
        const otherData = otherKey ? p.incomeByUser[otherKey] : defaultWifeInc()
        setMyInc(myData)
        setWifeInc(otherData)
      } else {
        // Legacy fallback: old myIncome/wifeInc format
        setMyInc(p.myIncome || defaultMyIncome())
        setWifeInc(p.wifeInc || defaultWifeInc())
      }
      setExp(p.expenses || defaultExpenses())
    } else {
      setMyInc(defaultMyIncome())
      setWifeInc(defaultWifeInc())
      setExp(defaultExpenses())
    }
    setLoaded(true)
  }, [householdId, month, year])

  useEffect(() => { loadData() }, [loadData])

  useEffect(() => {
    if (!loaded) return
    const timer = setTimeout(async () => {
      setSaving(true)
      const period = `${year}-${String(month+1).padStart(2,'0')}`
      await supabase.from('budget_data').upsert({
        household_id: householdId,
        period,
        payload: { myIncome, wifeInc, expenses },
        updated_at: new Date().toISOString(),
      }, { onConflict: 'household_id,period' })
      setSaving(false)
    }, 1200)
    return () => clearTimeout(timer)
  }, [myIncome, wifeInc, expenses, month, year, householdId, loaded])

  const fmt = useMemo(() => makeFmt(currency), [currency])
  const currSymbol = useMemo(() => {
    const symbols = { SEK:"kr", EUR:"€", PKR:"Rs", USD:"$", GBP:"£" }
    return symbols[currency] || currency
  }, [currency])

  const totalMy   = useMemo(()=>myIncome.reduce((s,i)=>s+i.amount,0),[myIncome])
  const totalWife = useMemo(()=>wifeInc.reduce((s,i)=>s+i.amount,0),[wifeInc])
  const combined  = totalMy + totalWife
  const allItems  = useMemo(()=>Object.values(expenses).flat(),[expenses])
  const totalExp  = useMemo(()=>allItems.reduce((s,i)=>s+i.amount,0),[allItems])
  const totalPaid = useMemo(()=>allItems.filter(i=>i.paid).reduce((s,i)=>s+i.amount,0),[allItems])
  const totalLeft = totalExp - totalPaid
  const balance   = combined - totalExp
  const paidPct   = totalExp>0 ? Math.round(totalPaid/totalExp*100) : 0

  function updItem(catId,idx,field,val){ setExp(p=>({ ...p, [catId]: p[catId].map((it,i)=>i!==idx?it:{...it,[field]:val}) })) }
  function addItem(catId){ if(!newName.trim()) return; setExp(p=>({ ...p, [catId]: [...(p[catId]||[]), {id:Date.now(),name:newName.trim(),budget:0,amount:0,paid:false}] })); setNew("") }
  function delItem(catId,idx){ setExp(p=>({ ...p, [catId]: p[catId].filter((_,i)=>i!==idx) })) }

  const barData = CAT_META.map(c=>{
    const items = expenses[c.id]||[]
    return { name:c.icon+" "+c.name.split(" ").slice(0,2).join(" "), Budget:items.reduce((s,i)=>s+i.budget,0), Spent:items.reduce((s,i)=>s+i.amount,0) }
  }).filter(d=>d.Budget>0||d.Spent>0)

  const pieData = [{name:"Paid",value:totalPaid},{name:"Remaining",value:totalLeft}].filter(d=>d.value>0)

  if (!loaded) return (
    <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"60vh",color:"#475569",fontSize:14}}>
      Loading your budget…
    </div>
  )

  return (
    <div style={{fontFamily:"'DM Sans',system-ui,sans-serif",color:"#e2e8f0"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono&display=swap');
        *{box-sizing:border-box}
        input[type=number]::-webkit-inner-spin-button,input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none}
        input::placeholder{color:#334155}
        .row:hover{background:#0d1a30}
        .paid-btn{border:none;cursor:pointer;font-family:inherit;font-size:11px;font-weight:700;padding:4px 10px;border-radius:20px;transition:all .15s;white-space:nowrap}
        .cat-hdr{cursor:pointer;transition:background .2s;border-radius:10px}.cat-hdr:hover{background:#0d1a30}
      `}</style>

      {/* Nav */}
      <div style={{background:"#050d1f",borderBottom:"1px solid #1e3a5f",padding:"14px 20px 0"}}>
        <div style={{maxWidth:920,margin:"0 auto"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:10,marginBottom:12}}>
            <div style={{display:"flex",alignItems:"center",gap:10}}>
              <h1 style={{fontSize:20,fontWeight:700,margin:0}}>💰 Family Budget</h1>
              {saving && <span style={{fontSize:11,color:"#334155",fontStyle:"italic"}}>saving…</span>}
              {!saving && loaded && <span style={{fontSize:11,color:"#10b981"}}>✓ saved</span>}
            </div>
            <div style={{display:"flex",gap:6}}>
              <select value={month} onChange={e=>setMonth(+e.target.value)}
                style={{background:"#0f1f38",color:"#93c5fd",border:"1px solid #1e3a5f",borderRadius:8,padding:"6px 10px",fontFamily:"inherit",fontSize:12,cursor:"pointer"}}>
                {MONTHS.map((m,i)=><option key={i} value={i}>{m}</option>)}
              </select>
              <select value={year} onChange={e=>setYear(+e.target.value)}
                style={{background:"#0f1f38",color:"#93c5fd",border:"1px solid #1e3a5f",borderRadius:8,padding:"6px 10px",fontFamily:"inherit",fontSize:12,cursor:"pointer"}}>
                {[2024,2025,2026].map(y=><option key={y} value={y}>{y}</option>)}
              </select>
              <select value={currency} onChange={e=>setCurrency(e.target.value)}
                style={{background:"#0f1f38",color:"#fbbf24",border:"1px solid #1e3a5f",borderRadius:8,padding:"6px 10px",fontFamily:"inherit",fontSize:12,cursor:"pointer",fontWeight:600}}>
                {CURRENCIES.map(c=><option key={c.code} value={c.code}>{c.label}</option>)}
              </select>
            </div>
          </div>
          <div style={{display:"flex",gap:4}}>
            {[["dashboard","📊 Dashboard"],["income","💵 Income"],["expenses","💸 Expenses"],["charts","📈 Charts"]].map(([id,label])=>(
              <button key={id} onClick={()=>setTab(id)}
                style={{padding:"8px 16px",border:"none",cursor:"pointer",fontFamily:"inherit",fontSize:13,fontWeight:600,borderRadius:"8px 8px 0 0",background:tab===id?"#0f1f38":"transparent",color:tab===id?"#93c5fd":"#475569",borderBottom:tab===id?"2px solid #4F46E5":"2px solid transparent",transition:"all .2s"}}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div style={{maxWidth:920,margin:"0 auto",padding:"20px 14px",background:"#070d1a",minHeight:"calc(100vh - 140px)"}}>

        {/* DASHBOARD */}
        {tab==="dashboard"&&<>
          <div style={{background:"linear-gradient(135deg,#0a2540,#0f3460)",border:"1px solid #1e3a5f",borderRadius:14,padding:"18px 22px",marginBottom:16,display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12}}>
            <div>
              <div style={{fontSize:11,color:"#64748b",fontWeight:600,marginBottom:4,letterSpacing:1}}>COMBINED HOUSEHOLD INCOME</div>
              <div style={{fontSize:28,fontWeight:700,color:"#38bdf8",fontFamily:"'DM Mono',monospace"}}>{fmt(combined)}</div>
            </div>
            <div style={{display:"flex",gap:20,flexWrap:"wrap"}}>
              <div style={{textAlign:"right"}}>
                <div style={{fontSize:11,color:"#64748b",marginBottom:2}}>{myName}'s Income</div>
                <div style={{fontSize:16,fontWeight:700,color:"#10b981",fontFamily:"'DM Mono',monospace"}}>{fmt(totalMy)}</div>
              </div>
              <div style={{width:1,background:"#1e3a5f"}}/>
              <div style={{textAlign:"right"}}>
                <div style={{fontSize:11,color:"#64748b",marginBottom:2}}>{otherName}'s Income</div>
                <div style={{fontSize:16,fontWeight:700,color:"#a78bfa",fontFamily:"'DM Mono',monospace"}}>{fmt(totalWife)}</div>
              </div>
            </div>
          </div>

          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:10,marginBottom:16}}>
            {[
              {label:"Total Expenses",value:totalExp, bg:"#1a0a10",ac:"#f43f5e",icon:"💸"},
              {label:"Balance Left",  value:balance,  bg:balance>=0?"#071a10":"#1a0a10",ac:balance>=0?"#10b981":"#f43f5e",icon:"⚖️"},
              {label:"Paid",          value:totalPaid,bg:"#071929",ac:"#38bdf8",icon:"✅"},
              {label:"Still to Pay",  value:totalLeft,bg:"#1a1007",ac:"#fb923c",icon:"⏳"},
            ].map(k=>(
              <div key={k.label} style={{background:k.bg,border:`1px solid ${k.ac}22`,borderRadius:14,padding:"14px 16px"}}>
                <div style={{fontSize:18,marginBottom:5}}>{k.icon}</div>
                <div style={{fontSize:11,color:"#475569",marginBottom:3,fontWeight:500}}>{k.label}</div>
                <div style={{fontSize:17,fontWeight:700,color:k.ac,fontFamily:"'DM Mono',monospace"}}>{fmt(k.value)}</div>
              </div>
            ))}
          </div>

          <div style={{background:"#0f1f38",border:"1px solid #1e3a5f",borderRadius:14,padding:"16px 20px",marginBottom:16}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:8,fontSize:13}}>
              <span style={{fontWeight:600}}>Payment Progress</span>
              <span style={{color:"#38bdf8",fontWeight:700,fontFamily:"'DM Mono',monospace"}}>{paidPct}% paid</span>
            </div>
            <div style={{background:"#1e3a5f",borderRadius:99,height:12,overflow:"hidden"}}>
              <div style={{width:`${paidPct}%`,height:"100%",background:"linear-gradient(90deg,#4F46E5,#38bdf8)",borderRadius:99,transition:"width .5s"}}/>
            </div>
            <div style={{display:"flex",justifyContent:"space-between",marginTop:6,fontSize:11,color:"#475569"}}>
              <span>Paid: {fmt(totalPaid)}</span><span>Remaining: {fmt(totalLeft)}</span>
            </div>
          </div>

          <div style={{background:"#0f1f38",border:"1px solid #1e3a5f",borderRadius:14,overflow:"hidden"}}>
            <div style={{padding:"12px 18px",borderBottom:"1px solid #1e3a5f",display:"flex",justifyContent:"space-between"}}>
              <span style={{fontWeight:700,fontSize:14}}>Category Overview</span>
              <span style={{fontSize:11,color:"#475569"}}>Spent / Budget</span>
            </div>
            {CAT_META.map(cat=>{
              const items=expenses[cat.id]||[]
              const sp=items.reduce((s,i)=>s+i.amount,0)
              const bu=items.reduce((s,i)=>s+i.budget,0)
              const pa=items.filter(i=>i.paid).reduce((s,i)=>s+i.amount,0)
              const pct=bu>0?Math.min(100,Math.round(sp/bu*100)):sp>0?100:0
              if(sp===0&&bu===0) return null
              return(
                <div key={cat.id} style={{padding:"12px 18px",borderBottom:"1px solid #0a1628"}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:5,fontSize:13}}>
                    <span style={{fontWeight:600}}>{cat.icon} {cat.name}</span>
                    <span style={{color:"#64748b",fontFamily:"'DM Mono',monospace",fontSize:12}}>{fmt(sp)}{bu>0?" / "+fmt(bu):""}</span>
                  </div>
                  <div style={{background:"#0a1628",borderRadius:99,height:5,overflow:"hidden"}}>
                    <div style={{width:`${pct}%`,height:"100%",background:cat.color,borderRadius:99,transition:"width .4s"}}/>
                  </div>
                  {pa>0&&<div style={{fontSize:10,color:"#334155",marginTop:3}}>✅ {fmt(pa)} paid · ⏳ {fmt(sp-pa)} left</div>}
                </div>
              )
            })}
          </div>

          {/* ── BUDGET GUIDE 33/33/33 ── */}
          <div style={{background:"#0f1f38",border:"1px solid #1e3a5f",borderRadius:14,overflow:"hidden",marginTop:16}}>
            <div style={{padding:"12px 18px",borderBottom:"1px solid #1e3a5f",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div>
                <span style={{fontWeight:700,fontSize:14}}>📐 Budget Guide</span>
                <span style={{fontSize:11,color:"#475569",marginLeft:8}}>33 / 33 / 33 rule</span>
              </div>
              <span style={{fontSize:11,color:"#334155",fontStyle:"italic"}}>Based on combined income</span>
            </div>

            {/* Explanation */}
            <div style={{padding:"12px 18px",background:"#0a1628",borderBottom:"1px solid #1e3a5f",fontSize:12,color:"#64748b",lineHeight:1.7}}>
              Split income into 3 equal parts. <strong style={{color:"#10b981"}}>Savings is constant</strong> — always protect it first.
              The remaining 67% is your flexible spending pool: shift between essentials and lifestyle as needed each month.
            </div>

            {/* Three buckets */}
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:0}}>
              {[
                { label:"💰 Savings",      pct:0.33, color:"#10b981", bg:"#071a10", desc:"Touch this last. Always.", border:"#10b98133" },
                { label:"🏠 Essentials",   pct:0.33, color:"#38bdf8", bg:"#071929", desc:"Rent, bills, food, car.", border:"#38bdf833" },
                { label:"🎉 Lifestyle",    pct:0.34, color:"#a78bfa", bg:"#130a2a", desc:"Entertainment, clothing, fun.", border:"#a78bfa33" },
              ].map((b,i)=>(
                <div key={i} style={{padding:"16px 14px",background:b.bg,borderRight:i<2?"1px solid #1e3a5f":"none",textAlign:"center"}}>
                  <div style={{fontSize:13,fontWeight:700,color:b.color,marginBottom:4}}>{b.label}</div>
                  <div style={{fontSize:22,fontWeight:700,fontFamily:"'DM Mono',monospace",color:b.color,marginBottom:4}}>
                    {fmt(Math.round(combined * b.pct))}
                  </div>
                  <div style={{fontSize:11,color:"#475569",marginBottom:6}}>{Math.round(b.pct*100)}% of income</div>
                  <div style={{background:"#0f1f38",borderRadius:99,height:4,overflow:"hidden",marginBottom:6}}>
                    <div style={{width:`${b.pct*100}%`,height:"100%",background:b.color,borderRadius:99}}/>
                  </div>
                  <div style={{fontSize:10,color:"#334155",fontStyle:"italic"}}>{b.desc}</div>
                </div>
              ))}
            </div>

            {/* Spending pool note */}
            <div style={{padding:"12px 18px",background:"#0a1628",borderTop:"1px solid #1e3a5f",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8}}>
              <div style={{fontSize:12,color:"#64748b"}}>
                🔄 <strong style={{color:"#e2e8f0"}}>Flexible spending pool (67%):</strong> {fmt(Math.round(combined * 0.67))} — shift between Essentials & Lifestyle as needed
              </div>
              <div style={{fontSize:12}}>
                <span style={{color:totalExp <= combined*0.67 ? "#10b981" : "#f43f5e", fontWeight:700}}>
                  {totalExp <= combined*0.67 ? "✅ Within budget" : "⚠️ Over 67% limit"}
                </span>
                <span style={{color:"#334155",marginLeft:6,fontSize:11}}>
                  ({fmt(Math.round(combined*0.67 - totalExp))} {totalExp <= combined*0.67 ? "remaining" : "over"})
                </span>
              </div>
            </div>
          </div>
        </>}

        {/* INCOME */}
        {tab==="income"&&<>
          {/* Combined banner */}
          <div style={{background:"linear-gradient(135deg,#0a2540,#0f3460)",border:"1px solid #1e3a5f",borderRadius:14,padding:"16px 22px",marginBottom:16,display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12}}>
            <div>
              <div style={{fontSize:11,color:"#64748b",marginBottom:3}}>Total Household Income</div>
              <div style={{fontSize:24,fontWeight:700,color:"#38bdf8",fontFamily:"'DM Mono',monospace"}}>{fmt(combined)}</div>
            </div>
            <div style={{display:"flex",gap:20,flexWrap:"wrap"}}>
              <div style={{textAlign:"right"}}>
                <div style={{fontSize:11,color:"#64748b",marginBottom:2}}>{myName}</div>
                <div style={{fontSize:15,fontWeight:700,color:"#10b981",fontFamily:"'DM Mono',monospace"}}>{fmt(totalMy)}</div>
              </div>
              <div style={{width:1,background:"#1e3a5f"}}/>
              <div style={{textAlign:"right"}}>
                <div style={{fontSize:11,color:"#64748b",marginBottom:2}}>{otherName}</div>
                <div style={{fontSize:15,fontWeight:700,color:"#a78bfa",fontFamily:"'DM Mono',monospace"}}>{fmt(totalWife)}</div>
              </div>
            </div>
          </div>

          {/* Two tabs */}
          <div style={{display:"flex",gap:6,marginBottom:14}}>
            {[[`mine`,`💵 ${myName}`],[`wife`,`👩 ${otherName}`]].map(([id,label])=>(
              <button key={id} onClick={()=>setIncTab(id)}
                style={{padding:"8px 18px",border:`1px solid ${incTab===id?"#1e3a5f":"transparent"}`,cursor:"pointer",fontFamily:"inherit",fontSize:13,fontWeight:600,borderRadius:8,background:incTab===id?"#1e3a5f":"transparent",color:incTab===id?"#93c5fd":"#475569",transition:"all .2s"}}>
                {label}
              </button>
            ))}
          </div>

          {/* MY INCOME TAB */}
          {incTab==="mine"&&(
            <div style={{background:"#0f1f38",border:"1px solid #1e3a5f",borderRadius:14,overflow:"hidden"}}>
              <div style={{padding:"12px 18px",borderBottom:"1px solid #1e3a5f",background:"#071a10"}}>
                <span style={{fontWeight:700,color:"#10b981",fontSize:14}}>💵 {myName}'s Income</span>
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 150px 36px",gap:8,padding:"8px 18px",background:"#070d1a",borderBottom:"1px solid #1e3a5f"}}>
                {["Description","Amount",""].map((h,i)=>(
                  <div key={i} style={{fontSize:10,fontWeight:600,color:"#334155",textAlign:i===1?"right":"left"}}>{h}</div>
                ))}
              </div>
              {myIncome.map((inc,idx)=>(
                <div key={inc.id} className="row" style={{display:"grid",gridTemplateColumns:"1fr 150px 36px",gap:8,alignItems:"center",padding:"10px 18px",borderBottom:"1px solid #0a1628"}}>
                  <input value={inc.name} onChange={e=>setMyInc(p=>p.map((i,ii)=>ii!==idx?i:{...i,name:e.target.value}))}
                    style={{background:"transparent",border:"none",outline:"none",fontFamily:"inherit",fontSize:13,color:"#e2e8f0"}}/>
                  <div style={{background:"#070d1a",border:"1px solid #1e3a5f",borderRadius:8,padding:"5px 8px",display:"flex",gap:4,alignItems:"center"}}>
                    <span style={{color:"#334155",fontSize:10,flexShrink:0}}>{currSymbol}</span>
                    <NInput value={inc.amount} onChange={v=>setMyInc(p=>p.map((i,ii)=>ii!==idx?i:{...i,amount:v}))}/>
                  </div>
                  <button onClick={()=>setMyInc(p=>p.filter((_,ii)=>ii!==idx))}
                    style={{background:"#2d0a0f",border:"1px solid #f43f5e66",borderRadius:6,color:"#f43f5e",cursor:"pointer",fontSize:15,padding:"3px 8px",fontWeight:700}}
                    onMouseOver={e=>e.target.style.background="#4c0519"} onMouseOut={e=>e.target.style.background="#2d0a0f"}>×</button>
                </div>
              ))}
              {/* Add row with preset dropdown */}
              <div style={{display:"flex",gap:8,padding:"10px 18px",borderTop:"1px solid #1e3a5f",background:"#070d1a",flexWrap:"wrap"}}>
                <select id="myIncPreset"
                  style={{background:"#0f1f38",color:"#93c5fd",border:"1px solid #1e3a5f",borderRadius:8,padding:"7px 10px",fontFamily:"inherit",fontSize:12,cursor:"pointer",flexShrink:0}}
                  onChange={e=>{
                    if(e.target.value==="custom") return
                    setMyInc(p=>[...p,{id:Date.now(),name:e.target.value,amount:0}])
                    e.target.value="custom"
                  }}>
                  <option value="custom">+ Pick or type below</option>
                  <option value="Monthly Salary">Monthly Salary</option>
                  <option value="Freelance / Side Income">Freelance / Side Income</option>
                  <option value="Rental Income">Rental Income</option>
                  <option value="Business Income">Business Income</option>
                  <option value="Pension">Pension</option>
                  <option value="Other Income">Other Income</option>
                </select>
                <input id="myIncCustom" placeholder="Or type custom name…"
                  style={{flex:1,minWidth:100,background:"#0a1628",border:"1px dashed #1e3a5f",borderRadius:8,padding:"7px 10px",fontFamily:"inherit",fontSize:12,color:"#94a3b8",outline:"none"}}
                  onKeyDown={e=>{
                    if(e.key!=="Enter") return
                    const nm=e.target.value.trim(); if(!nm) return
                    setMyInc(p=>[...p,{id:Date.now(),name:nm,amount:0}])
                    e.target.value=""
                  }}/>
                <button onClick={()=>{
                    const nm=document.getElementById("myIncCustom").value.trim(); if(!nm) return
                    setMyInc(p=>[...p,{id:Date.now(),name:nm,amount:0}])
                    document.getElementById("myIncCustom").value=""
                  }}
                  style={{background:"#10b981",color:"#fff",border:"none",borderRadius:8,padding:"7px 14px",fontFamily:"inherit",fontSize:12,fontWeight:600,cursor:"pointer",flexShrink:0}}>+ Add</button>
              </div>
              <div style={{padding:"12px 18px",display:"flex",justifyContent:"space-between",background:"#071a10"}}>
                <span style={{fontWeight:700,color:"#10b981"}}>{myName}'s Total</span>
                <span style={{fontWeight:700,color:"#10b981",fontFamily:"'DM Mono',monospace",fontSize:16}}>{fmt(totalMy)}</span>
              </div>
            </div>
          )}

          {/* PARTNER INCOME TAB */}
          {incTab==="wife"&&(
            <div style={{background:"#0f1f38",border:"1px solid #1e3a5f",borderRadius:14,overflow:"hidden"}}>
              <div style={{padding:"12px 18px",borderBottom:"1px solid #1e3a5f",background:"#130a2a"}}>
                <span style={{fontWeight:700,color:"#a78bfa",fontSize:14}}>👩 {otherName}'s Income</span>
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 150px 36px",gap:8,padding:"8px 18px",background:"#070d1a",borderBottom:"1px solid #1e3a5f"}}>
                {["Description","Amount",""].map((h,i)=>(
                  <div key={i} style={{fontSize:10,fontWeight:600,color:"#334155",textAlign:i===1?"right":"left"}}>{h}</div>
                ))}
              </div>
              {wifeInc.map((inc,idx)=>(
                <div key={inc.id} className="row" style={{display:"grid",gridTemplateColumns:"1fr 150px 36px",gap:8,alignItems:"center",padding:"10px 18px",borderBottom:"1px solid #0a1628"}}>
                  <input value={inc.name} onChange={e=>setWifeInc(p=>p.map((i,ii)=>ii!==idx?i:{...i,name:e.target.value}))}
                    style={{background:"transparent",border:"none",outline:"none",fontFamily:"inherit",fontSize:13,color:"#e2e8f0"}}/>
                  <div style={{background:"#070d1a",border:"1px solid #1e3a5f",borderRadius:8,padding:"5px 8px",display:"flex",gap:4,alignItems:"center"}}>
                    <span style={{color:"#334155",fontSize:10,flexShrink:0}}>{currSymbol}</span>
                    <NInput value={inc.amount} onChange={v=>setWifeInc(p=>p.map((i,ii)=>ii!==idx?i:{...i,amount:v}))}/>
                  </div>
                  <button onClick={()=>setWifeInc(p=>p.filter((_,ii)=>ii!==idx))}
                    style={{background:"#2d0a0f",border:"1px solid #f43f5e66",borderRadius:6,color:"#f43f5e",cursor:"pointer",fontSize:15,padding:"3px 8px",fontWeight:700}}
                    onMouseOver={e=>e.target.style.background="#4c0519"} onMouseOut={e=>e.target.style.background="#2d0a0f"}>×</button>
                </div>
              ))}
              {/* Add row with preset dropdown */}
              <div style={{display:"flex",gap:8,padding:"10px 18px",borderTop:"1px solid #1e3a5f",background:"#070d1a",flexWrap:"wrap"}}>
                <select id="wifeIncPreset"
                  style={{background:"#0f1f38",color:"#a78bfa",border:"1px solid #1e3a5f",borderRadius:8,padding:"7px 10px",fontFamily:"inherit",fontSize:12,cursor:"pointer",flexShrink:0}}
                  onChange={e=>{
                    if(e.target.value==="custom") return
                    setWifeInc(p=>[...p,{id:Date.now(),name:e.target.value,amount:0}])
                    e.target.value="custom"
                  }}>
                  <option value="custom">+ Pick or type below</option>
                  <option value="Monthly Salary">Monthly Salary</option>
                  <option value="Barnbidrag (Child Benefit)">Barnbidrag (Child Benefit)</option>
                  <option value="Child Support">Child Support</option>
                  <option value="Housing Benefit (Bostadsbidrag)">Housing Benefit</option>
                  <option value="Social Benefit">Social Benefit</option>
                  <option value="Freelance / Side Income">Freelance / Side Income</option>
                  <option value="Pension">Pension</option>
                  <option value="Other Income">Other Income</option>
                </select>
                <input id="wifeIncCustom" placeholder="Or type custom name…"
                  style={{flex:1,minWidth:100,background:"#0a1628",border:"1px dashed #1e3a5f",borderRadius:8,padding:"7px 10px",fontFamily:"inherit",fontSize:12,color:"#94a3b8",outline:"none"}}
                  onKeyDown={e=>{
                    if(e.key!=="Enter") return
                    const nm=e.target.value.trim(); if(!nm) return
                    setWifeInc(p=>[...p,{id:Date.now(),name:nm,amount:0}])
                    e.target.value=""
                  }}/>
                <button onClick={()=>{
                    const nm=document.getElementById("wifeIncCustom").value.trim(); if(!nm) return
                    setWifeInc(p=>[...p,{id:Date.now(),name:nm,amount:0}])
                    document.getElementById("wifeIncCustom").value=""
                  }}
                  style={{background:"#a78bfa",color:"#fff",border:"none",borderRadius:8,padding:"7px 14px",fontFamily:"inherit",fontSize:12,fontWeight:600,cursor:"pointer",flexShrink:0}}>+ Add</button>
              </div>
              <div style={{padding:"12px 18px",display:"flex",justifyContent:"space-between",background:"#130a2a"}}>
                <span style={{fontWeight:700,color:"#a78bfa"}}>{otherName}'s Total</span>
                <span style={{fontWeight:700,color:"#a78bfa",fontFamily:"'DM Mono',monospace",fontSize:16}}>{fmt(totalWife)}</span>
              </div>
            </div>
          )}
        </>}

        {/* EXPENSES */}
        {tab==="expenses"&&<>
          {CAT_META.map(cat=>{
            const items=expenses[cat.id]||[]
            const sp=items.reduce((s,i)=>s+i.amount,0)
            const pa=items.filter(i=>i.paid).reduce((s,i)=>s+i.amount,0)
            const open=openCat===cat.id
            return(
              <div key={cat.id} style={{background:"#0f1f38",border:"1px solid #1e3a5f",borderRadius:14,marginBottom:10,overflow:"hidden"}}>
                <div className="cat-hdr" onClick={()=>setOpen(open?null:cat.id)}
                  style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"13px 18px",background:open?"#0d1a30":"transparent"}}>
                  <div style={{display:"flex",alignItems:"center",gap:8}}>
                    <span style={{fontSize:17}}>{cat.icon}</span>
                    <span style={{fontWeight:700,fontSize:13}}>{cat.name}</span>
                    <span style={{fontSize:10,padding:"2px 7px",borderRadius:99,background:`${cat.color}20`,color:cat.color,fontWeight:600}}>{items.length}</span>
                  </div>
                  <div style={{display:"flex",alignItems:"center",gap:14}}>
                    <div style={{textAlign:"right"}}>
                      <div style={{fontSize:13,fontWeight:700,fontFamily:"'DM Mono',monospace",color:cat.color}}>{fmt(sp)}</div>
                      {pa>0&&<div style={{fontSize:10,color:"#334155"}}>✅{fmt(pa)} · ⏳{fmt(sp-pa)}</div>}
                    </div>
                    <span style={{color:"#334155",transform:open?"rotate(180deg)":"none",transition:"transform .2s",display:"inline-block"}}>▾</span>
                  </div>
                </div>
                {open&&<>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 120px 120px 80px 28px",gap:6,padding:"7px 18px",background:"#070d1a",borderTop:"1px solid #1e3a5f"}}>
                    {["Item","Budget (kr)","Amount (kr)","Paid?",""].map((h,i)=>(
                      <div key={i} style={{fontSize:10,fontWeight:600,color:"#334155",textAlign:i>0?"right":"left"}}>{h}</div>
                    ))}
                  </div>
                  {items.map((it,idx)=>(
                    <div key={it.id||idx} className="row" style={{display:"grid",gridTemplateColumns:"1fr 120px 120px 80px 28px",gap:6,alignItems:"center",padding:"9px 18px",borderTop:"1px solid #0a1628"}}>
                      <input value={it.name} onChange={e=>updItem(cat.id,idx,"name",e.target.value)}
                        style={{background:"transparent",border:"none",outline:"none",fontFamily:"inherit",fontSize:13,color:"#cbd5e1"}}/>
                      <div style={{background:"#070d1a",border:"1px solid #1e3a5f",borderRadius:6,padding:"4px 7px",display:"flex",gap:3,alignItems:"center"}}>
                        <span style={{color:"#1e3a5f",fontSize:10}}>{currSymbol}</span>
                        <NInput value={it.budget} onChange={v=>updItem(cat.id,idx,"budget",v)}/>
                      </div>
                      <div style={{background:"#070d1a",border:"1px solid #1e3a5f",borderRadius:6,padding:"4px 7px",display:"flex",gap:3,alignItems:"center"}}>
                        <span style={{color:"#1e3a5f",fontSize:10}}>{currSymbol}</span>
                        <NInput value={it.amount} onChange={v=>updItem(cat.id,idx,"amount",v)}/>
                      </div>
                      <button className="paid-btn" onClick={()=>updItem(cat.id,idx,"paid",!it.paid)}
                        style={{background:it.paid?"#052e16":"#2d0a0f",color:it.paid?"#10b981":"#f43f5e",border:`1px solid ${it.paid?"#10b981":"#f43f5e"}44`}}>
                        {it.paid?"✓ Paid":"Unpaid"}
                      </button>
                      <button onClick={()=>delItem(cat.id,idx)} title="Remove item" style={{background:"#2d0a0f",border:"1px solid #f43f5e44",borderRadius:6,color:"#f43f5e",cursor:"pointer",fontSize:14,padding:"2px 7px",fontWeight:700,lineHeight:1,transition:"all .15s"}} onMouseOver={e=>e.target.style.background="#4c0519"} onMouseOut={e=>e.target.style.background="#2d0a0f"}>×</button>
                    </div>
                  ))}
                  <div style={{display:"flex",gap:6,padding:"9px 18px",borderTop:"1px solid #1e3a5f",background:"#070d1a"}}>
                    <input value={newName} onChange={e=>setNew(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addItem(cat.id)}
                      placeholder="+ New item…"
                      style={{flex:1,background:"#0a1628",border:"1px dashed #1e3a5f",borderRadius:7,padding:"6px 10px",fontFamily:"inherit",fontSize:12,color:"#64748b",outline:"none"}}/>
                    <button onClick={()=>addItem(cat.id)}
                      style={{background:cat.color,color:"#fff",border:"none",borderRadius:7,padding:"6px 14px",fontFamily:"inherit",fontSize:12,fontWeight:600,cursor:"pointer"}}>Add</button>
                  </div>
                  <div style={{display:"flex",justifyContent:"space-between",padding:"9px 18px",background:`${cat.color}10`,borderTop:`1px solid ${cat.color}30`}}>
                    <span style={{fontWeight:700,fontSize:12,color:cat.color}}>Subtotal</span>
                    <span style={{fontWeight:700,fontFamily:"'DM Mono',monospace",color:cat.color,fontSize:13}}>{fmt(sp)}</span>
                  </div>
                </>}
              </div>
            )
          })}
          <div style={{background:"#1a0a10",border:"1px solid #f43f5e33",borderRadius:14,padding:"14px 20px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <span style={{fontWeight:700,fontSize:15,color:"#f43f5e"}}>💸 Total Expenses</span>
            <div style={{textAlign:"right"}}>
              <div style={{fontWeight:700,fontSize:18,fontFamily:"'DM Mono',monospace",color:"#f43f5e"}}>{fmt(totalExp)}</div>
              <div style={{fontSize:11,color:"#475569",marginTop:2}}>Paid {fmt(totalPaid)} · Left {fmt(totalLeft)}</div>
            </div>
          </div>
        </>}

        {/* CHARTS */}
        {tab==="charts"&&<>
          <div style={{background:"#0f1f38",border:"1px solid #1e3a5f",borderRadius:14,padding:"20px",marginBottom:16}}>
            <div style={{fontWeight:700,fontSize:15,marginBottom:4}}>🥧 Paid vs Remaining</div>
            <div style={{fontSize:11,color:"#475569",marginBottom:16}}>How much of this month's expenses have been paid?</div>
            {pieData.length>0?(
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" outerRadius={90} dataKey="value" label={({name,percent})=>`${name} ${(percent*100).toFixed(0)}%`} labelLine={false}>
                    {pieData.map((_,i)=><Cell key={i} fill={PIE_COLORS[i]}/>)}
                  </Pie>
                  <Tooltip formatter={v=>fmt(v)} contentStyle={{background:"#0f1f38",border:"1px solid #1e3a5f",borderRadius:8}}/>
                  <Legend/>
                </PieChart>
              </ResponsiveContainer>
            ):<div style={{textAlign:"center",color:"#334155",padding:40}}>Enter expenses to see chart</div>}
          </div>

          <div style={{background:"#0f1f38",border:"1px solid #1e3a5f",borderRadius:14,padding:"20px",marginBottom:16}}>
            <div style={{fontWeight:700,fontSize:15,marginBottom:4}}>📊 Budget vs Spent by Category</div>
            {barData.length>0?(
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={barData} margin={{top:5,right:10,left:10,bottom:60}}>
                  <XAxis dataKey="name" tick={{fontSize:10,fill:"#475569"}} angle={-40} textAnchor="end" interval={0}/>
                  <YAxis tick={{fontSize:10,fill:"#475569"}} tickFormatter={v=>v>=1000?Math.round(v/1000)+"k":v}/>
                  <Tooltip formatter={v=>fmt(v)} contentStyle={{background:"#0f1f38",border:"1px solid #1e3a5f",borderRadius:8,fontSize:12}}/>
                  <Legend wrapperStyle={{fontSize:12}}/>
                  <Bar dataKey="Budget" fill="#1e3a5f" radius={[4,4,0,0]}/>
                  <Bar dataKey="Spent"  fill="#f43f5e" radius={[4,4,0,0]}/>
                </BarChart>
              </ResponsiveContainer>
            ):<div style={{textAlign:"center",color:"#334155",padding:40}}>Enter budget & expenses to see chart</div>}
          </div>

          <div style={{background:"#0f1f38",border:"1px solid #1e3a5f",borderRadius:14,padding:"20px"}}>
            <div style={{fontWeight:700,fontSize:15,marginBottom:4}}>👨‍👩 Income Split</div>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={[{name:`${myName}'s Income`,value:totalMy},{name:`${otherName}'s Income`,value:totalWife}].filter(d=>d.value>0)}
                  cx="50%" cy="50%" outerRadius={70} dataKey="value"
                  label={({name,percent})=>`${name} ${(percent*100).toFixed(0)}%`} labelLine={false}>
                  <Cell fill="#10b981"/><Cell fill="#a78bfa"/>
                </Pie>
                <Tooltip formatter={v=>fmt(v)} contentStyle={{background:"#0f1f38",border:"1px solid #1e3a5f",borderRadius:8}}/>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </>}
      </div>
    </div>
  )
}

function defaultMyIncome() {
  return [{id:1,name:"Monthly Salary",amount:0},{id:2,name:"Side / Freelance Income",amount:0}]
}
function defaultWifeInc() {
  return [
    {id:1,name:"Barnbidrag (Child Benefit)",amount:1250},
    {id:2,name:"Child Support",amount:0},
    {id:3,name:"Housing Benefit (Bostadsbidrag)",amount:0},
    {id:4,name:"Social Benefit",amount:0},
  ]
}
function defaultExpenses() {
  return {
    housing:       [{id:1,name:"Rent / Mortgage",budget:0,amount:0,paid:false},{id:2,name:"Home Insurance",budget:0,amount:0,paid:false}],
    car:           [{id:1,name:"Car Loan / Lease",budget:0,amount:0,paid:false},{id:2,name:"Fuel",budget:0,amount:0,paid:false}],
    subscriptions: [{id:1,name:"Netflix/Streaming",budget:0,amount:0,paid:false},{id:2,name:"Phone Plan",budget:0,amount:0,paid:false}],
    groceries:     [{id:1,name:"Groceries",budget:0,amount:0,paid:false},{id:2,name:"Restaurants",budget:0,amount:0,paid:false}],
    utilities:     [{id:1,name:"Electricity",budget:0,amount:0,paid:false},{id:2,name:"Internet",budget:0,amount:0,paid:false}],
    loans:         [{id:1,name:"Personal Loan",budget:0,amount:0,paid:false},{id:2,name:"Credit Card",budget:0,amount:0,paid:false}],
    entertainment: [{id:1,name:"Going Out",budget:0,amount:0,paid:false},{id:2,name:"Hobbies",budget:0,amount:0,paid:false}],
    medical:       [{id:1,name:"Doctor / Dentist",budget:0,amount:0,paid:false},{id:2,name:"Pharmacy",budget:0,amount:0,paid:false}],
    savings:       [{id:1,name:"Monthly Savings",budget:0,amount:0,paid:false},{id:2,name:"Investments",budget:0,amount:0,paid:false}],
    social:        [{id:1,name:"Allocated from Benefits",budget:0,amount:0,paid:false}],
    other:         [{id:1,name:"Clothing",budget:0,amount:0,paid:false},{id:2,name:"Miscellaneous",budget:0,amount:0,paid:false}],
  }
}
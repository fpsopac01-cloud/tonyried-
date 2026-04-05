import { useState, useEffect, useCallback } from "react";

// ── Config ──────────────────────────────────────────────────────────────────
// Remplace par ta clé Outscraper (gratuit sur outscraper.com — 500 leads/mois offerts)
const OUTSCRAPER_API_KEY = import.meta.env.VITE_OUTSCRAPER_API_KEY || "";

const COLUMNS = [
  { id: "to_call",     label: "À Appeler",     color: "#3b82f6", icon: "📞" },
  { id: "to_recall",   label: "À Rappeler",    color: "#f59e0b", icon: "🔄" },
  { id: "meeting",     label: "RDV Pris",      color: "#8b5cf6", icon: "📅" },
  { id: "proposal",    label: "Proposition",   color: "#06b6d4", icon: "📄" },
  { id: "closed_won",  label: "Closé ✓",       color: "#10b981", icon: "🏆" },
  { id: "closed_lost", label: "Perdu ✗",       color: "#ef4444", icon: "❌" },
];

const STORAGE_KEY = "crm_detailing_leads";

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}
function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}
function formatDateTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

// ── Toast ────────────────────────────────────────────────────────────────────
function Toast({ message, type, onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 3200); return () => clearTimeout(t); }, [onClose]);
  return (
    <div style={{
      position:"fixed", bottom:24, right:24, zIndex:9999,
      background: type==="error" ? "#ef4444" : "#10b981",
      color:"#fff", padding:"12px 20px", borderRadius:8,
      fontFamily:"'DM Mono',monospace", fontSize:13,
      boxShadow:"0 8px 32px rgba(0,0,0,.4)", animation:"slideUp .3s ease"
    }}>{message}</div>
  );
}

// ── Note Editor Modal ─────────────────────────────────────────────────────────
function NoteEditor({ lead, onSave, onClose }) {
  const [note, setNote]           = useState(lead.note || "");
  const [callbackDate, setDate]   = useState(lead.callbackDate || "");
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.75)", zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center" }}>
      <div style={{ background:"#141414", border:"1px solid #2a2a2a", borderRadius:12, padding:28, width:480, maxWidth:"90vw", fontFamily:"'DM Mono',monospace" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
          <div>
            <div style={{ color:"#fff", fontWeight:700, fontSize:16 }}>{lead.name}</div>
            {lead.phone && <div style={{ color:"#666", fontSize:12, marginTop:2 }}>{lead.phone}</div>}
          </div>
          <button onClick={onClose} style={{ background:"none", border:"none", color:"#666", cursor:"pointer", fontSize:20 }}>✕</button>
        </div>
        <div style={{ marginBottom:16 }}>
          <label style={{ color:"#888", fontSize:11, display:"block", marginBottom:6, textTransform:"uppercase", letterSpacing:1 }}>Notes personnalisées</label>
          <textarea value={note} onChange={e=>setNote(e.target.value)} placeholder="Budget, objections, intérêt, contexte..." rows={5}
            style={{ width:"100%", background:"#1e1e1e", border:"1px solid #2a2a2a", borderRadius:8, color:"#e0e0e0", padding:"10px 12px", fontFamily:"'DM Mono',monospace", fontSize:13, resize:"vertical", outline:"none", boxSizing:"border-box" }} />
        </div>
        <div style={{ marginBottom:20 }}>
          <label style={{ color:"#888", fontSize:11, display:"block", marginBottom:6, textTransform:"uppercase", letterSpacing:1 }}>Date de rappel</label>
          <input type="datetime-local" value={callbackDate} onChange={e=>setDate(e.target.value)}
            style={{ background:"#1e1e1e", border:"1px solid #2a2a2a", borderRadius:8, color:"#e0e0e0", padding:"10px 12px", fontFamily:"'DM Mono',monospace", fontSize:13, outline:"none", width:"100%", boxSizing:"border-box" }} />
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
          <button onClick={onClose} style={{ background:"#1e1e1e", border:"1px solid #2a2a2a", borderRadius:8, color:"#888", padding:"10px 0", cursor:"pointer", fontFamily:"'DM Mono',monospace", fontSize:13 }}>Annuler</button>
          <button onClick={()=>{ onSave({ note, callbackDate }); onClose(); }} style={{ background:"#3b82f6", border:"none", borderRadius:8, color:"#fff", padding:"10px 0", cursor:"pointer", fontFamily:"'DM Mono',monospace", fontSize:13, fontWeight:700 }}>Sauvegarder</button>
        </div>
      </div>
    </div>
  );
}

// ── Lead Card ─────────────────────────────────────────────────────────────────
function LeadCard({ lead, onMove, onEdit, onDelete, columns }) {
  const [showMenu, setShowMenu] = useState(false);
  const isOverdue = lead.callbackDate && new Date(lead.callbackDate) < new Date()
    && lead.status !== "closed_won" && lead.status !== "closed_lost";

  return (
    <div
      style={{ background:"#1a1a1a", border:`1px solid ${isOverdue?"#ef4444":"#242424"}`, borderRadius:10, padding:"14px 14px 12px", marginBottom:10, position:"relative", transition:"border-color .2s", boxShadow: isOverdue?"0 0 0 1px rgba(239,68,68,.2)":"none" }}
      onMouseEnter={e=>e.currentTarget.style.borderColor=isOverdue?"#ef4444":"#3a3a3a"}
      onMouseLeave={e=>e.currentTarget.style.borderColor=isOverdue?"#ef4444":"#242424"}
    >
      {isOverdue && <div style={{ fontSize:10, color:"#ef4444", marginBottom:6, fontFamily:"'DM Mono',monospace", letterSpacing:.5 }}>⚠ RAPPEL EN RETARD</div>}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ color:"#f0f0f0", fontWeight:600, fontSize:14, fontFamily:"'DM Mono',monospace", marginBottom:3, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{lead.name}</div>
          {lead.phone && <a href={`tel:${lead.phone}`} style={{ color:"#3b82f6", fontSize:12, fontFamily:"'DM Mono',monospace", textDecoration:"none" }}>{lead.phone}</a>}
          {lead.address && <div style={{ color:"#555", fontSize:11, fontFamily:"'DM Mono',monospace", marginTop:3, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>📍 {lead.address}</div>}
          {lead.rating && <div style={{ color:"#f59e0b", fontSize:11, fontFamily:"'DM Mono',monospace", marginTop:2 }}>★ {lead.rating} {lead.reviews?`(${lead.reviews} avis)`:""}</div>}
        </div>
        <div style={{ position:"relative", marginLeft:8 }}>
          <button onClick={()=>setShowMenu(!showMenu)} style={{ background:"none", border:"none", color:"#555", cursor:"pointer", fontSize:18, padding:"0 4px", lineHeight:1 }}>⋯</button>
          {showMenu && (
            <div style={{ position:"absolute", right:0, top:"100%", zIndex:100, background:"#1e1e1e", border:"1px solid #2a2a2a", borderRadius:8, overflow:"hidden", minWidth:160, boxShadow:"0 8px 24px rgba(0,0,0,.5)" }} onMouseLeave={()=>setShowMenu(false)}>
              <div style={{ padding:"6px 8px", borderBottom:"1px solid #2a2a2a" }}>
                <div style={{ color:"#555", fontSize:10, fontFamily:"'DM Mono',monospace", textTransform:"uppercase", letterSpacing:1, padding:"2px 4px" }}>Déplacer vers</div>
                {columns.filter(c=>c.id!==lead.status).map(col=>(
                  <button key={col.id} onClick={()=>{ onMove(lead.id,col.id); setShowMenu(false); }}
                    style={{ display:"flex", alignItems:"center", gap:8, width:"100%", background:"none", border:"none", color:"#ccc", cursor:"pointer", padding:"7px 8px", fontSize:12, fontFamily:"'DM Mono',monospace", textAlign:"left", borderRadius:4 }}
                    onMouseEnter={e=>e.currentTarget.style.background="#2a2a2a"}
                    onMouseLeave={e=>e.currentTarget.style.background="none"}
                  ><span>{col.icon}</span> {col.label}</button>
                ))}
              </div>
              <button onClick={()=>{ onEdit(lead); setShowMenu(false); }}
                style={{ display:"block", width:"100%", background:"none", border:"none", color:"#ccc", cursor:"pointer", padding:"8px 12px", fontSize:12, fontFamily:"'DM Mono',monospace", textAlign:"left" }}
                onMouseEnter={e=>e.currentTarget.style.background="#2a2a2a"}
                onMouseLeave={e=>e.currentTarget.style.background="none"}
              >✏ Notes & rappel</button>
              <button onClick={()=>{ onDelete(lead.id); setShowMenu(false); }}
                style={{ display:"block", width:"100%", background:"none", border:"none", color:"#ef4444", cursor:"pointer", padding:"8px 12px", fontSize:12, fontFamily:"'DM Mono',monospace", textAlign:"left" }}
                onMouseEnter={e=>e.currentTarget.style.background="#2a2a2a"}
                onMouseLeave={e=>e.currentTarget.style.background="none"}
              >🗑 Supprimer</button>
            </div>
          )}
        </div>
      </div>
      {lead.note && (
        <div style={{ marginTop:10, background:"#111", borderRadius:6, padding:"8px 10px", color:"#777", fontSize:11, fontFamily:"'DM Mono',monospace", borderLeft:"2px solid #2a2a2a", lineHeight:1.5 }}>
          {lead.note.length>80 ? lead.note.slice(0,80)+"..." : lead.note}
        </div>
      )}
      <div style={{ display:"flex", justifyContent:"space-between", marginTop:10, borderTop:"1px solid #1e1e1e", paddingTop:8 }}>
        <div style={{ color:"#3a3a3a", fontSize:10, fontFamily:"'DM Mono',monospace" }}>Ajouté {formatDate(lead.createdAt)}</div>
        {lead.callbackDate && <div style={{ color:isOverdue?"#ef4444":"#555", fontSize:10, fontFamily:"'DM Mono',monospace" }}>🔔 {formatDateTime(lead.callbackDate)}</div>}
      </div>
    </div>
  );
}

// ── Scraper Panel (Outscraper) ────────────────────────────────────────────────
function ScraperPanel({ onLeadsFound, setToast }) {
  const [query, setQuery]     = useState("");
  const [city, setCity]       = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [jobId, setJobId]     = useState(null);
  const [polling, setPolling] = useState(false);

  const SUGGESTIONS = ["Nettoyage automobile","Détailing auto","Lavage voiture","Carrosserie","Polish auto","Centre lavage auto","Préparation esthétique"];

  // Poll Outscraper job until done
  const pollJob = useCallback(async (id) => {
    setPolling(true);
    let attempts = 0;
    const max = 30;
    while (attempts < max) {
      await new Promise(r => setTimeout(r, 3000));
      attempts++;
      try {
        const res = await fetch(`https://api.app.outscraper.com/requests/${id}`, {
          headers: { "X-API-KEY": OUTSCRAPER_API_KEY }
        });
        const data = await res.json();
        if (data.status === "Success" || data.status === "success") {
          const places = data.data?.[0] || [];
          const mapped = places.map(p => ({
            id: generateId(),
            name: p.name || "—",
            phone: p.phone || p.phone_1 || "",
            address: p.full_address || p.address || "",
            rating: p.rating ? parseFloat(p.rating) : null,
            reviews: p.reviews || p.reviews_count || null,
            website: p.site || p.website || "",
            status: "to_call",
            createdAt: new Date().toISOString(),
            note: "", callbackDate: "", lastContact: null,
            source: "Outscraper"
          }));
          setResults(mapped);
          setToast({ message: `${mapped.length} résultats trouvés`, type: "success" });
          setLoading(false);
          setPolling(false);
          setJobId(null);
          return;
        } else if (data.status === "error" || data.status === "Error") {
          throw new Error("Outscraper error");
        }
      } catch(e) {
        setToast({ message: "Erreur lors de la récupération des résultats", type: "error" });
        setLoading(false); setPolling(false); setJobId(null);
        return;
      }
    }
    setToast({ message: "Timeout — réessaie dans quelques secondes", type: "error" });
    setLoading(false); setPolling(false); setJobId(null);
  }, [setToast]);

  const fetchPlaces = async () => {
    if (!query || !city) return setToast({ message: "Remplis le secteur et la ville", type: "error" });
    if (!OUTSCRAPER_API_KEY) return setToast({ message: "Clé Outscraper manquante — ajoute VITE_OUTSCRAPER_API_KEY dans Vercel", type: "error" });
    setLoading(true); setResults([]); setSelected(new Set());
    try {
      const searchQuery = encodeURIComponent(`${query}, ${city}, France`);
      const res = await fetch(
        `https://api.app.outscraper.com/maps/search-v3?query=${searchQuery}&limit=50&async=true&language=fr`,
        { headers: { "X-API-KEY": OUTSCRAPER_API_KEY } }
      );
      const data = await res.json();
      if (data.id) {
        setJobId(data.id);
        setToast({ message: "Scraping en cours… (~15 sec)", type: "success" });
        pollJob(data.id);
      } else if (data.data?.[0]) {
        // sync response
        const places = data.data[0];
        const mapped = places.map(p => ({
          id: generateId(),
          name: p.name || "—",
          phone: p.phone || p.phone_1 || "",
          address: p.full_address || p.address || "",
          rating: p.rating ? parseFloat(p.rating) : null,
          reviews: p.reviews || p.reviews_count || null,
          website: p.site || "",
          status: "to_call",
          createdAt: new Date().toISOString(),
          note: "", callbackDate: "", lastContact: null,
          source: "Outscraper"
        }));
        setResults(mapped);
        setToast({ message: `${mapped.length} résultats trouvés`, type: "success" });
        setLoading(false);
      } else {
        setToast({ message: "Aucun résultat ou clé API invalide", type: "error" });
        setLoading(false);
      }
    } catch(e) {
      setToast({ message: "Erreur API Outscraper — vérifie ta clé", type: "error" });
      setLoading(false);
    }
  };

  const toggleAll = () => {
    if (selected.size === results.length) setSelected(new Set());
    else setSelected(new Set(results.map(r=>r.id)));
  };

  const addToCrm = () => {
    const toAdd = results.filter(r=>selected.has(r.id));
    if (!toAdd.length) return setToast({ message: "Sélectionne au moins un lead", type: "error" });
    onLeadsFound(toAdd);
    setResults(prev=>prev.filter(r=>!selected.has(r.id)));
    setSelected(new Set());
    setToast({ message: `${toAdd.length} lead(s) ajouté(s) au CRM`, type: "success" });
  };

  return (
    <div style={{ fontFamily:"'DM Mono',monospace" }}>
      {/* Suggestions */}
      <div style={{ marginBottom:20 }}>
        <div style={{ color:"#888", fontSize:11, textTransform:"uppercase", letterSpacing:1, marginBottom:8 }}>Suggestions rapides</div>
        <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
          {SUGGESTIONS.map(s=>(
            <button key={s} onClick={()=>setQuery(s)} style={{ background:query===s?"#3b82f6":"#1e1e1e", border:`1px solid ${query===s?"#3b82f6":"#2a2a2a"}`, borderRadius:20, color:query===s?"#fff":"#888", padding:"5px 12px", fontSize:11, cursor:"pointer", transition:"all .15s", fontFamily:"'DM Mono',monospace" }}>{s}</button>
          ))}
        </div>
      </div>

      {/* Inputs */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:12 }}>
        <div>
          <label style={{ color:"#666", fontSize:11, display:"block", marginBottom:5, textTransform:"uppercase", letterSpacing:1 }}>Secteur / Activité</label>
          <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ex: Détailing auto"
            style={{ width:"100%", background:"#1e1e1e", border:"1px solid #2a2a2a", borderRadius:8, color:"#e0e0e0", padding:"10px 12px", fontFamily:"'DM Mono',monospace", fontSize:13, outline:"none", boxSizing:"border-box" }} />
        </div>
        <div>
          <label style={{ color:"#666", fontSize:11, display:"block", marginBottom:5, textTransform:"uppercase", letterSpacing:1 }}>Ville</label>
          <input value={city} onChange={e=>setCity(e.target.value)} placeholder="ex: Lyon, Paris, Strasbourg"
            onKeyDown={e=>e.key==="Enter"&&fetchPlaces()}
            style={{ width:"100%", background:"#1e1e1e", border:"1px solid #2a2a2a", borderRadius:8, color:"#e0e0e0", padding:"10px 12px", fontFamily:"'DM Mono',monospace", fontSize:13, outline:"none", boxSizing:"border-box" }} />
        </div>
      </div>

      <button onClick={fetchPlaces} disabled={loading} style={{ width:"100%", background:loading?"#1e1e1e":"#3b82f6", border:"none", borderRadius:8, color:loading?"#555":"#fff", padding:"12px 0", fontFamily:"'DM Mono',monospace", fontSize:14, fontWeight:700, cursor:loading?"not-allowed":"pointer", marginBottom:20, transition:"background .2s" }}>
        {polling ? "⏳ Scraping en cours (~15 sec)…" : loading ? "⏳ Envoi de la requête…" : "🔍 Scraper Google Maps"}
      </button>

      {results.length > 0 && (
        <>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
            <div style={{ color:"#888", fontSize:12 }}>{results.length} résultats · {selected.size} sélectionnés</div>
            <div style={{ display:"flex", gap:8 }}>
              <button onClick={toggleAll} style={{ background:"#1e1e1e", border:"1px solid #2a2a2a", borderRadius:6, color:"#888", padding:"5px 12px", fontSize:11, cursor:"pointer", fontFamily:"'DM Mono',monospace" }}>
                {selected.size===results.length?"Tout décocher":"Tout cocher"}
              </button>
              <button onClick={addToCrm} style={{ background:"#10b981", border:"none", borderRadius:6, color:"#fff", padding:"5px 12px", fontSize:11, cursor:"pointer", fontFamily:"'DM Mono',monospace", fontWeight:700 }}>
                ➕ Ajouter au CRM
              </button>
            </div>
          </div>
          <div style={{ maxHeight:420, overflowY:"auto", display:"flex", flexDirection:"column", gap:8 }}>
            {results.map(r=>(
              <div key={r.id} onClick={()=>{ const s=new Set(selected); s.has(r.id)?s.delete(r.id):s.add(r.id); setSelected(s); }}
                style={{ background:selected.has(r.id)?"#0d2240":"#1a1a1a", border:`1px solid ${selected.has(r.id)?"#3b82f6":"#242424"}`, borderRadius:8, padding:"12px 14px", cursor:"pointer", transition:"all .15s", display:"grid", gridTemplateColumns:"20px 1fr auto", gap:12, alignItems:"start" }}>
                <div style={{ width:16, height:16, borderRadius:4, marginTop:2, background:selected.has(r.id)?"#3b82f6":"transparent", border:`2px solid ${selected.has(r.id)?"#3b82f6":"#333"}`, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                  {selected.has(r.id)&&<span style={{ color:"#fff", fontSize:10, lineHeight:1 }}>✓</span>}
                </div>
                <div>
                  <div style={{ color:"#f0f0f0", fontWeight:600, fontSize:13 }}>{r.name}</div>
                  {r.phone&&<div style={{ color:"#3b82f6", fontSize:12, marginTop:2 }}>{r.phone}</div>}
                  {r.address&&<div style={{ color:"#555", fontSize:11, marginTop:2 }}>{r.address}</div>}
                </div>
                {r.rating&&<div style={{ color:"#f59e0b", fontSize:12, whiteSpace:"nowrap" }}>★ {r.rating}<br/><span style={{ color:"#555", fontSize:10 }}>{r.reviews} avis</span></div>}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ── Stats Bar ─────────────────────────────────────────────────────────────────
function StatsBar({ leads }) {
  const byStatus = COLUMNS.map(c=>({ ...c, count:leads.filter(l=>l.status===c.id).length }));
  const overdue  = leads.filter(l=>l.callbackDate&&new Date(l.callbackDate)<new Date()&&l.status!=="closed_won"&&l.status!=="closed_lost").length;
  return (
    <div style={{ display:"flex", gap:12, overflowX:"auto", paddingBottom:4, fontFamily:"'DM Mono',monospace" }}>
      <div style={{ background:"#1a1a1a", border:"1px solid #242424", borderRadius:8, padding:"10px 16px", flexShrink:0, minWidth:90 }}>
        <div style={{ color:"#888", fontSize:10, textTransform:"uppercase", letterSpacing:1 }}>Total</div>
        <div style={{ color:"#fff", fontSize:22, fontWeight:700, lineHeight:1.2 }}>{leads.length}</div>
      </div>
      {byStatus.map(s=>(
        <div key={s.id} style={{ background:"#1a1a1a", border:"1px solid #242424", borderRadius:8, padding:"10px 16px", flexShrink:0, minWidth:80 }}>
          <div style={{ color:"#555", fontSize:10 }}>{s.icon}</div>
          <div style={{ color:s.color, fontSize:20, fontWeight:700, lineHeight:1.2 }}>{s.count}</div>
          <div style={{ color:"#444", fontSize:9 }}>{s.label}</div>
        </div>
      ))}
      {overdue>0&&(
        <div style={{ background:"#1a1a1a", border:"1px solid #ef4444", borderRadius:8, padding:"10px 16px", flexShrink:0, minWidth:80 }}>
          <div style={{ color:"#ef4444", fontSize:10, textTransform:"uppercase", letterSpacing:1 }}>Retard</div>
          <div style={{ color:"#ef4444", fontSize:20, fontWeight:700, lineHeight:1.2 }}>{overdue}</div>
          <div style={{ color:"#ef4444", fontSize:9, opacity:.7 }}>rappels</div>
        </div>
      )}
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [leads, setLeads]           = useState(()=>{ try{ return JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]"); }catch{ return []; } });
  const [view, setView]             = useState("pipeline");
  const [editingLead, setEditing]   = useState(null);
  const [toast, setToast]           = useState(null);
  const [search, setSearch]         = useState("");

  useEffect(()=>{ localStorage.setItem(STORAGE_KEY, JSON.stringify(leads)); }, [leads]);

  const addLeads = useCallback((newLeads)=>{
    setLeads(prev=>{ const ex=new Set(prev.map(l=>l.phone+l.name)); return [...prev, ...newLeads.filter(l=>!ex.has(l.phone+l.name))]; });
  },[]);

  const moveLead   = (id,status) => setLeads(prev=>prev.map(l=>l.id===id?{...l,status,lastContact:new Date().toISOString()}:l));
  const updateLead = (id,upd)    => setLeads(prev=>prev.map(l=>l.id===id?{...l,...upd,lastContact:new Date().toISOString()}:l));
  const deleteLead = (id)        => { setLeads(prev=>prev.filter(l=>l.id!==id)); setToast({message:"Lead supprimé",type:"success"}); };

  const filtered = search.trim()
    ? leads.filter(l=>l.name.toLowerCase().includes(search.toLowerCase())||l.phone?.includes(search)||l.address?.toLowerCase().includes(search.toLowerCase()))
    : leads;

  return (
    <div style={{ minHeight:"100vh", background:"#0a0a0a", color:"#e0e0e0", fontFamily:"'DM Mono',monospace" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Syne:wght@700;800&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        ::-webkit-scrollbar{width:4px;height:4px;}
        ::-webkit-scrollbar-track{background:#111;}
        ::-webkit-scrollbar-thumb{background:#2a2a2a;border-radius:2px;}
        @keyframes slideUp{from{transform:translateY(20px);opacity:0}to{transform:translateY(0);opacity:1}}
      `}</style>

      {/* Header */}
      <div style={{ borderBottom:"1px solid #1a1a1a", padding:"14px 24px", display:"flex", justifyContent:"space-between", alignItems:"center", background:"#0d0d0d", position:"sticky", top:0, zIndex:50 }}>
        <div style={{ display:"flex", alignItems:"center", gap:16 }}>
          <div>
            <div style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:18, color:"#fff", letterSpacing:-.5 }}>🚗 DetailCRM</div>
            <div style={{ color:"#444", fontSize:10, letterSpacing:2, marginTop:1 }}>PROSPECTION AUTO</div>
          </div>
          <div style={{ display:"flex", gap:4 }}>
            {[{id:"pipeline",label:"Pipeline"},{id:"scraper",label:"Scraper Maps"}].map(tab=>(
              <button key={tab.id} onClick={()=>setView(tab.id)} style={{ background:view===tab.id?"#1e1e1e":"none", border:`1px solid ${view===tab.id?"#2a2a2a":"transparent"}`, borderRadius:8, color:view===tab.id?"#fff":"#555", padding:"6px 14px", fontSize:12, cursor:"pointer", fontFamily:"'DM Mono',monospace", transition:"all .15s" }}>{tab.label}</button>
            ))}
          </div>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher…"
            style={{ background:"#1a1a1a", border:"1px solid #242424", borderRadius:8, color:"#ccc", padding:"7px 12px", fontSize:12, outline:"none", fontFamily:"'DM Mono',monospace", width:200 }} />
          <div style={{ color:"#444", fontSize:11 }}>{leads.length} leads</div>
        </div>
      </div>

      {/* Stats */}
      <div style={{ padding:"16px 24px 0" }}><StatsBar leads={leads}/></div>

      {/* Content */}
      <div style={{ padding:"20px 24px" }}>
        {view==="scraper" ? (
          <div style={{ background:"#111", border:"1px solid #1a1a1a", borderRadius:12, padding:24, maxWidth:720 }}>
            <div style={{ marginBottom:20 }}>
              <div style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:18, color:"#fff", marginBottom:4 }}>Scraper Google Maps</div>
              <div style={{ color:"#555", fontSize:12 }}>Powered by Outscraper · 500 leads gratuits/mois · Zéro CB requis</div>
              {!OUTSCRAPER_API_KEY && (
                <div style={{ marginTop:10, padding:"10px 14px", background:"#1a0808", border:"1px solid #3a1a1a", borderRadius:8, color:"#f87171", fontSize:12, lineHeight:1.6 }}>
                  ⚠ Clé Outscraper manquante.<br/>
                  1. Crée un compte gratuit sur <strong>outscraper.com</strong><br/>
                  2. Copie ta clé API<br/>
                  3. Dans Vercel → Settings → Environment Variables → ajoute <code style={{ background:"#1e0a0a", padding:"1px 4px", borderRadius:3 }}>VITE_OUTSCRAPER_API_KEY</code>
                </div>
              )}
            </div>
            <ScraperPanel onLeadsFound={addLeads} setToast={setToast}/>
          </div>
        ) : (
          <div style={{ display:"flex", gap:14, overflowX:"auto", paddingBottom:16, alignItems:"flex-start" }}>
            {COLUMNS.map(col=>{
              const colLeads=filtered.filter(l=>l.status===col.id);
              return (
                <div key={col.id} style={{ minWidth:240, width:240, flexShrink:0 }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12, padding:"8px 10px", background:"#111", borderRadius:8, border:"1px solid #1a1a1a" }}>
                    <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                      <span style={{ fontSize:14 }}>{col.icon}</span>
                      <span style={{ color:"#ccc", fontSize:12, fontWeight:500 }}>{col.label}</span>
                    </div>
                    <span style={{ background:col.color+"22", color:col.color, borderRadius:20, padding:"1px 8px", fontSize:11, fontWeight:700 }}>{colLeads.length}</span>
                  </div>
                  <div style={{ minHeight:60 }}>
                    {colLeads.map(lead=>(
                      <LeadCard key={lead.id} lead={lead} columns={COLUMNS} onMove={moveLead} onEdit={setEditing} onDelete={deleteLead}/>
                    ))}
                    {colLeads.length===0&&<div style={{ border:"1px dashed #1e1e1e", borderRadius:10, padding:"20px 10px", textAlign:"center", color:"#2a2a2a", fontSize:11 }}>vide</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {editingLead&&<NoteEditor lead={editingLead} onSave={upd=>updateLead(editingLead.id,upd)} onClose={()=>setEditing(null)}/>}
      {toast&&<Toast message={toast.message} type={toast.type} onClose={()=>setToast(null)}/>}
    </div>
  );
}

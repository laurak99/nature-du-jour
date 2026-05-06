"use client";

import { useState, useEffect } from "react";

const ALL_TAGS = [
  { id: "champignons", label: "🍄 Champignons" },
  { id: "foraging",    label: "🌿 Foraging" },
  { id: "oiseaux",     label: "🦅 Oiseaux" },
  { id: "fleurs",      label: "🌸 Fleurs sauvages" },
  { id: "insectes",    label: "🦋 Insectes" },
  { id: "baies",       label: "🫐 Baies & fruits" },
  { id: "arbres",      label: "🌳 Arbres" },
  { id: "etoiles",     label: "🌌 Astro" },
  { id: "traces",      label: "🐾 Traces & pistes" },
  { id: "herbes",      label: "🌱 Herbes aromatiques" },
];

const ACTIVITIES = [
  { id: "champignons", tags: ["champignons"], label: "🍄 Champignons",
    conditions: { tempMin: 8, tempMax: 20, needsRecentRain: true, seasons: [8,9,10,11] } },
  { id: "foraging", tags: ["foraging","herbes"], label: "🌿 Foraging & plantes",
    conditions: { tempMin: 8, tempMax: 28, noRainToday: true, seasons: [3,4,5,6,7,8,9,10] } },
  { id: "oiseaux", tags: ["oiseaux"], label: "🦅 Observation d'oiseaux",
    conditions: { tempMin: 0, tempMax: 30, noRainToday: true, seasons: [1,2,3,4,5,6,7,8,9,10,11,12] } },
  { id: "fleurs", tags: ["fleurs"], label: "🌸 Fleurs sauvages",
    conditions: { tempMin: 12, tempMax: 28, noRainToday: true, seasons: [3,4,5,6] } },
  { id: "insectes", tags: ["insectes"], label: "🦋 Insectes & papillons",
    conditions: { tempMin: 18, tempMax: 35, noRainToday: true, seasons: [5,6,7,8,9] } },
  { id: "baies", tags: ["baies"], label: "🫐 Cueillette de baies",
    conditions: { tempMin: 10, tempMax: 25, seasons: [7,8,9,10] } },
  { id: "arbres", tags: ["arbres"], label: "🌳 Reconnaissance d'arbres",
    conditions: { tempMin: 5, tempMax: 30, noRainToday: true, seasons: [1,2,3,4,5,6,7,8,9,10,11,12] } },
  { id: "etoiles", tags: ["etoiles"], label: "🌌 Ciel étoilé",
    conditions: { tempMin: -10, tempMax: 30, noRainToday: true, cloudMax: 20, seasons: [1,2,3,4,5,6,7,8,9,10,11,12] } },
  { id: "traces", tags: ["traces"], label: "🐾 Traces & pistage",
    conditions: { tempMin: 0, tempMax: 25, seasons: [1,2,3,4,5,6,7,8,9,10,11,12] } },
  { id: "herbes", tags: ["herbes","foraging"], label: "🌱 Herbes aromatiques",
    conditions: { tempMin: 12, tempMax: 30, noRainToday: true, seasons: [4,5,6,7,8,9] } },
];

function scoreActivity(activity, weather, month) {
  const c = activity.conditions;
  let score = 0, reasons = [];
  if (!c.seasons.includes(month)) return { score: -1, reasons: [] };
  const temp = weather.temp;
  if (temp >= c.tempMin && temp <= c.tempMax) { score += 30; reasons.push(`Température idéale (${Math.round(temp)}°C)`); }
  else score -= 20;
  if (c.needsRecentRain && weather.recentRain > 3) { score += 40; reasons.push("Pluie récente parfaite !"); }
  else if (c.needsRecentRain) score -= 15;
  if (c.noRainToday && weather.rainToday < 1) { score += 20; reasons.push("Pas de pluie aujourd'hui ✓"); }
  else if (c.noRainToday && weather.rainToday >= 1) score -= 25;
  if (c.cloudMax !== undefined && weather.clouds <= c.cloudMax) { score += 30; reasons.push("Ciel dégagé ✨"); }
  else if (c.cloudMax !== undefined) score -= 30;
  return { score, reasons };
}

function getDetailPrompt(activityId, weather, monthName, city) {
  const t = Math.round(weather.temp);
  const base = `Réponds en 150 mots max, de façon concrète et directe. Pas d'introduction. Mois: ${monthName}, région: ${city}, température: ${t}°C, pluie récente: ${weather.recentRain}mm.`;
  const prompts = {
    champignons: `${base} Tu es mycologue. Quels champignons peut-on concrètement trouver EN CE MOMENT ? Cite 3-5 espèces précises avec leur habitat. Mentionne 1 sosie dangereux.`,
    foraging: `${base} Tu es botaniste forager. Quelles plantes sauvages comestibles peut-on récolter EN CE MOMENT ? Cite 4-5 plantes précises, où les trouver, comment les cuisiner. 1 risque de confusion à éviter.`,
    oiseaux: `${base} Tu es ornithologue. Quelles espèces d'oiseaux peut-on observer EN CE MOMENT ? Cite 4-5 espèces avec leur comportement actuel.`,
    fleurs: `${base} Tu es botaniste. Quelles fleurs sauvages sont EN FLEUR EN CE MOMENT ? Cite 4-5 espèces avec leur habitat.`,
    insectes: `${base} Tu es entomologiste. Quels insectes et papillons observer EN CE MOMENT ? Cite 4-5 espèces avec où et quand les voir.`,
    baies: `${base} Tu es cueilleur expert. Quels fruits et baies sauvages récolter EN CE MOMENT ? Cite 3-5 espèces. 1 baie toxique à ne pas confondre.`,
    arbres: `${base} Tu es dendrologue. Qu'est-ce qui est remarquable sur les arbres EN CE MOMENT ? Cite 4-5 espèces.`,
    etoiles: `${base} Tu es astronome amateur. Quels objets célestes observer CETTE NUIT depuis ${city} ? Sois très concret.`,
    traces: `${base} Tu es pisteur naturaliste. Quels animaux pister EN CE MOMENT ? Cite 4-5 espèces avec leurs traces.`,
    herbes: `${base} Tu es herboriste. Quelles herbes sauvages récolter EN CE MOMENT ? Cite 4-5 plantes avec leur usage.`,
  };
  return prompts[activityId] || `${base} Donne des informations précises sur ce qu'on peut observer ou récolter en ce moment.`;
}

async function callClaude(body) {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function fetchDetailedInfo(activity, weather, monthName, city) {
  const data = await callClaude({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 500,
    tools: [{ type: "web_search_20250305", name: "web_search" }],
    messages: [{ role: "user", content: getDetailPrompt(activity.id, weather, monthName, city) }],
  });
  return data.content?.find(b => b.type === "text")?.text || "Informations non disponibles.";
}

export default function NatureAgent() {
  const [screen, setScreen] = useState("loading");
  const [profile, setProfile] = useState({ tags: [], city: "" });
  const [tempTags, setTempTags] = useState([]);
  const [city, setCity] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [expandedCard, setExpandedCard] = useState(null);
  const [cardDetails, setCardDetails] = useState({});
  const [cardLoading, setCardLoading] = useState({});

  useEffect(() => {
    try {
      const stored = localStorage.getItem("nature-profile");
      if (stored) {
        const p = JSON.parse(stored);
        setProfile(p);
        setCity(p.city || "");
        setScreen("main");
      } else {
        setScreen("setup");
      }
    } catch {
      setScreen("setup");
    }
  }, []);

  function saveProfile(tags, cityVal) {
    const p = { tags, city: cityVal };
    setProfile(p);
    setCity(cityVal);
    try { localStorage.setItem("nature-profile", JSON.stringify(p)); } catch {}
    setScreen("main");
    setEditingProfile(false);
  }

  function toggleTag(id) {
    setTempTags(prev => prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]);
  }

  function handleCardClick(id) {
    setExpandedCard(prev => prev === id ? null : id);
  }

  async function handleSubmit() {
    if (!city.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setExpandedCard(null);
    setCardDetails({});
    setCardLoading({});

    try {
      const month = new Date().getMonth() + 1;
      const monthNames = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
      const monthName = monthNames[month - 1];

      const weatherData = await callClaude({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 1000,
        tools: [{ type: "web_search_20250305", name: "web_search" }],
        messages: [{ role: "user", content: `Tu es un assistant météo. Cherche la météo actuelle à "${city}" (France) pour aujourd'hui ${monthName} 2026.\n\nRéponds UNIQUEMENT avec un objet JSON valide, sans backticks, sans texte autour :\n{\n  "cityName": "nom de la ville",\n  "temp": température en degrés Celsius (nombre),\n  "rainToday": précipitations aujourd'hui en mm (0 si aucune),\n  "recentRain": précipitations hier en mm (0 si aucune),\n  "clouds": couverture nuageuse en % (0-100),\n  "description": "météo courte en français",\n  "found": true\n}\nSi ville inconnue: {"found": false, "error": "Ville introuvable"}` }],
      });

      const weatherText = weatherData.content?.find(b => b.type === "text");
      if (!weatherText) throw new Error("Pas de réponse météo");
      let weather;
      try { weather = JSON.parse(weatherText.text.replace(/```json|```/g, "").trim()); }
      catch { throw new Error("Impossible de lire la météo"); }
      if (!weather.found) throw new Error(weather.error || "Ville introuvable");

      const updated = { ...profile, city };
      setProfile(updated);
      try { localStorage.setItem("nature-profile", JSON.stringify(updated)); } catch {}

      const userTags = profile.tags;
      const scored = ACTIVITIES
        .filter(a => a.tags.some(t => userTags.includes(t)))
        .map(a => ({ ...a, ...scoreActivity(a, weather, month) }))
        .filter(a => a.score > 0)
        .sort((a, b) => b.score - a.score);

      const initLoading = {};
      scored.forEach(a => { initLoading[a.id] = true; });
      setCardLoading(initLoading);
      setResult({ weather, activities: scored, month, advice: "" });
      setLoading(false);
      if (scored.length > 0) setExpandedCard(scored[0].id);

      const tagLabels = userTags.map(t => ALL_TAGS.find(x => x.id === t)?.label).filter(Boolean).join(", ");

      const advicePromise = scored.length > 0
        ? callClaude({
            model: "claude-haiku-4-5-20251001",
            max_tokens: 250,
            messages: [{ role: "user", content: `Naturaliste passionnée. Personne intéressée par : ${tagLabels}. À ${weather.cityName}, ${Math.round(weather.temp)}°C, ${weather.description}, pluie récente: ${weather.recentRain}mm. Mois: ${monthName}. Activité top: ${scored[0].label}. 2 phrases max, enthousiastes et concrètes. Tutoie-la.` }],
          }).then(d => { setResult(prev => prev ? { ...prev, advice: d.content?.[0]?.text || "" } : prev); })
            .catch(() => {})
        : Promise.resolve();

      const detailPromises = scored.map(activity =>
        fetchDetailedInfo(activity, weather, monthName, weather.cityName)
          .then(detail => {
            setCardDetails(prev => ({ ...prev, [activity.id]: detail }));
            setCardLoading(prev => ({ ...prev, [activity.id]: false }));
          })
          .catch(() => {
            setCardDetails(prev => ({ ...prev, [activity.id]: "Informations non disponibles." }));
            setCardLoading(prev => ({ ...prev, [activity.id]: false }));
          })
      );

      await Promise.all([advicePromise, ...detailPromises]);

    } catch (e) {
      setError(e.message);
      setLoading(false);
    }
  }

  const getBadge = s => {
    if (s >= 60) return { text: "Idéal", color: "#86c264" };
    if (s >= 30) return { text: "Correct", color: "#eab308" };
    return { text: "Passable", color: "#94a3b8" };
  };

  const G = {
    wrap: { minHeight: "100vh", background: "linear-gradient(160deg,#0a1a0c 0%,#152b18 50%,#0d2010 100%)", fontFamily: "Georgia,serif", color: "#e8f0e4", padding: "2rem 1rem" },
    inner: { maxWidth: 560, margin: "0 auto" },
    card: { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(134,194,100,0.2)", borderRadius: "1rem", padding: "1.5rem", marginBottom: "1.25rem" },
    label: { color: "#86c264", fontSize: "0.73rem", letterSpacing: "0.15em", display: "block", marginBottom: "0.75rem" },
    input: { width: "100%", background: "rgba(0,0,0,0.35)", border: "1px solid rgba(134,194,100,0.25)", borderRadius: "0.5rem", padding: "0.75rem 1rem", color: "#e8f0e4", fontSize: "1rem", fontFamily: "Georgia,serif", outline: "none", boxSizing: "border-box" },
    tagBtn: active => ({ background: active ? "#5a9e48" : "rgba(134,194,100,0.08)", border: `1px solid ${active ? "#5a9e48" : "rgba(134,194,100,0.25)"}`, borderRadius: "2rem", padding: "0.5rem 1rem", color: active ? "#fff" : "#7aaa6a", cursor: "pointer", fontSize: "0.88rem", transition: "all 0.15s", fontFamily: "Georgia,serif" }),
    bigBtn: ok => ({ background: ok ? "#5a9e48" : "rgba(134,194,100,0.2)", border: "none", borderRadius: "0.6rem", padding: "0.85rem 2rem", color: "#fff", fontWeight: "bold", cursor: ok ? "pointer" : "not-allowed", fontSize: "1rem", fontFamily: "Georgia,serif", width: "100%", marginTop: "0.5rem" }),
  };

  if (screen === "loading") return (
    <div style={{ ...G.wrap, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ color: "#5a8e52", fontStyle: "italic" }}>🌿 Chargement...</div>
    </div>
  );

  if (screen === "setup" || editingProfile) {
    const isEdit = editingProfile;
    return (
      <div style={G.wrap}><div style={G.inner}>
        <div style={{ textAlign: "center", marginBottom: "2rem" }}>
          <div style={{ fontSize: "2.5rem", marginBottom: "0.4rem" }}>🌿</div>
          <h1 style={{ fontSize: "1.7rem", fontWeight: "normal", fontStyle: "italic", color: "#b8d4a8", margin: 0 }}>
            {isEdit ? "Modifier mon profil" : "Bienvenue !"}
          </h1>
          <p style={{ color: "#5a8e52", fontSize: "0.82rem", marginTop: "0.4rem" }}>
            {isEdit ? "Coche ce qui t'intéresse" : "Dis-moi ce qui te passionne 🌱"}
          </p>
        </div>
        <div style={G.card}>
          <span style={G.label}>MES CENTRES D'INTÉRÊT</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>
            {ALL_TAGS.map(tag => (
              <button key={tag.id} onClick={() => toggleTag(tag.id)} style={G.tagBtn(tempTags.includes(tag.id))}>
                {tag.label}
              </button>
            ))}
          </div>
          {tempTags.length > 0 && <div style={{ marginTop: "1rem", color: "#5a8e52", fontSize: "0.78rem", fontStyle: "italic" }}>{tempTags.length} sélectionné{tempTags.length > 1 ? "s" : ""}</div>}
        </div>
        <div style={G.card}>
          <span style={G.label}>MA VILLE PAR DÉFAUT (optionnel)</span>
          <input style={G.input} placeholder="ex: Lyon, Bordeaux..." value={city} onChange={e => setCity(e.target.value)} />
        </div>
        <button style={G.bigBtn(tempTags.length > 0)} disabled={tempTags.length === 0} onClick={() => saveProfile(tempTags, city)}>
          {isEdit ? "✓ Enregistrer" : "C'est parti ! 🌿"}
        </button>
        {isEdit && (
          <button onClick={() => setEditingProfile(false)} style={{ background: "transparent", border: "1px solid rgba(134,194,100,0.2)", borderRadius: "0.6rem", padding: "0.75rem", color: "#5a8e52", cursor: "pointer", fontSize: "0.9rem", fontFamily: "Georgia,serif", width: "100%", marginTop: "0.5rem" }}>
            Annuler
          </button>
        )}
      </div></div>
    );
  }

  return (
    <div style={G.wrap}><div style={G.inner}>
      <div style={{ textAlign: "center", marginBottom: "1.75rem" }}>
        <div style={{ fontSize: "2.5rem", marginBottom: "0.3rem" }}>🌿</div>
        <h1 style={{ fontSize: "1.9rem", fontWeight: "normal", fontStyle: "italic", color: "#b8d4a8", margin: 0 }}>Nature du Jour</h1>
        <p style={{ color: "#5a8e52", fontSize: "0.78rem", letterSpacing: "0.15em", marginTop: "0.3rem" }}>QUE FAIRE DEHORS AUJOURD'HUI ?</p>
      </div>

      <div style={{ background: "rgba(134,194,100,0.05)", border: "1px solid rgba(134,194,100,0.15)", borderRadius: "0.75rem", padding: "0.7rem 1rem", marginBottom: "1.1rem", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
          {profile.tags.map(t => {
            const tag = ALL_TAGS.find(x => x.id === t);
            return tag ? <span key={t} style={{ background: "rgba(134,194,100,0.12)", border: "1px solid rgba(134,194,100,0.22)", borderRadius: "999px", padding: "0.18rem 0.6rem", fontSize: "0.75rem", color: "#9acc82" }}>{tag.label}</span> : null;
          })}
        </div>
        <button onClick={() => { setTempTags([...profile.tags]); setEditingProfile(true); }} style={{ background: "none", border: "1px solid rgba(134,194,100,0.18)", borderRadius: "0.4rem", padding: "0.28rem 0.65rem", color: "#5a8e52", cursor: "pointer", fontSize: "0.75rem", fontFamily: "Georgia,serif" }}>
          ✏️ Modifier
        </button>
      </div>

      <div style={G.card}>
        <span style={G.label}>TA VILLE</span>
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <input value={city} onChange={e => setCity(e.target.value)} onKeyDown={e => e.key === "Enter" && !loading && handleSubmit()} placeholder="Lyon, Bordeaux, Rennes..." style={{ ...G.input, flex: 1, width: "auto" }} />
          <button onClick={handleSubmit} disabled={loading} style={{ background: loading ? "rgba(134,194,100,0.2)" : "#5a9e48", border: "none", borderRadius: "0.5rem", padding: "0.75rem 1.1rem", color: loading ? "#3d6b35" : "#fff", fontWeight: "bold", cursor: loading ? "not-allowed" : "pointer", fontSize: "1.1rem", minWidth: 48 }}>
            {loading ? "⏳" : "🔍"}
          </button>
        </div>
        {loading && <div style={{ marginTop: "0.6rem", color: "#6b9e5e", fontSize: "0.8rem", fontStyle: "italic" }}>🌐 Recherche météo en cours...</div>}
      </div>

      {error && <div style={{ background: "rgba(220,50,50,0.1)", border: "1px solid rgba(220,50,50,0.3)", borderRadius: "0.75rem", padding: "1rem", marginBottom: "1rem", color: "#f87171" }}>⚠️ {error}</div>}

      {result && (
        <div>
          <div style={{ ...G.card, padding: "1rem 1.25rem", display: "flex", gap: "1.25rem", flexWrap: "wrap", marginBottom: "1rem" }}>
            <div><div style={{ color: "#5a8e52", fontSize: "0.67rem", letterSpacing: "0.1em" }}>VILLE</div><div style={{ color: "#b8d4a8" }}>{result.weather.cityName}</div></div>
            <div><div style={{ color: "#5a8e52", fontSize: "0.67rem", letterSpacing: "0.1em" }}>TEMP</div><div>{Math.round(result.weather.temp)}°C</div></div>
            <div><div style={{ color: "#5a8e52", fontSize: "0.67rem", letterSpacing: "0.1em" }}>NUAGES</div><div>{result.weather.clouds}%</div></div>
            <div><div style={{ color: "#5a8e52", fontSize: "0.67rem", letterSpacing: "0.1em" }}>PLUIE HIER</div><div>{result.weather.recentRain}mm</div></div>
            <div style={{ color: "#7aaa6a", fontSize: "0.8rem", fontStyle: "italic", flexBasis: "100%" }}>{result.weather.description}</div>
          </div>

          {result.advice ? (
            <div style={{ background: "rgba(134,194,100,0.07)", border: "1px solid rgba(134,194,100,0.22)", borderRadius: "1rem", padding: "1rem 1.2rem", marginBottom: "1rem", fontStyle: "italic", lineHeight: 1.8, color: "#c8e0bc", fontSize: "0.92rem" }}>
              ✨ {result.advice}
            </div>
          ) : (
            <div style={{ background: "rgba(134,194,100,0.04)", border: "1px solid rgba(134,194,100,0.12)", borderRadius: "1rem", padding: "0.8rem 1.2rem", marginBottom: "1rem", color: "#4a7a42", fontSize: "0.82rem", fontStyle: "italic" }}>
              ✨ Préparation de tes conseils...
            </div>
          )}

          {result.activities.length === 0 ? (
            <div style={{ textAlign: "center", color: "#5a8e52", padding: "2rem", fontStyle: "italic" }}>
              😔 Les conditions ne sont pas idéales pour tes activités aujourd'hui...
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem" }}>
              <div style={{ color: "#5a8e52", fontSize: "0.72rem", letterSpacing: "0.12em", marginBottom: "0.1rem" }}>POUR TOI AUJOURD'HUI</div>
              {result.activities.map((activity, i) => {
                const badge = getBadge(activity.score);
                const isOpen = expandedCard === activity.id;
                const isLoadingDetail = cardLoading[activity.id];
                const detail = cardDetails[activity.id];
                return (
                  <div key={activity.id} onClick={() => handleCardClick(activity.id)} style={{
                    background: isOpen ? "rgba(134,194,100,0.11)" : i === 0 ? "rgba(134,194,100,0.07)" : "rgba(255,255,255,0.03)",
                    border: `1px solid ${isOpen ? "rgba(134,194,100,0.45)" : i === 0 ? "rgba(134,194,100,0.3)" : "rgba(134,194,100,0.1)"}`,
                    borderRadius: "0.75rem", padding: "0.85rem 1.1rem", cursor: "pointer", transition: "all 0.2s",
                  }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ fontSize: i === 0 ? "1.05rem" : "0.92rem", color: i === 0 ? "#d4ebc8" : "#8aaa80" }}>{activity.label}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <span style={{ fontSize: "0.65rem", padding: "0.12rem 0.5rem", borderRadius: "999px", background: `${badge.color}18`, color: badge.color, border: `1px solid ${badge.color}33` }}>{badge.text}</span>
                        <span style={{ color: "#5a8e52", fontSize: "0.85rem", display: "inline-block", transition: "transform 0.2s", transform: isOpen ? "rotate(180deg)" : "rotate(0)" }}>▾</span>
                      </div>
                    </div>
                    {activity.reasons.length > 0 && (
                      <div style={{ fontSize: "0.77rem", color: "#6b9e5e", marginTop: "0.22rem" }}>{activity.reasons.join(" · ")}</div>
                    )}
                    {isOpen && (
                      <div style={{ marginTop: "0.85rem", paddingTop: "0.85rem", borderTop: "1px solid rgba(134,194,100,0.15)" }}>
                        {isLoadingDetail ? (
                          <div style={{ color: "#4a7a42", fontStyle: "italic", fontSize: "0.83rem" }}>🔍 Recherche de ce qu'on peut trouver en ce moment...</div>
                        ) : (
                          <div style={{ color: "#c0d8b4", fontSize: "0.84rem", lineHeight: 1.85, whiteSpace: "pre-wrap" }}>{detail}</div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div style={{ textAlign: "center", marginTop: "2rem", color: "#2d5228", fontSize: "0.7rem" }}>
        Météo en temps réel · Profil sauvegardé · Powered by Claude
      </div>
    </div></div>
  );
}
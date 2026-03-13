import React, { useEffect, useMemo, useRef, useState } from "react";
import "./App.css";

const PRAYER_ORDER = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

const CAPITAL_CITIES = [
  { city: "Rabat", country: "Morocco" },
  { city: "Madrid", country: "Spain" },
  { city: "Paris", country: "France" },
  { city: "London", country: "United Kingdom" },
  { city: "Rome", country: "Italy" },
  { city: "Berlin", country: "Germany" },
  { city: "Lisbon", country: "Portugal" },
  { city: "Washington", country: "United States" },
  { city: "Ottawa", country: "Canada" },
  { city: "Tokyo", country: "Japan" },
  { city: "Ankara", country: "Turkey" },
  { city: "Cairo", country: "Egypt" },
  { city: "Riyadh", country: "Saudi Arabia" },
  { city: "Doha", country: "Qatar" },
  { city: "Abu Dhabi", country: "United Arab Emirates" },
  { city: "Casablanca", country: "Morocco" },
];

function pad2(n) {
  return String(n).padStart(2, "0");
}

function parseTimeToDate(today, hhmm) {
  const [hh, mm] = hhmm.split(":").map(Number);
  const d = new Date(today);
  d.setHours(hh, mm, 0, 0);
  return d;
}

function formatHMS(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

function keyOf(c) {
  return `${c.city}|${c.country}`;
}

export default function App() {
  const [activeCity, setActiveCity] = useState(CAPITAL_CITIES[0]);
  const [selectedCities, setSelectedCities] = useState([CAPITAL_CITIES[0]]);
  const [timings, setTimings] = useState(null);
  const [hijri, setHijri] = useState(null);
  const [now, setNow] = useState(new Date());
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const audioRef = useRef(null);
  const [audioEnabled, setAudioEnabled] = useState(false);

  // clock
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // brig prayer time
  useEffect(() => {
    const controller = new AbortController();

    async function fetchTimings() {
      try {
        setError("");
        setStatus("Loading...");
        setTimings(null);
        setHijri(null);

        const url = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(
          activeCity.city
        )}&country=${encodeURIComponent(activeCity.country)}&method=3`;

        const res = await fetch(url, { signal: controller.signal });
        const data = await res.json();

        if (!res.ok || data?.code !== 200) {
          throw new Error(data?.data?.error || "Failed to fetch prayer times");
        }

        const raw = data.data.timings;
        const clean = {};
        for (const k of PRAYER_ORDER) {
          //  hh;mm 
          clean[k] = String(raw[k]).slice(0, 5);
        }

        setTimings(clean);
        setHijri(data.data.date?.hijri || null);
        setStatus("");
      } catch (e) {
        if (e.name === "AbortError") return;
        setError(e.message || "Error");
        setStatus("");
      }
    }

    fetchTimings();
    return () => controller.abort();
  }, [activeCity]);

  // next prayer 
  const nextPrayer = useMemo(() => {
    if (!timings) return null;

    const items = PRAYER_ORDER.map((name) => {
      const t = parseTimeToDate(now, timings[name]);
      return { name, time: t, hhmm: timings[name] };
    });

    // Find first prayer that hasn't occurred yet (strictly in the future)
    const upcoming = items.find((p) => p.time.getTime() > now.getTime());
    if (upcoming) return upcoming;

    // if all prayer passed mpve to next day 
    const fajrTomorrow = parseTimeToDate(now, timings["Fajr"]);
    fajrTomorrow.setDate(fajrTomorrow.getDate() + 1);
    return { name: "Fajr", time: fajrTomorrow, hhmm: timings["Fajr"] };
  }, [timings, now]);

  const countdownMs = useMemo(() => {
    if (!nextPrayer) return 0;
    return nextPrayer.time.getTime() - now.getTime();
  }, [nextPrayer, now]);

const lastTriggeredRef = useRef("");

useEffect(() => {
  if (!timings) return;

  // كنحسبو أوقات اليوم كـ Date
  const items = PRAYER_ORDER.map((name) => ({
    name,
    time: parseTimeToDate(now, timings[name]),
    hhmm: timings[name],
  }));

  // كنشوفو واش كاين شي صلاة داخل نافذة 65 ثانية
  const windowMs = 65000;
  const matched = items.find((p) => {
    const diff = now.getTime() - p.time.getTime(); // دابا - وقت الصلاة
    return diff >= 0 && diff < windowMs;
  });

  if (!matched) return;

  const key = `${keyOf(activeCity)}_${matched.name}_${now.toDateString()}_${matched.hhmm}`;
  if (lastTriggeredRef.current === key) return;

  lastTriggeredRef.current = key;

  setStatus(`🕌 Adhan time: ${matched.name} (${matched.hhmm})`);

  if (audioEnabled && audioRef.current) {
    audioRef.current.currentTime = 0;
    audioRef.current.play().catch(() => {
      setStatus(`🕌 Adhan time: ${matched.name} — Audio blocked, click "Enable Adhan" first`);
    });
  }
}, [now, timings, activeCity, audioEnabled]);

  // add to favoris
  function addToFavorites() {
    const exists = selectedCities.some((c) => keyOf(c) === keyOf(activeCity));
    if (!exists) setSelectedCities((prev) => [...prev, activeCity]);
  }

  function removeCity(cityObj) {
    const filtered = selectedCities.filter((c) => keyOf(c) !== keyOf(cityObj));
    setSelectedCities(filtered);

    if (keyOf(activeCity) === keyOf(cityObj)) {
      setActiveCity(filtered[0] || CAPITAL_CITIES[0]);
    }
  }

  return (
    <div className="app">
      <div className="card">
        <header className="top">
          <div>
            <h1>Adhan Timing</h1>

            <p className="muted">
              City : <b>{activeCity.city}</b> — <b>{activeCity.country}</b> • Now:{" "}
              <b>
                {pad2(now.getHours())}:{pad2(now.getMinutes())}:{pad2(now.getSeconds())}
              </b>
            </p>

            {hijri && (
              <p className="muted">
                Hijri : <b>{hijri.day}</b> <b>{hijri.month?.en}</b> <b>{hijri.year}</b>
              </p>
            )}
          </div>

          {/* let the browse ydir adan*/}
          <button
            className={`btn ${audioEnabled ? "btnOn" : ""}`}
            onClick={async () => {
              setAudioEnabled(true);

              if (!audioRef.current) return;

              try {
                // unlock autoplay by a user gesture
                const a = audioRef.current;
                const oldVol = a.volume;

                a.volume = 0;
                await a.play();
                a.pause();
                a.currentTime = 0;
                a.volume = oldVol;

                setStatus("🔓 Adhan enabled!");
              } catch {
                setStatus('🔊 Click On Enable Adhaan');
              }
            }}
            title="Some browsers require a user click before audio can play"
          >
            🔊 Enable Adhan
          </button>
        </header>

        <div className="row">
          <div className="box">
            <h3>Next Prayer</h3>
            {nextPrayer ? (
              <>
                <div className="big">
                  {nextPrayer.name} <span className="muted">({nextPrayer.hhmm})</span>
                </div>
                <div className="count">{formatHMS(countdownMs)}</div>
              </>
            ) : (
              <div className="muted">Loading...</div>
            )}
          </div>

          <div className="box">
            <div className="timingsHeader">
              <h3 style={{ margin: 0 }}>Timings</h3>

              <div className="cityControls">
                <select
                  className="select"
                  value={keyOf(activeCity)}
                  onChange={(e) => {
                    const [city, country] = e.target.value.split("|");
                    setActiveCity({ city, country });
                  }}
                >
                  {CAPITAL_CITIES.map((c) => (
                    <option key={keyOf(c)} value={keyOf(c)}>
                      {c.city} — {c.country}
                    </option>
                  ))}
                </select>

                <button className="btn" onClick={addToFavorites}>
                  + Favorite
                </button>
              </div>
            </div>

            {!timings ? (
              <div className="muted">{status || "Loading..."}</div>
            ) : (
              <div className="grid">
                {PRAYER_ORDER.map((p) => (
                  <div key={p} className="timeRow">
                    <span>{p}</span>
                    <b>{timings[p]}</b>
                  </div>
                ))}
              </div>
            )}

            {error && <p className="error">⚠️ {error}</p>}
            {status && !error && <p className="status">{status}</p>}
          </div>
        </div>

        <div className="cities">
          <h3>Favorites</h3>

          <div className="chips">
            {selectedCities.map((c) => (
              <div
                key={keyOf(c)}
                className={`chip ${keyOf(c) === keyOf(activeCity) ? "active" : ""}`}
              >
                <button className="chipBtn" onClick={() => setActiveCity(c)}>
                  {c.city}
                </button>
                {selectedCities.length > 1 && (
                  <button className="chipX" onClick={() => removeCity(c)} title="Remove">
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
            
        <audio ref={audioRef} src="/azan12.mp3" preload="auto" />
        {/* <button className="btn" onClick={() => audioRef.current?.play()}>TEST SOUND</button> */}
      </div>
    </div>
  );
}
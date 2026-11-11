// Paste the Google Apps Script Web app URL here (see apps-script/Code.gs).
const RSVP_URL = "https://script.google.com/macros/s/AKfycbzeOLy-9gTFLFk4zKkg65CI3iA6NdkjjSOd3IwyWVu8nz9cM8eCBo6IInOoktVdVdPx_w/exec";

// Ceremony: December 23, 2026, 2:00 PM Philippine time (UTC+8)
const WEDDING = new Date("2026-12-23T14:00:00+08:00");

// ---- Countdown ----
const cd = document.getElementById("countdown");
const parts = {
  d: document.getElementById("cd-d"),
  h: document.getElementById("cd-h"),
  m: document.getElementById("cd-m"),
  s: document.getElementById("cd-s"),
};

function tick() {
  const diff = WEDDING - Date.now();
  if (diff <= 0) {
    cd.classList.add("done");
    cd.textContent = diff > -864e5 ? "Today is the day!" : "Just married!";
    clearInterval(timer);
    return;
  }
  const s = Math.floor(diff / 1000);
  parts.d.textContent = Math.floor(s / 86400);
  parts.h.textContent = String(Math.floor((s % 86400) / 3600)).padStart(2, "0");
  parts.m.textContent = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  parts.s.textContent = String(s % 60).padStart(2, "0");
}
const timer = setInterval(tick, 1000);
tick();

// ---- Add to calendar (.ics) ----
const ics = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "PRODID:-//Feldene and Roli//Wedding//EN",
  "BEGIN:VEVENT",
  "UID:feldene-roli-wedding-20261223",
  "DTSTAMP:20261112T000000Z",
  "DTSTART:20261223T060000Z", // 2:00 PM PHT
  "DTEND:20261223T140000Z", // 10:00 PM PHT
  "SUMMARY:Feldene & Roli's Wedding",
  "LOCATION:St. Joseph The Holy Rosary Cathedral\\, Sindangan\\, Zamboanga del Norte",
  "DESCRIPTION:Ceremony at 2:00 PM. Reception to follow.",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");
document.getElementById("ics").href =
  "data:text/calendar;charset=utf-8," + encodeURIComponent(ics);

// ---- Nav background on scroll ----
const nav = document.getElementById("nav");
const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 40);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

// ---- Reveal on scroll ----
const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add("in");
        io.unobserve(e.target);
      }
    }
  },
  { threshold: 0.15 }
);
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

// ---- RSVP form → Google Sheet (via Apps Script) ----
const form = document.getElementById("rsvp-form");
const statusEl = document.getElementById("rsvp-status");
const submitBtn = document.getElementById("rsvp-submit");
const attendingFields = document.getElementById("rsvp-attending-fields");

form.addEventListener("change", (e) => {
  if (e.target.name === "attending") {
    attendingFields.hidden = e.target.value !== "yes";
  }
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  statusEl.textContent = "";

  const data = new FormData(form);
  const name = (data.get("name") || "").trim();
  const attending = data.get("attending");

  if (!name) {
    statusEl.textContent = "Please enter your name.";
    form.elements.name.focus();
    return;
  }
  if (!attending) {
    statusEl.textContent = "Please let us know if you can make it.";
    return;
  }
  if (!RSVP_URL) {
    statusEl.textContent = "RSVP isn't connected yet. Please check back soon.";
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Sending…";
  try {
    // URL-encoded body keeps this a "simple" request, so no CORS preflight.
    const res = await fetch(RSVP_URL, { method: "POST", body: new URLSearchParams(data) });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || "");

    form.hidden = true;
    const thanks = document.getElementById("rsvp-thanks");
    document.getElementById("rsvp-thanks-text").textContent =
      attending === "yes"
        ? "We've saved your seat. We can't wait to celebrate with you!"
        : "We'll miss you, and we're grateful you let us know.";
    thanks.hidden = false;
    thanks.focus();
  } catch (err) {
    statusEl.textContent =
      (err && err.message && !/fetch|JSON|token/i.test(err.message) && err.message) ||
      "We couldn't send your RSVP. Please check your connection and try again.";
    submitBtn.disabled = false;
    submitBtn.textContent = "Send RSVP";
  }
});

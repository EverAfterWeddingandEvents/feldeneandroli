// Paste the Google Apps Script Web app URL here (see apps-script/Code.gs).
const RSVP_URL = "https://script.google.com/macros/s/AKfycbzeOLy-9gTFLFk4zKkg65CI3iA6NdkjjSOd3IwyWVu8nz9cM8eCBo6IInOoktVdVdPx_w/exec";

// Ceremony: December 23, 2026, 2:00 PM Philippine time (UTC+8)
const WEDDING = new Date("2026-12-23T14:00:00+08:00");

// Our song. To add the music: put the mp3 in an "audio" folder and set
// file to its path, e.g. file: "audio/here-with-me.mp3".
// While file is empty the record still turns, just without sound.
const MUSIC = {
  file: "audio/here-with-me.mp3",
  title: "Here With Me",
  artist: "d4vd",
  volume: 0.7,
};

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
  "DESCRIPTION:Ceremony at 2:00 PM. Reception to follow at Aira's Complex\\, Maningol Building\\, Sindangan.",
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

// ---- Gallery lightbox ----
const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightbox-img");
const photos = [...document.querySelectorAll("#gallery-grid a")];
let photoIndex = 0;

function showPhoto(i) {
  photoIndex = (i + photos.length) % photos.length;
  lightboxImg.src = photos[photoIndex].href;
  lightboxImg.alt = photos[photoIndex].querySelector("img").alt;
}

if (lightbox && typeof lightbox.showModal === "function") {
  photos.forEach((a, i) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      showPhoto(i);
      lightbox.showModal();
    })
  );
  lightbox.addEventListener("click", (e) => {
    const action = e.target.closest("[data-lb]")?.dataset.lb;
    if (action === "prev") showPhoto(photoIndex - 1);
    else if (action === "next") showPhoto(photoIndex + 1);
    else if (action === "close" || e.target === lightbox) lightbox.close();
  });
  lightbox.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") showPhoto(photoIndex - 1);
    if (e.key === "ArrowRight") showPhoto(photoIndex + 1);
  });

  // Swipe left/right to change photo, swipe down to close.
  let touchX = 0;
  let touchY = 0;
  let swiped = false;
  lightbox.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    touchX = e.touches[0].clientX;
    touchY = e.touches[0].clientY;
  }, { passive: true });
  lightbox.addEventListener("touchend", (e) => {
    if (e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchX;
    const dy = e.changedTouches[0].clientY - touchY;
    swiped = true;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      showPhoto(photoIndex + (dx < 0 ? 1 : -1));
    } else if (dy > 90 && dy > Math.abs(dx) * 1.5) {
      lightbox.close();
    } else {
      swiped = false;
    }
  }, { passive: true });
  // A swipe that ends on the dark background shouldn't also count as a tap-to-close.
  lightbox.addEventListener("click", (e) => {
    if (swiped) { e.stopImmediatePropagation(); swiped = false; }
  }, true);
}

// ---- Falling leaves ----
const leafFall = document.getElementById("leaf-fall");
if (leafFall && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const LEAF =
    '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1C6 6 4 12 6.5 18c1 2.4 3 4 5.5 5 2.5-1 4.5-2.6 5.5-5C20 12 18 6 12 1Z"/><path d="M12 5v17" fill="none" stroke="rgba(255,255,255,.45)" stroke-width=".8" stroke-linecap="round"/></svg>';
  const tints = ["#2a8a86", "#40bfb4", "#8fd9d1", "#1f5c5c", "#b8935a"];
  const rand = (min, max) => min + Math.random() * (max - min);
  const count = window.innerWidth < 600 ? 9 : 16;

  for (let i = 0; i < count; i++) {
    const leaf = document.createElement("span");
    const dur = rand(11, 22);
    const r0 = rand(-70, 40);
    leaf.style.cssText =
      `--x:${rand(0, 100).toFixed(1)}%;` +
      `--size:${rand(12, 24).toFixed(0)}px;` +
      `--dur:${dur.toFixed(1)}s;` +
      `--delay:-${rand(0, dur).toFixed(1)}s;` + // negative delay: already mid-fall on load
      `--sway:${rand(2.2, 4.5).toFixed(1)}s;` +
      `--drift:${rand(-90, 90).toFixed(0)}px;` +
      `--r0:${r0.toFixed(0)}deg;--r1:${(r0 + rand(50, 110)).toFixed(0)}deg;` +
      `--alpha:${rand(0.35, 0.7).toFixed(2)};` +
      `--tint:${tints[i % tints.length]}`;
    leaf.innerHTML = LEAF;
    leafFall.appendChild(leaf);
  }
}

// ---- Song player ----
(function setUpMusic() {
  const box = document.getElementById("music");
  if (!box) return;
  const button = document.getElementById("music-btn");
  const hint = document.getElementById("music-hint");
  const progress = document.getElementById("music-progress");
  document.getElementById("music-title").textContent = MUSIC.title;
  document.getElementById("music-artist").textContent = MUSIC.artist;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let peekTimer = 0;
  const peek = (ms) => { // show the song's name beside the record for a moment
    box.classList.add("is-open");
    clearTimeout(peekTimer);
    peekTimer = setTimeout(() => box.classList.remove("is-open"), ms);
  };

  // No song file yet: the record simply turns, and a tap stops or starts it.
  if (!MUSIC.file) {
    let turning = !still;
    const render = () => {
      box.classList.toggle("is-playing", turning);
      hint.textContent = "Our song";
      button.setAttribute("aria-label",
        `Our song: ${MUSIC.title} by ${MUSIC.artist}. ${turning ? "Stop" : "Start"} the animation`);
    };
    button.addEventListener("click", () => {
      turning = !turning;
      box.classList.add("is-touched");
      render();
      peek(3200);
    });
    render();
    setTimeout(() => peek(4200), 1800);
    return;
  }

  const song = new Audio();
  song.preload = "none"; // nothing is downloaded until the song is played
  song.loop = true;
  song.src = MUSIC.file;
  song.volume = MUSIC.volume;

  let wanted = false;  // the guest wants music, even if it is still loading
  let audible = false; // sound is actually coming out
  let touched = false;

  const render = () => {
    box.classList.toggle("is-playing", wanted && audible);
    box.classList.toggle("is-loading", wanted && !audible);
    box.classList.toggle("is-touched", touched);
    button.setAttribute("aria-label",
      wanted ? "Pause the music" : `Play our song: ${MUSIC.title} by ${MUSIC.artist}`);
    hint.textContent = wanted ? "Now playing" : touched ? "Paused" : "Play our song";
  };
  const play = async () => {
    wanted = touched = true;
    render();
    try { await song.play(); return true; }
    catch { wanted = false; render(); return false; }
  };
  const stop = () => { wanted = false; song.pause(); render(); };

  song.addEventListener("playing", () => { audible = true; render(); });
  song.addEventListener("waiting", () => { audible = false; render(); });
  song.addEventListener("pause", () => { audible = false; wanted = false; render(); });
  song.addEventListener("timeupdate", () => {
    if (song.duration) progress.style.strokeDashoffset = (100 - (song.currentTime / song.duration) * 100).toFixed(2);
  });
  song.addEventListener("error", () => { box.hidden = true; }); // song file missing: no player

  button.addEventListener("click", () => {
    if (wanted) stop(); else play();
    peek(3200);
  });

  // The first tap or click anywhere on the page starts the song.
  const begin = async (event) => {
    if (box.contains(event.target)) { listen(false); return; } // the button takes over
    if (await play()) { listen(false); peek(4200); }
  };
  const listen = (on) => ["click", "keydown"].forEach((type) =>
    document[on ? "addEventListener" : "removeEventListener"](type, begin, true));
  listen(true);

  render();
  setTimeout(() => peek(4200), 1800);
})();

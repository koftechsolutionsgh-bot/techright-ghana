import { CONTACT, SOCIALS } from "./contactInfo";
import { WHATSAPP_NUMBER } from "./whatsapp";

/**
 * The page visitors see while the shop is closed for maintenance. One self-contained HTML string (no external files),
 * so it loads instantly even when the rest of the app is unavailable.
 */

/**
 * When the shop opens by itself (ISO time; Ghana is UTC+0). Until then visitors get the maintenance page with a
 * countdown; from this moment the store is live with no restart. Set a later time and redeploy to close it again.
 */
export const REOPEN_AT = "2026-11-05T11:00:00Z";
export const maintenanceOver = (now = Date.now()) => now >= Date.parse(REOPEN_AT);

const ICONS = {
  facebook: '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v2H7v4h3v8h4v-8h3l1-4h-4V8.5c0-.3.2-.5.5-.5z"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.2"/>',
  tiktok: '<path d="M16 3c.3 2.4 1.7 3.9 4 4v3.2a7 7 0 0 1-4-1.3V15a6 6 0 1 1-6-6v3.3a2.8 2.8 0 1 0 2.8 2.7V3z"/>',
} as const;

export function maintenancePage(): string {
  const reopen = REOPEN_AT;
  const wa = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hello TechRight Computers, I'd like to place an order.")}`;
  const socials = (Object.keys(ICONS) as (keyof typeof ICONS)[])
    .filter((k) => SOCIALS[k])
    .map((k) => `<a class="soc" href="${SOCIALS[k]}" target="_blank" rel="noopener" aria-label="${k}"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">${ICONS[k]}</svg></a>`)
    .join("");

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta name="theme-color" content="#14161c"><title>Back soon — TechRight Ghana</title>
<style>
:root{--y:#FFC107;--bg:#14161c;--ink:#f5f6f8;--mute:#aab0bd}
*{box-sizing:border-box;margin:0}
body{min-height:100vh;background:var(--bg);color:var(--ink);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;display:flex;flex-direction:column;overflow-x:hidden;position:relative}
.glow{position:fixed;border-radius:50%;filter:blur(90px);opacity:.35;pointer-events:none;animation:drift 14s ease-in-out infinite alternate}
.g1{width:480px;height:480px;background:var(--y);top:-160px;left:-120px}
.g2{width:420px;height:420px;background:#ff8a00;bottom:-140px;right:-100px;animation-delay:-6s;opacity:.25}
@keyframes drift{to{transform:translate(60px,40px) scale(1.15)}}
.fl{position:fixed;font-size:34px;opacity:.12;animation:float 9s ease-in-out infinite;pointer-events:none;user-select:none}
@keyframes float{50%{transform:translateY(-22px) rotate(6deg)}}
main{flex:1;display:flex;align-items:center;justify-content:center;padding:28px 16px;position:relative;z-index:1}
.card{width:100%;max-width:560px;text-align:center;padding:36px 24px 28px;border-radius:24px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 20px 60px rgba(0,0,0,.45);animation:rise .8s ease both}
@keyframes rise{from{opacity:0;transform:translateY(18px)}}
.logo{display:inline-block;background:var(--y);color:#14161c;font-weight:800;letter-spacing:.3px;padding:7px 14px;border-radius:10px;font-size:15px}
.lap{width:150px;margin:22px auto 6px;display:block;animation:float 6s ease-in-out infinite}
.bar{transform-box:fill-box;transform-origin:left;animation:load 3.2s ease-in-out infinite}
@keyframes load{0%{transform:scaleX(.05)}70%,100%{transform:scaleX(1)}}
h1{font-size:clamp(26px,6vw,36px);line-height:1.15;margin:10px 0 10px;font-weight:800}
h1 span{color:var(--y)}
.sub{color:var(--mute);line-height:1.6;font-size:15px;max-width:420px;margin:0 auto}
.cd{display:flex;justify-content:center;gap:10px;margin:24px 0 6px}
.cd div{min-width:68px;padding:12px 6px;border-radius:14px;background:rgba(0,0,0,.35);border:1px solid rgba(255,193,7,.25)}
.cd b{display:block;font-size:28px;color:var(--y);font-variant-numeric:tabular-nums}
.cd small{font-size:11px;color:var(--mute);text-transform:uppercase;letter-spacing:1px}
.when{font-size:13px;color:var(--mute);margin-bottom:6px}
.live{display:none;margin:22px 0 4px;font-weight:700;color:var(--y)}
.btns{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:22px 0 4px}
.btn{display:inline-flex;align-items:center;gap:8px;padding:12px 20px;border-radius:12px;font-weight:700;font-size:15px;text-decoration:none;transition:transform .15s}
.btn:hover{transform:translateY(-2px)}
.wa{background:#25D366;color:#06260f}.call{background:var(--y);color:#14161c}
.note{font-size:12.5px;color:var(--mute);margin-top:8px}
form{display:flex;gap:8px;margin:26px auto 0;max-width:420px}
input[type=email]{flex:1;min-width:0;padding:12px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.35);color:var(--ink);font-size:15px}
input[type=email]:focus{outline:2px solid var(--y);outline-offset:1px}
form button{padding:12px 16px;border:0;border-radius:12px;background:#fff;color:#14161c;font-weight:700;font-size:14px;cursor:pointer}
form button:disabled{opacity:.6}
.hp{position:absolute;left:-9999px}
.msg{min-height:20px;font-size:13px;margin-top:8px;color:var(--mute)}
.msg.ok{color:#6ee7a0}.msg.err{color:#ff8b8b}
.socs{display:flex;justify-content:center;gap:10px;margin-top:16px}
.soc{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:var(--ink);background:rgba(255,255,255,.08);transition:background .2s,color .2s}
.soc:hover{background:var(--y);color:#14161c}
.tick{position:relative;z-index:1;overflow:hidden;white-space:nowrap;border-top:1px solid rgba(255,255,255,.1);background:rgba(0,0,0,.3);padding:11px 0;font-size:13px;color:var(--mute)}
.tick div{display:inline-block;padding-left:100%;animation:scroll 28s linear infinite}
@keyframes scroll{to{transform:translateX(-100%)}}
@media (max-width:420px){.cd{gap:6px}.cd div{min-width:60px}.cd b{font-size:24px}form{flex-direction:column}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style></head><body>
<div class="glow g1"></div><div class="glow g2"></div>
<span class="fl" style="top:12%;left:8%">💻</span><span class="fl" style="top:22%;right:10%;animation-delay:-3s">🎧</span>
<span class="fl" style="bottom:20%;left:12%;animation-delay:-5s">⌨️</span><span class="fl" style="bottom:12%;right:14%;animation-delay:-2s">🖱️</span>
<main><section class="card">
<span class="logo">TechRight Ghana</span>
<svg class="lap" viewBox="0 0 160 110" role="img" aria-label="Laptop loading"><rect x="22" y="8" width="116" height="74" rx="8" fill="#232733" stroke="#FFC107" stroke-width="3"/><rect x="32" y="18" width="96" height="54" rx="3" fill="#0d0f14"/><rect x="44" y="40" width="72" height="8" rx="4" fill="#2a2f3d"/><rect class="bar" x="44" y="40" width="72" height="8" rx="4" fill="#FFC107"/><path d="M8 88h144l-10 12a6 6 0 0 1-5 3H23a6 6 0 0 1-5-3z" fill="#FFC107"/></svg>
<h1>We're upgrading your <span>tech store</span></h1>
<p class="sub">New deals, faster checkout and genuine gear are on the way. We'll be back very soon.</p>
<div class="cd" id="cd" aria-live="off"><div><b id="d">--</b><small>Days</small></div><div><b id="h">--</b><small>Hours</small></div><div><b id="m">--</b><small>Mins</small></div><div><b id="s">--</b><small>Secs</small></div></div>
<p class="when" id="when"></p>
<p class="live" id="live">We're opening now. Refresh the page!</p>
<div class="btns"><a class="btn wa" href="${wa}">💬 Order on WhatsApp</a><a class="btn call" href="tel:${CONTACT.phoneLocal}">📞 ${CONTACT.phoneDisplay}</a></div>
<p class="note">Need a laptop before we reopen? Message us and we'll sort your order.</p>
<form id="f" novalidate><input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><input type="email" id="e" placeholder="Your email" autocomplete="email" aria-label="Email address" required><button id="b" type="submit">Notify me</button></form>
<p class="msg" id="msg" role="status"></p>
${socials ? `<div class="socs">${socials}</div>` : ""}
</section></main>
<div class="tick"><div>Genuine laptops &nbsp;·&nbsp; Gaming gear &nbsp;·&nbsp; Accessories &nbsp;·&nbsp; Pay on delivery with cash or MoMo &nbsp;·&nbsp; Same-day delivery in Accra &nbsp;·&nbsp; Official warranty &nbsp;·&nbsp; Genuine laptops &nbsp;·&nbsp; Gaming gear &nbsp;·&nbsp; Accessories</div></div>
<script>
(function(){
var end=new Date(${JSON.stringify(reopen)}).getTime(),skew=${Date.now()}-Date.now(),reloading=false;
var ids=["d","h","m","s"].map(function(i){return document.getElementById(i)});
function pad(n){return n<10?"0"+n:""+n}
function tick(){
  var t=end-(Date.now()+skew);
  if(isNaN(end)){document.getElementById("cd").style.display="none";return}
  if(t<=0){document.getElementById("cd").style.display="none";document.getElementById("live").style.display="block";if(!reloading){reloading=true;setTimeout(function(){location.reload()},2500)}return}
  ids[0].textContent=pad(Math.floor(t/864e5));ids[1].textContent=pad(Math.floor(t%864e5/36e5));
  ids[2].textContent=pad(Math.floor(t%36e5/6e4));ids[3].textContent=pad(Math.floor(t%6e4/1e3));
}
if(!isNaN(end)){document.getElementById("when").textContent="Reopening "+new Date(end).toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long",year:"numeric"})}
tick();setInterval(tick,1000);
var f=document.getElementById("f"),msg=document.getElementById("msg"),b=document.getElementById("b");
f.addEventListener("submit",function(ev){
  ev.preventDefault();
  var email=document.getElementById("e").value.trim();
  if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(email)){msg.className="msg err";msg.textContent="Please enter a valid email address.";return}
  b.disabled=true;msg.className="msg";msg.textContent="Saving...";
  fetch("/api/notify-me",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:email,website:f.website.value})})
   .then(function(r){if(!r.ok)throw r.status;f.reset();msg.className="msg ok";msg.textContent="You're on the list. We'll email you when we're live!"})
   .catch(function(s){msg.className="msg err";msg.textContent=s===429?"Too many attempts. Please try again later.":"Something went wrong. Please try again."})
   .finally(function(){b.disabled=false});
});
})();
</script></body></html>`;
}

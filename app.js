import "./config.js";

const cfg = window.APP_CONFIG || {};
const ready = cfg.SUPABASE_URL?.startsWith("https://") && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_URL.includes("YOUR-PROJECT");
const db = ready ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
const $ = (s) => document.querySelector(s);
let isSignup = false, currentUser = null, isAdmin = false;

const dialog = $("#auth-dialog");
$("#auth-open").addEventListener("click", () => { $("#auth-message").textContent = ""; dialog.showModal(); });
$("#auth-close").addEventListener("click", () => dialog.close());
$("#auth-toggle").addEventListener("click", () => { isSignup = !isSignup; $("#auth-title").textContent = isSignup ? "Регистрация" : "Войти"; $("#auth-submit").textContent = isSignup ? "Создать аккаунт" : "Войти"; $("#auth-toggle").textContent = isSignup ? "Уже есть аккаунт? Войти" : "Нет аккаунта? Зарегистрироваться"; });
$("#auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!db) return message("Сначала настрой config.js и Supabase.");
  const fd = new FormData(e.currentTarget), email = fd.get("email"), password = fd.get("password");
  const result = isSignup ? await db.auth.signUp({email,password}) : await db.auth.signInWithPassword({email,password});
  if (result.error) return message(result.error.message);
  if (isSignup && !result.data.session) return message("Проверь почту и подтверди регистрацию.");
  message(isSignup ? "Аккаунт создан." : "Вход выполнен."); await refreshSession();
  if (currentUser) setTimeout(() => dialog.close(), 500);
});
$("#logout").addEventListener("click", async () => { await db?.auth.signOut(); await refreshSession(); });
function message(t){ $("#auth-message").textContent = t; }
function escapeHtml(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function refreshSession(){
  if(!db){$("#user-label").textContent="Гость · Supabase не настроен";return;}
  const {data:{user}}=await db.auth.getUser(); currentUser=user;
  $("#user-label").textContent=user?.email || "Гость";
  $("#auth-open").classList.toggle("hidden",!!user); $("#logout").classList.toggle("hidden",!user);
  isAdmin=false;
  if(user){const {data}=await db.from("profiles").select("role").eq("id",user.id).maybeSingle();isAdmin=data?.role==="admin";}
  $("#admin").classList.toggle("hidden",!isAdmin);
  await loadProfile(); await loadContent();
}
async function loadProfile(){
  if(!currentUser){$("#solved-count").textContent="—";$("#best-score").textContent="—";$("#submission-count").textContent="—";return;}
  const {data}=await db.from("profiles").select("solved_count,best_score,submission_count").eq("id",currentUser.id).maybeSingle();
  $("#solved-count").textContent=data?.solved_count ?? 0;$("#best-score").textContent=data?.best_score ?? 0;$("#submission-count").textContent=data?.submission_count ?? 0;
}
async function loadContent(){
  const [theory,contests]=await Promise.all([db.from("theory").select("id,title,category,body,created_at").order("created_at",{ascending:false}),db.from("contests").select("id,title,description,deadline").order("created_at",{ascending:false})]);
  if(!theory.error) $("#theory-list").innerHTML=theory.data.length?theory.data.map(x=>`<article class="card"><div class="tag">${escapeHtml(x.category)}</div><h3>${escapeHtml(x.title)}</h3><p>${escapeHtml(x.body).slice(0,240)}</p></article>`).join(""):'<article class="card"><h3>Пока нет материалов</h3></article>';
  if(!contests.error) $("#contest-list").innerHTML=contests.data.length?contests.data.map(x=>`<article class="card"><div class="tag">СОРЕВНОВАНИЕ</div><h3>${escapeHtml(x.title)}</h3><p>${escapeHtml(x.description)}</p><small>${x.deadline?new Date(x.deadline).toLocaleString("ru-RU"):"Без дедлайна"}</small></article>`).join(""):'<article class="card"><h3>Пока нет соревнований</h3></article>';
}
$("#theory-form").addEventListener("submit",async e=>{e.preventDefault();if(!isAdmin)return;const f=new FormData(e.currentTarget);const {error}=await db.from("theory").insert({title:f.get("title"),category:f.get("category"),body:f.get("body"),created_by:currentUser.id});if(error)return alert(error.message);e.currentTarget.reset();await loadContent();alert("Теория опубликована.");});
$("#contest-form").addEventListener("submit",async e=>{e.preventDefault();if(!isAdmin)return;const f=new FormData(e.currentTarget);const {error}=await db.from("contests").insert({title:f.get("title"),description:f.get("description"),deadline:f.get("deadline")||null,created_by:currentUser.id});if(error)return alert(error.message);e.currentTarget.reset();await loadContent();alert("Соревнование создано.");});
if(db) db.auth.onAuthStateChange(()=>refreshSession()); else {$("#user-label").textContent="Гость";$("#auth-open").addEventListener("click",()=>message("Настройте config.js и SQL Supabase."));}
refreshSession();
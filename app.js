const SUPABASE_URL = https://orqyfuwzzznjbcfuqzmc.supabase.co/rest/v1/;
const SUPABASE_ANON_KEY = sb_publishable_EknkP1L76V5e4XrzfGy_tw_9D7l-MIx;
const configured = SUPABASE_URL.startsWith("https://") && !SUPABASE_ANON_KEY.includes("PASTE_");
const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

let user = null, books = [], readingDays = [], month = new Date(), selectedDate = null;
let settings = {year_goal:30,daily_goal:30,theme:"cream"};
const $ = id => document.getElementById(id);
const themes = {
  cream:["#eee5d9","#c6ac91"], pink:["#f4e3e5","#c995a0"], sage:["#e3ebdd","#91a58a"],
  blue:["#e1eaf1","#8ca7bf"], lavender:["#ebe4f3","#a99abb"]
};
function msg(t){$("auth-status").textContent=t}
function dateKey(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`}
function applyTheme(name){settings.theme=name;let [bg,shelf]=themes[name]||themes.cream;document.documentElement.style.setProperty("--bg",bg);document.documentElement.style.setProperty("--shelf",shelf);document.querySelectorAll(".theme-choice").forEach(b=>b.classList.toggle("selected",b.dataset.theme===name))}
function switchTab(name){document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id===name));document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));if(name==="calendar")renderCalendar()}
async function loadData(){
  if(!db||!user)return;
  const [b,d,s]=await Promise.all([
    db.from("books").select("*").order("created_at",{ascending:true}),
    db.from("reading_days").select("*"),
    db.from("settings").select("*").maybeSingle()
  ]);
  if(b.error||d.error||s.error){msg("Could not load your saved data: "+(b.error||d.error||s.error).message);return}
  books=b.data||[];readingDays=d.data||[];
  if(s.data)settings={...settings,...s.data};
  applyTheme(settings.theme);$("year-goal").value=settings.year_goal;$("daily-goal").value=settings.daily_goal;
  $("daily-goal-label").textContent=settings.daily_goal+" minutes";
  renderBooks();renderStats();renderCalendar();msg("Signed in. Your reading nook is connected and saved online. ♡");
}
async function saveSettings(){if(!db||!user)return;const {error}=await db.from("settings").upsert({user_id:user.id,year_goal:settings.year_goal,daily_goal:settings.daily_goal,theme:settings.theme});if(error)msg("Save error: "+error.message)}
function renderBooks(){
  $("books").innerHTML="";$("empty-books").classList.toggle("hidden",books.length>0);
  books.forEach(book=>{
    const card=document.createElement("article");card.className="book";
    const title=document.createElement("h3");title.textContent=book.title;
    const author=document.createElement("p");author.textContent=book.author||"Unknown author";
    const status=document.createElement("select");
    ["Read","Currently Reading","Want to Read"].forEach(v=>{let o=document.createElement("option");o.value=v;o.textContent=v==="Read"?"Finished":v==="Want to Read"?"Want to read":v;o.selected=book.status===v;status.append(o)});
    status.addEventListener("change",async()=>{let {error}=await db.from("books").update({status:status.value}).eq("id",book.id);if(error){msg(error.message);return}book.status=status.value;renderStats()});
    const rating=document.createElement("p");rating.textContent=book.status==="Read"?"★".repeat(book.rating||0)+"☆".repeat(5-(book.rating||0)):"";
    const remove=document.createElement("button");remove.className="remove";remove.textContent="Remove book";remove.addEventListener("click",async()=>{if(!confirm("Remove this book from your shelf?"))return;let {error}=await db.from("books").delete().eq("id",book.id);if(error){msg(error.message);return}books=books.filter(x=>x.id!==book.id);renderBooks();renderStats()});
    card.append(title,author,status,rating,remove);$("books").append(card);
  });
}
function renderStats(){
  const finished=books.filter(b=>b.status==="Read").length;$("stat-read").textContent=finished;$("stat-days").textContent=readingDays.length;
  let count=0,d=new Date();while(readingDays.some(x=>x.read_date===dateKey(d))){count++;d.setDate(d.getDate()-1)}$("stat-streak").textContent=count+" 🔥";
  $("goal-progress").textContent=`${finished} / ${settings.year_goal}`;$("goal-bar").style.width=Math.min(100,finished/settings.year_goal*100)+"%";
}
function renderCalendar(){
  $("month-label").textContent=month.toLocaleString("en-US",{month:"long",year:"numeric"});const grid=$("calendar-grid");grid.innerHTML="";
  ["S","M","T","W","T","F","S"].forEach(x=>{let e=document.createElement("div");e.className="weekday";e.textContent=x;grid.append(e)});
  for(let i=0;i<month.getDay();i++){let e=document.createElement("div");grid.append(e)}
  const count=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();let marked=0;
  for(let n=1;n<=count;n++){let d=new Date(month.getFullYear(),month.getMonth(),n),key=dateKey(d),on=readingDays.some(x=>x.read_date===key);if(on)marked++;let b=document.createElement("button");b.className="day"+(on?" marked":"");b.textContent=n;b.setAttribute("aria-label",key+(on?", reading day":""));b.addEventListener("click",()=>toggleDay(key,on));grid.append(b)}
  $("month-count").textContent=`${marked} reading days this month`;
  $("selected-date").textContent=selectedDate?`Selected: ${selectedDate}`:"Choose a date on the calendar first.";
  $("minutes-total").textContent=selectedDate?`${(readingDays.find(x=>x.read_date===selectedDate)||{}).minutes||0} minutes logged for this day.`:"";
}
async function toggleDay(key,on){
  if(!user)return;
  if(on){const {error}=await db.from("reading_days").delete().eq("read_date",key);if(error){msg(error.message);return}readingDays=readingDays.filter(x=>x.read_date!==key)}
  else{const {data,error}=await db.from("reading_days").insert({user_id:user.id,read_date:key,minutes:0}).select().single();if(error){msg(error.message);return}readingDays.push(data)}
  selectedDate=key;renderCalendar();renderStats();
}
async function auth(action){
  if(!db){msg("First connect Supabase using the setup guide.");return}
  const email=$("email").value.trim(),password=$("password").value;
  if(!email||password.length<8){msg("Enter your email and a password with at least 8 characters.");return}
  let result=action==="signup"?await db.auth.signUp({email,password}):await db.auth.signInWithPassword({email,password});
  if(result.error){msg(result.error.message);return}
  if(action==="signup"&&!result.data.session){msg("Check your email to confirm your account, then sign in.");return}
  user=result.data.user;await loadData();$("signup").classList.add("hidden");$("login").classList.add("hidden");$("logout").classList.remove("hidden");$("auth-heading").textContent="Your reading account";$("auth-note").textContent="Your shelf and reading journal are saved to your account.";
}
$("signup").addEventListener("click",()=>auth("signup"));$("login").addEventListener("click",()=>auth("login"));
$("logout").addEventListener("click",async()=>{await db.auth.signOut();user=null;books=[];readingDays=[];renderBooks();renderStats();$("signup").classList.remove("hidden");$("login").classList.remove("hidden");$("logout").classList.add("hidden");msg("Signed out.")});
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.tab)));
$("show-add").addEventListener("click",()=>$("book-form").classList.toggle("hidden"));$("cancel-add").addEventListener("click",()=>$("book-form").classList.add("hidden"));
$("book-form").addEventListener("submit",async e=>{e.preventDefault();if(!user){msg("Sign in first to add books.");return}let item={user_id:user.id,title:$("book-title").value.trim(),author:$("book-author").value.trim()||"Unknown author",status:$("book-status").value,rating:$("book-status").value==="Read"?Number($("book-rating").value):0};let {data,error}=await db.from("books").insert(item).select().single();if(error){msg(error.message);return}books.push(data);e.target.reset();e.target.classList.add("hidden");renderBooks();renderStats()});
$("prev-month").addEventListener("click",()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);renderCalendar()});$("next-month").addEventListener("click",()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);renderCalendar()});
$("log-minutes").addEventListener("click",async()=>{if(!user||!selectedDate){msg("Sign in and choose a calendar date first.");return}let mins=Number($("minutes").value);if(!Number.isInteger(mins)||mins<1||mins>1440){msg("Enter minutes between 1 and 1440.");return}let old=readingDays.find(x=>x.read_date===selectedDate);if(!old){let {data,error}=await db.from("reading_days").insert({user_id:user.id,read_date:selectedDate,minutes:mins}).select().single();if(error){msg(error.message);return}readingDays.push(data)}else{let {error}=await db.from("reading_days").update({minutes:old.minutes+mins}).eq("read_date",selectedDate);if(error){msg(error.message);return}old.minutes+=mins}renderCalendar();renderStats();$("minutes").value=""});
$("save-goal").addEventListener("click",async()=>{settings.year_goal=Math.max(1,Math.min(500,Number($("year-goal").value)||30));await saveSettings();renderStats();msg("Yearly goal saved.")});
$("daily-goal").addEventListener("input",async e=>{settings.daily_goal=Number(e.target.value);$("daily-goal-label").textContent=settings.daily_goal+" minutes";await saveSettings()});
document.querySelectorAll(".theme-choice").forEach(b=>b.addEventListener("click",async()=>{applyTheme(b.dataset.theme);await saveSettings();msg("Theme saved.")}));
if(db){db.auth.getSession().then(async({data})=>{if(data.session){user=data.session.user;$("signup").classList.add("hidden");$("login").classList.add("hidden");$("logout").classList.remove("hidden");await loadData()}})}else{msg("Online saving is not connected yet. Follow SETUP.md to connect your private database.")}
renderBooks();renderStats();renderCalendar();

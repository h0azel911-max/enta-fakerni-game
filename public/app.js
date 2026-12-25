const socket=io();let roomCode=null,isHost=false,myId=null,lastRoom=null,guessDone=false;
const $=id=>document.getElementById(id);
function show(id){["home","lobby","game","finished"].forEach(x=>$(x).classList.toggle("hidden",x!==id))}
function msg(id,t){$(id).textContent=t}
function call(event,data){return new Promise(resolve=>socket.emit(event,data,resolve))}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("create").onclick=async()=>{const r=await call("createRoom",{name:$("name").value});if(r.ok){roomCode=r.code;isHost=true;show("lobby");$("code").textContent=roomCode;}else msg("homeMsg","حصلت مشكلة، جرّب تاني.")};
$("join").onclick=async()=>{const r=await call("joinRoom",{code:$("roomCode").value.trim(),name:$("name").value});if(r.ok){roomCode=r.code;isHost=false;show("lobby");$("code").textContent=roomCode;}else msg("homeMsg",r.error)};
$("copy").onclick=()=>navigator.clipboard?.writeText(roomCode);
$("start").onclick=async()=>{const r=await call("startGame",{code:roomCode});if(!r.ok)msg("lobbyMsg",r.error)};
$("send").onclick=async()=>{const t=$("answer").value.trim();if(!t)return msg("guessMsg","اكتب إجابتك الأول.");const r=await call("answer",{code:roomCode,text:t});if(r.ok){$("answerArea").classList.add("hidden");$("waiting").classList.remove("hidden")}};
async function vote(correct){if(guessDone)return;const r=await call("guess",{code:roomCode,correct});if(r.ok){guessDone=true;$("yesGuess").disabled=true;$("noGuess").disabled=true;msg("guessMsg",correct?"اتسجلت نقطة توقع! ⭐":"اتسجلت إجابتك، المهم إنكم اتفاجئتوا ببعض.")}}
$("yesGuess").onclick=()=>vote(true);$("noGuess").onclick=()=>vote(false);
$("challenge").onclick=async()=>{const r=await call("challenge",{code:roomCode});if(r.ok)$("challengeText").textContent=r.text};
$("next").onclick=async()=>{await call("nextQuestion",{code:roomCode})};
socket.on("connect",()=>myId=socket.id);
socket.on("notice",t=>{if(lastRoom)msg("lobbyMsg",t)});
socket.on("room",r=>{
 lastRoom=r;roomCode=r.code;
 $("players").innerHTML=r.players.map(p=>`<div class="player"><span>${escapeHtml(p.name)}</span><b>${p.score} نقطة</b></div>`).join("");
 if(r.status==="lobby"){show("lobby");$("code").textContent=r.code;$("start").disabled=!(isHost&&r.players.length===2);msg("lobbyMsg",r.players.length===2?"كلكم دخلتوا! المضيف يقدر يبدأ.":"مستنيين اللاعب التاني يدخل...");return}
 if(r.status==="finished"){show("finished");$("finalScores").innerHTML=r.players.map(p=>`<div class="player"><span>${escapeHtml(p.name)}</span><b>${p.score} نقطة</b></div>`).join("");return}
 show("game");$("progress").textContent=`السؤال ${r.index+1} من ${r.total}`;$("category").textContent=r.question.category;$("question").textContent=r.question.text;
 const mine=Object.prototype.hasOwnProperty.call(r.answers,myId);
 if(r.revealed){$("answerArea").classList.add("hidden");$("waiting").classList.add("hidden");$("reveal").classList.remove("hidden");
   $("answers").innerHTML=r.players.map(p=>`<div class="answerCard"><b>${escapeHtml(p.name)}</b>${escapeHtml(r.answers[p.id]||"—")}</div>`).join("");
   $("next").disabled=!(isHost&&r.guessCount===2);guessDone=!!r.guesses[myId];$("yesGuess").disabled=guessDone;$("noGuess").disabled=guessDone;
 }else{$("reveal").classList.add("hidden");$("answerArea").classList.toggle("hidden",mine);$("waiting").classList.toggle("hidden",!mine);$("answer").value="";$("next").disabled=true}
});

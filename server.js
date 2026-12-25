const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const fs = require("fs");
const path = require("path");
const app = express();
const server = http.createServer(app);
const io = new Server(server);
const bank = JSON.parse(fs.readFileSync(path.join(__dirname, "questions.json"), "utf8"));
const rooms = new Map();
app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_, res) => res.json({ok:true}));
function code(){ return Math.random().toString(36).slice(2,6).toUpperCase(); }
function publicRoom(r){
  return {code:r.code, players:r.players.map(p=>({id:p.id,name:p.name,score:p.score})), status:r.status,
    question:r.questions[r.index] || null, index:r.index, total:r.questions.length,
    answers:r.revealed ? r.answers : null, answerCount:Object.keys(r.answers).length, guessCount:Object.keys(r.guesses).length, revealed:r.revealed};
}
function emitRoom(r){ io.to(r.code).emit("room", publicRoom(r)); }
io.on("connection", socket=>{
  socket.on("createRoom", ({name}, cb)=>{
    let c=code(); while(rooms.has(c)) c=code();
    const r={code:c,host:socket.id,players:[{id:socket.id,name:(name||"لاعب 1").slice(0,24),score:0}],
      status:"lobby",questions:[...bank.questions].sort(()=>Math.random()-.5),index:0,answers:{},revealed:false,guesses:{}};
    rooms.set(c,r); socket.join(c); cb({ok:true,code:c}); emitRoom(r);
  });
  socket.on("joinRoom", ({code:c,name}, cb)=>{
    const r=rooms.get(String(c||"").toUpperCase());
    if(!r) return cb({ok:false,error:"كود الغرفة مش صحيح."});
    if(r.status!=="lobby") return cb({ok:false,error:"اللعبة بدأت بالفعل."});
    if(r.players.length>=2) return cb({ok:false,error:"الغرفة مكتملة."});
    r.players.push({id:socket.id,name:(name||"لاعب 2").slice(0,24),score:0});
    socket.join(r.code); cb({ok:true,code:r.code}); emitRoom(r);
  });
  socket.on("startGame", ({code:c}, cb)=>{
    const r=rooms.get(c); if(!r || r.host!==socket.id) return cb({ok:false,error:"المضيف فقط يبدأ اللعبة."});
    if(r.players.length!==2) return cb({ok:false,error:"محتاجين لاعبين بالضبط."});
    r.status="playing"; emitRoom(r); cb({ok:true});
  });
  socket.on("answer", ({code:c,text}, cb)=>{
    const r=rooms.get(c); if(!r || r.status!=="playing" || r.revealed) return cb({ok:false,error:"مش وقت الإجابة دلوقتي."});
    r.answers[socket.id]=String(text||"").slice(0,700);
    if(Object.keys(r.answers).length===2){ r.revealed=true; }
    emitRoom(r); cb({ok:true});
  });
  socket.on("guess", ({code:c,correct}, cb)=>{
    const r=rooms.get(c); if(!r || !r.revealed) return cb({ok:false});
    if(r.guesses[socket.id]) return cb({ok:false,error:"تم تسجيل توقعك بالفعل."});
    r.guesses[socket.id]=!!correct;
    if(correct){ const p=r.players.find(x=>x.id===socket.id); if(p) p.score+=1; }
    emitRoom(r); cb({ok:true});
  });
  socket.on("nextQuestion", ({code:c}, cb)=>{
    const r=rooms.get(c); if(!r || r.host!==socket.id || !r.revealed) return cb({ok:false,error:"المضيف ينقل للسؤال التالي بعد ظهور الإجابتين."});
    r.index++; r.answers={}; r.guesses={}; r.revealed=false;
    if(r.index>=r.questions.length) r.status="finished";
    emitRoom(r); cb({ok:true});
  });
  socket.on("challenge", ({code:c}, cb)=>{
    const r=rooms.get(c); if(!r) return cb({ok:false});
    cb({ok:true,text:bank.challenges[Math.floor(Math.random()*bank.challenges.length)]});
  });
  socket.on("disconnect", ()=>{
    for(const r of rooms.values()){
      const p=r.players.find(x=>x.id===socket.id);
      if(p){ io.to(r.code).emit("notice",p.name+" خرج من الاتصال. لو رجع لنفس الغرفة هيحتاج إعادة الدخول."); }
    }
  });
});
const port=process.env.PORT||3000;
server.listen(port,()=>console.log("Game server listening on "+port));

(() => {
  const COLS=10,ROWS=20,BLOCK=30,COLORS=[null,"#56ffcc","#60baff","#ffac60","#ffe570","#a5f477","#bf89ff","#ff6798"];
  const SHAPES=[null,[[1,1,1,1]],[[2,0,0],[2,2,2]],[[0,0,3],[3,3,3]],[[4,4],[4,4]],[[0,5,5],[5,5,0]],[[0,6,0],[6,6,6]],[[7,7,0],[0,7,7]]];
  const canvas=document.querySelector("#board"),ctx=canvas.getContext("2d"),nextCanvas=document.querySelector("#next"),nextCtx=nextCanvas.getContext("2d");
  ArcadeClub.paint("tetris",canvas,colors=>COLORS.splice(1,7,...colors));
  const scoreEl=document.querySelector("#score"),linesEl=document.querySelector("#lines"),levelEl=document.querySelector("#level"),feedback=document.querySelector("#line-feedback");
  const overlay=document.querySelector("#overlay"),overlayTitle=document.querySelector("#overlay-title"),overlayCopy=document.querySelector("#overlay-copy"),startBtn=document.querySelector("#start-button"),pauseBtn=document.querySelector("#pause-button"),recordsToggle=document.querySelector("#records-toggle");
  const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)").matches;canvas.dataset.motion=reducedMotion?"reduced":"full";ctx.scale(BLOCK,BLOCK);nextCtx.scale(24,24);
  let arena,player,next,score,lines,level,dropCounter,dropInterval,lastTime,running=false,paused=false,sweeps=[],particles=[];
  const createMatrix=(w,h)=>Array.from({length:h},()=>Array(w).fill(0));
  function createPiece(type){return SHAPES[type].map(row=>row.slice())}
  function randomPiece(){return createPiece(1+Math.floor(Math.random()*7))}
  let combo, doubleDone, chainDone;
  function reset(){combo=0;doubleDone=chainDone=false;arena=createMatrix(COLS,ROWS);score=lines=0;level=1;dropInterval=800;dropCounter=0;sweeps=[];particles=[];feedback.textContent="Reto: doble línea";feedback.classList.remove("active");next=randomPiece();spawn();updateStats()}
  function spawn(){player={matrix:next,pos:{x:0,y:0}};next=randomPiece();player.pos.x=Math.floor((COLS-player.matrix[0].length)/2);if(collide(arena,player))gameOver();drawNext()}
  function collide(board,p){for(let y=0;y<p.matrix.length;y++)for(let x=0;x<p.matrix[y].length;x++)if(p.matrix[y][x]!==0&&(board[y+p.pos.y]&&board[y+p.pos.y][x+p.pos.x])!==0)return true;return false}
  function merge(board,p){p.matrix.forEach((row,y)=>row.forEach((v,x)=>{if(v)board[y+p.pos.y][x+p.pos.x]=v}))}
  function burst(x,y,count=3){if(reducedMotion)return;for(let i=0;i<count;i++)particles.push({x:x+.5,y:y+.5,vx:(Math.random()-.5)*.15,vy:-Math.random()*.16,life:1,size:.06+Math.random()*.1})}
  function sweep(){let rowCount=1,cleared=0;outer:for(let y=arena.length-1;y>=0;y--){for(let x=0;x<COLS;x++)if(arena[y][x]===0)continue outer;if(!reducedMotion)sweeps.push({row:y-cleared,age:0});for(let x=0;x<COLS;x++)burst(x,y-cleared,1);arena.splice(y,1);arena.unshift(Array(COLS).fill(0));y++;cleared++;score+=rowCount*100*level;rowCount*=2}
    combo = cleared ? combo + 1 : 0;
    if (cleared) {
      window.ArcadeFX?.reward();
      lines += cleared;
      level = Math.floor(lines / 10) + 1;
      dropInterval = Math.max(120, 800 - (level - 1) * 65);
      doubleDone ||= cleared >= 2;
      chainDone ||= combo >= 2;
      const label = cleared === 4 ? "TETRIS" : `${cleared} LÍNEA${cleared > 1 ? "S" : ""}`;
      feedback.textContent = combo > 1 ? `COMBO ×${combo} · ${label}` : label + (cleared >= 2 ? " ★" : "");
      feedback.classList.add("active");
      if (!reducedMotion) feedback.animate([{opacity:.4}, {opacity:1}], 320);
      updateStats();
    } else {
      feedback.classList.remove("active");
      feedback.textContent = !doubleDone ? "Reto: doble línea" : !chainDone ? "Reto: combo ×2" : "★ 2 retos listos";
    }
  }
  function rotate(matrix,dir){const rotated=matrix[0].map((_,x)=>matrix.map(row=>row[x]));if(dir>0)rotated.forEach(row=>row.reverse());else rotated.reverse();matrix.splice(0,matrix.length,...rotated)}
  function playerRotate(){if(!running||paused)return;const pos=player.pos.x;let offset=1;rotate(player.matrix,1);while(collide(arena,player)){player.pos.x+=offset;offset=-(offset+(offset>0?1:-1));if(Math.abs(offset)>player.matrix[0].length){rotate(player.matrix,-1);player.pos.x=pos;return}}}
  function move(dir){if(!running||paused)return;player.pos.x+=dir;if(collide(arena,player))player.pos.x-=dir}
  function drop(){if(!running||paused)return;player.pos.y++;if(collide(arena,player)){player.pos.y--;merge(arena,player);sweep();spawn()}dropCounter=0}
  function hardDrop(){if(!running||paused)return;let distance=0;while(!collide(arena,player)){player.pos.y++;distance++}player.pos.y--;score+=(distance-1)*2;merge(arena,player);sweep();spawn();updateStats();dropCounter=0}
  function drawFactoryCell(value,x,y,context){context.fillStyle=COLORS[value];context.fillRect(x+.04,y+.04,.92,.92);context.strokeStyle="#ffffffa8";context.lineWidth=.08;context.strokeRect(x+.08,y+.08,.84,.84);context.strokeStyle="#170c4699";context.lineWidth=.055;context.beginPath();if(value===1){context.moveTo(x+.18,y+.25);context.lineTo(x+.82,y+.25);context.moveTo(x+.18,y+.5);context.lineTo(x+.82,y+.5);context.moveTo(x+.18,y+.75);context.lineTo(x+.82,y+.75)}else if(value===2){context.moveTo(x+.2,y+.2);context.lineTo(x+.8,y+.8);context.moveTo(x+.8,y+.2);context.lineTo(x+.2,y+.8)}else if(value===3){context.arc(x+.5,y+.5,.24,0,7)}else if(value===4){context.strokeRect(x+.27,y+.27,.46,.46)}else if(value===5){for(let i=.2;i<1;i+=.2){context.moveTo(x+i,y+.12);context.lineTo(x+.12,y+i)}}else if(value===6){context.moveTo(x+.5,y+.14);context.lineTo(x+.5,y+.86);context.moveTo(x+.14,y+.5);context.lineTo(x+.86,y+.5)}else{context.moveTo(x+.18,y+.7);context.lineTo(x+.42,y+.3);context.lineTo(x+.6,y+.68);context.lineTo(x+.82,y+.28)}context.stroke();context.fillStyle=COLORS[value];context.fillRect(x+.44,y+.44,.12,.12)}
  function drawMatrix(matrix,offset,context=ctx){matrix.forEach((row,y)=>row.forEach((value,x)=>{if(value)drawFactoryCell(value,x+offset.x,y+offset.y,context)}))}
  function drawWell(){ctx.fillStyle="#100e28";ctx.fillRect(0,0,COLS,ROWS);window.ArcadeFX?.backdrop(ctx,0,ROWS-4,COLS,4,.25);ctx.strokeStyle="rgba(166,140,248,.22)";ctx.lineWidth=.025;for(let x=0;x<=COLS;x++){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,ROWS);ctx.stroke()}for(let y=0;y<=ROWS;y++){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(COLS,y);ctx.stroke()}ctx.strokeStyle="#fff";ctx.lineWidth=.06;ctx.strokeRect(.03,.03,COLS-.06,ROWS-.06)}
  function drawSweeps() {
    for (const {row, age} of sweeps) {
      const t = age / 240;
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = "#88ffed";
      ctx.fillRect(0, row + .38, COLS * t, .24);
      ctx.fillStyle = "white";
      ctx.fillRect(COLS * t, row + .1, .38, .8);
    }
    ctx.globalAlpha = 1;
  }
  function draw(){ctx.save();drawWell();drawMatrix(arena,{x:0,y:0});if(player){const ghost={matrix:player.matrix,pos:{x:player.pos.x,y:player.pos.y}};while(!collide(arena,ghost))ghost.pos.y++;ghost.pos.y--;ctx.globalAlpha=.26;drawMatrix(ghost.matrix,ghost.pos);ctx.globalAlpha=1;drawMatrix(player.matrix,player.pos)}drawSweeps();particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life);ctx.fillStyle="#fff";ctx.fillRect(p.x,p.y,p.size,p.size)});ctx.globalAlpha=1;ctx.restore()}
  function drawNext(){nextCtx.fillStyle="#100e28";nextCtx.fillRect(0,0,5,5);nextCtx.strokeStyle="rgba(166,140,248,.22)";nextCtx.lineWidth=.04;for(let i=0;i<=5;i++){nextCtx.beginPath();nextCtx.moveTo(i,0);nextCtx.lineTo(i,5);nextCtx.moveTo(0,i);nextCtx.lineTo(5,i);nextCtx.stroke()}drawMatrix(next,{x:(5-next[0].length)/2,y:(5-next.length)/2},nextCtx)}
  function updateStats(){scoreEl.textContent=score;linesEl.textContent=lines;levelEl.textContent=level;}
  function update(time=0){const delta=time-lastTime;lastTime=time;if(running&&!paused){dropCounter+=delta;sweeps=sweeps.filter(s=>(s.age+=delta)<240);particles=particles.filter(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.008;p.life-=delta*.0018;return p.life>0});if(dropCounter>dropInterval)drop();draw();requestAnimationFrame(update)}}
  function start(){ArcadeScores.begin('tetris');document.body.classList.remove('game-over','records-open');if(recordsToggle)recordsToggle.hidden=true;reset();running=true;paused=false;overlay.classList.add("hidden");pauseBtn.textContent="Pausar";startBtn.textContent="Jugar";lastTime=performance.now();requestAnimationFrame(update);canvas.focus()}
  function togglePause(){if(!running)return;paused=!paused;pauseBtn.textContent=paused?"Continuar":"Pausar";if(paused){overlayTitle.textContent="PAUSA";overlayCopy.textContent="Línea detenida de forma segura";startBtn.textContent="Continuar";overlay.classList.remove("hidden")}else{overlay.classList.add("hidden");lastTime=performance.now();requestAnimationFrame(update)}}
  function gameOver(){ArcadeScores.finish(score);document.body.classList.add('game-over');if(recordsToggle)recordsToggle.hidden=false;running=false;overlayTitle.textContent="FIN DEL JUEGO";overlayCopy.textContent="Puntaje final: "+score;startBtn.textContent="Reintentar";overlay.classList.remove("hidden");pauseBtn.textContent="Pausar";feedback.textContent="Fin del juego"}
  document.addEventListener("keydown",e=>{const interactive=e.target.closest?.("button,input,a");if(interactive&&[" ","Enter"].includes(e.key))return;if(["ArrowLeft","ArrowRight","ArrowDown","ArrowUp"," "].includes(e.key))e.preventDefault();if(e.key==="ArrowLeft")move(-1);if(e.key==="ArrowRight")move(1);if(e.key==="ArrowDown")drop();if(e.key==="ArrowUp")playerRotate();if(e.key===" ")hardDrop();if(e.key.toLowerCase()==="p")togglePause();if(e.key.toLowerCase()==="r")start()});
  startBtn.addEventListener("click",()=>paused?togglePause():start());pauseBtn.addEventListener("click",togglePause);
  document.querySelectorAll("[data-action]").forEach(btn=>{const repeats=new Map();const run=()=>{const action=btn.dataset.action;if(action==="left")move(-1);if(action==="right")move(1);if(action==="down")drop();if(action==="rotate")playerRotate();if(action==="drop")hardDrop()};const release=event=>{clearInterval(repeats.get(event.pointerId));repeats.delete(event.pointerId)};btn.addEventListener("pointerdown",event=>{event.preventDefault();try{btn.setPointerCapture(event.pointerId)}catch{}run();if(["left","right","down"].includes(btn.dataset.action))repeats.set(event.pointerId,setInterval(run,70))});["pointerup","pointercancel","lostpointercapture"].forEach(type=>btn.addEventListener(type,release));btn.addEventListener("click",event=>{if(event.detail===0)run()})});
  reset();draw();
})();

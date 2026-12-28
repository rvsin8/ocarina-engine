// The album's pictures, staged and photographed inside the game, then painted by paint.c.
// npm run build && node tools/papa/memories.mjs [id ...]     needs: playwright chromium, gcc, python3 with Pillow
import { chromium } from 'playwright'; import http from 'node:http'; import { readFile, mkdir } from 'node:fs/promises'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const root = path.resolve('apps/web/out'), tmp = '/tmp/papa-memories', only = process.argv.slice(2); await mkdir(tmp, { recursive: true });
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = http.createServer(async (q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') p = '/index.html'; if (!path.extname(p)) p += '.html'; try { const b = await readFile(path.join(root, p)); r.writeHead(200, { 'content-type': TYPE[path.extname(p)] ?? 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0); await new Promise((r) => srv.once('listening', r));
// Every scene is held still: the stage stops directing and each person simply keeps their pose.
const HELP = `(()=>{const g=window.game.game,s=[...g.actors.all()].find(a=>a.type==='stage');g.dialogue.close();s.update=()=>{};s.mode=null;g.panel=null;const M=36,W=(e,n,h=0)=>({x:e*M,y:h*M,z:-n*M}),F=s.folk,pl=g.player;
window.k={g,s,F,pl,W,yaw:(a,b)=>Math.atan2(b.x-a.x,b.z-a.z),off:(p,a,d,h=0)=>({x:p.x+Math.sin(a)*d*M,y:p.y+h*M,z:p.z+Math.cos(a)*d*M}),
put(f,p,yaw,clip,tag){f.view.hidden=false;f.update=function(){this.an.advance();};f.teleport(p,yaw);f.way=[];f.act(clip);f.look.yaw=f.look.pitch=0;if(tag)f.view.tag={handR:tag};},
me(p,yaw,clip,tag){pl.update=()=>{};pl.teleport(p,yaw);pl.script(clip,yaw,'scripted');pl.view.tag=tag?{handR:tag}:{};const an=pl.anim;const u=pl.update;pl.update=()=>an.advance();},
hide(...ids){for(const i of ids)if(F[i])F[i].view.hidden=true;},cam(eye,at,fov=40){window.game.shot=()=>({eye,at,fov,roll:0});}};document.querySelectorAll('.story,.touch').forEach(e=>e.style.display='none');})()`;
const S = {
  'photo-boy': ['2.1', `const p=W(-55.6,66.9);s.props.bike.pos=W(-55.2,66.1);s.props.bike.prevPos=s.props.bike.pos;s.props.bike.yaw=s.props.bike.prevYaw=.5;me(p,1.35,'idle');cam(W(-51.9,67.4,1.05),W(-55.4,66.5,.72),36)`],
  pump: ['2.0', `const P=W(-61.52,61.5);me(W(-62.1,62.1),k.yaw(W(-62.1,62.1),P),'pump');s.g;g.fx('ripple',{...P,y:6});cam(W(-59.6,64.6,1.25),W(-61.9,61.9,.7),38)`],
  lassi: ['2.0', `const a=F.aunty.pos,y=F.aunty.yaw;put(F.aunty,a,y,'talk');me(off(a,y,1.5),y+3.14,'idle','can');cam(off(a,y+.75,3.6,1.35),off(a,y,.75,.85),40)`],
  water: ['2.0', `s.props.flow.view.ch.fill=1;s.props.flow.view.prevCh.fill=1;put(F.bapu,W(-212.4,-98.6),1.2,'armsCrossed');me(W(-211.2,-97.6),-2.2,'pump');cam(W(-206.4,-94.0,1.7),W(-212,-98.6,.45),44)`],
  's-tubewell': ['2.1', `me(W(220.4,146.6),k.yaw(W(220.4,146.6),W(226,142)),'handsPockets');cam(W(217.6,149.2,1.7),W(226,142,1.0),46)`],
  's-chakki': ['2.1', `me(W(404.6,315.4),k.yaw(W(404.6,315.4),W(402,324)),'handsPockets');cam(W(410,309.5,1.7),W(402,323,1.7),48)`],
  's-safeda': ['2.1', `me(W(494.6,386.4),2.4,'idle');cam(W(489.6,381.8,1.0),W(500,394,3.5),56)`],
  'p-mustard': ['2.1', `const m=W(438.4,340.4);me(m,k.yaw(m,W(453,330)),'toast');cam(W(434.6,342.6,1.6),W(446,335.6,.85),46)`],
  'p-sparrows': ['2.1', `cam(W(557.6,482.6,2.2),W(560,486,2.35),34)`],
  masterji: ['2.1', `put(F.masterji,W(701,627),-2.3,'talk');me(W(699.6,625.8),.8,'handsPockets');cam(W(697.9,630.6,1.35),W(700.8,626.2,1.05),42)`],
  six: ['2.2', `me(W(-205,-32),1.57,'batSwing','bat');const b=s.props.ball;b.view.hidden=false;b.teleport(W(-202.6,-31.4,2.15),0);cam(W(-208.8,-34.6,.75),W(-203.4,-31.8,1.25),44)`],
  sparrow: ['2.3', `const m=s.props.mark2;m.view.hidden=false;const p=m.pos,a=m.yaw;cam({x:p.x+Math.sin(a+.35)*46,y:p.y+7,z:p.z+Math.cos(a+.35)*46},{x:p.x,y:p.y+1,z:p.z},36)`],
  akhara: ['4.0', `const A=W(-36,-127);put(F.pehlwan,W(-34.2,-125.4),-2.4,'kushti');me(W(-35.6,-126.6),.75,'kushti');cam(W(-31.6,-129.2,1.15),W(-34.9,-126.2,.72),42)`],
  friends: ['4.1', `me(W(11.35,-20.55),-1.57,'idle');put(F.pehlwan,W(11.35,-21.45),-1.57,'handsPockets');hide('photo');cam(W(8.7,-19.2,1.25),W(11.5,-21.05,.98),40)`],
  mala: ['4.3&bits=final:fight', `hide('rival');me(W(0,0,.08),2.7,'cheer');cam(W(1.9,-4.4,.85),W(0,.6,1.35),50)`],
  dust: ['4.3&bits=final:fight', `me(W(0,0,.08),1.2,'pinned');put(F.rival,W(1.1,.7,.08),-2.2,'armsCrossed');cam(W(-1.5,-3.4,.7),W(.3,.3,.55),46)`],
  carried: ['4.3&bits=final:help', `const a=W(8,-13),y=2.4;me(a,y,'support');put(F.pehlwan,off(a,y+1.57,.58),y,'support');cam(off(a,y+.5,3.7,1.25),off(a,y+1.2,.3,.9),42)`],
  ticket: ['5.1&bits=fare:village', `for(const f of Object.values(F))if(f!==F.bapu&&f.view)f.view.hidden=true;const B=W(30,-92);put(F.bapu,B,-2.2,'talk');me(off(B,-2.2,1.05),.95,'handsPockets');cam(off(B,-.75,3.0,1.35),off(B,-2.2,.5,1.02),42)`],
  cot: ['5.2', `const c=W(-67.6,62.3,.42);put(F.bebe,W(-68.15,62.35),0,'sitCot');put(F.bapu,W(-67.75,62.35),0,'sitCot');me(W(-67.35,62.35),0,'sitCot');put(F['sis-girl'],W(-66.98,62.35),0,'sitCot');cam(W(-69.35,61.4,1.3),W(-67.55,62.3,.74),50)`],
  cap: ['5.3', `const a=W(-57.0,65.6);put(F['sis-girl'],a,2.2,'handsPockets','gateLamp');me(off(a,2.2,.95),-.94,'handsPockets');cam(off(a,.9,2.9,1.2),off(a,2.2,.48,1.0),38)`],
  river: ['6.4', `const c=s.props.cab,p=W(-259,99);c.update=()=>{};c.teleport(p,-1.4);pl.view.hidden=false;me(W(-262.2,98.2),-1.57,'handsPockets');cam(W(-252.6,95.4,2.0),W(-264,99.4,1.0),44)`],
  saag: ['6.5', `me({x:104,y:0,z:-60},3.14,'stir');cam({x:18,y:58,z:-20},{x:106,y:38,z:-84},46)`],
  logbook: ['6.5', `me({x:52,y:0,z:92},3.14,'sitCot');cam({x:96,y:70,z:92},{x:54,y:32,z:46},40)`],
  page: ['7.3', `put(F['sis-elder'],W(-67.2,62.35),0,'sitCot');me(W(-67.95,62.35),0,'sitCot');cam(W(-69.9,61.3,1.2),W(-67.4,62.35,.76),46)`],
  charpai: ['8.2&bits=met-son', `const c=W(-211.2,-100.2);put(F['orange-turban-elder'],{...c,x:c.x+16},.45,'sitCot');me({...c,x:c.x-14},.45,'sitCot');cam(W(-208.6,-104.0,1.15),W(-211.1,-100.2,.75),38)`],
  lamp: ['8.3', `hide('aunty','kid-red','kid-shawl','blue-polo-elder');const t=W(-57.24,65.4);put(F['sis-elder'],off(t,.2,.3),1.7,'handsPockets','gateLamp');put(F['orange-turban-elder'],off(t,1.5,.95),-2.0,'handsPockets');me(off(t,2.6,1.0),-.7,'handsPockets');pl.view.tag={};cam(off(t,1.25,4.0,1.35),off(t,1.4,.4,.95),40)`],
};
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] }), shoot = async (id, url, js) => { const pg = await b.newPage({ viewport: { width: 1200, height: 800 } }); pg.on('pageerror', (e) => console.log(id, 'page error', e.message)); try { await pg.goto(`http://127.0.0.1:${srv.address().port}${url}`); await pg.waitForFunction('window.game?.world?.ready', null, { timeout: 180000, polling: 300 }); await pg.waitForTimeout(3500); await pg.evaluate(js); await pg.addStyleTag({ content: '.story,.touch,.hud,.banner,.talk,nextjs-portal{display:none!important}' }); await pg.waitForTimeout(9000); await pg.screenshot({ path: `${tmp}/${id}.png` }); console.log(id, 'taken'); } catch (e) { console.log(id, 'FAILED', String(e.message).slice(0, 200)); } await pg.close(); };
for (const [id, [at, js]] of Object.entries(S)) if (!only.length || only.includes(id)) await shoot(id, `/?papa=${at}&debug=1&q=high`, `${HELP};(()=>{const {g,s,F,pl,W,off,put,me,hide,cam}=k;${js}})()`);
if (!only.length || only.includes('canal')) await shoot('canal', '/?scene=gate-light&debug=1&q=high', `(()=>{const g=window.game.game;g.dialogue.close();const p=g.player.pos;window.game.shot=()=>({eye:{x:p.x+130,y:p.y+92,z:p.z+150},at:{x:p.x-30,y:p.y+22,z:p.z-190},fov:46,roll:0});})()`);
await b.close(); srv.close(); execFileSync('python3', ['tools/papa/paint.py', tmp, 'apps/web/public/memories', ...only], { stdio: 'inherit' });

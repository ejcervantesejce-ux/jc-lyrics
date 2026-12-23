/* J.C. Lyrics · Motor del Estudio de fondos
   Dibuja fondos en movimiento con la tarjeta de video (WebGL): un «look», hasta dos «acabados»,
   una paleta de 4 colores y, si se quiere, una palabra con su tratamiento.
   Uso: const parar = JC.fondoEstudio(canvas, diseno, { ancho, alto, ligero, unCuadro, tiempo, lazo }) */
(() => {
  const JC = window.JC || (window.JC = {});

  const LOOKS = [
    ['fluido', 'Degradado fluido'], ['aurora', 'Aurora'], ['rayos', 'Rayos de luz'], ['seda', 'Seda'],
    ['ondas', 'Cintas'], ['orbes', 'Orbes'], ['galaxia', 'Galaxia'], ['humo', 'Humo'],
    ['anillos', 'Anillos'], ['tunel', 'Túnel de luz'], ['puntos', 'Pared LED'], ['barras', 'Barras de luz'],
    ['vitral', 'Vitral'], ['plasma', 'Plasma'], ['horizonte', 'Horizonte'], ['relieve', 'Curvas de nivel'],
    ['destellos', 'Destellos'], ['lluvia', 'Lluvia de luz'], ['cruz', 'Cruz de luz'], ['marea', 'Marea'],
  ].map(([id, nombre], n) => ({ id, nombre, n }));

  const ACABADOS = [
    ['', 'Ninguno'], ['grano', 'Grano de película'], ['estriado', 'Vidrio estriado'], ['agua', 'Agua'],
    ['pixeles', 'Pixeles'], ['caleido', 'Caleidoscopio'], ['espejo', 'Espejo'], ['led', 'Puntos LED'],
    ['trama', 'Trama de puntos'], ['tv', 'Líneas de TV'], ['vineta', 'Viñeta'], ['poster', 'Póster'],
    ['prisma', 'Prisma (bordes de color)'], ['brillo', 'Brillo suave'], ['bruma', 'Bruma'], ['oscuro', 'Más oscuro (para leer)'],
  ].map(([id, nombre], n) => ({ id, nombre, n }));

  const PALETAS = [
    ['Adoración', ['#0b1033', '#3b2a8f', '#d14fd6', '#ffd1f0']],
    ['Atardecer', ['#1a0a1e', '#a8324a', '#f07a3a', '#ffd27a']],
    ['Océano', ['#020b1a', '#06456b', '#1fa3c2', '#b8f3ff']],
    ['Oro', ['#0d0904', '#5a3b0c', '#c9952b', '#fff1c2']],
    ['Bosque', ['#03120c', '#0f4d36', '#4fbf86', '#e2ffd8']],
    ['Fuego', ['#120202', '#7a0c0c', '#e5401a', '#ffcf4a']],
    ['Navidad', ['#05140c', '#0f5a32', '#b3182b', '#f5d77a']],
    ['Hielo', ['#070d18', '#2a4d7a', '#8fc3ff', '#ffffff']],
    ['Neón', ['#05010f', '#2b00ff', '#ff00a8', '#00f0ff']],
    ['Lavanda', ['#120e1f', '#4b3a7a', '#a58ad6', '#f1e6ff']],
    ['Brasas', ['#0a0505', '#3d1410', '#a0522d', '#ffb37a']],
    ['Blanco y negro', ['#000000', '#2b2b2b', '#9a9a9a', '#ffffff']],
  ].map(([nombre, colores]) => ({ nombre, colores }));

  const TEXTOS = [
    ['', 'Sin palabra'], ['grande', 'Grande y suave'], ['contorno', 'Solo contorno'], ['neon', 'Neón'],
    ['recorte', 'Recorte (el fondo dentro de la letra)'], ['fila', 'Fila que corre'], ['columna', 'Columna que sube'],
    ['esquina', 'Pequeña en la esquina'], ['espaciada', 'Espaciada'],
  ].map(([id, nombre], n) => ({ id, nombre, n }));

  const DISENO_BASE = { look: 'fluido', acabado: 'grano', acabado2: '', colores: PALETAS[0].colores.slice(), vel: 1, escala: 1, detalle: .5, brillo: .5, giro: 0, texto: { palabra: '', estilo: '', fuente: 'Montserrat' } };
  function normalizar(d) {
    d = { ...DISENO_BASE, ...(d || {}) };
    d.texto = { ...DISENO_BASE.texto, ...(d.texto || {}) };
    if (!Array.isArray(d.colores) || d.colores.length < 4) d.colores = DISENO_BASE.colores.slice();
    return d;
  }

  // ------------------------------------------------------------------ shaders
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const FS = `
precision highp float;
varying vec2 v;
uniform vec2 R; uniform float T, LAZO, ESC, DET, BRI, GIRO;
uniform int LOOK, A1, A2, TXM;
uniform vec3 C0, C1, C2, C3;
uniform sampler2D TX; uniform float TXV;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),u.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
vec3 pal(float x){x=clamp(x,0.,1.)*3.;return x<1.?mix(C0,C1,x):x<2.?mix(C1,C2,x-1.):mix(C2,C3,x-2.);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec2 voro(vec2 p,float t){vec2 i=floor(p),f=fract(p);float d1=8.,d2=8.;float id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=vec2(h1(i+g),h1(i+g+7.3));o=.5+.4*sin(t*.6+6.28*o);float d=length(g+o-f);if(d<d1){d2=d1;d1=d;id=h1(i+g+3.1);}else if(d<d2)d2=d;}return vec2(d2-d1,id);}
vec3 look(vec2 uv,float t){
  vec2 q=(uv-.5)*vec2(R.x/R.y,1.);q=rot(GIRO)*q;q/=ESC;
  float d=DET; vec3 c=C0;
  if(LOOK==0){vec2 w=q*1.4;vec2 a=vec2(fbm(w+t*.08),fbm(w+vec2(5.2,1.3)-t*.07));float f=fbm(w+2.*a*(.6+d)+t*.05);c=pal(f*1.15);}
  else if(LOOK==1){c=mix(pal(.02),pal(.12),uv.y*.6);for(int i=0;i<3;i++){float k=float(i);float x=q.x*(1.1+k*.5)+fbm(vec2(q.x*.7+k,t*.08))*2.;float bands=pow(fbm(vec2(x*3.*(.6+d),t*.12+k*3.)),2.2)*2.6;float base=.1*sin(q.x*2.+t*.3+k*2.)-.05+k*.12;float cort=smoothstep(base-.05,base+.25,q.y)*exp(-max(q.y-base,0.)*(2.5-k*.4));c+=pal(.45+.18*k+.25*bands)*bands*cort*(.75-.15*k);}}
  else if(LOOK==2){vec2 o=vec2(0.,.75);vec2 r=q-o;float an=atan(r.x,-r.y);float s=0.;for(int i=0;i<3;i++){float k=float(i)+1.;s+=fbm(vec2(an*(6.+k*3.)*(.6+d),t*.12*k))/k;}float fall=exp(-length(r)*(1.2-d*.6));c=mix(pal(.02),pal(.25+.75*s*fall),clamp(s*fall*1.8,0.,1.));}
  else if(LOOK==3){vec2 p=q*(1.6+d);for(int i=0;i<5;i++){float k=float(i);p+=.35*vec2(sin(p.y*1.4+t*.25+k*1.3),cos(p.x*1.1-t*.2+k*1.7));}float f=.5+.5*sin(p.x*3.+p.y*2.);float luz=pow(.5+.5*sin(p.x*3.+p.y*2.+.6),8.);c=pal(.08+.7*f*f)+pal(1.)*luz*.35;}
  else if(LOOK==4){float s=0.;for(int i=0;i<5;i++){float k=float(i);float y=.35*sin(q.x*(1.2+k*.25)+t*(.3+k*.07)+k*1.9)+(k-2.)*.12*(1.+d);float w=.018+.03*d;s+=smoothstep(w*3.,0.,abs(q.y-y))*(.35+.15*k);}c=mix(pal(.04+.1*(q.y+.5)),pal(.55+.4*clamp(s,0.,1.)),clamp(s,0.,1.));}
  else if(LOOK==5){c=mix(pal(.02),pal(.18),uv.y);for(int i=0;i<14;i++){float k=float(i);vec2 o=vec2(h1(vec2(k,1.))*2.-1.,h1(vec2(k,2.))*1.4-.7)*vec2(R.x/R.y*.5,1.)*1.4;o+=.15*vec2(sin(t*.2+k),cos(t*.17+k*1.3));float rr=.08+.18*h1(vec2(k,3.))*(.6+d);float b=smoothstep(rr,rr*.55,length(q-o));c+=pal(.4+.6*h1(vec2(k,4.)))*b*.38;}}
  else if(LOOK==6){float neb=fbm(q*1.6+t*.03)*fbm(q*3.1-t*.02);c=pal(.08+neb*1.4);vec2 g=q*28.;vec2 id=floor(g);float st=h1(id);float tw=.5+.5*sin(t*2.+st*40.);c+=vec3(1.)*smoothstep(.985-.02*d,1.,st)*smoothstep(.45,0.,length(fract(g)-.5))*tw;}
  else if(LOOK==7){vec2 p=q*1.5;p.y-=t*.06;float f=fbm(p+fbm(p*1.7+t*.04)*(.8+d));c=pal(pow(f,1.6-d*.6)*1.2);}
  else if(LOOK==8){float r=length(q);float f=.5+.5*sin(r*(18.+20.*d)-t*1.6+fbm(q*2.+t*.1)*2.);c=mix(pal(.03),pal(.2+.8*f),smoothstep(1.2,0.,r)*f);}
  else if(LOOK==9){float r=length(q)+.001;vec2 dir=q/r;float z=.6/r+t*.35;float f=fbm(vec2(z,0.)+dir*(1.5+3.*d))*.6+fbm(vec2(z*2.,3.)+dir*(3.+5.*d))*.4;c=pal(f*smoothstep(0.,.9,r)*1.4);c+=pal(1.)*exp(-r*7.)*.6;}
  else if(LOOK==10){float n=18.+30.*d;vec2 g=uv*vec2(n*R.x/R.y,n);vec2 id=floor(g);float b=fbm(id*.08+vec2(t*.15,t*.05));b=pow(b,1.5)*1.6;float dot=smoothstep(.45,.3,length(fract(g)-.5));c=pal(.02)+pal(.2+.8*b)*dot*b;}
  else if(LOOK==11){vec2 p=rot(.5)*q;float s=0.;for(int i=0;i<3;i++){float k=float(i);s+=smoothstep(.5,1.,sin(p.x*(4.+k*3.)*(.7+d)+t*(.6+k*.25)+k))*(.5-.12*k);}c=mix(pal(.05+.1*uv.y),pal(.4+.6*s),clamp(s*1.4,0.,1.));}
  else if(LOOK==12){vec2 vv=voro(q*(3.+4.*d),t);float edge=smoothstep(.02,.06,vv.x);c=pal(.2+.75*vv.y)*(.55+.45*fbm(q*2.+t*.1));c=mix(vec3(.02),c,edge);}
  else if(LOOK==13){float f=sin(q.x*4.+t)+sin(q.y*5.-t*.7)+sin((q.x+q.y)*3.+t*.5)+sin(length(q)*6.-t*1.1);c=pal(.5+.12*f*(1.+d));}
  else if(LOOK==14){float y=uv.y;vec3 cielo=mix(pal(.75),pal(.1),pow(y,.7));float sol=exp(-length((uv-vec2(.5,.38))*vec2(R.x/R.y,1.))*(6.-3.*d));float bruma=fbm(vec2(q.x*2.+t*.05,y*6.))*.25;c=cielo+pal(1.)*sol*.9+bruma*pal(.6)*smoothstep(.6,.2,y);}
  else if(LOOK==15){float f=fbm(q*1.3+t*.04)*6.*(1.+d);float l=abs(fract(f)-.5);c=mix(pal(.05),pal(.3+.7*fract(f/6.)),smoothstep(.06,.0,l));}
  else if(LOOK==16){c=pal(.03+.12*fbm(q+t*.05));for(int i=0;i<10;i++){float k=float(i);vec2 o=vec2(h1(vec2(k,9.))*2.-1.,h1(vec2(k,8.))*2.-1.)*vec2(R.x/R.y*.5,.5);float tw=pow(.5+.5*sin(t*(.6+h1(vec2(k,7.)))+k*3.),6.);vec2 r=q-o;float st=.003/(abs(r.x*r.y)+.0004)+.02/length(r);c+=pal(.7+.3*h1(vec2(k,5.)))*st*tw*(.3+.4*d);}}
  else if(LOOK==17){c=pal(.03);for(int i=0;i<3;i++){float k=float(i)+1.;vec2 g=vec2(q.x*12.*k*(.6+d),q.y*1.5-t*(.3+.2*k));vec2 id=floor(g);float r=h1(id);float y=fract(g.y+r*10.);c+=pal(.4+.5*r)*smoothstep(.0,.9,y)*smoothstep(1.,.9,y)*step(.75,r)*smoothstep(.3,0.,abs(fract(g.x)-.5))*(.7/k);}}
  else if(LOOK==18){float w=.035+.03*d;float cr=smoothstep(w,0.,abs(q.x))*step(q.y,.45)*step(-.75,q.y)+smoothstep(w,0.,abs(q.y-.15))*step(abs(q.x),.3);float glow=.12/(abs(q.x)+.06)*step(q.y,.45)*step(-.75,q.y)+.09/(abs(q.y-.15)+.06)*step(abs(q.x),.32);float rays=fbm(vec2(atan(q.y-.15,q.x)*5.,t*.2));c=pal(.04+.15*fbm(q*1.5+t*.03))+pal(.9)*(glow*.12*(.6+.4*sin(t*.8))+cr)+pal(.7)*rays*exp(-length(q-vec2(0.,.15))*2.)*.5;}
  else {vec2 p=q*vec2(1.,2.);float f=0.;for(int i=0;i<4;i++){float k=float(i);f+=sin(p.x*(2.+k)+t*(.4+.1*k)+fbm(p+k+t*.05)*3.)*.25;}float y=q.y+f*.25*(1.+d);c=mix(pal(.8),pal(.05),smoothstep(-.5,.6,y));c+=pal(1.)*smoothstep(.02,0.,abs(fract(y*6.)-.5)-.47)*.3;}
  return c*(.55+BRI*.9);
}
vec2 pre(int a,vec2 uv,float t){
  vec2 asp=vec2(R.x/R.y,1.);
  if(a==2){float n=40.;float k=fract(uv.x*n);uv.x+=(k-.5)*.035;}
  else if(a==3){uv+=.012*vec2(sin(uv.y*30.+t*2.),cos(uv.x*25.+t*1.7));}
  else if(a==4){vec2 n=vec2(96.*R.x/R.y,96.);uv=(floor(uv*n)+.5)/n;}
  else if(a==5){vec2 p=(uv-.5)*asp;float r=length(p),an=atan(p.y,p.x);float s=6.2832/6.;an=abs(mod(an+t*.05,s)-s*.5);uv=vec2(cos(an),sin(an))*r/asp+.5;}
  else if(a==6){uv.x=.5-abs(uv.x-.5);}
  return uv;
}
vec3 post(int a,vec3 c,vec2 uv,float t){
  vec2 px=uv*R;
  if(a==1){c+=(h1(px+fract(t*13.))-.5)*.09;}
  else if(a==7){vec2 g=fract(px/7.)-.5;c*=smoothstep(.5,.25,length(g))*1.5;}
  else if(a==8){float l=dot(c,vec3(.3,.59,.11));vec2 g=fract(rot(.7)*px/8.)-.5;c=mix(c*.15,c*1.2,step(length(g),sqrt(l)*.6));}
  else if(a==9){c*=.82+.18*sin(px.y*3.1416*.5);c*=1.05;}
  else if(a==10){vec2 p=uv-.5;c*=1.-dot(p,p)*1.6;}
  else if(a==11){c=floor(c*5.+.5)/5.;}
  else if(a==13){c=c+pow(max(c-.45,0.),vec3(2.))*1.4;}
  else if(a==14){c=mix(c,vec3(dot(c,vec3(.33)))*1.1+.06,.35);}
  else if(a==15){c*=.55;}
  return c;
}
vec3 escena(vec2 uv,float t){
  vec2 u=pre(A2,pre(A1,uv,t),t);
  vec3 c;
  if(A1==12||A2==12){float o=.004;c=vec3(look(u+vec2(o,0.),t).r,look(u,t).g,look(u-vec2(o,0.),t).b);}
  else c=look(u,t);
  return c;
}
void main(){
  vec2 uv=v; float t=T;
  vec3 c=escena(uv,t);
  if(LAZO>0.){float w=clamp(t/LAZO,0.,1.);c=mix(c,escena(uv,t-LAZO),w);}
  if(TXM>0){
    vec2 tu=vec2(uv.x,1.-uv.y);
    if(TXM==3)tu.x=fract(tu.x+t*.04*TXV);
    if(TXM==4)tu.y=fract(tu.y+t*.04*TXV);
    vec4 tx=texture2D(TX,tu);
    if(TXM==2)c=mix(c*.12,c*1.15,tx.a);
    else c=mix(c,tx.rgb,tx.a);
  }
  c=post(A2,post(A1,c,uv,t),uv,t);
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`;

  const rgb = hx => { const h = String(hx || '#000').replace('#', ''); const n = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h.slice(0, 6), 16) || 0; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const idx = (lista, id) => Math.max(0, lista.findIndex(x => x.id === id));

  // Palabra dibujada una vez en un lienzo 2D (luego la tarjeta de video la mezcla con el fondo)
  function lienzoTexto(d, W, H) {
    const t = d.texto || {}, palabra = String(t.palabra || '').trim();
    if (!palabra || !t.estilo) return null;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    const fuente = t.fuente || 'Montserrat';
    const claro = d.colores[3] || '#fff';
    const P = palabra.toUpperCase();
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const ajustar = (peso, max, ancho, esp = 0) => { let s = max; do { x.font = `${peso} ${s}px "${fuente}", Montserrat, Arial, sans-serif`; if ('letterSpacing' in x) x.letterSpacing = (s * esp) + 'px'; s -= 4; } while (x.measureText(P).width > ancho && s > 10); return s + 4; };
    if (t.estilo === 'grande') { ajustar(900, H * .5, W * .92); x.globalAlpha = .22; x.fillStyle = claro; x.fillText(P, W / 2, H / 2); }
    else if (t.estilo === 'contorno') { const s = ajustar(900, H * .42, W * .9); x.lineWidth = Math.max(2, s * .02); x.strokeStyle = claro; x.globalAlpha = .7; x.strokeText(P, W / 2, H / 2); }
    else if (t.estilo === 'neon') { const s = ajustar(800, H * .3, W * .85); x.shadowColor = d.colores[2]; x.shadowBlur = s * .35; x.fillStyle = claro; for (let i = 0; i < 3; i++) x.fillText(P, W / 2, H / 2); }
    else if (t.estilo === 'recorte') { ajustar(900, H * .62, W * .94); x.fillStyle = '#fff'; x.fillText(P, W / 2, H / 2); }
    else if (t.estilo === 'fila') { const s = H * .16; x.font = `800 ${s}px "${fuente}", Montserrat, Arial, sans-serif`; x.textAlign = 'left'; x.fillStyle = claro; const paso = x.measureText(P + '   ').width; for (let fila = 0; fila < 7; fila++) { x.globalAlpha = fila % 2 ? .08 : .16; const y = (fila + .5) * H / 7; for (let xx = -paso * (fila % 2) / 2; xx < W + paso; xx += paso) x.fillText(P, xx, y); } }
    else if (t.estilo === 'columna') { const s = H * .11; x.font = `800 ${s}px "${fuente}", Montserrat, Arial, sans-serif`; x.fillStyle = claro; x.globalAlpha = .18; for (let k = 0; k < 10; k++) x.fillText(P, W / 2, (k + .5) * H / 10); }
    else if (t.estilo === 'esquina') { const s = H * .06; x.font = `700 ${s}px "${fuente}", Montserrat, Arial, sans-serif`; x.textAlign = 'left'; x.fillStyle = claro; x.globalAlpha = .85; x.fillText(P, W * .05, H * .9); }
    else if (t.estilo === 'espaciada') { ajustar(300, H * .14, W * .8, .5); x.fillStyle = claro; x.globalAlpha = .9; x.fillText(P, W / 2, H / 2); }
    return c;
  }

  function compilar(gl) {
    const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = {}; for (const n of ['R', 'T', 'LAZO', 'ESC', 'DET', 'BRI', 'GIRO', 'LOOK', 'A1', 'A2', 'TXM', 'C0', 'C1', 'C2', 'C3', 'TX', 'TXV']) u[n] = gl.getUniformLocation(pr, n);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return { u, tex };
  }

  function preparar(gl, prog, d, W, H) {
    const { u } = prog;
    gl.uniform2f(u.R, W, H);
    gl.uniform1f(u.ESC, Math.max(.3, Math.min(3, Number(d.escala) || 1)));
    gl.uniform1f(u.DET, Math.max(0, Math.min(1, Number(d.detalle ?? .5))));
    gl.uniform1f(u.BRI, Math.max(0, Math.min(1, Number(d.brillo ?? .5))));
    gl.uniform1f(u.GIRO, (Number(d.giro) || 0) * Math.PI / 180);
    gl.uniform1i(u.LOOK, idx(LOOKS, d.look)); gl.uniform1i(u.A1, idx(ACABADOS, d.acabado)); gl.uniform1i(u.A2, idx(ACABADOS, d.acabado2));
    d.colores.slice(0, 4).forEach((c, i) => gl.uniform3fv(u['C' + i], rgb(c)));
    const est = (d.texto || {}).estilo || '';
    const tc = lienzoTexto(d, Math.min(W, 1920), Math.min(H, 1920 * H / W));
    gl.uniform1i(u.TXM, !tc ? 0 : est === 'recorte' ? 2 : est === 'fila' ? 3 : est === 'columna' ? 4 : 1);
    gl.uniform1f(u.TXV, 1);
    if (tc) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, prog.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc); gl.uniform1i(u.TX, 0); }
  }

  // Si la computadora no tiene WebGL, se usa un fondo animado normal con los colores del diseño
  function respaldo(canvas, d, opciones) {
    const ids = { fluido: 'nebulosa', aurora: 'aurora', rayos: 'rayos', galaxia: 'estrellas', humo: 'humo', orbes: 'bokeh', destellos: 'destellos' };
    const ok = (JC.FONDOS_ANIM || []).some(a => a.id === ids[d.look]);
    return JC.fondoAnimado ? JC.fondoAnimado(canvas, ok ? ids[d.look] : (JC.FONDOS_ANIM[0] || {}).id, { fondo: d.colores[0], acento: d.colores[2], acento2: d.colores[3] }, opciones) : () => {};
  }

  function fondoEstudio(canvas, diseno, opciones = {}) {
    let d = normalizar(diseno);
    const W0 = opciones.ancho || canvas.clientWidth || 1920, H0 = opciones.alto || canvas.clientHeight || 1080;
    // Se dibuja más chico y se agranda (los degradados se ven igual y la computadora trabaja mucho menos);
    // LED, pixeles, trama y palabras un poco más nítidos
    const nitido = ['led', 'trama', 'pixeles', 'tv'].some(a => a === d.acabado || a === d.acabado2) || (d.texto && d.texto.estilo);
    const k = opciones.exacto ? 1 : (opciones.ligero ? .4 : Math.min(1, (nitido ? 1440 : 1080) / Math.max(W0, H0))) * (window.JC && JC.calidad || 1);
    const W = Math.max(2, Math.round(W0 * k)), H = Math.max(2, Math.round(H0 * k));
    canvas.width = W; canvas.height = H;
    const gl = canvas.getContext('webgl', { preserveDrawingBuffer: !!opciones.unCuadro || !!opciones.grabar, antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return respaldo(canvas, d, opciones);
    let prog;
    try { prog = compilar(gl); } catch (e) { console.warn('Estudio:', e.message); return respaldo(canvas, d, opciones); }
    gl.viewport(0, 0, W, H);
    preparar(gl, prog, d, W, H);
    let dibujado = false; // (en «Quieto» basta con dibujarlo una vez)
    // Si la palabra usa una letra que aún no carga, se vuelve a dibujar cuando llegue
    if (d.texto.palabra && d.texto.estilo && document.fonts) {
      if (JC.asegurarCSS) JC.asegurarCSS();
      const dd = d;
      document.fonts.load(`800 100px "${d.texto.fuente || 'Montserrat'}"`).then(() => { if (vivo && d === dd) { preparar(gl, prog, d, W, H); dibujado = false; if (opciones.unCuadro) dibujar(tt); } }).catch(() => {});
    }
    let velD = Math.max(0, Math.min(3, Number(d.vel ?? 1)));
    const velGeneral = () => { const v = typeof opciones.velocidad === 'function' ? opciones.velocidad() : typeof opciones.velocidad === 'number' ? opciones.velocidad : (JC.vel ? JC.vel.fondo : 1); return v >= 0 ? v : 1; };
    const lazo = Number(opciones.lazo) || 0;
    let tt = opciones.tiempo || (opciones.unCuadro ? 7 : 0), prev = 0, vivo = true, raf = 0, cuenta = 0;
    const dibujar = t => { gl.uniform1f(prog.u.T, lazo ? (t % lazo) : t); gl.uniform1f(prog.u.LAZO, lazo); gl.drawArrays(gl.TRIANGLES, 0, 6); };
    if (opciones.unCuadro) { dibujar(tt); return () => {}; }
    if (opciones.manual) {
      // Para grabar video: el que llama decide el tiempo de cada cuadro
      return { cuadro: t => dibujar(t * velD), parar: () => { vivo = false; const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); } };
    }
    const cuadro = ahora => {
      if (!vivo) return;
      // Fondo en «Quieto»: ya está dibujado, no se vuelve a dibujar hasta que cambie
      if (dibujado && velD * velGeneral() === 0) { prev = 0; setTimeout(() => { if (vivo) raf = requestAnimationFrame(cuadro); }, 250); return; }
      raf = requestAnimationFrame(cuadro);
      // 30 cuadros por segundo es suficiente para un fondo que se mueve lento (la mitad de trabajo); las vistas chicas, 20
      if (prev && ahora - prev < (opciones.ligero ? 48 : 31)) return;
      if (canvas.closest && canvas.closest('[data-pausa]')) { prev = 0; return; }
      const dt = prev ? Math.min(.1, (ahora - prev) / 1000) : 1 / 60; prev = ahora;
      tt += dt * velD * velGeneral();
      dibujar(tt); dibujado = true;
    };
    raf = requestAnimationFrame(cuadro);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); vivo = false; cancelAnimationFrame(raf); });
    const parar = () => { vivo = false; cancelAnimationFrame(raf); };
    // Cambiar el diseño sin volver a crear todo (para el Estudio: se ve al instante)
    parar.actualizar = nuevo => { d = normalizar(nuevo); velD = Math.max(0, Math.min(3, Number(d.vel ?? 1))); preparar(gl, prog, d, W, H); dibujado = false; if (!vivo) dibujar(tt); };
    return parar;
  }

  // Miniaturas: un solo lienzo WebGL compartido que se copia a imágenes (Chrome limita los WebGL abiertos)
  let miniGL = null;
  function miniatura(diseno, w = 320, h = 180, t = 7) {
    const d = normalizar(diseno);
    try {
      if (!miniGL) { const c = document.createElement('canvas'); const gl = c.getContext('webgl', { preserveDrawingBuffer: true, antialias: false }); if (!gl) return ''; miniGL = { c, gl, prog: compilar(gl) }; }
      const { c, gl, prog } = miniGL;
      c.width = w; c.height = h; gl.viewport(0, 0, w, h);
      preparar(gl, prog, d, w, h);
      gl.uniform1f(prog.u.T, t); gl.uniform1f(prog.u.LAZO, 0); gl.drawArrays(gl.TRIANGLES, 0, 6);
      return c.toDataURL('image/jpeg', .82);
    } catch (e) { console.warn('Miniatura del Estudio:', e.message); miniGL = null; return ''; }
  }

  function aleatorio() {
    const r = a => a[Math.floor(Math.random() * a.length)];
    const p = r(PALETAS);
    return normalizar({ look: r(LOOKS).id, acabado: r(['', 'grano', 'grano', 'estriado', 'vineta', 'brillo', 'bruma', 'tv', 'led', 'agua']), acabado2: r(['', '', 'vineta', 'grano']),
      colores: p.colores.slice(), vel: r([.6, .8, 1, 1.2]), escala: +(0.7 + Math.random() * .9).toFixed(2), detalle: +Math.random().toFixed(2), brillo: +(0.35 + Math.random() * .4).toFixed(2), giro: r([0, 0, 15, -20, 45]) });
  }

  Object.assign(JC, { fondoEstudio, miniaturaEstudio: miniatura, ESTUDIO: { LOOKS, ACABADOS, PALETAS, TEXTOS, normalizar, aleatorio } });
})();

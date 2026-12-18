// The CD player on /sounds, drawn by one WebGL fragment shader.
// Everything is ray-cast from a camera above the deck with one warm key light:
// a bead-blasted aluminium slab, a recessed well, the disc (print, mirror band,
// clear hub, diffraction from the 1.6 µm track pitch), a lathe-cut spindle puck,
// a reflective LCD whose segments cast shadows, and a machined play button.
// It only draws when something moves, and lowers its resolution on slow phones.
(() => {
  const VERT = "attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}";

  const FRAG = `
precision highp float;
varying vec2 v;
uniform vec3 uEye; uniform vec2 uHalf; uniform vec3 uLight;
uniform float uAngle, uBlur, uDiscZ, uHasArt, uSilver, uPress, uPlaying, uSeed;
uniform vec2 uDiscOff;
uniform vec4 uDigits; uniform vec2 uTrack; uniform float uColon;
uniform sampler2D uArt;

const float PI = 3.14159265;
// geometry, in disc radii (1.0 = 60 mm)
const vec2 SLAB_LO = vec2(-1.28, -1.86);
const vec2 SLAB_HI = vec2(1.28, 1.28);
const float WELL_R = 1.045, LIP = 0.022, WELL_D = 0.16, SEAT = -0.1;
const float PUCK_R = 0.19, PUCK_Z = 0.035;
const vec2 LCD_C = vec2(-0.42, -1.52); const vec2 LCD_H = vec2(0.66, 0.2);
const vec2 BTN_C = vec2(0.86, -1.52); const float BTN_R = 0.2;

float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
vec3 lin(vec3 c){ return c*c*(c*.31+.69); }   // cheap sRGB -> linear
float sat(float x){ return clamp(x, 0., 1.); }

// The room the deck sits in: dark, with one large warm softbox where the key
// light is and a weaker cool bounce opposite. Sharp surfaces see the boxes'
// edges; rough ones a wide glow.
vec3 env(vec3 R, float rough){
  // walls bounce some light back, so grazing reflections are mid grey, not black
  vec3 col = mix(vec3(.16,.15,.14), vec3(.05,.047,.044), sat(R.z*1.3));
  vec3 k = normalize(uLight);
  vec3 u = normalize(cross(k, vec3(0., 0., 1.)) + vec3(1e-4)); vec3 w = cross(u, k);
  float s = .015 + rough*rough*.9;
  float a = dot(R, u), b = dot(R, w), c = dot(R, k);
  float box = smoothstep(.42+s, .42-s, abs(a)) * smoothstep(.3+s, .3-s, abs(b)) * step(0., c);
  col += box * vec3(1.5, 1.32, 1.1) * (.2/(.2 + rough*1.4));
  vec3 f = normalize(vec3(-k.x, -k.y, k.z*1.4));
  col += vec3(.16, .19, .25) * exp((dot(R, f)-1.)/(.04+rough*.5));
  return col;
}

vec3 fresnel(vec3 F0, float c, float rough){ return F0 + (max(vec3(1.-rough), F0)-F0)*pow(1.-c, 5.); }

// key light: diffuse only; its highlight comes from the softbox in env()
vec3 Lcol(){ return vec3(1., .88, .74) * 2.1; }
float fall(vec3 P){ vec3 d = uLight - P; return 30./dot(d, d); }

// Light leaving a 1D circular grating (the CD track). Grooves run tangentially,
// so light is spread along the radius: order n reflects wavelength
// d * |(L+V).r| / n, and only where (L+V) has no tangential part.
vec3 spectral(float l){
  float x = (l - 400.)/300.;
  if (x < 0. || x > 1.) return vec3(0.);
  vec3 c = vec3(
    smoothstep(.45, .75, x) - smoothstep(.95, 1.05, x) + .35*(1. - smoothstep(0., .12, x)),
    smoothstep(.15, .45, x) - smoothstep(.55, .8, x),
    smoothstep(-.05, .1, x) - smoothstep(.3, .5, x));
  return max(c, 0.);
}
vec3 diffraction(vec2 rel, vec3 P, vec3 V){
  vec3 L = normalize(uLight - P);
  float r = length(rel); vec2 rh = rel/max(r, 1e-3); vec2 th = vec2(-rh.y, rh.x);
  vec2 h = (L+V).xy;
  float ut = dot(h, th), ur = abs(dot(h, rh));
  float spread = exp(-ut*ut/.012);
  vec3 c = vec3(0.);
  for (int n = 1; n <= 3; n++) c += spectral(1600.*ur/float(n)) / float(n);
  return c * spread * Lcol() * .9;
}

// ---- 7-segment readout ----
float segs(float d){
  if (d < .5) return 63.; if (d < 1.5) return 6.; if (d < 2.5) return 91.; if (d < 3.5) return 79.;
  if (d < 4.5) return 102.; if (d < 5.5) return 109.; if (d < 6.5) return 125.; if (d < 7.5) return 7.;
  if (d < 8.5) return 127.; return 111.;
}
float bit(float m, float i){ return mod(floor(m/pow(2., i)), 2.); }
float sbox(vec2 p, vec2 b){ vec2 d = abs(p)-b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
// returns x: lit segment coverage, y: any segment (ghost)
vec2 digit(vec2 p, float d, float h){
  p.x -= p.y*.12;                              // slight italic, like real panels
  float w = h*.5, t = h*.085;
  float m = segs(d), on = 0., any = 0.;
  for (int i = 0; i < 7; i++){
    float fi = float(i);
    vec2 c; vec2 b;
    if (i == 0){ c = vec2(0., h); b = vec2(w*.42, t*.5); }
    else if (i == 1){ c = vec2(w*.5, h*.5); b = vec2(t*.5, h*.42); }
    else if (i == 2){ c = vec2(w*.5, -h*.5); b = vec2(t*.5, h*.42); }
    else if (i == 3){ c = vec2(0., -h); b = vec2(w*.42, t*.5); }
    else if (i == 4){ c = vec2(-w*.5, -h*.5); b = vec2(t*.5, h*.42); }
    else if (i == 5){ c = vec2(-w*.5, h*.5); b = vec2(t*.5, h*.42); }
    else { c = vec2(0., 0.); b = vec2(w*.42, t*.5); }
    float s = smoothstep(.004, -.002, sbox(p-c, b));
    any = max(any, s); on = max(on, s*bit(m, fi));
  }
  return vec2(on, any);
}
vec2 readout(vec2 p){
  // p relative to the LCD centre
  vec2 r = vec2(0.);
  float h = .095;
  vec2 q = p - vec2(.1, 0.);
  for (int i = 0; i < 4; i++){
    float d = i == 0 ? uDigits.x : i == 1 ? uDigits.y : i == 2 ? uDigits.z : uDigits.w;
    float x = .2*float(i) + (i > 1 ? .07 : 0.) - .32;
    vec2 g = digit(q - vec2(x, 0.), d, h);
    if (i == 0 && d < .5) g.x = 0.;               // no leading zero on minutes
    r = max(r, g);
  }
  float col = smoothstep(.014, .01, length(q - vec2(.03, .05))) + smoothstep(.014, .01, length(q - vec2(.02, -.05)));
  r.x = max(r.x, col*uColon); r.y = max(r.y, col);
  // track number, smaller, at the left
  for (int i = 0; i < 2; i++){
    float d = i == 0 ? uTrack.x : uTrack.y;
    vec2 g = digit(p - vec2(-.56 + .1*float(i), .03), d, .05);
    r = max(r, g);
  }
  // small play mark under the track number
  vec2 a = p - vec2(-.51, -.1);
  float tri = max(max(-a.x - .025, a.x*.55 + abs(a.y) - .018), -1.);
  float pm = smoothstep(.003, -.002, tri);
  r.x = max(r.x, pm*uPlaying); r.y = max(r.y, pm);
  return r;
}

// shadow of the disc (seated or lifted) onto a plane below it
float discShadow(vec3 P, float zd){
  vec3 L = uLight - P;
  if (L.z <= 0. || zd <= P.z) return 1.;
  vec3 Q = P + L*((zd - P.z)/L.z);
  float r = length(Q.xy - uDiscOff);
  float soft = .012 + (zd - P.z)*.35;
  float cover = smoothstep(.125-soft, .125+soft, r) * smoothstep(1.+soft, 1.-soft, r);
  // clear hub lets most light through
  float clear = smoothstep(.2, .2+soft, r) * smoothstep(.36+soft, .36-soft, r);
  return 1. - cover*(1. - .7*clear)*.92;
}
// is the key light blocked by the slab rim when seen from inside the well?
float wellShadow(vec3 P){
  vec3 L = uLight - P;
  vec3 Q = P + L*((0. - P.z)/L.z);
  float d = length(Q.xy) - WELL_R;
  return smoothstep(.02, -.03, d);
}

// ---- materials ----
vec3 metal(vec3 N, vec3 V, vec3 base, float rough, float ao){
  float c = sat(dot(N, V));
  return env(reflect(-V, N), rough) * fresnel(base, c, rough) * ao;
}
vec3 dielectric(vec3 P, vec3 N, vec3 V, vec3 alb, float rough, float shadow, float ao){
  vec3 L = normalize(uLight - P);
  float ndl = sat(dot(N, L));
  vec3 d = alb * (ndl*Lcol()*shadow*.32 + vec3(.05, .048, .046)*ao);
  vec3 F = fresnel(vec3(.04), sat(dot(N, V)), rough);
  return d*(1.-F) + env(reflect(-V, N), rough)*F*ao;
}

vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }

// the printed side of the disc, with motion blur along the spin
vec4 art(vec2 rel){
  vec3 acc = vec3(0.);
  const int N = 16;
  // each sample reads a softer mip level, wide enough to cover the gap to the
  // next one, so a fast spin reads as one smooth smear instead of ghost copies
  float bias = log2(1. + uBlur/float(N)*length(rel)*512.);
  for (int i = 0; i < N; i++){
    float a = uAngle - uBlur*((float(i) + .5)/float(N) - .5);
    vec2 uv = rot(rel, -a)*.5 + .5;
    acc += texture2D(uArt, vec2(uv.x, 1.-uv.y), bias).rgb;
  }
  return vec4(lin(acc/float(N)), 1.);
}

vec3 shadeDisc(vec3 P, vec3 V, vec2 rel, float r, float zd, out float pass){
  pass = 0.;
  vec3 N = vec3(0., 0., 1.);
  float sh = (zd < 0. ? wellShadow(P) : 1.);
  // clamp puck shadow on the disc
  if (zd < PUCK_Z){
    vec3 L = uLight - P; vec3 Q = P + L*((PUCK_Z - P.z)/L.z);
    sh *= 1. - .85*smoothstep(PUCK_R+.03, PUCK_R-.01, length(Q.xy));
  }
  // clear polycarbonate: hub and outer rim
  bool clearHub = r < .36, rim = r > .975;
  if (clearHub || rim){
    pass = .82;
    vec3 F = fresnel(vec3(.05), sat(dot(N, V)), .02);
    // the moulded stacking ring catches a thin line of light
    float ring = smoothstep(.006, 0., abs(r - .3)) * .5;
    return env(reflect(-V, N), .02)*F*sh + ring*env(reflect(-V, normalize(vec3(rel, 2.))), .1)*.2;
  }
  // aluminium layer behind the polycarbonate: mirror + diffraction
  vec3 mirror = env(reflect(-V, N), .03)*vec3(.86, .87, .88) + diffraction(rel, P, V)*sh;
  // faint rings where the data ends / tracks change density
  mirror *= .94 + .06*sin(r*900.);
  float printed = 0.;
  vec3 ink = vec3(0.);
  if (r > .385){
    if (uHasArt > .5){
      vec3 a = art(rel).rgb;
      printed = 1.;
      if (uSilver > .5) printed = smoothstep(.02, .09, dot(a, vec3(.3, .55, .15)));
      ink = dielectric(P, N, V, a, .32, sh, 1.);
    }
  }
  return mix(mirror, ink, printed);
}

vec3 shadeFloor(vec3 P, vec3 V, float zd){
  float r = length(P.xy);
  float sh = wellShadow(P) * discShadow(P, zd);
  float ao = .55 + .45*smoothstep(0., .12, WELL_R - r);
  vec3 N = vec3(0., 0., 1.);
  vec3 alb = vec3(.09, .088, .085) * (.9 + .2*noise(P.xy*90.));
  // spindle shaft and motor boss
  if (r < .09){ alb = vec3(.25); ao *= .9; }
  vec3 c = dielectric(P, N, V, alb, .6, sh, ao);
  return c;
}

vec3 shadeWall(vec3 P, vec3 V){
  vec3 N = normalize(vec3(-P.xy, 0.));
  vec3 L = normalize(uLight - P);
  float lit = sat(dot(N, L));
  float depth = sat(-P.z / WELL_D);
  vec3 c = metal(N, V, vec3(.62, .61, .6), .45, 1. - depth*.6);
  c += vec3(.55, .54, .52)*lit*Lcol()*.12*(1.-depth);
  return c;
}

vec3 shadePuck(vec3 P, vec3 V, vec2 rel, float r){
  // slight dome, lathe grooves, polished chamfer, index dot
  vec3 N = normalize(vec3(rel*.35, 1.));
  float ch = smoothstep(PUCK_R-.03, PUCK_R-.01, r);
  N = normalize(mix(N, normalize(vec3(rel/max(r, 1e-3)*1.2, 1.)), ch));
  float groove = .5 + .5*sin(r*600.);
  vec2 th = normalize(vec2(-rel.y, rel.x)+1e-4);
  // grooves bend the normal radially, so the light runs as a radial streak
  N = normalize(N + vec3(th*0., 0.) + vec3(rel/max(r, 1e-3)*(groove - .5)*.025, 0.));
  vec3 base = mix(vec3(.04, .04, .042), vec3(.75, .74, .72), ch);
  vec3 c = metal(N, V, base, mix(.18, .06, ch), 1.);
  c += vec3(.008)*groove*(1.-ch);
  vec2 dot2 = rot(rel, -uAngle) - vec2(.11, 0.);
  c = mix(c, vec3(.38, .36, .33)*.4, smoothstep(.016, .012, length(dot2)));
  // centre hole
  c *= smoothstep(.018, .028, r);
  return c;
}

vec3 shadeSlab(vec3 P, vec3 V){
  // bead-blasted top, brushed lightly along x
  float streak = noise(vec2(P.x*4., P.y*520.)) - .5;
  float grit = hash(P.xy*900.) - .5;
  vec3 N = normalize(vec3(grit*.03, streak*.05 + grit*.03, 1.));
  // chamfered outer edge
  vec2 q = P.xy - (SLAB_LO + SLAB_HI)*.5; vec2 hs = (SLAB_HI - SLAB_LO)*.5;
  vec2 e = hs - abs(q);
  float edge = min(e.x, e.y);
  if (edge < .035){
    vec2 out2 = e.x < e.y ? vec2(sign(q.x), 0.) : vec2(0., sign(q.y));
    N = normalize(vec3(out2, 1.1));
  }
  float rough = edge < .035 ? .12 : .42;
  vec3 c = metal(N, V, vec3(.80, .79, .77), rough, 1.);
  vec3 L = normalize(uLight - P);
  c += vec3(.5, .49, .47) * sat(dot(N, L)) * Lcol() * .14 * fall(P);
  // the well lip, a polished bevel leaning into the hole
  float r = length(P.xy);
  if (r < WELL_R + LIP){
    vec3 Nl = normalize(vec3(-P.xy/r, 1.3));
    c = metal(Nl, V, vec3(.9, .89, .87), .06, 1.) + vec3(.5)*sat(dot(Nl, L))*Lcol()*.08;
  }
  // LCD window
  vec2 lq = P.xy - LCD_C;
  float lb = sbox(lq, LCD_H);
  if (lb < .025){
    if (lb > 0.){
      // dark bevel round the glass
      vec3 Nb = normalize(vec3(-sign(lq)*step(LCD_H - abs(lq), vec2(.026))*.8, 1.));
      c = metal(Nb, V, vec3(.5), .2, .6);
    } else {
      // backplane under glass; segments sit a little above it and cast shadows
      vec2 lp = lq;
      vec3 Ls = normalize(uLight - P);
      vec2 seg = readout(lp);
      vec2 segS = readout(lp - Ls.xy/Ls.z*.012);
      vec3 plane = vec3(.50, .52, .46);
      float shade = 1. - .5*segS.x - .06*segS.y;
      float ndl = sat(Ls.z);
      vec3 bg = lin(plane) * (ndl*Lcol()*.22 + .05) * shade;
      bg *= .75 + .25*smoothstep(0., .08, -lb);           // edges darker
      vec3 inkc = vec3(.025, .028, .03);
      vec3 col = mix(bg, inkc, seg.x*.92);
      col = mix(col, col*.9, seg.y*(1.-seg.x));            // ghost segments
      vec3 F = fresnel(vec3(.04), sat(V.z), .01);
      c = col*(1.-F) + env(reflect(-V, vec3(0., 0., 1.)), .01)*F;
    }
  }
  // button: machined cap in a ring gap
  vec2 bq = P.xy - BTN_C; float br = length(bq);
  if (br < BTN_R + .014){
    if (br > BTN_R){
      c = vec3(.004);
    } else {
      float dome = .25;
      vec3 Nb = normalize(vec3(bq*dome, 1.));
      float g = .5 + .5*sin(br*600.);
      Nb = normalize(Nb + vec3(bq/max(br, 1e-3)*(g-.5)*.02, 0.));
      float rim = smoothstep(BTN_R-.022, BTN_R-.006, br);
      Nb = normalize(mix(Nb, normalize(vec3(bq/max(br, 1e-3), .9)), rim));
      float ao = 1. - .35*uPress;
      c = metal(Nb, V, vec3(.82, .81, .79), mix(.2, .08, rim), ao);
      c += vec3(.5)*sat(dot(Nb, L))*Lcol()*.08*ao;
      // engraved icon: triangle when stopped, two bars while playing
      vec2 ip = bq;
      float tri = max(-ip.x - .045, ip.x*.62 + abs(ip.y) - .045);
      float bars = min(sbox(ip - vec2(-.028, 0.), vec2(.012, .05)), sbox(ip - vec2(.028, 0.), vec2(.012, .05)));
      float icon = mix(tri, bars, uPlaying);
      float m = smoothstep(.003, -.002, icon);
      float edgeL = smoothstep(.006, 0., abs(icon + .004)) * sat(dot(normalize(-ip+1e-4), L.xy));
      c = mix(c, c*.18, m) + edgeL*.05;
    }
  }
  return c;
}

void main(){
  // camera ray through this pixel
  vec3 ro = uEye;
  vec3 rd = normalize(vec3(v*uHalf/uEye.z, -1.));
  vec3 V = -rd;
  vec3 col = vec3(0.); float alpha = 1.;

  float zd = SEAT + uDiscZ;
  vec3 Pd = ro + rd*((zd - ro.z)/rd.z);
  vec2 dRel = Pd.xy - uDiscOff; float dR = length(dRel);
  bool discHit = dR < 1. && dR > .125;
  vec3 P0 = ro + rd*((0. - ro.z)/rd.z);
  vec2 q = P0.xy - (SLAB_LO + SLAB_HI)*.5; vec2 hs = (SLAB_HI - SLAB_LO)*.5;
  bool onSlab = all(lessThan(abs(q), hs));
  float r0 = length(P0.xy);

  // disc in the air (lifting) is drawn over everything
  bool done = false; float pass = 0.;
  if (discHit && zd > 0.){
    col = shadeDisc(Pd, V, dRel, dR, zd, pass);
    done = pass < .01;
    if (!done) col *= 1.;     // clear parts fall through and add below
  }
  vec3 under = vec3(0.); float underA = 1.;
  if (!done){
    if (onSlab && r0 > WELL_R){
      under = shadeSlab(P0, V);
      under *= discShadow(P0, zd);
    } else if (onSlab || r0 <= WELL_R){
      // inside the well: seated disc, puck, wall, floor
      vec3 Pp = ro + rd*((PUCK_Z - ro.z)/rd.z);
      float pr = length(Pp.xy);
      if (pr < PUCK_R && (zd <= PUCK_Z || !discHit)){
        under = shadePuck(Pp, V, Pp.xy, pr);
      } else if (discHit && zd <= 0.){
        float p2;
        under = shadeDisc(Pd, V, dRel, dR, zd, p2);
        if (p2 > .01){
          vec3 Pf = ro + rd*((-WELL_D - ro.z)/rd.z);
          under += shadeFloor(Pf, V, zd)*p2;
        }
      } else {
        vec3 Pf = ro + rd*((-WELL_D - ro.z)/rd.z);
        if (length(Pf.xy) < WELL_R) under = shadeFloor(Pf, V, zd);
        else {
          // ray-cylinder: where does it meet the wall?
          float a = dot(rd.xy, rd.xy), b = 2.*dot(ro.xy, rd.xy), c2 = dot(ro.xy, ro.xy) - WELL_R*WELL_R;
          float t = (-b + sqrt(max(b*b - 4.*a*c2, 0.)))/(2.*a);
          under = shadeWall(ro + rd*t, V);
        }
      }
    } else {
      // the table: left transparent, only the deck's shadow darkens the page
      vec3 L = normalize(uLight - P0);
      vec2 off = -L.xy/L.z*.1;
      vec2 sq = abs(P0.xy - off - (SLAB_LO + SLAB_HI)*.5) - hs;
      float d = length(max(sq, 0.)) + min(max(sq.x, sq.y), 0.);
      vec2 cq = abs(q) - hs;
      float dc = length(max(cq, 0.));
      float sh = .5*smoothstep(.16, -.04, d) + .3*smoothstep(.03, 0., dc);
      sh += (1. - discShadow(vec3(P0.xy, 0.), zd))*.55;
      under = vec3(0.); underA = sat(sh);
    }
    if (pass > .01) col += under*pass;
    else { col = under; alpha = underA; }
  }

  // tone map (ACES fit) and back to sRGB
  col *= 1.25;
  col = (col*(2.51*col + .03))/(col*(2.43*col + .59) + .14);
  col = pow(sat3(col), vec3(1./2.2));
  col += (hash(gl_FragCoord.xy + uSeed) - .5)/255.;
  gl_FragColor = vec4(col*alpha, alpha);
}
`.replace("pow(sat3(col)", "pow(clamp(col, 0., 1.)");

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  // world -> CSS pixel, for placing the real button over the drawn one
  const EYE = [0, -0.29, 9], HALF = [1.56, 1.86];

  window.Deck = function Deck(canvas) {
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false, alpha: true })
      || canvas.getContext("experimental-webgl");
    if (!gl) return null;
    let prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) { console.warn(e); return null; }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    for (const n of ["uEye", "uHalf", "uLight", "uAngle", "uBlur", "uDiscZ", "uHasArt", "uSilver", "uPress", "uPlaying", "uSeed", "uDiscOff", "uDigits", "uTrack", "uColon", "uArt"])
      U[n] = gl.getUniformLocation(prog, n);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
    gl.uniform1i(U.uArt, 0);

    const state = {
      angle: 0, blur: 0, discZ: 0, offX: 0, hasArt: 0, silver: 0, press: 0, playing: 0,
      digits: [0, 0, 0, 0], track: [0, 1], colon: 1, light: [-1.6, 2.0, 5.2],
    };
    let scale = Math.min(window.devicePixelRatio || 1, 2);
    let slow = 0;

    function setArt(img) {
      if (!img) { state.hasArt = 0; return; }
      // square power-of-two copy so it can have mipmaps (used for the spin blur)
      const c = document.createElement("canvas"); c.width = c.height = 1024;
      const x = c.getContext("2d");
      const s = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
      x.drawImage(img, ((img.naturalWidth || img.width) - s) / 2, ((img.naturalHeight || img.height) - s) / 2, s, s, 0, 0, 1024, 1024);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      state.hasArt = 1;
    }

    function size() {
      const r = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width * scale)), h = Math.max(1, Math.round(r.height * scale));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      return r;
    }

    function draw() {
      const t0 = performance.now();
      size();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform3fv(U.uEye, EYE);
      gl.uniform2fv(U.uHalf, HALF);
      gl.uniform3fv(U.uLight, state.light);
      gl.uniform1f(U.uAngle, state.angle);
      gl.uniform1f(U.uBlur, state.blur);
      gl.uniform1f(U.uDiscZ, state.discZ);
      gl.uniform2f(U.uDiscOff, state.offX, 0);
      gl.uniform1f(U.uHasArt, state.hasArt);
      gl.uniform1f(U.uSilver, state.silver);
      gl.uniform1f(U.uPress, state.press);
      gl.uniform1f(U.uPlaying, state.playing);
      gl.uniform1f(U.uSeed, Math.random() * 100);
      gl.uniform4fv(U.uDigits, state.digits);
      gl.uniform2fv(U.uTrack, state.track);
      gl.uniform1f(U.uColon, state.colon);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // phones that can't keep up get fewer pixels
      gl.finish && 0;
      const dt = performance.now() - t0;
      slow = dt > 14 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 20 && scale > 1) { scale = Math.max(1, scale - 0.25); slow = 0; }
    }

    // centre of the button in CSS pixels, from the same camera
    function project(x, y, z) {
      const r = canvas.getBoundingClientRect();
      const k = EYE[2] / (EYE[2] - z);
      const nx = ((x - EYE[0]) * k) / HALF[0], ny = ((y - EYE[1]) * k) / HALF[1];
      return [(nx + 1) / 2 * r.width, (1 - ny) / 2 * r.height, r.width / (HALF[0] * 2)];
    }

    return { state, draw, setArt, project, button: [0.86, -1.52, 0.2] };
  };
})();

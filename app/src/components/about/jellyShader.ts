// A soft rounded cube of coloured jelly, ray-marched, with the logo floating inside.
// K picks the pattern: 0 figma, 1 ribbon, 2 light, 4 silk, 5 folds.
export const JELLY_SHADER = `precision highp float;uniform vec2 R;uniform float T,P,K;uniform vec4 M;uniform vec3 A,B1,C1;uniform sampler2D G;
#define PI 3.14159265
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
const vec3 B=vec3(.68,.66,.44);
vec3 loc(vec3 p){p.yz*=rot(-.34+M.y);p.xz*=rot(M.x);p.x+=M.z*(p.z+.2)*.9;p.y+=M.w*(p.z+.2)*.9;return p;}
float sd(vec3 p){vec3 q=abs(p)-B+.30;vec3 m=max(q,0.);float l=pow(pow(m.x,2.5)+pow(m.y,2.5)+pow(m.z,2.5),1./2.5);return l+min(max(q.x,max(q.y,q.z)),0.)-.30;}
float map(vec3 p){return sd(loc(p))*.62;}
vec3 nrm(vec3 p){vec2 e=vec2(.004,0);return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));}
vec3 nl(vec3 p){vec2 e=vec2(.004,0);return normalize(vec3(sd(p+e.xyy)-sd(p-e.xyy),sd(p+e.yxy)-sd(p-e.yxy),sd(p+e.yyx)-sd(p-e.yyx)));}
float n2(vec2 p){return .5+.25*(sin(p.x*1.3+sin(p.y*1.7))+sin(p.y*1.1+sin(p.x*1.9+1.3)));}
vec3 ramp(float x){x=clamp(x,0.,1.);return x<.5?mix(A,B1,smoothstep(0.,.5,x)):mix(B1,C1,smoothstep(.5,1.,x));}
vec3 pat(vec2 u){float t=T*.6;
 if(K<.5){ // Figma: its five colours melt together
  float x=clamp(.56-u.y*.82+u.x*.12+.07*sin(u.x*2.4+t)+.04*sin(u.y*3.+t*1.3),0.,1.)*4.;
  vec3 c=mix(vec3(.96,.27,.09),vec3(1.,.40,.36),smoothstep(0.,1.,x));c=mix(c,vec3(.62,.30,1.),smoothstep(1.,2.,x));c=mix(c,vec3(.06,.70,1.),smoothstep(2.,3.,x));return mix(c,vec3(.02,.84,.50),smoothstep(3.,4.,x));}
 if(K<1.5){ // one bright ribbon
  float y=u.y+.17*sin(u.x*2.6+t)+.05*sin(u.x*5.1-t);vec3 c=ramp(.46*smoothstep(.75,-.65,y));c+=C1*.040/(abs(y+.06)+.034);return c+B1*.020/(abs(y+.44)+.05);}
 if(K<2.5){ // soft light through the jelly
  float a=n2(u*2.1+vec2(t*.5,0.)),b=n2(u.yx*2.7-vec2(0.,t*.4)+3.);return ramp(.30+.75*smoothstep(.25,.8,a*.6+b*.5));}
 if(K>4.5){ // Claude Code: the peach to orange gradient in moving silk folds
  float f=u.x*.95+u.y*.70+.36*sin(u.y*2.1+t*1.15)+.14*sin(u.x*3.8-t*.8),w=.5+.5*sin(f*5.6-t*.6+1.6),x=5.*w;
  vec3 c=mix(vec3(0.992,0.271,0.000),vec3(0.996,0.337,0.000),clamp(x,0.,1.));c=mix(c,vec3(1.000,0.416,0.208),clamp(x-1.,0.,1.));c=mix(c,vec3(1.000,0.506,0.384),clamp(x-2.,0.,1.));c=mix(c,vec3(1.000,0.600,0.490),clamp(x-3.,0.,1.));c=mix(c,vec3(0.996,0.686,0.486),clamp(x-4.,0.,1.));return pow(c,vec3(1.,.92,.80))*(1.03-.09*w)+vec3(.10,.09,.05)*pow(w,14.);}
 // silk folds
 float f=u.x*.9+u.y*.75+.34*sin(u.y*2.2+t)+.12*sin(u.x*4.-t*.7);float s=.5+.5*sin(f*5.4);return ramp(.12+.80*pow(s,1.7))+C1*.22*pow(s,14.);}
vec3 back(vec3 p,vec3 d){ // walk inside the jelly, bounce once off a side wall, land on the bottom
 float t=.02,side=0.;for(int i=0;i<26;i++){float h=-sd(p+d*t);if(h<.002)break;t+=max(h,.004);}
 vec3 q=p+d*t,n=nl(q);if(n.z>-.55){side=smoothstep(-.55,.1,n.z);d=normalize(reflect(d,-n)+vec3(0.,0.,-.35));}
 float z=(q.z+B.z)/max(-d.z,.12);vec2 u=q.xy+d.xy*z*mix(.0,.75,side);return pat(u)*(1.-.30*side)+C1*.16*side;}
float ico(vec3 p,vec3 d){float t=(p.z-.16)/max(-d.z,.08);vec2 u=(p.xy+d.xy*t)/.98+vec2(.5,.48);u.y=1.-u.y;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return 0.;return texture2D(G,u).a;}
float box2(vec2 p,vec2 b,float r,float s){vec2 q=abs(p)-b+r;return smoothstep(s,-s,length(max(q,0.))+min(max(q.x,q.y),0.)-r);}
uniform float I;
void main(){vec2 u=(gl_FragCoord.xy*2.-R)/R.y;u*=.90;u.y=(u.y+.70)/(1.-.20*P)-.70;u.x/=1.+P*(.05+.07*(1.-smoothstep(0.,1.1,abs(u.y+.18))));vec3 o=vec3(u*.80,3.),d=normalize(vec3(u*.10,-1.));float t=1.8,h=1.;
 for(int i=0;i<80;i++){h=map(o+d*t);if(h<.0012||t>5.)break;t+=h;}
 if(h>.004){gl_FragColor=vec4(0.);return;}
 vec3 p=o+d*t,n=nrm(p),q=loc(p);
 vec3 a=normalize(loc(p+refract(d,n,1./1.33)*.01)-q),b=normalize(loc(p+refract(d,n,1./1.37)*.01)-q),c=normalize(loc(p+refract(d,n,1./1.42)*.01)-q);
 vec3 col=vec3(back(q,a).r,back(q,b).g,back(q,c).b);
 float nv=max(0.,dot(-d,n)),fr=pow(1.-nv,3.2);
 col=pow(max(col,0.),vec3(1.+1.1*(1.-nv)))*(.88+.14*nv);
 col+=(col*.7+C1*.08)*smoothstep(-.10,-.60,q.y)*smoothstep(-.68,-.44,q.y);
 float g=ico(q,b),sh=0.;for(int i=0;i<4;i++){float f=float(i);sh+=ico(q+vec3(-.012-.008*f,.022+.014*f,0.),b);}
 col*=1.-.30*(sh*.25)*(1.-g);col=mix(col,vec3(I),g*.97);
 vec3 r=reflect(d,n);vec2 e=r.xy/max(.25,r.z+1.2);
 float top=box2(e-vec2(0.,.76),vec2(.50,.17),.12,.018);
 float win=box2(e-vec2(-.62,.10),vec2(.040,.32),.04,.012);
 float win2=box2(e-vec2(.70,-.02),vec2(.010,.20),.01,.012);
 col=mix(col,col*.40+.62,top*(.50+.35*smoothstep(.55,.95,e.y)));
 col+=win*.62+win2*.35;
 col+=pow(max(0.,dot(r,normalize(vec3(-.5,.62,.75)))),160.)*1.1;
 col=mix(col,mix(C1,vec3(1.),.55),fr*.42);
 gl_FragColor=vec4(clamp(col,0.,1.),1.);}`

// One shadow depth capture per static area. No bloom, screen-space
// occlusion or new shadow passes while walking.
import {
  DepthTexture,
  WebGLRenderTarget,
  OrthographicCamera,
  Matrix4,
  MeshBasicMaterial,
  DoubleSide,
  type WebGLRenderer,
  type Scene,
} from 'three'
export function captureSun(
  renderer: WebGLRenderer,
  scene: Scene,
  exterior = false,
) {
  const depthTexture = new DepthTexture(1536, 1536)
  const target = new WebGLRenderTarget(1536, 1536, { depthTexture })
  const r = exterior ? 8 : 3.4
  const sun = new OrthographicCamera(-r, r, r, -r, 0.1, exterior ? 30 : 18)
  sun.position.set(8, 5.65, 6.45)
  sun.lookAt(0, 0, 2.0)
  if (exterior) {
    sun.position.set(10, 7.5, 11.5)
    sun.lookAt(-1, 0, 3.5)
  }
  sun.updateMatrixWorld()
  const flat = new MeshBasicMaterial({ side: DoubleSide })
  scene.overrideMaterial = flat
  renderer.setRenderTarget(target)
  renderer.render(scene, sun)
  renderer.setRenderTarget(null)
  scene.overrideMaterial = null
  flat.dispose()
  return {
    target,
    uniforms: {
      sunDepth: { value: depthTexture },
      sunMatrix: {
        value: new Matrix4().multiplyMatrices(
          sun.projectionMatrix,
          sun.matrixWorldInverse,
        ),
      },
    },
  }
}
export const vertexShader = `
varying vec3 p,n,tint;
varying vec2 vUv;
attribute vec3 tone;
varying vec3 shadowPos;
uniform mat4 sunMatrix;
#if defined(HEDGE) || defined(CURTAIN)
uniform float wind;
#endif
void main(){
 p=position;n=normal;tint=tone;vUv=uv;
 #ifdef HEDGE
 p.z+=.04*uv.y*uv.y*sin(1.55*wind+position.x*.77+position.z*1.29);
 #endif
 #ifdef CURTAIN
 float hem=1.-position.y/2.812;
 p.x+=.019*hem*hem*sin(wind*1.91+position.z*6.4+position.y*.8);
 #endif
 shadowPos=(sunMatrix*vec4(p,1.)).xyz*.5+.5;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
export const fragmentShader = `
uniform sampler2D surface;
uniform sampler2D sunDepth;
uniform float kind;
varying vec3 p,n,tint,shadowPos;
varying vec2 vUv;
float sat(float f){return clamp(f,0.,1.);}
float noise(vec2 st){
 vec3 a=fract(vec3(st.xyx)*.1031);
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float fade(float d,float width){float t=sat(d/width);return t*(2.-t);}
float box(vec2 q,vec2 s){return length(max(abs(q)-s,vec2(0.)));}
vec3 dusk(vec3 view){
 vec2 uv=view.xz*3.;
 float cloud=sin(uv.x*4.+sin(uv.y*5.))*sin(uv.y*3.+cos(uv.x*3.));
 float west=smoothstep(.08,1.,view.z+.18*view.x);
 return mix(vec3(.214,.224,.271),vec3(.51,.438,.42),west*pow(1.-abs(view.y),1.6))+.012*cloud;
}
float visibility(){
 vec3 coord=shadowPos;
 float v=0.;
 for(int i=0;i<8;i++){
  float angle=float(i)*2.39996;
  vec2 offset=vec2(cos(angle),sin(angle))*(.00055+.00041*float(i));
  v+=step(coord.z-.0012,texture2D(sunDepth,coord.xy+offset).x);
 }
 return v*.125;
}
void main(){
 vec3 N=normalize(n);
 vec3 V=normalize(cameraPosition-p);
 if(dot(N,V)<0.) N=-N;
 vec3 tex=texture2D(surface,vUv).rgb;
 vec3 albedo=tex*tint;
 vec3 L=normalize(vec3(1.,.70625,.55625));
 vec3 R=reflect(-V,N);
 if(kind>=17.){
   vec3 c=albedo;
   vec3 q=p-vec3(0.,-3.46,0.);
   if(kind==17.||kind==21.||kind==22.){
     float stair=1.-smoothstep(-2.21,-1.96,p.x);
     float hall=1.-smoothstep(.6,1.4,abs(p.z-1.));
     float surround=smoothstep(-.03,.56,q.y)*(1.-smoothstep(2.63,3.68,q.y));
     float inc=.42+.21*N.y+.08*N.x;
     float bulbs=0.;
     for(int i=0;i<6;i++){
        vec3 emitter=i==0?vec3(-6.14,2.44,1.):i==1?vec3(-2.9,2.44,.99):i==2?vec3(.52,2.44,1.):i==3?vec3(.35,2.44,-1.9):i==4?vec3(1.49,1.59,4.61):vec3(-1.54,1.59,4.54);
        vec3 v=emitter-q;
        bulbs+=(.22+.78*max(dot(N,normalize(v)),0.))/(1.+1.45*dot(v,v));
     }
     vec3 colour=vec3(.35,.307,.295)*(inc+.22)+vec3(1.27,.895,.56)*bulbs*(1.34+.38*surround);
     float spill=exp(-.61*abs(p.x+7.4))+exp(-.79*abs(p.x-2.03));
     colour+=vec3(.97,.756,.566)*spill*(.24+.7*hall);
     if(q.y<.04){
       float nearWall=max(.0,abs(p.z-1.)-.67);
       float contact=box(p.xz-vec2(-.57,3.78),vec2(.62,.34));
       colour*=.52+.48*fade(contact,.51);
       colour*=.69+.31*fade(abs(p.z+1.69),.43);
       if(hall>.1)colour*=1.-.47*smoothstep(0.,.36,nearWall);
     }
     float upper=smoothstep(-1.4,-.1,p.y);
     float lift=exp(-.26*abs(p.z+3.9));
     colour=mix(colour,vec3(.69,.512,.347)*(.42+lift+.37*N.y),upper);
     colour+=vec3(.31,.218,.15)*stair*exp(-.23*abs(p.z+3.));
     if(kind>=21.)colour=vec3(1.12,.923,.765)*(.86+.18*surround);

     // A cool shaft through the open yard door crosses the old lino.
     if(kind==17. && p.x< -4.596 && q.y<3.33 && abs(p.z-1.)<2.07){
       float entry=sat(1.-abs(p.z-1.16-.31*(p.x+7.35))/.81);
       float beam=smoothstep(.04,.29,entry)*sat(1.-.29*(p.x+7.35)-.44*q.y);
       colour*=vec3(.88,.976,1.1);
       colour+=vec3(.94,.937,.86)*beam;
       if(q.y<.041)colour*=.41+.59*fade(min(p.z+.085,2.222-p.z),.47);
       if(q.y>.895&&q.y<1.86&&(p.z<-.1||p.z>2.18)){
         float wall=max(0.,min(p.z+.764,2.872-p.z));
         colour*=1.-.53*(1.-fade(min(wall+q.y-.902,1.899-q.y),.296))*(1.-fade(wall,.36));
         if(q.y<.99 && N.y>.5){
           float d=min(length(p.xz-vec2(-6.413,2.434))-.135,box(p.xz-vec2(-5.706,2.677),vec2(.231,.18)));
           d=min(d,length(p.xz-vec2(-4.914,2.603))-.087);
           colour*=.29+.71*fade(d,.089);
         }
       }
     }
     if(kind==17. && p.x> -4.4 && p.x< -1.33 && p.z>1.5 && p.z<1.957 && q.y>1.05){
       float frame=box(vec2(min(abs(p.x+3.305),abs(p.x+2.022)),q.y-1.789),vec2(.504,.395));
       if(p.z>1.908)colour*=.55+.45*fade(frame,.119);
     }
     if(kind==17. && p.x> -2. && p.z>2.13 && q.y<3.3){
       float gap=abs(p.x+.12);
       float behind=1.-smoothstep(.0,.62,abs(p.z-4.84));
       colour*=vec3(.871,.866,.923);
       colour+=vec3(.77,.756,.712)*behind/(1.+19.*gap);
       if(p.z>4.71&&abs(p.x+.121)<1.226){
         float ridge=1.-smoothstep(4.788,4.903,p.z);
         colour*=.62+.61*ridge;
       }
       if(q.y<.04){
         float base=min(box(p.xz-vec2(-1.605,3.425),vec2(.33,.874)),box(p.xz-vec2(1.68,3.05),vec2(.35,.531)));
         colour*=.35+.65*fade(base,.38);
       }
       if(p.z>3.43&&p.z<4.135&&p.x> -1.22&&p.x<.07&&q.y>.51&&q.y<.621){
          vec2 v=p.xz-vec2(-.58,3.78);
          vec2 d=mat2(.996,-.09,.09,.996)*v;
          float contact=min(box(d,vec2(.22,.145)),length(p.xz-vec2(-.16,3.734))-.09);
          if(q.y<.53)colour*=.26+.74*fade(contact,.058);
          if(q.y>.569)colour*=1.23*(.72+.28*fade(abs(d.x),.044));
       }
     }
     // Reflected tungsten light dies quickly in the dark timber pigeonholes.
     if(kind==17. && p.x> -1.12 && p.x<1.98 && p.z<.26 && q.y<3.34){
       vec3 desk=p-vec3(1.562,-2.052,-2.074);
       float pool=1./(1.+11.*dot(desk,desk));
       float shade=1.-smoothstep(1.4,1.54,q.y);
       colour*=vec3(.85,.915,1.01)*(.54+.46*fade(1.98-p.x,.72));
       colour+=vec3(1.59,1.23,.62)*pool*shade;
       float falloff=.71+.29*fade(3.25+p.z,.36);
       colour*=falloff;
       if(p.z< -3.11 && p.z> -3.36 && q.y>1.02 && q.y<2.71){
         vec2 cell=abs(fract((p.xy-vec2(-.85,-2.456))/vec2(.37,.34))-.5);
         colour*=.6+.4*fade(.5-max(cell.x,cell.y),.28);
       }
       if(p.z< -1.61 && p.z> -2.45 && q.y<1.094){
         colour*=.66+.34*fade(abs(q.y-1.007),.21);
         if(q.y>1.08){
           float contact=min(length(p.xz-vec2(.651,-1.813))-.074,box(p.xz-vec2(.045,-1.95),vec2(.267,.046)));
           contact=min(contact,box(p.xz-vec2(-.682,-1.964),vec2(.133,.109)));
           contact=min(contact,box(p.xz-vec2(1.018,-1.976),vec2(.239,.148)));
           contact=min(contact,length(p.xz-vec2(1.562,-2.074))-.125);
           colour*=.18+.82*fade(contact,.083);
         }
       }
       // Afternoon light through the open vestibule washes the jamb and counter.
       float strip=q.y-1.51-.52*p.x-.32*p.z;
       float band=1.-smoothstep(.074,.24,abs(strip));
       colour+=vec3(1.04,.789,.376)*band*(.46+.54*max(N.y,0.))*smoothstep(-2.85,-1.8,p.z);
     }
     if(kind==17. && abs(p.x+2.91)<.83 && p.z<.3){
       float above=p.y+3.46*(1.-sat((-p.z-.1)/4.75));
       float wall=abs(p.x+2.91);
       // Oblique spill from the leadlight with shadows cast by the balustrade.
       float glass=p.y+(p.z+6.06)*.94;
       float beam=fade(min(glass-.96,2.64-glass),.27)*fade(abs(glass-1.8),.092);
       float bars=fade(abs(fract((p.z+p.y*.48)*4.21)-.5),.23);
       float baluster=mix(1.,.41+.59*bars,smoothstep(.48,.62,wall));
       float pool=1./(1.+1.83*dot(p-vec3(-2.92,2.44,-5.5),p-vec3(-2.92,2.44,-5.5)));
       colour*=vec3(.72,.814,.968)*(.69+.31*fade(.73-wall,.31));
       colour+=vec3(1.16,.86,.533)*pool;
       colour+=vec3(1.27,.871,.49)*beam*baluster*(.34+.66*max(0.,N.y))*(.51+.49*fade(abs(p.x+3.15),.065));
       if(p.z<-.1 && p.z> -4.85 && above<.26){
         float edge=fract((-p.z-.1)/.2375);
         colour*=.56+.44*fade(1.-edge,.41);
         colour*=.76+.24*fade(abs(above-.18),.09);
       }
     }
     if(kind==17.&&p.y>-.02&&p.z<0.&&p.x> -2.12){
       vec3 delta=p-vec3(-1.4,2.44,-3.8);
       colour*=vec3(.53,.55,.64)*(.61+.39*fade(p.y,.69));
       colour+=vec3(1.19,.76,.38)/(1.+1.83*dot(delta,delta));
     }
     c*=colour;
     if(kind==17.&&abs(p.x-.42)<1.6&&p.z< -1.64&&p.z> -2.43&&q.y>1.08&&q.y<1.094)
       c+=vec3(.87,.46,.184)*pow(max(0.,dot(R,normalize(vec3(1.562,1.417,-2.074)-q))),14.)*(.3+tex.r);
     if(kind==17.&&N.y>.85)c+=vec3(.088,.055,.036)*bulbs;
     if(kind==17.&&p.x<-.47&&p.x>-.92&&q.y>1.085&&q.y<1.3&&p.z< -1.78&&p.z> -2.13){
        c+=vec3(.32,.273,.238)*pow(sat(dot(R,normalize(vec3(.68,.54,.49)))),7.)+.029;
     }

   }else if(kind==38.){
     float pleat=.88+.12*cos(vUv.x*251.327);
     c=albedo*pleat*(.82+.36*sin(vUv.y*3.14159));
   }else if(kind==37.){
     vec2 stripe=abs(fract(vUv*vec2(7.,8.))-.5);
     float thread=1.-smoothstep(.036,.091,min(stripe.x,stripe.y));
     c=albedo*mix(vec3(.92,.793,.615),vec3(.43,.174,.11),thread);
     c*=.78+.24*sin(vUv.x*25.);
   }else if(kind==36.){
     // Brushed steel picks up a bright strip of the open back door.
     float strip=pow(sat(1.-abs(R.y-.23)),9.);
     float edge=pow(1.-sat(dot(V,N)),3.);
     c=vec3(.196,.181,.147)+vec3(.56,.57,.55)*(.5*strip+.56*edge+.18*N.y+.21*tex.r);
     if(q.y<.92)c*=.43;
   }else if(kind==31.){
     float glint=pow(sat(dot(R,normalize(vec3(.49,.8,.31)))),19.);
     float edge=pow(1.-sat(dot(N,V)),3.);
     float band=pow(1.-abs(R.y-.17)*.77,9.);
     c=albedo*(vec3(.39,.32,.26)+vec3(.83,.68,.45)*max(N.y,0.)+.36*edge)+vec3(1.,.82,.57)*(1.1*glint+.41*band);
   }else if(kind==32.){
     vec2 d=vUv-.5;
     vec2 lead=abs(fract(vec2(d.x*4.6+d.y*6.9,d.x*4.6-d.y*6.9))-.5);
     float rim=max(abs(d.x)*.83,abs(d.y));
     float bead=smoothstep(.006,.028,min(lead.x,lead.y));
     vec3 glass=mix(vec3(1.1,.946,.76),vec3(.23,.49,.43),step(.379,rim));
     if(abs(d.x)>.352)glass=vec3(1.39,.603,.182);
     c=glass*bead*(.54+.6*tex.r+.17*sin(12.*d.x+cos(d.y*17.))+.065*cos(38.*d.y+sin(d.x*32.)))+.08;
   }else if(kind==33.){
     float glow=pow(1.-sat(abs(dot(N,V))),2.);
     c=vec3(.019,.238,.162)*(.4+.93*tex.g+.38*glow)+vec3(.87,.97,.79)*pow(max(dot(R,normalize(vec3(.26,.74,.73))),0.),32.);
   }else if(kind==34.){
     // Chicken wire. Fading fine strands at a distance avoids a shimmering grid.
     vec2 cell=(p.xy+vec2(10.5,3.46))*vec2(19.,22.);
     cell.x+=.04*sin(2.31*cell.y);
     vec2 line=abs(fract(cell+.5)-.5);
     vec2 pixel=max(fwidth(cell),vec2(.001));
     vec2 coverage=1.-smoothstep(vec2(.016),vec2(.023)+.52*pixel,line);
     float strand=max(coverage.x,coverage.y);
     if(strand<.49||max(pixel.x,pixel.y)>.88)discard;
     c=vec3(.46,.425,.357)*(.32+.68*strand)*(.84+.32*tex.r);
   }else if(kind==24.){
     // Ground contact and soft, offset shadows for the shed, run and stairs.
     vec2 yard=p.xz;
     // The photograph includes the old gate toe. Keep just the path here.
     if(p.x< -14.62 && abs(p.z-6.16)<.88)
       c=texture2D(surface,vec2(.505+(vUv.x-.505)*1.34,.305+(vUv.y-.38)*.9)).rgb;
     float shed=box(yard-vec2(-12.78,-.45),vec2(1.43,2.42));
     float coop=box(yard-vec2(-10.55,.37),vec2(.87,1.89));
     float building=box(yard-vec2(-5.,.5),vec2(2.56,4.71));
     float steps=box(yard-vec2(-7.3,6.),vec2(2.08,.84));
     float border=min(11.8-p.z,p.z+3.02);
     float contact=min(min(shed,coop),min(building,min(steps,border)));
     float shade=min(box(yard-vec2(-12.39,-.17),vec2(1.85,2.76)),box(yard-vec2(-10.26,.61),vec2(1.07,2.09)));
     c*=vec3(1.08,1.035,.95);
     c*=.42+.58*fade(contact,.47);
     c*=.61+.39*fade(shade,.34);
     c*=.67+.33*fade(steps,.68);
     c*=.72+.28*fade(11.84-p.z,.92);
     c*=.54+.46*fade(p.x+15.4,.68);
     float handle=length((p.xz-vec2(-11.71,2.26))*vec2(1.,.52));
     c*=.28+.72*fade(handle,.098);
     c+=.012;
   }else if(kind==30.){
     c=dusk(-V);
   }else if(kind==29.||kind==35.){
     if(texture2D(surface,vUv).a<.43)discard;
     if(kind==35.)c*=vec3(.92,1.124,.852);
     else c*=vec3(.91,.82,.97)*(.5+.59*smoothstep(.04,.88,vUv.y));
   }else if(kind==28.){
     vec2 leaf=2.*vUv-1.;
     if(dot(leaf,leaf)>1.-.11*noise(floor(vUv*48.)))discard;
     c=texture2D(surface,vec2(.129+.121*leaf.x,.891+.097*leaf.y)).rgb;
     if(c.b>c.r*.98&&c.b>.42)discard;
     c*=.88+.17*leaf.y;
   }else if(kind==27.){
     c=vec3(.685,.769,.819);
   }else if(kind==25.||kind==26.){
     if(kind==26.&&p.z>5.48&&p.z<6.84&&q.y<2.16)discard;
     // Wrap the brick beyond the shed, where the source photo's clothesline
     // would otherwise end halfway across the wall.
     if(kind==26.&&vUv.x<.323&&vUv.y<.665){
       float x=.323-abs(mod(.323-vUv.x,.188)-.094)+.094;
       c=mix(texture2D(surface,vec2(x,vUv.y)).rgb,c,smoothstep(.621,.665,vUv.y));
     }
     float haze=kind==26.?smoothstep(1.6,2.93,p.y):smoothstep(3.2,5.83,p.y);
     c=mix(c*vec3(1.06,1.029,.963)+.035,vec3(.685,.769,.819),haze);
   }else if(kind==19.||kind==23.){
     float amount=max(dot(N,normalize(vec3(.54,.7,.68))),0.);
     float dapple=sin(p.x*5.+sin(p.z*2.5)+p.y*3.1)*cos(p.y*5.3+p.z*3.);
     c*=vec3(.56,.519,.474)+amount*vec3(.78,.559,.317)*(.84+.15*dapple);
     c*=.59+.41*fade(q.y,.34);
     if(kind==23.){
       c*=1.26;
       if(q.y>.413&&tint.r<.6){
         c*=vec3(.87,.99,1.14);
         c+=vec3(.36,.29,.21)*pow(sat(dot(R,normalize(vec3(.31,.79,.43)))),11.);
       }
     }
     if(kind==19.){

       if(p.x< -9.68&&p.x> -11.31&&p.z<2.216&&p.z> -1.45&&q.y<1.39){
         c*=.56+.42*fade(p.z-1.35,1.12);
       }
       if(p.z>1.92&&p.z<2.15&&p.x< -11.32&&p.x> -14.27){
         c*=.47+.53*fade(2.24-q.y,.51);
         c*=.51+.49*fade(abs(p.x+11.315),.32);
         if(p.z<2.0){
           float tool=min(box(vec2(p.x+11.9,q.y-.479),vec2(.154,.043)),box(vec2(p.x+11.727+.26*q.y,q.y-.246),vec2(.018,.209)));
           c*=.49+.51*fade(tool,.066);
         }
       }
       // Dappled sun through the canopy on the cladding and the lane.
       if(p.x< -9.3){
         vec2 d=p.xz-vec2(.68,.91)*q.y;
         float leaf=sin(6.2*d.x+cos(3.6*d.y))+sin(5.3*d.y+sin(4.1*d.x));
         float fine=sin(21.*d.x+cos(8.*d.y))*sin(16.*d.y+cos(12.*d.x));
         float shade=smoothstep(.27,1.21,leaf+.54*fine);
         c*=mix(vec3(1.),vec3(.56,.629,.722),shade);
         if(p.x< -15.26)c*=vec3(1.28,1.34,1.44);
       }
       float weather=.94+.06*sin(31.*p.x+sin(p.z*22.));
       c*=weather*(.91+.14*dapple);
       if(p.y> -1.25&&p.x< -7.7)c*=.79+.21*max(N.y,.0);
       if(p.x> -7.8&&p.z<5.28)c*=.64+.36*fade(-p.y,.93);
     }
   }else if(kind==20.){
     c*=vec3(1.,.962,.938)*(.88+.21*abs(N.y)+.085*abs(N.x));
     if(p.x<4.04&&p.y>6.1){
       float cloud=smoothstep(.01,.06,c.b-c.r);
       c=mix(c,dusk(-V),max(smoothstep(8.65,9.22,p.y),cloud*smoothstep(6.1,9.1,p.y)));
     }
     if(p.x>=4.04&&p.y>2.21)c=mix(c,dusk(-V),smoothstep(2.21,4.23,p.y));
     if(p.x>4.02&&p.x<9.63&&abs(p.z-1.)<2.21&&q.y<1.13-.4545*(p.x-4.)){
       vec3 raw=c;
       float side=abs(p.z-1.);
       float stain=.5+.5*sin(p.x*3.27+p.z*4.2+sin(6.*p.z+1.73*p.x));
       float wall=1.-smoothstep(1.23,1.62,side);
       float corners=.52+.48*fade(abs(side-1.62),.38);
       c*=mix(vec3(.58,.51,.45),vec3(1.,.93,.86),.74*stain+.26*wall)*corners;
       if(N.x>.81)c*=.87;
       float stepDepth=fract((p.x-4.)/.33);

       if(N.y>.82)c*=.71+.31*fade(stepDepth,.39);
       float leaves=sin(10.*p.x+cos(9.*p.z+p.x))*sin(11.*p.z+sin(7.*p.x));
       float sun=1.-smoothstep(.06,.69,abs(p.z-1.41+.36*sin(1.76*p.x)+leaves*.18));
       c*=1.+.095*sin(.6+p.x*1.94+p.z*1.5);
       c+=vec3(.136,.086,.041)*sun*wall*(.62+.28*leaves);
       c=mix(c,raw,smoothstep(.48,1.11,q.y+.4545*(p.x-4.)));
       c+=vec3(.046,.027,.016)*stain*wall*max(0.,N.y);
     }
     if(p.x>9.29&&p.x<10.08&&abs(p.z-1.)>1.37){
       c*=.79+.26*max(N.y,0.)+.09*N.z;
       if(p.y> -3.93)c*=.53+.52*max(0.,dot(N,L));
       c*=.85+.15*fade(abs(p.y+4.42),.22);
       c*=.52+.48*fade(p.y+6.01,.44);
     }
     if(p.x>4.05&&p.x<4.71&&abs(p.z-1.)<2.42&&q.y>.08&&q.y<3.81){
       c*=vec3(1.,.94,.89)*(.82+.2*N.x+.14*N.z);
       c+=vec3(.2,.024,.066)*smoothstep(1.8,3.82,q.y);
     }
     if(p.x<4.14&&p.x>2.&&abs(p.z-1.)<1.11&&q.y>-.012&&q.y<2.4){
       c*=.74+.27*fade(q.y,.3);
       c*=.65+.35*fade(.88-abs(p.z-1.),.3);
     }
     if(p.x>9.6&&p.y< -5.96){
       float walk=abs(p.z-1.);
       float base=length(vec2(p.x-9.68,walk-1.96));
       c*=.44+.56*fade(base-.32,.65);
       float line=p.x-9.83;
       float rail=abs(fract((walk+line*.46)*6.85)-.5);
       if(line>0.&&line<1.95&&walk>2.05)
         c*=1.-.36*(1.-smoothstep(.045,.19,rail))*(1.-smoothstep(1.1,1.95,line));
       c*=.65+.35*fade(p.x-9.58,.41);
       float fleck=noise(floor(72.*p.xz));
       float branch=sin(p.x*6.+cos(p.z*2.7))*cos(4.4*p.z+sin(p.x*4.));
       c*=.91+.16*fleck+.087*branch;
     }
     if(p.x>9.5&&p.y< -5.96){
       float pool=length((p.xz-vec2(17.59,1.))*vec2(.9,.38));
       c*=.42+.58*fade(pool-.72,.64);
       float shade=min(length(p.xz-vec2(10.78,-.27)),length(p.xz-vec2(10.78,2.27)));
       c*=.38+.62*fade(shade,.72);
       c*=.91+.09*cos(2.*p.x+p.z*3.+sin(p.z*6.));
     }
   }
   gl_FragColor=vec4(max(c-.019,vec3(.003))/(1.+max(c-.85,vec3(0.))*.63),1.);
   return;
 }
 if(kind==16. || kind==10.){
    vec3 backdrop=kind==10.?albedo*vec3(1.09,1.04,.93)+vec3(.15,.13,.1):albedo*vec3(1.08,1.035,.95)+.044;
    if(kind==10.)backdrop=mix(backdrop,vec3(.685,.769,.819),smoothstep(11.8,13.1,-p.x)*smoothstep(1.,3.4,p.y));
    gl_FragColor=vec4(mix(backdrop,vec3(.79,.849,.91),smoothstep(5.4,7.15,p.y)),1.);
    return;
 }
 if(kind==15.){
   L=normalize(vec3(11.,7.5,8.));
   float a=max(dot(N,L),0.);
   float vis=a>.001&&all(lessThan(abs(shadowPos-.5),vec3(.5)))?visibility():0.;
   float wall=max(p.x-2.05,p.z-5.13);
   float edge=abs(p.y+.04);
   float occlusion=.68+.32*fade(edge,.36);
   if(N.y>.8)occlusion=.57+.43*fade(wall,.32);
   if(p.y>2.5)occlusion*=.6+.4*fade(3.08-p.y,.58);
   float patina=noise(floor(p.xz*92.+p.y*72.));
   float fleck=.94+.09*patina;
   float sunspot=.86+.14*sin(p.x*4.-p.z*6.+sin(8.*p.y+2.*p.z));
   vec3 diffuse=vec3(.68,.634,.606)*(.88+.15*N.y+.16*fade(wall,1.5));
   vec3 light=diffuse+vec3(1.48,1.12,.73)*a*vis*sunspot;
   if(p.x< -4.29&&p.z>5.15&&p.z<6.89){
     float patchLight=.5+.5*cos(p.x*4.1+sin(7.*p.z)+cos(p.y*4.));
     light+=vec3(.86,.61,.37)*patchLight*max(0.,N.y*.85+N.z*.25);
   }
   vec3 color=albedo*light*fleck*occlusion;
   color+=vec3(1.,.76,.49)*vis*(.16*pow(1.-abs(dot(N,V)),3.)+.38*pow(max(dot(R,L),0.),18.));
   gl_FragColor=vec4(max(vec3(0.),color-.022)/(1.+max(color-.84,vec3(0.))*.68),1.);
   return;
 }
 float sun=0.;
 float dist=1.95-p.x;
 float wz=p.z+.55625*dist;
 float wy=p.y+.70625*dist;
 float through=fade(min(min(wz-.44,2.52-wz),min(wy-.04,2.73-wy)),.14);
 through=mix(through,1.,smoothstep(1.97,2.46,p.x));
 float lit=max(dot(N,L),0.);
 if(through>0. && lit>.01 && kind<8.) {
   float fold=.75+.14*sin(wz*35.+wy*1.5)+.11*sin(wz*19.-wy*3.);
   sun=through*visibility()*lit*mix(fold,1.,smoothstep(.24,.48,min(wz-.44,2.52-wz)));
 }
 float daylight=1./(1.+.34*dist*dist+.41*(p.z-1.49)*(p.z-1.49)+.33*(p.y-1.7)*(p.y-1.7));
 float strength=.442+.58*daylight+.09*N.y+.11*N.x+.04*N.z;
 float edge=min(2.30+p.x,min(dist,5.05-p.z));
 float ao=1.;
 if(kind==1. || kind==2.){
  ao*=.66+.34*fade(min(p.y,3.17-p.y),.46);
  if(p.z<.05){
   ao*=.69+.31*fade(edge,.48);
   ao*=.48+.52*fade(box(p.xy-vec2(.51,.47),vec2(.76,.50)),.34);
   ao*=.8+.2*fade(abs(p.y-1.99),.07);
  }else if(abs(N.x)>.8) ao*=.7+.3*fade(min(p.z,5.05-p.z),.44);
  else ao*=.68+.32*fade(edge,.45);
 }
 if(p.y<.13){
   float d=min(min(edge,p.z+.05),min(box(p.xz-vec2(.51,.36),vec2(.70,.25)),box(p.xz-vec2(1.115,3.79),vec2(.7,1.08))));
   if(p.x < -1.0 && p.x > -1.82 && p.z<1.) d=min(dist,1.3);
   d=min(d,min(box(p.xz-vec2(-1.98,4.14),vec2(.32,.76)),box(p.xz-vec2(-1.96,2.),vec2(.28,.31))));
   ao*=.28+.72*fade(d,.43);
   ao*=.83+.17*fade(abs(box(p.xz-vec2(-.45,2.68),vec2(.73,1.29))),.05);
 }
 if(kind==4. && p.y>.96 && p.y<.982){
  ao*=.36+.64*fade(box(p.xz-vec2(.295,.345),vec2(.26,.075)),.10);
  ao*=.48+.52*fade(length(p.xz-vec2(-.096,.44))-.048,.076);
  ao*=.52+.48*fade(box(p.xz-vec2(.978,.27),vec2(.203,.14)),.085);
 }
 if(p.z<0.) strength*=.63;

 if(kind==1.) {
   albedo=max(vec3(0.),albedo*1.34-vec3(.231,.204,.17));
   if(abs(N.z)>.8 && p.z>4.8)ao*=.39+.61*fade(box(p.xy-vec2(1.2,.36),vec2(.75,.4)),.51);
 }
 float lamp=1./(1.+5.*dot(p-vec3(.07,1.18,4.65),p-vec3(.07,1.18,4.65)));
 if(p.y<.13){
   float feet=length(p.xz-vec2(-1.58,-.57));
   ao*=.38+.62*fade(feet-.13,.38);
   float lane=exp(-pow(abs(p.x+1.44)*3.2,2.))*smoothstep(-.6,.1,-p.z);
   strength+=lane*(.3+.16*sin(p.z*17.+p.x*3.));
   float bedside=box(p.xz-vec2(.077,4.68),vec2(.247,.26));
   ao*=.4+.6*fade(bedside,.22);
 }
 // Indirect light and occlusion around the wardrobe, wall rails and lamp.
 if(kind==1.||kind==2.){
   float dado=min(abs(p.y-1.958),abs(p.y-.21));
   ao*=.64+.36*fade(dado,.089);
   ao*=.55+.45*fade(abs(p.y-2.99),.23);
   float wardrobe=box(p.zy-vec2(4.155,1.12),vec2(.72,1.06));
   if(p.x< -2.18)ao*=.23+.77*fade(wardrobe,.38);
   if(p.z>4.9){
     ao*=.55+.45*fade(box(p.xy-vec2(-1.98,1.07),vec2(.33,1.11)),.37);
     float cone=abs(p.x-.071)-.41-.96*max(0.,abs(p.y-1.18)-.18);
     strength+=.61*(1.-smoothstep(-.05,.24,cone))*fade(abs(p.y-1.18)-.07,.29)/(1.+abs(p.y-1.18)*1.3);
     float rail=abs(fract((p.x-.427)*7.32)-.5);
     if(p.y<1.26&&p.x>.436&&p.x<1.82)ao*=.57+.43*fade(rail,.34);
   }
 }
 if(kind==4.&&p.z>4.25&&p.x>-.23&&p.x<.39){
   if(p.y<.69)strength*=.48+.49*fade(.69-p.y,.21);
   if(p.y>.72&&p.y<.733)ao*=.17+.83*fade(length(p.xz-vec2(.071,4.649))-.092,.085);
   else ao*=.4+.6*fade(length(vec2(p.x-.077,mod(p.y-.109,.191)-.095))-.018,.052);
 }
 if(kind==4.||kind==6.) {
   sun*=.54;
   if(p.y<.93 && p.z<.75)strength*=.68+.32*fade(.93-p.y,.11);
 }
 if(p.x>1.832&&p.z>.35&&p.z<2.63&&p.y<.13)ao=.76;
 float exterior=smoothstep(1.92,2.43,p.x);
 ao=mix(ao,.86,exterior);
 strength=mix(strength,.82+.16*N.y,exterior);
 float gloss=kind==3.?.22:(kind==4.?.34:(kind==6.?.62:.04));
 float ref=pow(max(dot(R,L),0.),20.)*.6;
 float pane=smoothstep(.84,.99,R.x)*daylight;
 vec3 light=vec3(1.14,.905,.705)*strength*ao+vec3(1.21,.86,.54)*sun;
 light+=lamp*vec3(1.29,.74,.32);vec3 rgb=albedo*light + vec3(1.,.68,.37)*gloss*(ref+pane)*(.4+tex.r)*ao;
 // Project the low sunlight on the wall, chest and open door along
 // the diagonal already photographed into the three drawer faces.
 if((kind==1.||kind==2.||kind==4.||kind==3.) && p.z<1.3){
   float line=(p.y-.73*p.x+.41*p.z-.24);
   float panes=1.-smoothstep(.095,.189,abs(line));
   panes+=.56*(1.-smoothstep(.026,.097,abs(line-.29)));
   float flutter=.77+.23*sin(p.x*15.8+sin(p.y*14.13)+p.z*7.);
   rgb+=albedo*vec3(1.42,.996,.58)*panes*flutter*ao*fade(p.z+.12,.22);
 }
 if(kind==5.)rgb*=.56+.60*max(dot(N,normalize(vec3(.85,.9,-.2))),0.);
 if(kind==5.&&p.x>.3&&p.z>2.7){
  if(p.y<.675){
   float stitch=abs(fract(78.*p.z)-.5);
   float edge=abs(vUv.x-1.125);
   rgb*=.58+.39*fade(p.y-.19,.54);
   rgb*=1.-.31*smoothstep(1.02,1.046,edge)*fade(stitch,.31);
  }
  vec2 q=p.xz-vec2(1.025,3.9);
  float contact=box(q,vec2(.203,.381));
  contact=min(contact,length((q-vec2(.0,.55))*vec2(1.,1.08))-.164);
  contact=min(contact,length((q-vec2(q.x<0. ? -.28:.22,.017))*vec2(1.,.19))-.052);
  vec2 heel=p.xz-(q.x<0. ? vec2(.964,2.967):vec2(1.081,2.987));
  vec2 calf=p.xz-(q.x<0. ? vec2(.937,3.27):vec2(1.10,3.29));
  contact=min(contact,length(heel*vec2(1.,.72))-.028);
  contact=min(contact,length(calf*vec2(1.,.32))-.048);
  rgb*=.29+.71*fade(contact,.133);
 }
 if(kind==13.||kind==14.){
  float key=.5+.5*dot(N,normalize(vec3(.81,1.,-.48)));
  float rim=pow(1.-abs(dot(N,V)),3.);
  rgb=albedo*(vec3(.501,.407,.381)+vec3(.752,.657,.504)*key*key+lamp*vec3(.67,.35,.12))+vec3(.21,.135,.064)*rim*key;
  rgb*=.58+.42*fade(p.y-.681,.077);
  if(kind==14.){
    float strands=.94+.106*sin(vUv.x*3021.+vUv.y*13.)+.079*sin(vUv.x*1123.-vUv.y*6.)+.057*sin(vUv.x*6020.+vUv.y*21.);
    rgb=albedo*vec3(1.05,.953,.821)*(.76+.32*key)*strands+vec3(.17,.096,.042)*pow(key,4.)*tint;
  }
  if(kind==13.&&p.x<.88&&p.z>3.84&&p.z<4.238&&p.y<.784){
   float d=box(p.xz-vec2(.736,3.982),vec2(.005,.048));
   rgb*=.65+.35*fade(d,.016);
   rgb*=.72+.28*fade(abs(p.z-4.12)-.01,.018);
  }
  if(kind==13.&&p.z>4.32&&p.y>.879){
    rgb+=albedo*vec3(.192,.145,.111)*fade(p.y-.879,.061)*fade(p.z-4.32,.103);
    #ifndef CRYSTAL_ATLAS
    float bruise=length((vUv-vec2(.865,.729))*vec2(20.,22.));
    rgb*=mix(vec3(.79,.63,.71),vec3(1.),smoothstep(.09,.87,bruise));
    #endif
  }
 }
 if(kind==6.){
   // Dark patinated brass around the bright reflections of the glass doors.
   rgb*=vec3(.74,.79,.82);
   rgb+=vec3(1.,.8,.51)*(.28*pow(1.-sat(abs(dot(N,V))),3.)+.72*pow(sat(dot(R,normalize(vec3(.83,.39,-.496)))),16.)+.23*pow(1.-sat(abs(R.y+.23)),14.));
 }
 if(kind==7.)rgb=albedo*(.83+.27*daylight)+vec3(.095,.05,.014)*pane;
 if(kind==8.||kind==12.)rgb=albedo;
 if(kind==8.&&p.z>4.4){
   float v=(p.y-1.07)/.236;
   float rim=fade(min(v,1.-v),.06);
   float pleat=.92+.08*cos(atan(N.x,N.z)*38.);
   rgb=albedo*pleat*(.44+.56*rim)*(.75+.3*sin(3.14*v));
 }
 if(kind==8. && p.z<-.5 && p.z>-.7)rgb*=.64+.36*fade(p.y,.12);
 if(kind==9.)rgb=vec3(1.,.67,.34)*(.55+.5*tex.r+.19*N.x)+tex*.28;

 if(kind==11.) {
   float grazing=pow(1.-abs(dot(N,V)),3.);
   float grime=1.-smoothstep(.0,.08,min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y)));
   gl_FragColor=vec4(mix(vec3(.6,.49,.34),tex,0.65),.075+.23*grazing+.08*grime);
   return;
 }

 if(p.z<.75&&p.x<1.35&&p.x>-.3&&p.y>.962&&p.y<.978&&N.y>.95) {
  float dust=box(p.xz-vec2(.312,.53),vec2(.228,.085));
  rgb+=.067*vec3(1.,.84,.65)*fade(dust,.009)*(.37+noise(p.xz*500.));
 }
 // The lamp picks out the edges of the pillow and hair.
 if(kind>=13. || (kind==5. && p.z>2.7)){
   float headLight=1.-smoothstep(.035,.164,abs(p.z-.66*p.x-3.752));
   rgb+=vec3(.415,.289,.14)*headLight*albedo*max(0.,dot(N,normalize(vec3(.864,.4,-.24))));
   float stripe=abs(p.z-.61*p.x-3.252+.06*p.y);
   float spill=(1.-smoothstep(.063,.294,stripe))*(.78+.22*sin(34.*stripe));
   float incident=max(0., dot(N,normalize(vec3(1.,.76,-.21))));
   rgb+=albedo*vec3(.669,.489,.25)*incident*spill;
   rgb*=.77+.23*fade(p.y-.68,.052);
 }
 float grain=noise(gl_FragCoord.xy)*.017-.0085;
 rgb=max(vec3(0.),rgb-.024);
 rgb=rgb/(1.+max(rgb-.82,vec3(0.))*.68);
 gl_FragColor=vec4(rgb+grain,1.);
}`

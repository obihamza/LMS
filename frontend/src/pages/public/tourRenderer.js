import {buildFloor} from './tourGeometry.js'

const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 color;
layout(location=3) in float material;
uniform vec3 eye,offset;
uniform vec4 lens;
uniform float time;
out vec3 P,N,C;
flat out int M;
void main(){
 P=position;N=normal;C=color;M=int(material)%16;
 int group=int(material)/16;
 if((group==1 && cos(lens.z)<0.) || (group==2 && sin(lens.z)<0.)){
   gl_Position=vec4(2.,2.,2.,1.);
   return;
 }
 if(group==3){
   float phase=floor((P.z+1.)/3.)+sign(P.x);
   float sway=.085*sin(time*1.6+phase);
   P.x+=(4.5-P.y)*sin(sway);
   P.y=4.5-(4.5-P.y)*cos(sway);
 }
 if(group==4){
   float a=time*.62;
   mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
   vec2 pivot=vec2(-3.1,6.);
   P.xz=rot*(P.xz-pivot)+pivot;
   N.xz=rot*N.xz;
 }
 if(group==5){
   float pivot=sign(P.x)*(abs(P.x)>3.?3.6:2.4)-.24;
   float a=3.10*smoothstep(-.8,.8,sin(time*1.25+floor(P.z)+pivot));
   vec2 axis=vec2(pivot,.9);
   mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
   P.xy=axis+rot*(P.xy-axis);
   N.xy=rot*N.xy;
 }
 if(M==8){
   float arm=floor((P.z-2.)/3.6);
   P.y+=.33*sin(time+arm)*(1.-smoothstep(2.75,3.3,P.x));
 }
 vec3 v=P-vec3(0.,2.24,8.);
 float a=lens.z,b=lens.w;
 float z=v.z*cos(a)+v.x*sin(a);
 vec3 q=vec3(v.x*cos(a)-v.z*sin(a),v.y*cos(b)+z*sin(b)+offset.y,z*cos(b)-v.y*sin(b));
 gl_Position=vec4(q.xy*lens.xy,q.z*.022,1.+q.z*offset.x);
}`
const fragment=`#version 300 es
precision highp float;
in vec3 P,N,C;
flat in int M;
uniform vec3 eye,offset;
uniform float lights;
uniform float level;
uniform float opacity,time;
out vec4 frag;
float hash(vec2 p){vec3 h=fract(p.xyx*.1031);h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float bars(float x,float size){
 float w=max(fwidth(x),.001);
 return 1.-smoothstep(size-w,size+w,abs(fract(x+.5)-.5));
}
void main(){
 vec3 v=eye-P;
 vec3 n=dot(N,v)<0.?-N:N;
 vec3 V=normalize(v);
 vec2 uv=abs(n.y)>.6?P.xz:abs(n.x)>.6?P.zy:P.xy;
 vec3 c=C;
 float grain=noise(uv*67.);
 float stone=noise(uv*2.)*.6+noise(uv*8.)*.24+grain*.16;
 float stripe=mod(P.z-P.x*.54-P.y*.65,2.);
 float sun=smoothstep(.04,.16,stripe)*(1.-smoothstep(1.78,1.98,stripe));
 sun*=1.-smoothstep(11.,16.,P.z);
 float side=abs(P.x);
 float shade=1.-.46*smoothstep(1.35,2.45,side)*(1.-smoothstep(0.,1.1,P.y));
 if(M==1){
   c*=.74+.4*noise(vec2(uv.x*82.,uv.y*3.))+.12*grain;
   if(P.y>4.68&&P.z<16.)c*=1.-.64*bars(uv.x*8.,.09);
 }
 if(M==2||M==7){
   c*=.78+.2*stone+.04*grain;
   c+=.09*pow(abs(sin(uv.x*4.+uv.y*3.+stone*4.)),18.);
   c*=1.-.21*max(bars(uv.x*.85,.002),bars(uv.y*.85,.002));
 }
 float pool=exp(-.7*length(vec2(side-2.64,mod(P.z-.5,3.)-1.5)));
 float diffuse=.47+.17*n.y+.17*n.x+.20*lights+.27*lights*pool;
 c*=diffuse*shade;
 c+=C*vec3(.5,.34,.16)*sun*max(0.,dot(n,normalize(vec3(-1.,.65,-.34))))*(.98-.1*P.x);
 if(M==2){
   float f=level;
   float shadow=0.;
   if(f>=2.){
     vec2 delta=vec2(abs(side-3.)-.99,abs(mod(P.z-1.675,2.65)-1.325)-.43);
     shadow=(1.-smoothstep(-.1,.7,max(delta.x,delta.y)))*smoothstep(1.6,2.7,P.z);
   }else shadow=smoothstep(1.62,2.55,side)*smoothstep(1.,3.,P.z)*(1.-smoothstep(11.,13.,P.z));
   c*=1.-.46*shadow;
   c+=vec3(.17,.12,.075)*exp(-abs(P.x)*1.25)*smoothstep(2.,10.,v.z*-1.);
   c+=vec3(.18,.11,.05)*pool*lights;
 }
 if(M==5||M==8)c+=vec3(.78,.62,.44)*pow(max(0.,1.-abs(dot(V,n))),3.)+.26*pow(abs(dot(reflect(-V,n),normalize(vec3(-1.,.4,.3)))),10.);
 if(M==3)c=C*(.56+.76*lights);
 if(M==3&&level==3.&&P.x>4.4)c*=.64+.55*sin(4.*time+P.y*12.+P.z);
 if(M==4)c=vec3(.16,.29,.30)+vec3(.2,.24,.22)*smoothstep(0.,4.8,P.y);
 if(M>=9){
   float y=P.y+level*4.8;
   float u=abs(n.x)>.6?P.z:P.x+5.5;
   float sideLight=abs(n.x)>.6?.83:1.;
   float clouds=noise(vec2(u*.27,y*.17))*.55+noise(vec2(u*.5,y*.33))*.22;
   float reflection=smoothstep(.25,.8,clouds)*.26+.32*smoothstep(0.,21.,y);
   float treeline=2.+4.*noise(vec2(u*.43,3.))+1.4*noise(vec2(u*2.,1.))+.7*noise(vec2(u*6.,y*3.));
   float trees=1.-smoothstep(treeline-.2,treeline+.1,y);
   c=C*sideLight*(.64+.48*y/20.+.30*clouds);
   if(M==9){
     c=vec3(.045,.134,.143)+vec3(.57,.84,.82)*reflection;
     c*=1.-trees*.58;
     c+=.04*step(.7,fract(u*.73));
     c*=sideLight;
     c+=.065*noise(floor(uv*vec2(.74,.44)));
   }
   if(M==11){
     c=mix(vec3(.07,.14,.14),vec3(.99,.61,.24),.19+.7*pow(max(0.,P.y/4.8),2.));
     c+=.16*step(.88,fract(u*1.45));
   }
   float hot=length(vec2(mod(u-2.+2.72,5.44)-2.72,(y-18.94)*.73));
   c+=vec3(1.,.42,.085)*exp(-hot*2.25)*1.55;
   if(abs(n.y)>.7)c*=.78;
 }
 if(M==6){
   float line=hash(vec2(floor(P.y*63.+time*5.),floor(P.x)));
   c=C+vec3(.24,.56,.69)*bars(P.y*63.,.15)*step(.26,hash(floor(P.xy*vec2(25.,63.))))*line;
 }
 c*=mix(vec3(.59,.68,.82),vec3(1.,.98,.96),lights);
 frag=vec4(c,opacity);
}`

export function createTour(canvas){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})
  if(!gl)return null
  function compile(type,source){
    const s=gl.createShader(type)
    gl.shaderSource(s,source)
    gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    return s
  }
  const program=gl.createProgram()
  for(const shader of [compile(gl.VERTEX_SHADER,vertex),compile(gl.FRAGMENT_SHADER,fragment)]){
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const uniform=name=>gl.getUniformLocation(program,name)
  const eye=uniform('eye'),lens=uniform('lens'),offset=uniform('offset'),lights=uniform('lights')
  const level=uniform('level'),opacity=uniform('opacity'),time=uniform('time')
  const floors=[],shells=[]
  function mesh(i,shell=false){
    const buffer=gl.createBuffer(),data=buildFloor(i,shell)
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
    return {buffer,count:data.length/10}
  }
  gl.enable(gl.DEPTH_TEST)

  gl.clearColor(0,0,0,0)
  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  function render(mesh,alpha){
    gl.uniform1f(opacity,alpha)
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer)
    for(let k=0;k<4;k++){
      gl.enableVertexAttribArray(k)
      gl.vertexAttribPointer(k,k===3?1:3,gl.FLOAT,false,40,k*12)
    }
    gl.drawArrays(gl.TRIANGLES,0,mesh.count)
  }
  return {
    draw({open,zoom,focus,turn,lit,hover,pitch,clock,desktop}){
      const scale=Math.min(devicePixelRatio*1.3,2.25,1600/canvas.clientHeight,2350/canvas.clientWidth)
      const w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale)
      if(!w||!h)return
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      gl.viewport(0,0,w,h)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      const expanded=desktop?open*(1-zoom):0
      const a=.7+turn+.21*expanded
      const b=.13+open*.105+zoom*(pitch-.235)-.046*expanded
      const gap=4.8*Math.cos(b)+5.65*open-1.05*expanded
      const span=3*gap+5.1+19*Math.sin(b)
      // Fit the rotated bounding box to the full hero without clipping the corners.
      const x=Math.abs(Math.cos(a)),z=Math.abs(Math.sin(a))
      const fit=Math.min(1.93*w/h/(11.5*x+16.5*z),1.92/(5.3*Math.cos(b)+(16.5*x+11.5*z)*Math.sin(b)))
      const stack=Math.min(1.89/span,1.86*w/h/20.8)
      const ratio=stack*(1-zoom)+fit*zoom
      const spread=Math.min(1.21+.29*expanded,2*w/h/ratio/20.2)
      gl.uniform4f(lens,ratio*h/w*(1+(spread-1)*open*(1-zoom)),ratio,a,b)
      gl.uniform3f(eye,-50*Math.sin(a),50*Math.sin(b),8-50*Math.cos(a))
      gl.uniform1f(lights,lit?1:0)
      gl.uniform1f(time,clock)
      const cover=1-Math.min(1,open*1.55)
      const positions=[]
      // Project the widest corner at the resting angle so labels stay still on hover.
      positions.edge=canvas.clientHeight*ratio*(1+(spread-1)*open*(1-zoom))*9.93/2
      for(let f=0;f<4;f++){
        const y=(f-1.5)*gap*(1-zoom)+(f-focus)*zoom*Math.max(22,2/ratio)
        positions.push([.5-y*ratio/2,gap*ratio/2])
        if(Math.abs(y)*ratio>1.94)continue
        gl.uniform1f(level,f)
        gl.uniform3f(offset,.007*(1-open),y+(hover===f?.23*open:0),0)
        if(cover<1)render(floors[f]??=mesh(f),1)
        if(cover>0)render(shells[f]??=mesh(f,true),cover)
      }
      return positions
    },
    dispose(){
      for(const mesh of floors.concat(shells))if(mesh)gl.deleteBuffer(mesh.buffer)
      gl.deleteProgram(program)
    }
  }
}

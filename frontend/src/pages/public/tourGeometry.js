// Coordinates are metres. Positive Z follows the aisle, positive Y is up.
const oak=0x99552e, dark=0x292726, brass=0xcb9454, ivory=0xe5d6c5, glow=0xffe2ac
const wood=1, tile=2, lamp=3, glass=4, metal=5, screen=6, marble=7
export function buildFloor(index, shell=false){
  const data=[]
  // Group tags let the shader move complete objects and hide near walls during orbit.
  let group=0
  function face(a,b,c,d,col,mat=0){
    const [u,v,w]=b.map((n,i)=>n-a[i]),[x,y,z]=d.map((n,i)=>n-a[i])
    const normal=[v*z-w*y,w*x-u*z,u*y-v*x]
    const len=Math.hypot(...normal)||1
    const props=[...normal.map(n=>n/len),(col>>16)/255,(col>>8&255)/255,(col&255)/255,mat+group*16]
    for(const p of [a,b,c,a,c,d])data.push(...p,...props)
  }
  function box(x,y,z,W,H,D,col,mat=0){
    const l=x-W/2,r=x+W/2,b=y-H/2,t=y+H/2,f=z-D/2,k=z+D/2
    const A=[l,b,f],B=[r,b,f],C=[r,t,f],E=[l,t,f],F=[l,b,k],G=[r,b,k],J=[r,t,k],K=[l,t,k]
    face(E,C,B,A,col,mat);face(F,G,J,K,col,mat)
    face(A,F,K,E,col,mat);face(B,C,J,G,col,mat)
    face(E,K,J,C,col,mat);face(A,B,G,F,col,mat)
  }
  function rod(a,b,r,col,mat=5,n=10){
    const [x,y,z]=b.map((v,i)=>v-a[i]),d=Math.hypot(x,y,z)
    const h=Math.hypot(x,z)
    const u=h?[z/h,0,-x/h]:[1,0,0],v=h?[-x*y/h/d,h/d,-z*y/h/d]:[0,0,-1]
    const pt=(p,i)=>p.map((val,j)=>val+r*(u[j]*Math.cos(i*2*Math.PI/n)+v[j]*Math.sin(i*2*Math.PI/n)))
    for(let i=0;i<n;i++){
      face(pt(a,i),pt(a,i+1),pt(b,i+1),pt(b,i),col,mat)
      for(const end of [a,b])face(end,pt(end,i),pt(end,i+1),pt(end,i+1),col,mat)
    }
  }
  function ring(x,y,z,r,angle){
    const dot=i=>[x+r*Math.cos(i*Math.PI/24)*Math.cos(angle),y+r*Math.sin(i*Math.PI/24),z+r*Math.cos(i*Math.PI/24)*Math.sin(angle)]
    for(let i=0;i<48;i++)rod(dot(i),dot(i+1),.017,brass,metal,5)
  }
  function desk(x,z,w,d){
    box(x,.79,z,w,.1,d,oak,wood)
    for(const s of [-1,1])for(const a of [-1,1])box(x+s*(w/2-.1),.38,z+a*(d/2-.1),.07,.76,.07,dark,metal)
  }
  function seat(x,z,w,col){
    box(x,.45,z,w,.16,.58,col)
    box(x,.77,z-.28,w,.56,.1,col)
    for(const s of [-1,1])box(x+s*(w/2-.06),.2,z,.05,.4,.49,dark,metal)
  }

  if(shell){
    // Ventilated rainscreen, recessed curtain wall and projecting entrance.
    const frame=0x192e30
    for(const side of [false,true]){
      const bay=(u,y,d,w,h,t,c,m=5)=>side?
        box(-5.67-d,y,u,t,h,w,c,m):box(u-5.5,y,-.17-d,w,h,t,c,m)
      const count=side?12:8, width=(side?16:11)/count
      for(let j=0;j<count;j++){
        const x=(j+.5)*width
        const window=side?(j===0||j===1||j===6||j===7||j===10):[0,2,3,6,7].includes(j)
        const door=!side&&!index&&(j===5||j===6)
        if(window||door){
          bay(x,2.26,0,width,4.8,.09,0x244847,door?11:9)
          bay(x-width/2,2.26,.08,.046,4.8,.16,frame)
          bay(x,3.44,.08,width,.055,.15,frame)
          if(!door)bay(x,1.05,.07,width,.036,.14,frame)
          if(!side&&[2,6].includes(j))bay(x-width/2,2.26,.14,.11,4.8,.26,frame)
        }else{
          for(let k=0;k<2;k++){
            const c=[0x435960,0x6d8181,0x9aaba7,0x2b4047,0x536869][(index*13+j*17+k*3)%5]
            bay(x,1.06+2.4*k,.11,width-.014,2.388,.18,c,10)
          }
          if(side&&j>=3&&j<=5){
            for(let k=0;k<22;k++)bay(x,.58+k*.135,.235,width,.066,.12,0x293f42)
          }
        }
        if(index===3&&j%4===1)bay(x,4.57,.28,.52,.11,.29,glow,lamp)
      }
      bay((side?8:5.5),4.61,.12,side?16:11,.11,.32,frame)
    }
    box(-5.61,2.26,-.12,.31,4.8,.31,0x263c3d,10)
    if(index===0){
      box(2.74,3.32,-1,3.65,.21,2,frame,5)
      box(2.74,3.19,-1,3.22,.05,1.56,glow,lamp)
      for(let k=0;k<3;k++)box(2.74,-.08-.12*k,-.45-.34*k,3.65,.14,.39,0x65706f)
      for(const x of [2.64,2.84])box(x,1.15,-.31,.045,.85,.09,brass,metal)
    }
    if(index===3){
      box(0,4.62,8,11.58,.18,16.58,0x263b40,5)
      for(let i=0;i<5;i++)box(0,4.75,4+i*2,7,.09,1.86,0x345759,9)
    }
    return new Float32Array(data)
  }
  box(0,-.19,8,11.32,.32,16.32,0x253e42,metal)
  box(0,-.045,8,11.35,.042,16.35,glow,lamp)
  box(0,-.12,8,11,.24,16,ivory,tile)
  group=1
  box(0,2.22,16,3.72,4.44,.12,0x314b4b,glass)
  group=2
  box(5.55,2.4,8,.1,4.8,16,ivory,index===3?7:1)
  for(const s of [-1,1]){
    group=1
    box(s*3.68,2.4,15.98,3.66,4.8,.12,ivory,marble)
    box(s*3.62,2.4,15.87,1.78,4.78,.09,0x63351e,wood)
    for(const edge of [-.9,.9])box(s*3.62+edge,2.4,15.8,.024,4.7,.04,glow,lamp)
    const cx=s*3.62
    for(const sign of [-1,1]){
      rod([cx+sign*.69,3.12,15.75],[cx,1.69,15.75],.068,brass)
      rod([cx+sign*.33,3.17,15.75],[cx,2.39,15.75],.046,glow,lamp)
    }
    group=0
    box(s*2.64,4.5,8,.07,.06,15.9,dark,metal)
    for(let z=2;z<16;z+=3){
      group=3
      const x=s*2.64
      rod([x,3.04,z],[x,4.5,z],.013,dark)
      rod([x,2.98,z],[x,3.24,z],.19,brass)
      rod([x,2.94,z],[x,3,z],.18,glow,lamp)
      box(x,2.943,z,.24,.01,.24,glow,lamp)
      group=0
    }
  }
  if(index===0){
    box(3.3,.61,7,2.25,1.15,9,0x594435,marble)
    box(3.3,1.21,7,2.34,.085,9.1,ivory,marble)
    box(2.16,.1,7,.03,.06,9,glow,lamp)
    group=2
    for(let z=1;z<16;z+=.16)box(5.38,2.4,z,.22,4.8,.07,oak,wood)
    group=0
    for(const z of [4,7,10]){
      box(3,1.42,z,.06,.4,.69,dark)
      box(3,1.26,z,.4,.03,.3,dark)
      seat(4.85,z,.72,0x713d29)
    }
    for(const z of [3,9,12]){
      seat(-3.4,z,2.4,0x974320)
      for(const s of [-1,1])box(-3.4+s*1.14,.59,z,.21,.43,.77,0xa85b32)
      rod([-3.4,0,z+1],[-3.4,.43,z+1],.23,brass)
      rod([-3.4,.43,z+1],[-3.4,.49,z+1],.56,ivory,marble,32)
    }
    box(-3.1,.51,6,1.25,1.02,1.25,dark,marble)
    group=4
    for(let i=0;i<5;i++)ring(-3.1,2.12,6,1.09,i*.628)
    group=0
    ring(-3.1,2.12,6,1.32,.35)
    rod([-3.1,.99,6],[-3.1,3.35,6],.04,brass)
  }
  if(index===1){
    for(const s of [-1,1]){
      desk(s*3.26,7.5,2.48,11)
      for(const z of [3,6.6,10.2]){
        const x=s*3
        if(s<0){
          for(const a of [-.46,.46]){
            for(let i=0;i<6;i++){
              const l=z+i*.49
              rod([x+a,1,l],[x+a,1.91,l+.49],.039,0xb44722)
              rod([x+a,1.91,l],[x+a,1,l+.49],.039,0xb44722)
            }
            for(const y of [1,1.91])box(x+a,y,z+1.47,.09,.09,3.08,dark,metal)
          }
          box(x,.96,z+1.47,1,.14,3.1,0x85796a)
        }else{
          rod([x,.84,z],[x,1.11,z],.38,dark)
          const joints=[[x,1.12,z],[x+.55,2.26,z+.3],[x-.42,2,z+.64],[x-.45,1.61,z+.64]]
          joints.forEach(([a,b,c],i)=>{
            if(i<3)rod(joints[i],joints[i+1],i===2?.08:.15,0xf57416,8)
            rod([a,b,c-.2],[a,b,c+.2],.19,dark,8)
            rod([a,b,c-.22],[a,b,c-.21],.11,brass,8)
          })
        }
      }
    }
  }
  if(index===2){
    group=2
    let seed=34
    const rand=()=> (seed=seed*16807%2147483647)/2147483647
    const colors=[0x753724,0x274044,0x906639,0x39372e,0xab8666,0x464e39,0x5c2323]
    for(let j=0;j<9;j++){
      const y=j*.49
      box(4.84,y,8,1,.055,16,oak,wood)
      box(4.38,y-.035,8,.02,.016,16,glow,lamp)
      for(let z=.05;z<15.9;z+=.158){
        const h=.26+rand()*.16
        box(4.72,y+.03+h/2,z,.52,h,.15,colors[Math.floor(rand()*7)])
        box(4.455,y+.12,z,.015,.016,.102,brass)
      }
    }
    for(let z=0;z<16;z+=2)box(4.8,2.35,z,1,4.7,.08,oak,wood)
  }
  group=0
  if(index>=2){
    for(const s of [-1,1])for(let z=3;z<15;z+=2.65){
      desk(s*3,z,2.5,1.1)
      for(const x of [s*2.4,s*3.6]){
        seat(x,z-.78,.58,index===2?0x79381a:dark)
        if(index===2){
          rod([x,.84,z],[x,1.37,z],.027,brass)
          rod([x,1.31,z],[x,1.47,z],.22,0x145640)
          box(x,1.3,z,.35,.022,.31,glow,lamp)
          box(x-.24,.868,z-.28,.55,.045,.34,ivory)
          group=5
          box(x-.105,.9,z-.28,.27,.008,.33,0xfff2d4)
          group=0
          for(let k=0;k<3;k++)box(x+.28,.87+.06*k,z-.3,.36,.052,.24,k===1?ivory:0x75321a)
        }else{
          box(x,1.1,z,.07,.52,.07,dark)
          box(x,1.32,z,.99,.6,.075,dark)
          box(x,1.32,z-.04,.94,.54,.01,0x142841,screen)
          box(x,.87,z-.34,.58,.04,.19,dark)
        }
      }
    }
    group=2
    if(index===3)for(let z=1;z<16;z+=1.48){
      box(5,1.8,z,.9,3.6,1.36,dark,metal)
      for(let y=.2;y<3.5;y+=.19){
        box(4.52,y,z,.06,.164,1.26,0x16202a)
        box(4.48,y,z-.41,.04,.035,.15,0x64cfff,lamp)
      }
    }
  }
  return new Float32Array(data)
}

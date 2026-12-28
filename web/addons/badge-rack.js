import {mergeGeometries} from '../vendor/BufferGeometryUtils.js'

// Pre-fit coordinates in millimetres, matching the two steps in showcase.py.
// The front row sits a little lower in the two narrow slots by the keychain.
// Plate X, shelf station, outside radius, height to centre, tilt in degrees.
const seats=[
  [-1472,134,44,55,7],[-1472,468,41,52,6],[-1474,691,38,50,8],[-1474,781,36,48,7],
  [-1560,-63,47,75,7],[-1560,54,45,77,9],[-1560,337,38,84,6],[-1560,547,42,80,7]
]

// Every original badge stores a 2 x 2 measurement of all six light groups.
// Interpolate only along the current shelf. Avoid extrapolating light from
// the bright middle of the overhead strip into the dark ends of the riser.
function sampleRow(row,station){
  const hi=row.findIndex(p=>-p.center[2]>=station)
  const i=hi<0?row.length-1:Math.max(1,hi)
  const a=row[i-1],b=row[i]
  const t=Math.max(0,Math.min(1,(station+a.center[2])/(a.center[2]-b.center[2])))
  return a.irradiance.map((layer,g)=>layer.map((corner,c)=>corner.map((v,j)=>
    v+t*(b.irradiance[g][c][j]-v))))
}

export function badgePoses(meta,records){
  const measured=meta.display.filter(x=>x.kind==='badges')
  const mm=measured[0].width/114
  return seats.flatMap(([x,station,r,h,tilt],i)=>{
    const hotspot='badge'+String(i+7).padStart(2,'0')
    const row=records?.find(obj=>obj.hotspot===hotspot)
    if(!row?.file)return []
    const rear=i>=4,angle=tilt*Math.PI/180
    const step=mm*(rear?1651.5:1534.5)
    const center=[x*mm,step+h*mm,-station*mm]
    // Measured panel width excludes the 3.95 mm rolled metal shoulder.
    const width=2*(r*mm-.00395)
    return [{...row,hotspot,title:row.game,kind:'badges',crop:row.crop||[0,0,1,1],
      center,up:[-Math.sin(angle),Math.cos(angle),0],right:[0,0,-1],width,height:width,
      socket:{radius:r*mm,step,rear,angle},
      irradiance:sampleRow(rear?measured.slice(3):measured.slice(0,3),station*mm)}]
  })
}

// A clear seat remains on the step while its pin is being examined. The two
// posts touch the underside of the rolled rim and clear the clasp at the rear.
export function cradleGeometry(T,pose){
  const {radius,angle,step,rear}=pose.socket
  const parts=[],height=pose.center[1]-step
  const bottom=.0056
  const add=(g,x,y,z)=>{
    const geo=g.index?g.toNonIndexed():g
    if(g!==geo)g.dispose()
    parts.push(geo.translate(x,y,z))
  }
  const w=radius*.84,d=rear?.027:.031,b=.004
  const outline=new T.Shape()
  outline.moveTo(-w+b,-d).lineTo(w-b,-d).quadraticCurveTo(w,-d,w,-d+b)
    .lineTo(w,d-b).quadraticCurveTo(w,d,w-b,d)
    .lineTo(-w+b,d).quadraticCurveTo(-w,d,-w,d-b)
    .lineTo(-w,-d+b).quadraticCurveTo(-w,-d,-w+b,-d)
  const foot=new T.ExtrudeGeometry(outline,{depth:bottom-.0014,curveSegments:4,
    bevelSize:.0007,bevelThickness:.0007,bevelSegments:2})
  add(foot.rotateX(-Math.PI/2),0,.0007,rear?-.012:-.008)
  const ringZ=-.003
  const s=Math.sin(angle),c=Math.cos(angle)
  const place=(u,r)=>{
    const x=u*radius,y=-Math.sqrt((radius+r)**2-x*x)
    return [x,height+c*y+s*ringZ,-s*y+c*ringZ]
  }
  for(const side of [-1,1]){
    const cap=.0033,[x,y,z]=place(side*.56,cap)
    const low=bottom-.0001
    add(new T.CylinderGeometry(.0029,.0039,y-low,16),x,(y+low)*.5,z)
    add(new T.SphereGeometry(cap,16,12),x,y,z)
    const lip=new T.TorusGeometry(.003,.00058,7,20)
    add(lip,x,y-.0017,z+.002)
    const back=new T.Vector3(x,low,z-.024)
    const top=new T.Vector3(x,y-.002,z)
    const brace=new T.CylinderGeometry(.0018,.0022,back.distanceTo(top),10)
    const axis=top.clone().sub(back).normalize()
    brace.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis))
    add(brace,x,(back.y+top.y)/2,(back.z+top.z)/2)
  }
  const merged=mergeGeometries(parts)
  for(const g of parts)g.dispose()
  return merged
}

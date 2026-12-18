// A temporary set for the studio camera. The saved cafe and the editor's objects stay intact.
(() => {
  'use strict';
  window.createDalgomOffice = ({scene, camera, canvas, actors, bounds, select, busy, unread}) => {
    const T=window.THREE;
    const office=new T.Group();
    office.name='Văn phòng Gấu';
    office.visible=false;
    scene.add(office);
    const people=[
      ['insight','Insight',-5.4,-.9,0x6487b6],
      ['hoa','Họa',-5.4,2.65,0xd96177],
      ['viet','Viết',-1.55,-.9,0x48846b],
      ['kiem','Duyệt',-1.55,2.65,0x9565a2],
      ['truong','Trưởng',5.75,.9,0xe3993e],
      ['owner','Pha chế',null,null,0xa36952]
    ];
    const labels=document.createElement('div');
    labels.id='office-labels';labels.hidden=true;
    document.getElementById('app').append(labels);
    const seats=new Map(), saved=new Map(), decks=new Map();
    for(const [id,name,x,z,color] of people){
      const label=document.createElement('button');
      label.type='button';label.textContent=name;label.dataset.role=id;
      label.setAttribute('aria-label','Mở Gấu '+name);
      label.style.setProperty('--desk','#'+color.toString(16).padStart(6,'0'));
      label.onclick=()=>select(id,true);
      labels.append(label);
      seats.set(id,{id,label,x,z,color});
    }
    // Instance the desks, monitors, notebooks, coffee and plants in three draws.
    function makeDeck(portrait){
      const group=new T.Group();
      const shapes=[new T.BoxGeometry(),new T.CylinderGeometry(1,1,1,14),new T.SphereGeometry(1,10,7)];
      const parts=shapes.map(()=>[]),pivot=new T.Object3D(),part=new T.Object3D();
      function add(kind,c,x,y,z,w,h,d,tilt=0,turn=0){
        part.position.set(x,y,z);part.rotation.set(tilt,turn,0);part.scale.set(w,h,d);part.updateMatrix();
        parts[kind].push([new T.Matrix4().multiplyMatrices(pivot.matrix,part.matrix),new T.Color(c)]);
      }
      const walnut=0x78432c,oak=0xe7b980,paper=0xfff5dc,metal=0x403543;
      for(const {id,x,z,color} of seats.values()){
        if(x===null)continue;
        pivot.position.set(x,0,z);pivot.rotation.y=portrait?-Math.PI/2:0;pivot.updateMatrix();
        // Upholstered seat, timber top, paired legs and a coloured inlay.
        add(1,walnut,0,.23,0,.24,.44,.24);
        add(1,color,0,.44,0,.57,.17,.57);
        add(0,color,0,.86,-.44,1.04,.84,.18,-.13);
        for(const side of [-1,1])add(0,walnut,side*1.08,.53,1.04,.13,1.04,.96);
        add(0,walnut,0,1,1,2.66,.14,1.27);
        add(0,oak,0,1.09,1,2.74,.12,1.32);
        add(0,color,0,1.16,.91,1.55,.025,.89);
        // Hinged laptop, lid badge and a visible keyboard.
        add(0,metal,0,1.2,.93,1.15,.07,.72);
        for(let i=0;i<3;i++)add(0,0x928b94,0,1.24,.76+i*.14,.94,.012,.053);
        add(0,metal,0,1.55,1.34,1.18,.76,.07,.19);
        add(0,0x98d6d6,0,1.56,1.30,1.03,.61,.014,.19);
        add(2,paper,0,1.54,1.39,.092,.087,.02);
        for(const s of [-1,1])add(2,paper,s*.068,1.61,1.41,.038,.038,.018);
        add(1,paper,-.97,1.30,.83,.15,.29,.15);
        add(1,walnut,-.97,1.45,.83,.119,.01,.119);
        add(0,color,1,1.19,.9,.49,.07,.64,0,.16);
        add(0,paper,1,1.235,.9,.45,.026,.58,0,.16);
        if(id==='hoa'){
          [0xe57467,0xffc245,0x42a395].forEach((ink,i)=>add(0,ink,.85+i*.13,1.26,.86,.085,.02,.27,0,.16));
        }else add(0,metal,1.07,1.263,.88,.043,.03,.47,0,.32);
        add(1,0xb87050,-1.03,1.29,1.42,.16,.26,.16);
        for(let i=-1;i<=1;i++)add(2,i?0x4e8451:0x8fb34a,-1.03+i*.122,1.52,1.42,.103,i?.15:.23,.114);
      }
      const mat=new T.MeshStandardMaterial({roughness:.82});
      parts.forEach((list,n)=>{
        const mesh=new T.InstancedMesh(shapes[n],mat,list.length);
        list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
        mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
      });
      office.add(group);return group;
    }
    let portrait=null;
    function arrange(vertical){
      if(portrait===vertical)return;
      portrait=vertical;
      if(!decks.has(vertical))decks.set(vertical,makeDeck(vertical));
      for(const [key,o] of decks)o.visible=key===vertical;
      for(const {id,x,z} of seats.values()){
        if(x===null)continue;
        const g=actors[id].group;
        g.position.set(x,.34,z);g.rotation.y=vertical?-Math.PI/2:0;g.scale.setScalar(1.14);
      }
    }
    function enter(){
      if(office.visible)return;
      for(const [id,a] of Object.entries(actors)){
        const g=a.group;
        saved.set(id,{p:g.position.clone(),q:g.quaternion.clone(),s:g.scale.clone(),talk:a.talk,walk:a.walk,speech:a.speech.visible});
        a.talk=0;a.walk=0;a.speech.visible=false;
        // Keep off-duty characters out of the desk area even if they were taking a walk.
        if(!seats.has(id)){
          const home=bounds.home(id);
          g.position.set(home.hx,home.homeY??.43,home.hz);g.rotation.y=home.hrot;
        }
      }
      office.visible=true;
      document.body.classList.add('office-view');
      document.getElementById('office-view').setAttribute('aria-pressed','true');
    }
    function leave(){
      if(!office.visible)return;
      labels.hidden=true;office.visible=false;portrait=null;
      for(const [id,s] of saved){
        const a=actors[id],g=a.group;
        g.position.copy(s.p);g.quaternion.copy(s.q);g.scale.copy(s.s);
        a.walk=s.walk;a.talk=s.talk;a.speech.visible=s.speech;
      }
      saved.clear();document.body.classList.remove('office-view');
      document.getElementById('office-view').setAttribute('aria-pressed','false');
    }
    // Fit all eight corners inside the actual gap between the header and toolbars.
    // The perspective camera is off-centre on phones, especially with a bottom inset.
    function frame(w,h){
      const rect=canvas.getBoundingClientRect(), footer=document.getElementById('agentTabs').getBoundingClientRect();
      const top=Math.max(0,...['.brand','#today-strip'].map(s=>(document.querySelector(s)?.getBoundingClientRect().bottom||0)-rect.top));
      const nav=document.getElementById('workspace-nav').getBoundingClientRect();
      const bottom=Math.max(0,rect.bottom-(footer.height?footer.top:nav.height?nav.top:rect.bottom));
      const pad=Math.min(w,h)*.024;
      const y0=Math.min(.35,(top+pad)/h),y1=Math.min(.43,(bottom+pad)/h);
      const vertical=w/(h*(1-y0-y1))<1.05;
      arrange(vertical);
      const dir=(vertical?new T.Vector3(-.62,1,.015):new T.Vector3(.04,1,.51)).normalize();
      const side=new T.Vector3().crossVectors(camera.up,dir).normalize();
      const up=new T.Vector3().crossVectors(dir,side);
      const {x0,x1,z0,z1}=bounds;
      const mid=new T.Vector3((x0+x1)/2,2.35,(z0+z1)/2);
      const points=[];
      for(const x of [x0-.42,x1+.42])for(const z of [z0-.42,z1+.55])for(const y of [-.45,5.2]){
        points.push(new T.Vector3(x,y,z).sub(mid));
      }
      const t=Math.tan(camera.fov*Math.PI/360),tx=t*(w-2*pad)/h;
      function axis(v,lo,hi){
        const a=Math.max(...points.map(p=>p.dot(v)+hi*p.dot(dir)));
        const b=Math.min(...points.map(p=>p.dot(v)+lo*p.dot(dir)));
        return {distance:(a-b)/(hi-lo),offset:d=>(a+b-d*(lo+hi))/2};
      }
      const x=axis(side,-tx,tx),y=axis(up,(2*y1-1)*t,(1-2*y0)*t);
      const dist=Math.max(x.distance,y.distance);
      return {dir,dist,target:mid.addScaledVector(side,x.offset(dist)).addScaledVector(up,y.offset(dist))};
    }
    function pose(id,time,close){
      const a=actors[id],phase=time*(busy(id)?10:6.5)+a.phase;
      const tap=Math.sin(phase),look=Math.sin(time*1.2+a.phase);
      a.head.rotation.x=(close ? .09 : (portrait ? -1.00 : -1.04))+.055*look;
      a.head.rotation.y=.11*Math.cos(phase*.27)+(id==="owner"&&!portrait ? .66 : 0);
      if(id==='owner'){
        a.armL.rotation.x=-.85+.09*tap;a.armR.rotation.set(-.93+.17*tap,.16*look,.12*look);
        return;
      }
      a.armL.rotation.set(-1.19+.24*tap,0,.36);
      a.armR.rotation.set(-1.19-.24*tap,0,-.36);
      a.body.rotation.x=.045+.028*look;
    }
    const point=new T.Vector3();
    function project(w,h,hide){
      if(labels.hidden!==hide)labels.hidden=hide;
      if(hide)return;
      for(const {label,id} of seats.values()){
        const g=actors[id].group;
        point.set(0,2.94,0).applyMatrix4(g.matrixWorld).project(camera);
        const x=Math.round((1+point.x)*w/2),y=Math.round((1-point.y)*h/2)-3;
        const outside=point.z>1||point.z< -1||x<18||x>w-18||y<30||y>h;
        if(label.hidden!==outside)label.hidden=outside;
        if(outside)continue;
        const transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-100%)';
        if(label.style.transform!==transform)label.style.transform=transform;
        const state=busy(id)?'busy':id==='insight'&&unread()?'unread':'ready';
        if(label.dataset.state!==state){
          label.dataset.state=state;
          label.title=state==='busy'?'Đang xử lý':state==='unread'?'Có bản tin mới':'Mở Gấu '+label.textContent;
        }
      }
    }
    return {enter,leave,frame,pose,project,has:id=>seats.has(id),get active(){return office.visible}};
  };
})();

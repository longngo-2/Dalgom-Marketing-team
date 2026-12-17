// Reduce draw calls without modifying the saved layout, picking or animation rigs.
(() => {
  'use strict';
  function prepareIsland({scene, actors, service, lab, birds, traffic, bulbs, F2}){
    const T=window.THREE;
    const people=[...Object.values(actors), ...service.map(x=>x.act)];
    const mobile=new Set([F2,lab,...people.map(x=>x.group),...birds.map(x=>x.g),
      ...traffic.map(x=>x.g), ...bulbs]);
    const batches=[], originals=[];
    const normalMatrix=new T.Matrix3(), v=new T.Vector3();

    // Bake position, transformed normal and linear albedo only for plain opaque
    // surfaces sharing the same shader. Keep tiles small for frustum culling.
    function bake(nodes){
      const count=nodes.reduce((n,o)=>n+o.geometry.attributes.position.count,0);
      const total=nodes.reduce((n,o)=>n+(o.geometry.index||o.geometry.attributes.position).count,0);
      const pos=new Float32Array(count*3), normal=new Float32Array(count*3), color=new Float32Array(count*3);
      const indices=count>65535?new Uint32Array(total):new Uint16Array(total);
      let offset=0,index=0;
      for(const node of nodes){
        const g=node.geometry, {position:p,normal:n}=g.attributes;
        normalMatrix.getNormalMatrix(node.matrixWorld);
        for(let i=0;i<p.count;i++){
          const j=(offset+i)*3;
          v.fromBufferAttribute(p,i).applyMatrix4(node.matrixWorld).toArray(pos,j);
          v.fromBufferAttribute(n,i).applyNormalMatrix(normalMatrix).toArray(normal,j);
          node.material.color.toArray(color,j);
        }
        for(let i=0;i<(g.index||p).count;i++)indices[index++]=offset+(g.index?g.index.getX(i):i);
        offset+=p.count;
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(pos,3));
      geo.setAttribute('normal',new T.BufferAttribute(normal,3));
      geo.setAttribute('color',new T.BufferAttribute(color,3));
      geo.setIndex(new T.BufferAttribute(indices,1));
      geo.computeBoundingSphere();
      const first=nodes[0],material=first.material.clone();
      material.vertexColors=true;material.color.setHex(0xffffff);
      const batch=new T.Mesh(geo,material);
      batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;
      batch.matrixAutoUpdate=false;
      batches.push(batch);scene.add(batch);
      // Preserve the original object tree for bounds, navigation and the editor.
      for(const node of nodes){
        originals.push([node,node.layers.mask,node.matrixAutoUpdate]);
        node.layers.disable(0);node.matrixAutoUpdate=false;
      }
    }
    function clear(){
      for(const [node,mask,auto] of originals){node.layers.mask=mask;node.matrixAutoUpdate=auto}
      for(const mesh of batches){scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()}
      batches.length=originals.length=0;
    }
    function build(){
      clear();
      scene.updateMatrixWorld(true);
      const groups=new Map();
      function collect(node){
        if(!node.visible||mobile.has(node))return;
        for(const child of node.children)collect(child);
        const m=node.material, g=node.geometry;
        if(!node.isMesh||node.isInstancedMesh||node.isSkinnedMesh||!node.layers.isEnabled(0)||
          !m?.visible||!(m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshBasicMaterial)||
          m.isMeshPhysicalMaterial||m.transparent||m.vertexColors||m.wireframe||m.alphaTest||
          m.blending!==T.NormalBlending||m.opacity!==1||!m.depthWrite||!m.depthTest||m.polygonOffset||
          m.map||m.normalMap||m.emissiveMap||m.alphaMap||m.envMap||m.roughnessMap||m.metalnessMap||
          !g.attributes.normal||g.drawRange.count!==Infinity||node.matrixWorld.determinant()<=0)return;
        v.setFromMatrixPosition(node.matrixWorld);
        const key=[Math.floor(v.x/8),Math.floor(v.z/8),m.type,m.roughness,m.metalness,
          m.side,m.toneMapped,m.flatShading,m.fog,m.emissive?.getHex(),m.emissiveIntensity,
          node.renderOrder,node.castShadow,node.receiveShadow].join('/');
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(node);
      }
      collect(scene);
      for(const nodes of groups.values())if(nodes.length>1)bake(nodes);
    }
    // At island scale a bear fits in a few pixels. Keep the real skeleton,
    // shirt, movement and selection volume, restoring fine details up close.
    const oval=new T.SphereGeometry(1,9,6);
    const rigs=people.filter(a=>a.mascot).map(a=>{
      const parts=[],fine=[];
      a.body.traverse(obj=>{
        if(!obj.isMesh)return;
        const p=obj.geometry.parameters;
        if(obj.geometry.type==='SphereGeometry'&&p.radius===1&&p.widthSegments===22){
          parts.push([obj,obj.geometry]);
          if(Math.max(...obj.scale.toArray())<.18)fine.push(obj);
        }else if(obj.geometry.type==='TubeGeometry'||obj.geometry.type==='TorusGeometry')fine.push(obj);
      });
      return {a,parts,fine,far:false,hideFine:false};
    });
    function detail(camera,height,editing,atDesk){
      const focal=height/(2*Math.tan(camera.fov*Math.PI/360));
      for(const rig of rigs){
        const {a,parts,fine}=rig;
        const pixels=focal*a.group.scale.y/Math.max(.1,camera.position.distanceTo(a.group.position));
        const far=!editing&&pixels<(rig.far?30:24);
        // At a desk keep the eyes and mouth visible, even on the low-poly rig.
        const hideFine=far&&!atDesk?.(a);
        if(far===rig.far&&hideFine===rig.hideFine)continue;
        rig.hideFine=hideFine;
        rig.far=far;
        for(const [o,geo] of parts)o.geometry=far?oval:geo;
        for(const o of fine)hideFine?o.layers.disable(0):o.layers.enable(0);
      }
    }
    let editing=false;
    function refresh(){
      try{build()}catch(error){clear();console.warn('Giữ cảnh gốc',error)}
    }
    refresh();
    return (camera,height,edit,atDesk)=>{
      if(editing!==edit){editing=edit;if(editing)clear();else refresh()}
      detail(camera,height,editing,atDesk);
    };
  }
  window.dalgomPrepareIsland=prepareIsland;
})();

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
    function coloredMesh(nodes,localTo){
      const inverse=localTo?localTo.matrixWorld.clone().invert():null;
      const relative=new T.Matrix4();
      const count=nodes.reduce((n,o)=>n+o.geometry.attributes.position.count,0);
      const total=nodes.reduce((n,o)=>n+(o.geometry.index||o.geometry.attributes.position).count,0);
      const pos=new Float32Array(count*3), normal=new Float32Array(count*3), color=new Float32Array(count*3);
      const indices=count>65535?new Uint32Array(total):new Uint16Array(total);
      let offset=0,index=0;
      for(const node of nodes){
        const g=node.geometry, {position:p,normal:n}=g.attributes;
        const transform=inverse?relative.multiplyMatrices(inverse,node.matrixWorld):node.matrixWorld;
        normalMatrix.getNormalMatrix(transform);
        for(let i=0;i<p.count;i++){
          const j=(offset+i)*3;
          v.fromBufferAttribute(p,i).applyMatrix4(transform).toArray(pos,j);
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
      return batch;
    }
    function bake(nodes){
      const batch=coloredMesh(nodes);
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
    // Each head carries one permanent face mesh in its own coordinate system.
    // LOD can simplify the body, but never controls the eyes, nose, brows or mouth.
    let faceTemplate,lightFace;
    function keepFace(face){
      if(!face)return;
      if(!faceTemplate){
        face.updateWorldMatrix(true,true);
        const features=[];
        face.traverse(o=>{if(o.isMesh)features.push(o)});
        if(!features.length)return;
        faceTemplate=coloredMesh(features,face);
        faceTemplate.name='Mắt, mũi, chân mày và miệng';
        const simple=features.map(o=>{
          if(o.geometry.type!=='SphereGeometry')return o;
          return {geometry:oval,matrixWorld:o.matrixWorld,material:o.material};
        });
        const reduced=coloredMesh(simple,face);
        lightFace=reduced.geometry;reduced.material.dispose();
      }
      const copy=faceTemplate.clone();
      face.clear();face.add(copy);return copy;
    }
    const oval=new T.SphereGeometry(1,9,6);
    const rigs=people.filter(a=>a.mascot).map(a=>{
      let face;
      try{face=keepFace(a.face)}catch(e){console.warn("Giữ nét mặt gốc",e)}
      const parts=[],fine=[];
      function collectBody(obj,onHead=false){
        if(obj===a.face)return;
        const protectedPart=onHead||obj===a.head;
        for(const child of obj.children)collectBody(child,protectedPart);
        if(!obj.isMesh)return;
        const p=obj.geometry.parameters;
        if(obj.geometry.type==='SphereGeometry'&&p.radius===1&&p.widthSegments===22){
          parts.push([obj,obj.geometry]);
          if(!protectedPart&&Math.max(...obj.scale.toArray())<.18)fine.push(obj);
        }else if(!protectedPart&&(obj.geometry.type==='TubeGeometry'||obj.geometry.type==='TorusGeometry'))fine.push(obj);
      }
      collectBody(a.body);
      return {a,parts,fine,face,far:false};
    });
    function detail(camera,height,editing){
      const focal=height/(2*Math.tan(camera.fov*Math.PI/360));
      for(const rig of rigs){
        const {a,parts,fine}=rig;
        const pixels=focal*a.group.scale.y/Math.max(.1,camera.position.distanceTo(a.group.position));
        const far=!editing&&pixels<(rig.far?30:24);
        if(far===rig.far)continue;
        rig.far=far;
        if(rig.face)rig.face.geometry=far?lightFace:faceTemplate.geometry;
        for(const [o,geo] of parts)o.geometry=far?oval:geo;
        for(const o of fine)far?o.layers.disable(0):o.layers.enable(0);
      }
    }
    let editing=false;
    function refresh(){
      try{build()}catch(error){clear();console.warn('Giữ cảnh gốc',error)}
    }
    refresh();
    return (camera,height,edit)=>{
      if(editing!==edit){editing=edit;if(editing)clear();else refresh()}
      detail(camera,height,editing);
    };
  }
  window.dalgomPrepareIsland=prepareIsland;
})();

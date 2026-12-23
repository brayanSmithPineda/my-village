import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const key = 'city2027:worldStyle';

// Approximate solids of revolution with horizontal square tiers.
function stepped(geometry) {
  const p = geometry.parameters;
  const sphere = geometry.type === 'SphereGeometry';
  const height = sphere ? 2 * p.radius : p.height;
  const tiers = sphere || geometry.type === 'ConeGeometry' || p.radiusTop !== p.radiusBottom ? 5 : 1;
  const layers = Array.from({ length: tiers }, (_, i) => {
    const t = (i + 0.5) / tiers;
    const radius = sphere
      ? p.radius * Math.sqrt(1 - (2 * t - 1) ** 2)
      : THREE.MathUtils.lerp(p.radiusBottom ?? p.radius, p.radiusTop ?? 0, t);
    return new THREE.BoxGeometry(radius * 2, height / tiers, radius * 2).translate(0, (t - 0.5) * height, 0);
  });
  return mergeGeometries(layers);
}

export class WorldStyle {
  original = new Map();
  blocks = new Map();

  constructor(select) {
    const saved = localStorage.getItem(key);
    if ([...select.options].some((o) => o.value === saved)) select.value = saved;
    this.mode = select.value;
    select.onchange = () => {
      this.restore();
      this.mode = select.value;
      localStorage.setItem(key, this.mode);
    };
  }

  restore() {
    for (const [mesh, geometry] of this.original) mesh.geometry = geometry;
    this.original.clear();
    for (const geometry of this.blocks.values()) geometry.dispose();
    this.blocks.clear();
  }

  dispose() {
    this.restore();
    this.target?.dispose();
    this.quad?.material.dispose();
    this.quad?.dispose();
  }

  render(renderer, scene, camera, buddy) {
    if (this.mode === 'classic') return renderer.render(scene, camera);
    if (this.mode === 'voxel') {
      const voxelize = (mesh) => {
        if (!mesh.isMesh || this.original.has(mesh)) return;
        const g = mesh.geometry;
        if (!['SphereGeometry', 'CylinderGeometry', 'ConeGeometry'].includes(g.type)) return;
        const p = g.parameters;
        if (p.openEnded || p.phiLength < Math.PI * 2 || p.thetaLength < Math.PI) return;
        const id = [g.type, p.radius, p.radiusTop, p.radiusBottom, p.height].join('/');
        if (!this.blocks.has(id)) this.blocks.set(id, stepped(g));
        this.original.set(mesh, g);
        mesh.geometry = this.blocks.get(id);
      };
      // Keep face markings aligned with the animated buddy's curved surfaces.
      for (const child of scene.children) {
        if (child !== buddy) child.traverseVisible(voxelize);
      }
      return renderer.render(scene, camera);
    }
    // Keep controls and room labels at native resolution over a low-res game buffer.
    if (!this.target) {
      this.target = new THREE.WebGLRenderTarget(1, 1, {
        type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
      });
      this.quad = new FullScreenQuad(
        new THREE.ShaderMaterial({
          uniforms: { frame: { value: this.target.texture }, retro: { value: false }, effect: { value: 0 } },
          vertexShader: 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}',
          fragmentShader: `
          uniform sampler2D frame;
          uniform bool retro;
          uniform int effect;
          varying vec2 v;
          void main(){
            vec3 raw = texture2D(frame,v).rgb;
            vec3 c = linearToOutputTexel(vec4(toneMapping(raw*.67),1.)).rgb;
            vec2 cell = mod(floor(v*vec2(textureSize(frame,0))),2.);
            float d = (cell.x + 2.*mod(cell.x+cell.y,2.) - 1.5)/4.;
            if(effect == 1) {
              vec2 px=1.2/vec2(textureSize(frame,0));
              float edge=max(length(raw-texture2D(frame,v+vec2(px.x,0.)).rgb),length(raw-texture2D(frame,v+vec2(0.,px.y)).rgb));
              c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,1.3);
              c=mix(floor(c*10.+.5)/10.,vec3(.13,.09,.16),smoothstep(.19,1.1,edge)*.8);
            } else if(effect == 2) {
              float blur=smoothstep(.15,.5,abs(v.y-.48));
              vec2 px=blur*4./vec2(textureSize(frame,0));
              vec3 sampleSum=raw;
              for(int i=0;i<8;i++){
                float a=float(i)*.785398;
                sampleSum+=texture2D(frame,v+vec2(cos(a),sin(a))*px).rgb;
              }
              c=linearToOutputTexel(vec4(toneMapping(sampleSum/11.),1.)).rgb;
              c*=vec3(1.05,1.,.94)*(1.-.34*dot(v-.5,v-.5));
            } else if(retro){
              vec2 px = 1./vec2(textureSize(frame,0));
              vec3 dx = abs(raw-texture2D(frame,v+vec2(px.x,0.)).rgb);
              vec3 dy = abs(raw-texture2D(frame,v+vec2(0.,px.y)).rgb);
              float edge = smoothstep(.16,.65,length(max(dx,dy)));
              float l = dot(c,vec3(.299,.587,.114)) + d*.15 - edge*.36;
              c = l < .22 ? vec3(.065,.14,.17) : l < .55 ? vec3(.18,.35,.33)
                : l < .83 ? vec3(.53,.68,.46) : vec3(.91,.95,.72);
            } else {
              c = floor((c*1.12-.045)*31.+.5+d)/31.;
              c *= .94+.06*cos(gl_FragCoord.y*3.14159);
            }
            gl_FragColor=vec4(c,1.);
          }`,
        }),
      );
    }
    const retro = this.mode === 'retro';
    const { width, height } = renderer.domElement;
    const effect = this.mode === 'toon' ? 1 : this.mode === 'mini' ? 2 : 0;
    this.quad.material.uniforms.effect.value = effect;
    const scale = Math.min(1, (effect ? 1800 : retro ? 288 : 480) / Math.max(width, height));
    this.target.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    this.quad.material.uniforms.retro.value = retro;
    this.quad.render(renderer);
  }
}

import * as T from 'three';
import type { WebGLPathTracer } from 'three-gpu-pathtracer';

// Periodic scene snapshots; camera movement is live between rebuilds.
export class ExperimentalPathTracing {
  private tracer?: WebGLPathTracer;
  private generation = 0;
  private source?: T.Scene;
  private lastRebuild = 0;
  private lastPosition = new T.Vector3();
  private environment?: T.DataTexture;
  private substitutes: T.Material[] = [];
  private cameraMatrix = new T.Matrix4();
  private projection = new T.Matrix4();
  constructor(private renderer: T.WebGLRenderer, private status: (s: string) => void) {}
  private diagnostic(stage: string, error: unknown) {
    const gl = this.renderer.getContext();
    const message = error instanceof Error ? error.message : String(error);
    return `PT ${stage}: ${message} | float=${this.renderer.extensions.has('EXT_color_buffer_float')} | texture=${gl.getParameter(gl.MAX_TEXTURE_SIZE)} | lost=${gl.isContextLost()}`;
  }
  async enable(scene: T.Scene, camera: T.PerspectiveCamera) {
    this.disable();
    const generation = this.generation;
    this.status('Preparando path tracing…');
    let stage = 'GPU';
    try {
      if (!this.renderer.extensions.has('EXT_color_buffer_float')) throw new Error('GPU sin buffers flotantes');
      stage = 'import';
      const { WebGLPathTracer } = await import('three-gpu-pathtracer');
      if (generation !== this.generation) return;
      stage = 'constructor';
      const tracer = new WebGLPathTracer(this.renderer);
      this.tracer = tracer;
      tracer.renderScale = 1;
      tracer.bounces = 2;
      tracer.dynamicLowRes = false;
      tracer.lowResScale = 1;
      scene.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      stage = 'BVH/escena';
      this.source = scene;
      this.rebuild(camera);
      this.cameraMatrix.copy(camera.matrixWorld);
      this.projection.copy(camera.projectionMatrix);
      this.status('PT 100% · actualización periódica');
    } catch (error) {
      if (generation !== this.generation) return;
      const detail = this.diagnostic(stage, error);
      this.disable();
      this.status(detail);
      console.warn('Path tracing initialization failed', error);
    }
  }
  private rebuild(camera: T.PerspectiveCamera) {
    const scene = this.source, tracer = this.tracer;
    if (!scene || !tracer) return;
    const previous = this.substitutes;
    this.substitutes = [];
    scene.updateMatrixWorld(true);
      const snapshot = scene.clone(true);
      const substitutes = new Map<T.Material, T.MeshStandardMaterial>();
      const convert = (material: T.Material): T.Material => {
        if (material instanceof T.MeshStandardMaterial) return material;
        let replacement = substitutes.get(material);
        if (!replacement) {
          const source = material as T.Material & { color?: T.Color; map?: T.Texture | null };
          replacement = new T.MeshStandardMaterial({
            color: source.color?.isColor ? source.color.clone() : new T.Color(0x87966b),
            map: source.map?.isTexture ? source.map : null,
            roughness: .85, side: material.side, opacity: material.opacity,
            transparent: material.transparent, alphaTest: material.alphaTest
          });
          substitutes.set(material, replacement);
          this.substitutes.push(replacement);
        }
        return replacement;
      };
      snapshot.traverse(object => {
        if (object instanceof T.Mesh) {
          object.material = Array.isArray(object.material) ? object.material.map(convert) : convert(object.material);
        }
      });
      if (!snapshot.environment) {
        if (!this.environment) {
          const w=64,h=32,data=new Float32Array(w*h*4);
          for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,t=y/(h-1);data[i]=.25+.35*t;data[i+1]=.29+.43*t;data[i+2]=.32+.55*t;data[i+3]=1;}
          this.environment=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);
          this.environment.mapping=T.EquirectangularReflectionMapping;
          this.environment.needsUpdate=true;
        }
        snapshot.environment=this.environment;
      }
      snapshot.updateMatrixWorld(true);
      tracer.setScene(snapshot, camera);

    for(const material of previous) material.dispose();
    this.lastRebuild=performance.now();
    this.lastPosition.copy(camera.position);
  }
  disable() {
    this.generation++;
    const tracer = this.tracer;
    this.tracer = undefined;
    this.source = undefined;
    tracer?.dispose();
    for (const material of this.substitutes) material.dispose();
    this.substitutes = [];
    this.environment?.dispose();this.environment=undefined;
  }
  render(camera: T.PerspectiveCamera): boolean {
    const tracer = this.tracer;
    if (!tracer) return false;
    try {
      camera.updateMatrixWorld(true);
      if (!this.cameraMatrix.equals(camera.matrixWorld) || !this.projection.equals(camera.projectionMatrix)) {
        this.cameraMatrix.copy(camera.matrixWorld);
        this.projection.copy(camera.projectionMatrix);
        tracer.updateCamera();
      }
      const elapsed=performance.now()-this.lastRebuild;
      if(elapsed>2500 && (camera.position.distanceTo(this.lastPosition)>3 || elapsed>8000)) this.rebuild(camera);
      tracer.renderSample();
      return true;
    } catch (error) {
      const detail = this.diagnostic('render', error);
      this.disable();
      this.status(detail);
      console.warn('Path tracing render failed', error);
      return false;
    }
  }
}

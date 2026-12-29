import * as T from 'three';
import type { WebGLPathTracer } from 'three-gpu-pathtracer';

// The BVH is a snapshot: camera movement is live, animated geometry is not.
export class ExperimentalPathTracing {
  private tracer?: WebGLPathTracer;
  private generation = 0;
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
      tracer.renderScale = .35;
      tracer.bounces = 2;
      tracer.dynamicLowRes = true;
      tracer.lowResScale = .5;
      scene.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      stage = 'BVH/escena';
      tracer.setScene(scene, camera);
      this.cameraMatrix.copy(camera.matrixWorld);
      this.projection.copy(camera.projectionMatrix);
      this.status('PT · escena estática');
    } catch (error) {
      if (generation !== this.generation) return;
      const detail = this.diagnostic(stage, error);
      this.disable();
      this.status(detail);
      console.warn('Path tracing initialization failed', error);
    }
  }
  disable() {
    this.generation++;
    const tracer = this.tracer;
    this.tracer = undefined;
    tracer?.dispose();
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

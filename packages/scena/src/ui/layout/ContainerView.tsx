import { SurfaceArea } from '../../react/SurfaceArea.js';

// A container drawn as one tab of a place's strip, as VS Code's Secondary Side
// Bar and Panel hold view containers: the container's surface, as a stack.
export function ContainerView({ surface }: { surface?: string }) {
  if (surface === undefined || surface === '') return null;
  return <SurfaceArea surface={surface} layout="stack" style={{ height: '100%', minHeight: 0, overflow: 'hidden' }} />;
}

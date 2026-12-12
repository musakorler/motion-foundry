import React, {useLayoutEffect, useRef} from 'react';
import {Composition, getInputProps, registerRoot, useCurrentFrame} from 'remotion';
import {createScene} from '../scene.js';

function Film({project}) {
  const canvas = useRef(null);
  const scene = useRef(null);
  const frame = useCurrentFrame();

  useLayoutEffect(() => {
    scene.current = createScene(canvas.current, project);
    return () => scene.current.dispose();
  }, [project]);

  useLayoutEffect(() => {
    scene.current.draw(frame / project.fps);
  }, [frame, project]);

  return <canvas ref={canvas} width={project.width} height={project.height} />;
}

function Root() {
  const {project} = getInputProps();
  return <Composition
    id="MotionFoundry"
    component={Film}
    defaultProps={{project}}
    width={project.width}
    height={project.height}
    fps={project.fps}
    durationInFrames={project.duration * project.fps}
  />;
}

registerRoot(Root);

// Imports a style that does not exist: the build must stop and list the styles that do.
import React from 'react';
import {Composition, registerRoot} from 'invokard-studio';
import {NopeScene} from 'invokard-studio/styles/nope';

registerRoot(() => <Composition id="Missing" component={NopeScene} width={64} height={64} fps={30} durationInFrames={1} />);

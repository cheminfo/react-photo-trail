import { defineConfig, globalIgnores } from 'eslint/config';
import react from 'eslint-config-cheminfo-react/base';
import typescript from 'eslint-config-cheminfo-typescript';

const BROWSER_FREE =
  'This entry also runs in Node: keep React, MapLibre and the screens out of it.';

export default defineConfig(
  globalIgnores(['coverage', 'lib']),
  typescript,
  react,
  {
    files: ['src/edit/**', 'src/geo/**', 'src/server/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: ['react', 'react-dom', 'maplibre-gl', 'maplibre-contour'].map(
            (name) => ({ name, message: BROWSER_FREE }),
          ),
          patterns: [
            {
              group: ['**/editor/**', '**/photos/**', '**/map/**'],
              message: BROWSER_FREE,
            },
          ],
        },
      ],
    },
  },
);

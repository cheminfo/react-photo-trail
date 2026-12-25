# react-photo-trail

[![NPM version](https://img.shields.io/npm/v/react-photo-trail.svg)](https://www.npmjs.com/package/react-photo-trail)
[![build status](https://github.com/cheminfo/react-photo-trail/actions/workflows/nodejs.yml/badge.svg)](https://github.com/cheminfo/react-photo-trail/actions/workflows/nodejs.yml)

Photos and GPS tracks on the web: edit and show photos, place them on a track,
and fly over it in 3D.

## Installation

```console
npm i react-photo-trail
```

Install what the entries you use need: React 18 or 19 for the components,
MapLibre GL 5 or 6 for the maps, `garmin-connect` for the import from Garmin.

## Entries

| Import                           | What it gives                                                                                | Needs       |
| -------------------------------- | -------------------------------------------------------------------------------------------- | ----------- |
| `react-photo-trail/editor`       | `PhotoEditor`: turn, straighten, crop and correct a photo, with a mouse or fingers           | React       |
| `react-photo-trail/photos`       | `PhotoGrid`, `PhotoViewer`, and where and when a photo was taken                             | React       |
| `react-photo-trail/edit`         | The calculations of the editor: crop, orientation, colours, histogram, and the final drawing | nothing     |
| `react-photo-trail/map`          | A topographic map style, relief, and a camera that flies along a track                       | MapLibre GL |
| `react-photo-trail/geo`          | Distances, bearings, and the point of a track a photo was taken at                           | nothing     |
| `react-photo-trail/server`       | GPX reading and writing, Garmin Connect, and a cache of elevation tiles                      | Node.js     |
| `react-photo-trail/styles/*.css` | `editor.css` and `photos.css`                                                                | -           |

The package never uploads or stores anything: your site does.

## Edit a photo

The editor never changes the photo. It gives an edit, a small JSON object to keep
next to the original, and `renderPhoto` draws the result.

```tsx
import { renderPhoto } from 'react-photo-trail/edit';
import { PhotoEditor } from 'react-photo-trail/editor';
import { toJpeg } from 'react-photo-trail/photos';
import 'react-photo-trail/styles/editor.css';

<PhotoEditor
  src="/photos/summit.jpg"
  size={photo}
  edit={photo.edit}
  alt="The summit"
  onClose={close}
  onSave={async (edit, image) => {
    const canvas = document.createElement('canvas');
    renderPhoto(canvas, image, photo, edit);
    await upload(await toJpeg(canvas), edit);
    close();
  }}
/>;
```

The colours are corrected with sliders, or in one press: the editor shows the
photo with four corrections worked out from it, and the sliders refine the one
that is picked.

| Correction      | What it is for                                               |
| --------------- | ------------------------------------------------------------ |
| Faded print     | A print that turned red or yellow: each channel is stretched |
| White balance   | A photo in the colour of its light                           |
| Auto contrast   | A dull photo whose colours are right                         |
| Black and white | A black and white print that turned yellow                   |

`autoColour` works out the same corrections without the editor:

```ts
import { autoColour, countBands } from 'react-photo-trail/edit';

// Red, green, blue and alpha, as a canvas gives them.
const colour = autoColour('faded', countBands(pixels));
```

The wheel or two fingers zoom. Space and a drag move the photo, Enter saves and
Escape closes. When `onSave` fails, the message of its error is shown and the
editor stays open.

## Show photos

```tsx
import { PhotoGrid } from 'react-photo-trail/photos';
import 'react-photo-trail/styles/photos.css';

<PhotoGrid
  title="Photos of the ride"
  photos={photos.map(({ file, width, height }) => ({
    key: file,
    src: `/photos/${file}`,
    alt: '',
    width,
    height,
  }))}
/>;
```

`PhotoViewer` is the full screen part on its own. Give it `index`, or `null` to
close it.

The texts are in English. `EDITOR_LABELS_FR` and `VIEWER_LABELS_FR` are the French
ones, and any object of the same shape works.

## Read where a photo was taken

```ts
import { readPhotoOrigin } from 'react-photo-trail/photos';

const { position, at } = await readPhotoOrigin(file);
// { lat: 39.729, lon: 73.249 }, '2027-07-20T17:42:10+06:00'
```

Read it from the file the user picked: resizing a photo removes its metadata.

## Show a map

```ts
import * as maplibregl from 'maplibre-gl';
import {
  createTopoStyle,
  setRelief,
  terrariumDem,
} from 'react-photo-trail/map';

const tiles = `${location.origin}/dem/{z}/{x}/{y}.png`;
const getStyle = createTopoStyle({ maplibre: maplibregl, demTilesUrl: tiles });
const map = new maplibregl.Map({ container: 'map', style: getStyle() });
```

The elevation tiles come from a public bucket that a page cannot read. Serve them
from your own site:

```ts
import { ElevationTiles } from 'react-photo-trail/server';

const tiles = new ElevationTiles({ directory: 'data/dem', maxZoom: 12 });
const tile = await tiles.get(z, x, y); // null when there is no such tile
```

To fly along a track, `useCameraCourse` plans the camera from `loadGround`, which
reads the relief around the track from the same tiles.

## License

[MIT](./LICENSE)

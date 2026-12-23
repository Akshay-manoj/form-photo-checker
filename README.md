# Form Photo Checker

Shows why a form rejects a photo or signature, then fixes it. Everything runs in the browser: there is no server and no upload.

```sh
npm install
npm run dev      # http://localhost:5174
npm test
npm run build    # static site in dist/, ready for any static host
```

| File | What it does |
|------|--------------|
| `src/rules.js` | Exam presets, each copied from an official notice |
| `src/inspect.js` | Reads the real format and dimensions |
| `src/check.js` | Compares a file with the limits |
| `src/fix.js` | Crops, resizes, converts to JPG and reaches the KB range |
| `src/App.vue` | The page |
| `pages.js` | Creates one page per exam when building |

To add an exam, read its official notice and add it to `src/rules.js`. Its page and menu entry are created automatically.


If a fixed image is smaller than the minimum KB, the file is filled up with empty JPEG comment data. The picture doesn't change.

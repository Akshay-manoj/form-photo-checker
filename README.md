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
| `src/rules.js` | Exam presets. Empty until you add rules from official notices |
| `src/inspect.js` | Reads the real format and dimensions |
| `src/check.js` | Compares a file with the limits |
| `src/fix.js` | Crops, resizes, converts to JPG and reaches the KB range |
| `src/App.vue` | The page |

The exam menu appears once `rules.js` has at least one exam.

If a fixed image is smaller than the minimum KB, the file is filled up with empty JPEG comment data. The picture doesn't change.

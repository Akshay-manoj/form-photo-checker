# Form Photo Checker: Plan

## Status (2026-12-23)

The checker, fixer and crop screen work in desktop Chrome with test images. Not yet tried on a real phone or a real exam form.

| Part | State |
|------|-------|
| Format, size, dimension and shape checks | Working |
| Crop, resize and KB range | Working |
| Exam rules | 11, from official sources: 10 were open on 23 December 2026, plus GATE 2027 (closed) |
| Page per exam | Working |
| Real phones and real forms | Not tested |
| Launch | Deployed on Vercel, not shared yet |

**Next:** step 1 below, and a real phone and form test. Add new exams as they open: the open ones close between 24 December 2026 and 11 January 2027. The UPSC Civil Services 2027 notice is expected on 13 January 2027 (reported by coaching sites, not confirmed).

**One line:** "Upload rejected? Drop your photo or signature here, see exactly why, and fix it in one click."

Runs entirely in the browser. No login, no uploads to a server, no AI and almost no running cost.

## Why a checker, not another resizer

Checked 2026-12-23 with a quick web search:
- Many free resizers already exist, including Testbook, FreeJobAlert and OnlineResult. Several already have exam presets and work in the browser.
- Their published sizes don't always agree with each other.
- Candidates on Careers360 say uploads fail even when the size and format look right, and the portal's error doesn't say why.

So the product is the **diagnosis**, using rules that link to the official notice.

**Main risk:** live photos could shrink the need. Checked in 6 official notices on 23 December 2026: all of them take a live photo **and** still ask for an uploaded photo and signature.

## MVP

1. Choose the exam, then photo or signature. Or enter custom limits.
2. Drop in a file and see a pass or fail for each rule:
   - Real format, read from the file's contents. A PNG renamed to `.jpg` is a hidden cause of failure.
   - File size: too big **or too small**
   - Width, height and shape
3. Click **Fix it**: crop, resize, convert to JPG, white background, reach the KB range.
4. Check the new file against the same rules, then download it.
5. Show the official source link and "last checked" date for each exam.

**Start with 5 exams** that have applications opening soon. Read each official notice yourself; don't copy sizes from other websites.

**Not in the MVP:** background removal, accounts, PDF tools, an app, AI, more languages.

## Stack

Vite + Vue as a static site, on free static hosting. Run it with `npm run dev`, then open http://localhost:5174.

```
src/
  rules.js        exam rules: size range, dimensions, source URL, checked date
  inspect.js      read real format, dimensions and KB
  check.js        file info + rule -> list of passes and problems
  fix.js          crop, resize, convert, reach the KB range
  App.vue
```

`check.js` needs no browser features, so it is easy to test.

## Parts to get right

- **Reaching the KB range:** try JPEG quality levels with a binary search. If the lowest acceptable quality is still too big, reduce the dimensions where the rule allows it.
- **Minimum size:** a simple signature can come out below the minimum. The draft fills the file with empty JPEG comment data, which leaves the picture unchanged. Test this on a real form.
- **What 1 KB means:** sites may count it as 1000 or 1024 bytes. Aim for a size that passes both.
- **Rotated phone photos:** apply the rotation stored in the file before cropping.
- **iPhone HEIC files:** many browsers can't open them. Detect them and explain how to get a JPG. Add conversion later.
- **Promises:** say "matches the published rules", never "guaranteed to be accepted". Say clearly that the site is not an official exam site.

## Steps

### 1. Prove the need
- [x] Find 5 exams with file uploads and applications opening soon
- [x] Record their rules from the official notices
- [ ] Ask 5 applicants, or someone at a cyber cafe that fills in forms, what goes wrong
- **Stop or change the idea if** nobody has had an upload rejected

### 2. Build
Do these in order, and finish each one before the next.

- [x] **Check only:** choose a file, enter limits, see pass or fail for each rule
  - Done when a PNG renamed to `.jpg` is caught
- [x] **Fix:** resize, convert to JPG and reach the KB range
  - Done when a large phone photo becomes 20-50 KB and passes its own check
- [ ] **Crop:** drag and zoom to the required shape
  - Done when it works by touch on a phone
- [x] **Exam rules:** add the 5 exams to `rules.js` with source links
  - Done when someone else has compared each rule with the official notice
- [ ] **Real devices:** test on an Android phone and an iPhone
  - Done when a fixed file is accepted by a real form

### 3. Launch
- [ ] Domain and hosting
- [x] One page per exam, with its rules as real text for search engines
- [x] Privacy note, "not official" note, contact link
- [ ] Private, cookie-free count of: files checked, failed, fixed, downloaded
- [ ] Share where applicants already ask for help, following each group's rules

### 4. Decide after two weeks
- **Continue if** people who fail a check go on to download the fix, and some share the site
- **Stop if** visitors come but don't use the checker

## Earning money later
Ads are the simplest option, but need a lot of visitors. A paid bulk version for cyber cafes and coaching centres may be better: many applicants at once, saved crops and print sheets. Ask them in step 1 whether they would pay.

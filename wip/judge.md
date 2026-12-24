# Judging three web pages made from one brief

Three designers got the same brief and nothing else. You are one of several independent judges. You will not hear who
made what. Judge only what a visitor sees and can do.

1. Read the brief that your instructions name.
2. For each page open its pictures in `/srv/eval2/pics/<code>/`: `desktop-at-0.jpg` (the first screen at full size),
   `desktop-all-the-way-down.jpg`, `phone-all-the-way-down.jpg`, then the other full-size stops.
3. Then open each page yourself in a browser and use it like a visitor: scroll slowly, point at things, press, drag,
   type, use the Tab and arrow keys, look at it on a phone (390 x 844, touch). Take your own screenshots and look at
   them, above all in the middle of movements and after pressing the main controls. Playwright works from any folder:
   `const { chromium } = require('playwright')`, launch with
   `args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']`.
   Serve `/srv/eval2/pages` with `python3 -m http.server <a free port>` and stop the server at the end. Drawing 3D is slow on this machine
   because it has no graphics card: wait a few seconds, and do not hold slowness against a page.
   Keep your screenshots in the scratch folder that your instructions name.
4. Do not read the source code, comments or file names to find out how a page was made, and do not look in any other
   folder. If you notice something that tells you who made it, ignore it and say so in your answer.

## Scores

Score every page from 1 to 10 with one decimal on the four criteria of Awwwards: Design (40%), Usability (30%),
Creativity (20%), Content (10%). For scale: on Awwwards 6.5 is an honourable mention, and the Sites of the Day of
December 2026 had between 7.3 and 7.6 in total. Ordinary competent pages are between 5 and 6. Use the whole scale, be as strict as a
real jury, and let the pages differ when they differ.

## Answer

Write one JSON file to the path that your instructions name:

{
  "pages": {
    "<code>": {
      "design": 0.0, "usability": 0.0, "creativity": 0.0, "content": 0.0,
      "best": "the best thing about it",
      "costs": ["the thing that costs it the most points, with the place (picture and percent)", "second", "third"],
      "machine_made": 0,
      "machine_made_why": "what gives it away, or why not",
      "show_a_friend": "the one thing you would show someone, or nothing"
    }
  },
  "ranking": ["best code", "middle code", "last code"],
  "sure": { "first over second": 0, "second over third": 0 },
  "notes": "anything broken, anything you could not try"
}

`machine_made` is 0 (clearly made by a person with a view) to 10 (clearly generated). `sure` is a percentage.
Then reply with the ranking and your reasons in under 150 words.

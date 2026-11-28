# Obsidian Detail

A demo car detailing website that Trizen Technologies uses to pitch detailing studios. Obsidian Detail is a fictional studio in Cobham, Surrey.

There are two pages:

- **`index.html`**: the studio's website.
- **`owner.html`**: the owner's side. It shows the booking a visitor just made on the website.

## Run it

```
npm install
npm run dev       # work on the site at http://localhost:5175
npm run build     # create the finished site in dist/
npm run preview   # view the finished site
npm run media     # rebuild public/media from the sources in media/
npm run reel      # record the demo as a video (see below)
```

## Recording the demo for outreach

`npm run reel` records a video of the demo and saves it in `promo/`. It needs:

- the site built first (`npm run build`)
- ffmpeg
- Chrome or Edge (set `CHROME_PATH` if the browser is somewhere unusual)

The video runs about 40 seconds:

1. the opening: the dirty car rinsed clean
2. the prices changing
3. a before-and-after slider
4. a booking typed in, and the text arriving
5. the owner's side picking the booking up
6. the closing line

The recorder controls the page's clock and photographs one frame at a time. The water and every animation therefore play at true speed, however slow the computer is. It takes a few minutes.

```
npm run reel                                             # 1080 x 1920, for Reels, TikTok and Shorts
npm run reel -- --landscape                              # 1920 x 1080, for LinkedIn, email and websites
npm run reel -- --shop "Joe's Detailing" --town Leeds    # a version that names one studio
```

The video has no sound. Add music and captions in Instagram, TikTok or CapCut.

## How the opening works

The opening is one canvas, driven by the scroll over four and a half screens. Scrolling back up plays it in reverse.

1. **Arrive filthy.** A dirty 911 sits in the studio at night.
2. **Go on, rinse it.** A sheet of water crosses from left to right. Everything left of it is clean, everything right of it still dirty. The water's foam, spray, mist and rinse run-off are drawn in code every frame. The meter shows how far the rinse has got.
3. **The clean car** holds at 100% for a moment, then the page scrolls on to the prices.

Phones and other tall screens use portrait versions of the two stills. Turning the device swaps between the two sets.

When each part happens, and how far you scroll for it, is set at the top of `src/hero/hero.js`. How the parts are drawn is in `src/hero/`:

- `stage.js`: the clean and dirty car, cut along the water
- `water.js`: the rinse

## The rest of the site

- **Services:** prices change with the size of car. "Book this" carries the choice down to the booking.
- **Our work:** before-and-after sliders, made from the same stills, and reviews.
- **Book:** car, work, day and drop-off time are chosen for you, so booking takes a name and a mobile number. Confirming shows the text the customer would get on a phone. It also keeps the booking in this browser (`localStorage`) for the owner's side.
- **Visit:** opening hours, with a live open or closed status in UK time, a "Get directions" link, and a real map.

## The map

The map in the Visit section is a real street map from [OpenFreeMap](https://openfreemap.org), built on OpenStreetMap data. It needs no account or key, and commercial use is allowed as long as the credit in the map's corner stays.

- **Styling:** OpenFreeMap's light "positron" style is recoloured in the site's palette by `src/sections/map.js`. It adds 3D buildings and puts the M25 and A-road numbers in the accent colour.
- **Loading:** the map library (MapLibre) and the map data only load as the Visit section comes near, so they don't slow the opening.
- **The glide-in:** when the map comes into view, the camera glides from the motorway junction down to the studio.
- **Zooming:** scrolling the page over the map still scrolls the page. Zooming takes Ctrl and the scroll wheel, or two fingers on a phone.
- **Backup:** if the map can't load (offline, or no WebGL), the drawn map underneath stays.

The pin and the glide-in's starting point are `location` and `approach` in `src/data/studio.js`. For a real client, set `location` to their address and `approach` to their nearest main road or junction. For this demo, the pin sits by real workshop buildings just off the A3's Painshill junction, two minutes from M25 junction 10. The studio's address itself is made up.

Visitors' browsers load the map pieces from OpenFreeMap's servers.
- **The ending:** "Imagine this for your studio", with a link to Trizen.

## The owner's side

A one-click login, then:

- **Leads:** this week's leads, with the visitor's own booking at the top. It opens by itself, and its automatic steps tick off live: the confirmation text, the calendar, the owner's phone. The other leads are made up, to show where leads come from (Google, Instagram, ChatGPT) and what happens to each. One is a missed call answered and booked by an AI receptionist, with the call's transcript.
- **Calendar:** the week by bay, with the visitor's car in its slot.

If nobody has booked in this browser yet, it shows an example booking and says so. Nothing is sent and nothing leaves the browser.

## Personalising for a prospect

Add `?shop=Name&town=Town` to the link, for example `index.html?shop=Joe%27s%20Detailing&town=Leeds`. The opening then reads "A concept for Joe's Detailing · Leeds", the ending reads "Imagine this for Joe's Detailing", and the owner's side carries the name too. The name lasts for the visit and is only ever written as plain text.

## Where things live

| Path | What it holds |
| --- | --- |
| `index.html`, `owner.html` | All the page content |
| `src/styles/base.css` | Colours, fonts and shared parts, with the colours and fonts at the top |
| `src/styles/site.css`, `src/styles/owner.css` | Each page's layout |
| `src/data/studio.js` | Name, address, hours, sizes, packages, prices, reviews |
| `src/data/booking.js` | Open days, drop-off times, and keeping the booking in the browser |
| `src/hero/` | The opening |
| `src/sections/` | Services, the sliders, the booking, the visit section and its map |
| `src/owner/` | The owner's side: the made-up leads and the dashboard |
| `media/concept/` | Source stills, kept exactly as they came from ChatGPT (`unused/` holds rejected ones) |
| `media/flow/` | Source clips, kept exactly as they came from Google Flow (`unused/` holds rejected ones) |
| `public/media/` | Web-ready media, generated from `media/` |
| `scripts/prepare_media.py` | Builds `public/media/` from the sources |
| `scripts/record_reel.js` | Records the demo as a video into `promo/` |

## Changing media

Replace a file in `media/concept`, then run `npm run media`. This needs Python with numpy, Pillow, scipy and scikit-image. It takes about half a minute.

It rebuilds everything in `public/media/hero`, `public/media/proof` and `public/media/stills`, so never edit those folders by hand.

Some sources aren't used by the site at present. They are kept in case the opening grows again:

- the portrait bonnet and sunrise stills (`03p`, `04p`, `05p`)
- the rain clip in `media/flow`

What it does:

- Turns each pair of clean and dirty stills (wide and portrait) into a pair that match exactly:
  - stretches an edit that came back a pixel short to the right size
  - lines the two up to a fraction of a pixel
  - takes everything except the car from the clean still
  - melts ChatGPT's vein-like dirt into a dusty film
  - paints heavier road grime low on the car
- Lines the swirled bonnet up with the polished one, and makes the swirls stronger, for the paint slider.
- Puts the number plate back on the sunrise still behind the closing line, which came back without one, by copying it from the clean still.
- Crops the before-and-after pairs for the sliders.
- Writes `plan.json`, which records where the car sits in each still.

To check the dirty cars without publishing anything, run `python scripts/prepare_media.py --preview <folder>`.

The positions in `SHOTS` at the top of `scripts/prepare_media.py` are measured from the clean stills. Measure them again if a still changes:

- where the car sits
- where the grime starts
- where the floor begins
- the number plate
- the wheels

## Re-skinning for a client

Change:

- the colours and fonts at the top of `src/styles/base.css`
- the studio details in `src/data/studio.js`, including where the map's pin goes
- the name in `index.html` and `owner.html`
- the media

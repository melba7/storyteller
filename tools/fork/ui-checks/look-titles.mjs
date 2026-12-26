// The made-up library that look.sh fills the app with: the names, and how each cover looks. It is
// as large and as mixed as a listener's own library, because a page is judged by how it looks when
// it is full. Every name here was thought up for this file. A cover is "look colours font", as
// look-covers.mjs draws it.

/** The lines of a table that is written as text, each with its fields between bars. */
export const table = (text) =>
  text
    .trim()
    .split("\n")
    .map((line) => line.split("|").map((field) => field.trim()))

/** "in: Favourites, For the train; tags: 6" as an object of texts. */
const named = (text) =>
  Object.fromEntries(
    text
      .split("; ")
      .filter(Boolean)
      .map((part) => part.split(": ")),
  )

/**
 * The books, oldest first: title, authors, status and how far, what is on the phone, cover, more. On
 * the phone can be "readaloud", "ebook", "audiobook", "failed" (a download that didn't finish) or
 * nothing; the server has every form unless `only` says which one.
 */
export const BOOKS = table(`
Nobody Signed This One | | To read | ebook | letter sand Georgia | only: ebook; series: Loose Ends
Ferry to the Far Bank | Ines Duarte | Read | | water dusk Didot | series: The River Books #1; in: Favourites; narrators: Priya Nair
No Cover at All | Lena Fox | To read | ebook | | only: ebook
The Second Crossing | Ines Duarte | To read | | water sea Didot | series: The River Books #2; narrators: Priya Nair
Under the Copper Roof | Oskar Lind | To read | | city rust Futura | series: The Mill Town Mysteries #2; narrators: Theo Grant
A Short Winter Between | Ines Duarte | To read | | woods ice Didot | series: The River Books #2.5
The Patience of Stones | Rafael Quint | To read | | peaks clay Optima | in: Winter evenings
How to Fold a Map | Juno Achterberg | To read | failed | tiles cobalt Futura | subtitle: And eleven other things nobody shows you; narrators: Juno Achterberg
The Last Bus to Harrow End | Oskar Lind | To read | | lights night Futura | series: The Mill Town Mysteries #3; narrators: Theo Grant
Everything Grows Sideways | Priya Raman | To read | | leaves mint Baskerville | in: For the train
The Weir | Ines Duarte | To read | | water plum Didot | series: The River Books #3
The Cartographer's Second Wife | Noor Haddad | To read | | paper dusk Baskerville | in: Winter evenings; narrators: Mara Ellison
Sixteen Kinds of Rain | Rafael Quint | Read | | waves cobalt Avenir Next | in: Favourites; narrators: Theo Grant
The Understudy's Understudy | Theo Marchetti | Read | | rays lemon Rockwell | narrators: Priya Nair
A Field Guide to Losing Things | Juno Achterberg | Read | | loud lemon Futura | in: Favourites, For the train
Cold Harbour, Warm Bread | Theo Marchetti | Read | | tiles coral Gill Sans | narrators: Mara Ellison, Theo Grant
The Beekeeper of Vell | Hana Okonjo | Read | | leaves grass Hoefler Text | in: Favourites; narrators: Mara Ellison
Midnight at the Paper Mill | Oskar Lind | Read | | city plum Futura | series: The Mill Town Mysteries #1; narrators: Theo Grant
Nine Rooms and a Staircase | Lena Fox | Read | | paper rust Bodoni 72 | in: Winter evenings
The Allotment Wars | Priya Raman | Read | audiobook | loud grass Futura | narrators: Priya Raman; in: For the train
The Moth Census | Edda Vance | To read | | stars ink Baskerville | in: Winter evenings; narrators: Mara Ellison
What the Estuary Keeps | Mara Ellison | To read | | peaks sea Palatino | series: The Tidewater Cycle #3; narrators: Theo Grant
The Drowned Bell | Mara Ellison | To read | | water night Palatino | series: The Tidewater Cycle #2; narrators: Theo Grant; in: Favourites
The Clockmaker's Apprentice & Other Stories | Noor Haddad | To read | readaloud | rings rose Didot | narrators: Mara Ellison; in: For the train
Glass Season | Edda Vance | Reading 0.15 | ebook | lights sea Avenir Next | narrators: Priya Nair
Tin | Callum Reyes | Reading 0.63 | audiobook | letter rust Futura | only: audiobook; narrators: Priya Nair
Orchard Hours | Tomas Brandt | Reading 0.08 | | woods moss Baskerville | narrators: Tomas Brandt
Letters to a Quiet House | Hana Okonjo | Reading 0.81 | readaloud | paper mint Hoefler Text | narrators: Mara Ellison; in: Winter evenings
The Lighthouse Keeper's Daughter and the Long Winter When the Sea Froze Solid From Shore to Shore | Wilhelmina Featherstonehaugh-Cholmondeley, Bartholomew Oyelaran | Reading 0.42 | readaloud | stars dusk Baskerville | subtitle: A novel in four storms, two letters and one very patient goat; narrators: Theo Grant, Mara Ellison, Priya Nair; tags: 8
The Salt Road | Mara Ellison | Reading 0.27 | readaloud | peaks dusk Palatino | subtitle: Book one; series: The Tidewater Cycle #1; narrators: Theo Grant; in: Favourites, For the train; tags: 6
`).map(([title, authors, read, here, cover, more = ""]) => ({
  title,
  authors: authors ? authors.split(", ") : [],
  read,
  here,
  cover,
  ...named(more),
}))

export const TAGS = [
  "Fantasy",
  "Sea stories",
  "Slow burn",
  "Found family",
  "Winter",
  "Book club",
  "Loved it",
  "Read aloud",
]

export const BLURBS = [
  "<p>The harbour freezes in the first week of November, and nobody in <i>Gull Point</i> can say when the supply boat will come again.</p><p>Ada has kept the light for eleven winters. This is the one that will ask her to leave it.</p><p>A slow, bright, stubborn story about the people who stay, the people who come back, and the thing under the ice that is neither.</p>",
  "<p>Two sisters inherit a house with one door too many. What starts as an argument about curtains ends, forty years later, on a railway platform in the rain.</p><p>Funny, exact and quietly devastating.</p>",
  "<p>On the last day of the season, a stranger pays for a room with a key that fits every lock in town.</p><p><b>Also in this series:</b> the ones before it, which can be read in any order, and the one after it, which cannot.</p>",
]

/**
 * The followed shows, those with new episodes today first: file, title, author, categories, days
 * between episodes, how many, minutes from and to, cover, and below what the show is about.
 */
export const SHOWS = table(
  `
noon | Nine Minutes to Noon | The Ferry Terminal | News, Daily News | 1 | 180 | 8 | 12 | loud rust Futura
  The day before it is over. Every weekday at nine minutes to noon, one story from close by, one from far away, and one that nobody asked for.
harbour | The Harbour Log | Gull Point Radio | Society & Culture, Documentary | 7 | 64 | 38 | 62 | water sea Didot
  Every week, one small thing that happened at the edge of the sea, told by the people who saw it. Recorded in a shed with a good stove and a bad window, by three people who disagree about the weather, the boats and what counts as a small thing.
tea | Cold Tea, Warm Cases | Marit & Joan | True Crime | 7 | 96 | 52 | 94 | paper rust Baskerville
  Two retired court clerks reopen the cases they typed up in 1987 and never stopped thinking about.
bridge | The Unfinished Bridge | Studio Halfway | History, Documentary | 14 | 41 | 44 | 71 | peaks rust Futura
  Great works that stopped one day and were never picked up again, and the people who still have the plans in a drawer.
moss | Field Notes from the Moss | Edda Vance | Science, Nature | 7 | 58 | 24 | 41 | leaves moss Hoefler Text
  A botanist, a tent and far too much rain. Small green things, closely watched.
overtime | Overtime on a Tuesday | Second Bench Media | Sports | 3 | 120 | 61 | 118 | rays cobalt Avenir Next
  The games nobody stayed up for, talked about by people who did.
algorithm | Grandmother Algorithm | Nonna Labs | Technology | 7 | 72 | 47 | 83 | tiles cobalt Futura
  Computers, explained to somebody who has no time for nonsense and will ask why twice.
bread | Bread Before Breakfast | Theo Marchetti | Arts, Food | 7 | 88 | 19 | 33 | rings clay Rockwell
  One oven, one loaf, one conversation, finished before the city wakes up.
cartographers | Quiet Cartographers | Paper Compass | Fiction, Drama | 14 | 24 | 28 | 46 | stars night Didot
  A survey team is sent to map a valley that was not there last year. A story in seasons, best heard with the lights off.
ledger | The Honest Ledger | Hana Okonjo | Business, Investing | 7 | 110 | 31 | 48 | letter grass Georgia
  Money without the shouting. Where it goes, who counted it, and what the numbers leave out.
planets | Tiny Planets for Tired Parents | The Night Light Company | Kids & Family | 3 | 90 | 9 | 16 | stars plum Avenir Next
  One very small planet each evening, with a very sleepy captain.
violin | The Second Violin | Row Two | Music, Music Interviews | 14 | 37 | 55 | 97 | waves plum Bodoni 72
  The best seat in the orchestra is the one nobody looks at.
paint | Wet Paint Weekly | Callum Reyes | Arts, Visual Arts | 7 | 66 | 34 | 52 | tiles coral Futura
  New pictures, old arguments, and somebody who touched the wall.
long | Everything You Never Asked About Lighthouses, Ferries, Fog Signals and the People Who Love Them | The Society for the Careful Observation of Coastal Infrastructure and Friends | Science, Leisure | 14 | 33 | 71 | 208 | city dusk Avenir Next
  Facts.
landing | Soft Launch, Hard Landing | Runway Eleven | Business, Technology | 7 | 54 | 42 | 66 | waves coral Avenir Next
  Founders on the week it all went wrong, told by the people who had to answer the phone.
quiet | The Loudest Room in the House | Doctor Ama Boateng | Health & Fitness, Mental Health | 7 | 75 | 22 | 38 | lights rose Avenir Next
  What your head does at three in the morning, and what to do about it before four.
trail | Paper Trail to Nowhere | The Long Desk | News, True Crime | 7 | 30 | 49 | 77 | woods ink Rockwell
  One missing form. Nine offices. A year of phone calls.
odd | Museum of Odd Afternoons | Priya Raman | Comedy | 7 | 81 | 37 | 64 | rays coral Rockwell
  Three guests bring one thing each. Two of them are lying about it.
`.replaceAll("\n  ", " | "),
).map(
  ([
    file,
    title,
    author,
    categories,
    apart,
    count,
    from,
    to,
    cover,
    about,
  ]) => ({
    file,
    title,
    author,
    categories: categories.split(", "),
    apart: Number(apart),
    count: Number(count),
    minutes: [Number(from), Number(to)],
    cover,
    about,
  }),
)

/** Shows of the charts that nobody here follows, with Apple's number of their genre. */
export const CHART_SHOWS = table(`
Midnight Switchboard | Lantern Audio | 1324 | lights night Futura
Low Tide Economics | The Counting House | 1321 | waves sea Avenir Next
Room Twelve and a Half | Paper Compass | 1483 | city night Didot
The Good Enough Gardener | Moss & Daughter | 1502 | leaves lemon Rockwell
Hard Hats and High Tea | Marit & Joan | 1303 | rays rust Rockwell
Not My First Volcano | Basalt Radio | 1533 | peaks coral Avenir Next
The Cardigan Files | The Long Desk | 1488 | paper plum Baskerville
Penalty for Enthusiasm | Second Bench Media | 1545 | loud cobalt Futura
Ask a Tired Surgeon | Ward Nine | 1512 | letter ice Helvetica Neue
Planet of the Aunts | Nonna Labs | 1303 | rings plum Futura
Bad Weather Friends | Sou'wester | 1324 | water ink Didot
Quantum of Soup | The Ladle | 1533 | rings lemon Futura
Owls of Interest | Edda Vance | 1533 | stars moss Hoefler Text
The Last Polite Argument | Row Two | 1489 | tiles ink Avenir Next
Morning, Allegedly | The Ferry Terminal | 1489 | rays mint Futura
Small Print, Big Trouble | The Counting House | 1511 | loud ink Futura
Town Hall After Dark | Civic Hours | 1511 | city sea Georgia
The Lost Luggage Hour | Carousel Four | 1324 | tiles rose Gill Sans
Fifty Ways to Boil an Egg | Theo Marchetti | 1301 | rings coral Rockwell
The Frame Shop | Callum Reyes | 1301 | paper cobalt Didot
Eleven Minutes of Latin | Schola Minor | 1304 | letter clay Georgia
How Hard Can It Be | Juno Achterberg | 1304 | loud coral Futura
Teaching a Cat to Read | Chalk & Paw | 1304 | tiles mint Futura
Run Slower | Doctor Ama Boateng | 1512 | waves mint Avenir Next
The Empress Kept Bees | Studio Halfway | 1487 | leaves plum Didot
Roads the Romans Regretted | Studio Halfway | 1487 | peaks clay Optima
Why Is the Moon Following Us | The Night Light Company | 1305 | stars cobalt Futura
Dinosaurs with Jobs | The Night Light Company | 1305 | rays grass Rockwell
One Knot at a Time | Slipstitch | 1502 | rings rose Avenir Next
B-Side Forever | Row Two | 1310 | lights plum Futura
The Quiet Chorus | Row Two | 1310 | waves dusk Bodoni 72
Faith in Small Rooms | Open Door Hours | 1314 | paper sea Optima
The Slow Pilgrim | Open Door Hours | 1314 | woods dusk Optima
Pixels with Opinions | Nonna Labs | 1318 | tiles night Avenir Next
The Firmware Diaries | Bench & Solder | 1318 | loud mint Futura
The Orchard Road Affair | The Long Desk | 1488 | woods rust Rockwell
Nobody Saw the Van | Lantern Audio | 1488 | city ink Futura
Second Take | Row F | 1309 | lights rust Futura
The Credits Are Rolling | Row F | 1309 | letter plum Bodoni 72
Marathon by Accident | Second Bench Media | 1545 | waves grass Avenir Next
The Winter Desk | Paper Compass | 1483 | peaks ice Didot
Interest, Compounded | Hana Okonjo | 1321 | rays sea Georgia
`).map(([title, author, genre, cover]) => ({ title, author, genre, cover }))

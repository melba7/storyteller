// The episodes of look.sh's made-up shows (see README.md): what they are called, how long they are,
// when they came out and what their notes say. Short titles and long ones, as in a real feed.
import { chance } from "./look-draw.mjs"
import { SHOWS } from "./look-titles.mjs"

const DAY = 86_400_000

/** For each show its newest titles, and two lists whose pairs name the older episodes. */
const NAMES = {
  harbour: [
    [
      "The boat that did not come",
      "Forty-one steps, or forty-two: how two people who climb the same stairs every day can never agree on a number",
      "Tar",
      "What the ice said",
      "A light in the wrong window",
      "The year the maps were wrong",
    ],
    [
      "The day of",
      "Who moved",
      "Listening to",
      "Nobody painted",
      "A short history of",
    ],
    [
      "the ferry bell",
      "the second jetty",
      "the wrong tide",
      "Peder's hat",
      "the long rope",
      "a borrowed anchor",
      "the herring",
      "the harbour light",
      "the empty mooring",
      "Sunday",
      "the winter boats",
      "the fog",
    ],
  ],
  tea: [
    [
      "The notary who signed twice",
      "Room nine, again",
      "The umbrella on the 6:15 (part two)",
      "The umbrella on the 6:15 (part one)",
      "What the caretaker's daughter remembers, and what she has decided to forget",
    ],
    [
      "The case of",
      "What became of",
      "Who paid for",
      "One last look at",
      "Two versions of",
    ],
    [
      "the blue umbrella",
      "the borrowed van",
      "the quiet notary",
      "the missing ledger",
      "the locked allotment",
      "the wrong coat",
      "the third key",
      "the night porter",
      "the Harrow End post office",
      "the spare room",
      "the church raffle",
      "the man with two names",
    ],
  ],
  bridge: [
    [
      "The tunnel that starts in a car park",
      "Eleven kilometres of railway to nowhere at all",
      "The tower with no stairs",
      "A canal, minus the water",
    ],
    ["Halfway across", "The plans for", "Ribbon day at", "The last shift on"],
    [
      "the Copper Viaduct",
      "the North Tunnel",
      "the floating airport",
      "the glass station",
      "the second dam",
      "the ring road",
      "the tallest chimney",
      "the island causeway",
      "the winter palace",
      "the round library",
    ],
  ],
  moss: [
    [
      "Rain, day nineteen",
      "The orchid that pretends to be a stone",
      "Counting a square metre of nothing",
      "Moss does not have roots. So what is it holding on with?",
    ],
    ["A morning with", "Looking for", "Underneath", "The secret life of"],
    [
      "sundew",
      "bog cotton",
      "the ghost orchid",
      "liverworts",
      "old snow",
      "a fallen birch",
      "the peat",
      "lichen",
      "water beetles",
      "the north side of a tree",
      "wet gravel",
      "one very small fern",
    ],
  ],
  overtime: [
    [
      "Eleven penalties and a dog",
      "The keeper who caught the bus",
      "Why does nobody ever talk about the third-place match? We do, for almost two hours",
      "Extra time, extra soup",
    ],
    ["Replay:", "Preview:", "The bench on", "Mailbag:", "Five minutes of"],
    [
      "Harrow End Rovers",
      "the wet derby",
      "the longest rally",
      "a very strange offside",
      "the women's final",
      "the new pitch",
      "the kit nobody liked",
      "two broken goalposts",
      "Tuesday's upset",
      "the away end",
      "the transfer that wasn't",
      "the draw",
    ],
  ],
  algorithm: [
    [
      "Why does the printer hate me?",
      "Passwords, and other things I will not write on the fridge",
      "What a cloud weighs",
      "Nonna meets a neural network and has several questions about its manners",
    ],
    ["So what is", "Explain to me", "Who invented", "The trouble with"],
    [
      "a cookie",
      "the cloud",
      "a database",
      "Bluetooth",
      "an update",
      "the algorithm",
      "a pixel",
      "a qubit",
      "two-factor",
      "the router",
      "a fork",
      "recursion",
    ],
  ],
  bread: [
    [
      "Rye, reluctantly",
      "The baker who never tastes",
      "Salt, then more salt",
      "A croissant takes three days and nobody thanks it",
    ],
    ["Rising with", "The crust of", "A crumb from", "Up early for"],
    [
      "sourdough number nine",
      "the night baker",
      "a burnt loaf",
      "flatbread",
      "the corner shop",
      "an old oven",
      "cinnamon",
      "the miller",
      "Sunday rolls",
      "seeded rye",
      "a wedding cake",
      "stale bread",
    ],
  ],
  cartographers: [
    [
      "Season 3 finale: The valley folds the map",
      "The river that runs twice",
      "Camp six is not where we left it",
      "North, but only on Thursdays",
    ],
    ["Survey note:", "The hour of", "Return to", "Below"],
    [
      "the white contour",
      "the empty camp",
      "the third compass",
      "the glass lake",
      "the station master",
      "the long stair",
      "the hill that hums",
    ],
  ],
  ledger: [
    [
      "Who owns the car park?",
      "Pensions, but interesting",
      "A bank run at walking pace",
      "The price of a free lunch, itemised to the last bread roll",
    ],
    ["Counting", "The real cost of", "Who profits from", "A walk through"],
    [
      "the coffee chain",
      "a train ticket",
      "school milk",
      "the housing list",
      "parking",
      "a football club",
      "the lottery",
      "one litre of milk",
      "the ferry company",
      "a wedding",
      "the water bill",
      "cheap flights",
    ],
  ],
  planets: [
    [
      "The planet that was all pillows",
      "The planet with one very polite volcano",
      "The planet where the moon does the dishes",
      "The planet that could only whisper",
    ],
    ["The planet of", "Captain Snooze and", "Goodnight,"],
    [
      "the lost socks",
      "slow snails",
      "two suns",
      "the shy comet",
      "warm milk",
      "paper boats",
      "the yawning giant",
      "soft rain",
      "a hundred clocks",
      "the sleepy train",
      "blue sheep",
      "the button moon",
    ],
  ],
  violin: [
    [
      "The solo she gave away",
      "Tuning up: an argument in four strings",
      "What the timpani player reads during the slow movement",
    ],
    ["Second desk:", "The quiet part of", "Between the notes with"],
    [
      "the winter concerto",
      "a broken bow",
      "the page turner",
      "an empty hall",
      "the touring van",
      "the last encore",
      "the understudy",
      "a summer festival",
      "the choir",
    ],
  ],
  paint: [
    [
      "Somebody touched the wall",
      "The museum that lends to everyone",
      "Is a frame part of the picture? We asked eleven people, and one of them left",
    ],
    ["In the studio with", "Against", "In defence of", "One picture:"],
    [
      "beige",
      "the big blue one",
      "a portrait of nobody",
      "murals",
      "the unfinished ceiling",
      "a very small landscape",
      "the gift shop",
      "varnish",
      "the night show",
      "copies",
      "green",
      "the empty plinth",
    ],
  ],
  long: [
    [
      "Fog signals, part one",
      "Fog signals, part two",
      "An interview with a ferry",
      "Paint schemes of the northern lights (the lighthouses, not the sky): an unhurried survey in three hours and twenty-eight minutes",
    ],
    ["Bollards of", "Timetables of", "The lamps of", "Correspondence about"],
    [
      "the inner islands",
      "the 1962 season",
      "the eastern approach",
      "Harrow End",
      "the winter service",
      "the old pier",
      "the north shore",
    ],
  ],
  landing: [
    [
      "The app that ordered itself",
      "We sold it on the Monday",
      "Forty people, one toaster, no product",
    ],
    ["The week", "How we lost", "The pitch for", "Closing"],
    [
      "the servers melted",
      "our only customer",
      "a smarter kettle",
      "the second office",
      "the co-founder",
      "the domain name",
      "all the data",
      "the investor",
      "the launch party",
      "version two",
    ],
  ],
  quiet: [
    [
      "Three in the morning",
      "The list that lists itself",
      "Breathing, but not in a smug way",
      "What to say to a friend who says that everything is fine, twice",
    ],
    ["A small talk about", "Making room for", "Getting past", "The use of"],
    [
      "worry",
      "Mondays",
      "silence",
      "other people's calendars",
      "being late",
      "saying no",
      "a bad night",
      "comparison",
      "crowds",
      "rest",
      "the phone by the bed",
    ],
  ],
  trail: [
    [
      "Office nine",
      "The stamp",
      "Please hold",
      "Form 27-B, or: how a single unsigned page kept a village waiting for a bridge for eleven years",
    ],
    ["Follow-up:", "The people at", "Exhibit:"],
    [
      "the copy",
      "the second archive",
      "counter four",
      "the initials",
      "the lost annex",
      "the night clerk",
      "the carbon paper",
      "the basement",
      "a reply",
    ],
  ],
  odd: [
    [
      "A trumpet, a tax return and a jar of buttons",
      "The button is lying",
      "Three hats, one of them cursed, all of them for sale",
    ],
    [
      "Guess the owner of",
      "In praise of",
      "The museum opens a box:",
      "The return of",
    ],
    [
      "the wooden duck",
      "half a map",
      "a glass eye",
      "the singing kettle",
      "a left shoe",
      "the tiny ladder",
      "somebody's trophy",
      "a key to nothing",
      "the clock that naps",
      "a very old sandwich",
      "the spare moon",
      "the umbrella stand",
    ],
  ],
}

const NEWS = [
  "ferries",
  "flour",
  "a very long vote",
  "the bridge that opened early",
  "school lunches",
  "two judges",
  "a lost satellite",
  "the price of eggs",
  "an apology",
  "the night trains",
  "a strike that ended at breakfast",
  "the wettest June",
  "borrowed money",
  "a goalkeeper",
  "the new map",
  "one honest minister",
  "a power cut",
  "the last lift operator",
]
const big = (text) => text[0].toUpperCase() + text.slice(1)

function title(file, n, date, next) {
  if (file === "noon") {
    const left = [...NEWS]
    const one = () => left.splice(Math.floor(next() * left.length), 1)[0]
    if (n % 6 === 5) return `${big(one())}, explained`
    const day = date.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    })
    return n % 3 === 0
      ? `${big(one())}, ${one()} and ${one()}`
      : `${day}: ${one()}`
  }
  const [newest, starts, things] = NAMES[file]
  if (n < newest.length) return newest[n]
  const at = n - newest.length
  return `${starts[at % starts.length]} ${things[(at + Math.floor(at / things.length)) % things.length]}`
}

const NOTES = [
  (about) =>
    `<p>${about}</p><p>In this one:</p><ul><li>02:10 What it sounds like at night</li><li>17:45 A letter nobody signed</li><li>31:20 The part we argued about afterwards</li></ul><p>Read more at <a href="https://example.com/show">example.com/show</a> or write to us. Nothing here is real: the show is made for looking at the app.</p>`,
  (about) =>
    `<p>${about} We went back a week later, with better shoes and a second recorder, and this is what we should have asked the first time.</p><p>With thanks to everyone who stayed after the lights went off. Next week: the other half of the story, from the other side of the road.</p><p><b>Links</b></p><p><a href="https://example.com/notes">Notes and pictures</a> · <a href="https://example.com/support">Support the show</a></p>`,
  (about) =>
    `<p>${about}</p><p>Recorded on a Tuesday. Edited on a train. Any birds you hear are real, and they were not paid.</p>`,
]
const ABOUT = [
  "The boat was due on Tuesday. It is Friday, and somebody has started to count the tins.",
  "It began with a phone call that nobody wanted to make, and it ended with a cake.",
  "There are only two people alive who know how this works, and they have not spoken since 1994.",
  "A question from a listener turned into three interviews, a long drive and a small fire (it is fine).",
  "Everyone agrees on what happened. Nobody agrees on the order.",
  "We thought this would take ten minutes.",
  "Some places look better in the rain. This one looks exactly the same.",
  "Short, honest and slightly out of breath.",
]

/** How many days ago the newest episode of each show came out, in the order of SHOWS. */
const NEWEST = [
  0.21, 0.71, 1.1, 2.05, 2.6, 0.9, 3.2, 1.5, 4.1, 5, 0.42, 6.2, 3.5, 8, 4.4,
  5.3, 10.2, 2.2,
]

/** Every episode of a show, newest first. */
export function episodesOf(show, now) {
  const [file, , , , apart, count, from, to] = show
  const next = chance(`episodes ${file}`)
  const seasons = ["cartographers", "bridge", "harbour", "trail"].includes(file)
    ? 10
    : 0
  return Array.from({ length: count }, (_, n) => {
    const publishedAt = Math.round(
      now - (NEWEST[SHOWS.indexOf(show)] + n * apart) * DAY,
    )
    const about = ABOUT[Math.floor(next() * ABOUT.length)]
    return {
      id: `look-${file}-${n}`,
      guid: `${file}-${count - n}`,
      title: title(file, n, new Date(publishedAt), next),
      publishedAt,
      seconds: Math.round((from + next() * (to - from)) * 60),
      notes: NOTES[Math.floor(next() * NOTES.length)](about),
      ...(seasons && {
        season: Math.ceil((count - n) / seasons),
        number: ((count - n - 1) % seasons) + 1,
      }),
    }
  })
}

const SAID = [
  "The boat was due on Tuesday, and nobody said so out loud until Thursday.",
  "I counted the tins, and then I counted them again.",
  "You can hear the ice before you see it. It talks at night.",
  "My mother used to say that a harbour is a kind of patience.",
  "There were ninety tins. Then there were eighty-eight.",
  "Somebody had left a letter on the step, under a stone.",
  "So you opened it?",
  "Of course I opened it. It was addressed to the keeper of the light.",
  "Which is a title, not a name.",
  "That is exactly what I said. And she said, it is what they told me to say.",
  "What did it ask you to do?",
  "To put the lamp out for one night. That was all. It did not say why.",
  "And did you?",
  "I am not going to tell you that yet. Ask me when we get to the boathouse.",
]

/** What is said in an episode of so many seconds, as a WebVTT file. */
export function transcript(seconds) {
  const two = (n) => String(Math.floor(n)).padStart(2, "0")
  const clock = (at) =>
    `${two(at / 3600)}:${two((at / 60) % 60)}:${two(at % 60)}.000`
  const cues = Array.from(
    { length: Math.floor(seconds / 6) },
    (_, n) =>
      `${clock(n * 6)} --> ${clock(n * 6 + 6)}\n<v ${n % 7 > 4 || SAID[n % SAID.length].endsWith("?") ? "Peder" : "Ada"}>${SAID[n % SAID.length]}\n`,
  )
  return `WEBVTT\n\n${cues.join("\n")}`
}

/** The transcript that the phone itself makes of a downloaded episode (TranscriptModels.swift). */
export function ownTranscript(seconds, sha256) {
  const lines = Array.from({ length: Math.floor(seconds / 6) }, (_, n) => ({
    start: n * 6,
    end: n * 6 + 5.6,
    text: SAID[n % SAID.length],
  }))
  const words = lines.flatMap(({ start, text }) => {
    const all = text.split(" ")
    const long = 5.6 / all.length
    return all.map((word, n) => ({
      text: word,
      start: Number((start + n * long).toFixed(2)),
      end: Number((start + (n + 1) * long).toFixed(2)),
    }))
  })
  const identity = {
    locale: "en-US",
    recogniser: "apple-speech",
    recogniserVersion: "1",
    osVersion: "",
    sha256,
  }
  return { version: 1, identity, duration: seconds, lines, words }
}
